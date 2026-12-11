import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { AiCacheService } from '../ai-cache/ai-cache.service.js';
import { AiUsageService, type RecordAiLogParams } from './ai-usage.service.js';
import { toWav } from './wav.js';

export interface IntelligenceDossier {
  whatHappened: string;
  whyItHappened: string;
  bdImplications: string;
  careerBusinessImpact: string;
  whatHappensNext: string;
  indicatorsToWatch: string[];
  topics?: string[];
  confidenceLevel: 'high' | 'medium' | 'low';
  sentiment?: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  modelVersion?: string;
}

/** True when more than 30% of the characters are Bangla script. */
function isMostlyBangla(text: string): boolean {
  const bangla = text.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  return bangla > text.length * 0.3;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private genAI: GoogleGenerativeAI | null = null;
  private readonly candidateModels = [
    'gemini-3.1-flash-lite',
    'gemini-flash-latest',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
  ];
  /** When each model may be used again after a rate-limit / quota error (epoch ms). */
  private readonly modelPausedUntil = new Map<string, number>();

  /**
   * Handles a Gemini error. A rate-limit or quota error pauses only the model that hit
   * it (free-tier limits are per model), so the next candidate model is still tried.
   */
  private handleGeminiError(modelName: string, err: any, operation: string) {
    const msg = String(err?.message || err);
    if (
      msg.includes('429') ||
      msg.includes('quota') ||
      msg.includes('ResourceExhausted') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('limit exceeded')
    ) {
      // Google says how long to wait ("retryDelay":"5131s" / "retry in 5131s"); otherwise
      // assume a daily quota (pause 1 h) or a per-minute limit (pause 1 min).
      const retry = msg.match(/retry(?:Delay)?\W{0,6}(?:in\s*)?(\d+(?:\.\d+)?)s/i);
      const pauseMs = retry
        ? Math.ceil(Number(retry[1])) * 1000
        : /PerDay/i.test(msg)
          ? 60 * 60 * 1000
          : 60 * 1000;
      this.modelPausedUntil.set(modelName, Date.now() + pauseMs);
      this.logger.warn(
        `⚠️ [AI Quota] ${modelName} rate-limited during ${operation}; paused for ${Math.round(pauseMs / 60000)} min. Trying the next model.`,
      );
    } else {
      this.logger.warn(`AI model ${modelName} error during ${operation}: ${msg}. Trying next...`);
    }
  }

  /**
   * Returns a Gemini model whose generateContent() writes one usage log per API call:
   * Gemini's reported token counts on success, or a FAILED entry (with the error) on
   * failure, including rate-limit errors. Every attempt is logged, so a request that
   * falls through three models shows up as three rows.
   */
  private trackedModel(
    modelName: string,
    config: { generationConfig?: Record<string, unknown> },
    log: { operation: string; userId?: string | null; metadata?: Record<string, unknown> },
  ) {
    const model = this.genAI!.getGenerativeModel({ model: modelName, ...config });
    const record = (fields: Partial<RecordAiLogParams> & Pick<RecordAiLogParams, 'status'>, startedAt: number) =>
      this.usage.recordRequest({
        provider: 'Google Gemini',
        model: modelName,
        operation: log.operation,
        callingModule: 'ai.service',
        userId: log.userId ?? null,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        responseTimeMs: Date.now() - startedAt,
        cacheStatus: 'MISS',
        actualApiCalled: true,
        metadata: log.metadata,
        ...fields,
      });

    return {
      generateContent: async (prompt: string) => {
        const startedAt = Date.now();
        try {
          const result = await model.generateContent(prompt);
          const usage = result.response.usageMetadata as
            | { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; totalTokenCount?: number }
            | undefined;
          const inputTokens = usage?.promptTokenCount ?? 0;
          // Thinking tokens are billed as output.
          const outputTokens = (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0);
          void record(
            { status: 'SUCCESS', inputTokens, outputTokens, totalTokens: usage?.totalTokenCount ?? inputTokens + outputTokens },
            startedAt,
          );
          return result;
        } catch (err: any) {
          void record({ status: 'FAILED', errorMessage: String(err?.message || err).slice(0, 500) }, startedAt);
          throw err;
        }
      },
    };
  }

  /** Logs a translation done (or attempted) by the free Google Translate / MyMemory fallback. */
  private recordFallbackTranslation(operation: string, ok: boolean, startedAt: number, title: string) {
    void this.usage.recordRequest({
      provider: 'Free translator',
      model: 'google-translate-free',
      operation,
      callingModule: 'ai.service',
      status: ok ? 'SUCCESS' : 'FAILED',
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      responseTimeMs: Date.now() - startedAt,
      cacheStatus: 'MISS',
      actualApiCalled: true,
      errorMessage: ok ? null : 'All free translation providers failed',
      metadata: { title: title.slice(0, 60) },
    });
  }

  /** Gemini text-to-speech models, tried in order. They have their own quota, separate from text models. */
  private readonly ttsModels = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview'];

  /**
   * Reads `text` aloud with a Gemini prebuilt voice and returns WAV audio, or null when
   * no TTS model is available (quota, outage, no key). Callers then fall back to the
   * browser's own voice. Rate-limited models are paused like the text models.
   *
   * Audio is streamed: `onAudio` receives raw PCM pieces as Gemini produces them (the first
   * arrives in about a second), so playback can start long before the whole clip is done.
   * Another model is tried only if a model fails before sending any audio.
   */
  async synthesizeSpeech(
    text: string,
    voiceName: string,
    lang: 'bn' | 'en',
    metadata: Record<string, unknown> = {},
    onAudio?: (pcm: Buffer, mimeType: string) => void,
  ): Promise<Buffer | null> {
    const apiKey = this.config.get<string>('GEMINI_API_KEY')?.trim();
    if (!apiKey || !text.trim()) return null;

    let startedStreaming = false;
    for (const model of this.ttsModels) {
      if (this.isModelPaused(model)) continue;
      const startedAt = Date.now();
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`,
          {
            method: 'POST',
            headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              // Only the article text: a style instruction in the prompt is sometimes read out loud.
              contents: [{ parts: [{ text }] }],
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
              },
            }),
            signal: AbortSignal.timeout(90_000),
          },
        );
        if (!res.ok || !res.body) {
          const e = ((await res.json().catch(() => null)) as any)?.error;
          // Keep status and details (retryDelay) so handleGeminiError can pause the model.
          throw new Error(`[${res.status}] ${e?.status ?? ''} ${e?.message ?? res.statusText} ${JSON.stringify(e?.details ?? '')}`);
        }

        // Server-sent events: each `data:` line is a JSON chunk with a piece of audio.
        const pieces: Buffer[] = [];
        let mimeType = '';
        let body: any = null;
        let pending = '';
        const decoder = new TextDecoder();
        const handleEvent = (event: string) => {
          const line = event.split('\n').find((l) => l.startsWith('data:'));
          if (!line) return;
          const chunk = JSON.parse(line.slice(5));
          if (chunk?.error) throw new Error(`[stream] ${chunk.error.status ?? ''} ${chunk.error.message ?? ''}`);
          body = chunk;
          const inline = chunk?.candidates?.[0]?.content?.parts?.find((part: any) => part?.inlineData?.data)?.inlineData;
          if (!inline) return;
          const pcm = Buffer.from(inline.data, 'base64');
          mimeType ||= String(inline.mimeType || '');
          pieces.push(pcm);
          startedStreaming = true;
          onAudio?.(pcm, mimeType);
        };
        for await (const bytes of res.body as unknown as AsyncIterable<Uint8Array>) {
          pending += decoder.decode(bytes, { stream: true }).replace(/\r/g, '');
          let split: number;
          while ((split = pending.indexOf('\n\n')) >= 0) {
            handleEvent(pending.slice(0, split));
            pending = pending.slice(split + 2);
          }
        }
        if (pending.trim()) handleEvent(pending);
        if (pieces.length === 0) throw new Error('No audio returned');

        const audio = toWav(Buffer.concat(pieces), mimeType);
        const usage = body?.usageMetadata ?? {};
        void this.usage.recordRequest({
          provider: 'Google Gemini',
          model,
          operation: 'article-speech',
          callingModule: 'ai.service',
          status: 'SUCCESS',
          inputTokens: usage.promptTokenCount ?? 0,
          outputTokens: usage.candidatesTokenCount ?? 0,
          totalTokens: usage.totalTokenCount ?? 0,
          responseTimeMs: Date.now() - startedAt,
          cacheStatus: 'MISS',
          actualApiCalled: true,
          metadata: { ...metadata, voice: voiceName, lang, chars: text.length },
        });
        return audio;
      } catch (err: any) {
        void this.usage.recordRequest({
          provider: 'Google Gemini',
          model,
          operation: 'article-speech',
          callingModule: 'ai.service',
          status: 'FAILED',
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          responseTimeMs: Date.now() - startedAt,
          cacheStatus: 'MISS',
          actualApiCalled: true,
          errorMessage: String(err?.message || err).slice(0, 500),
          metadata: { ...metadata, voice: voiceName, lang },
        });
        this.handleGeminiError(model, err, 'text-to-speech');
        // Part of the audio was already sent on; another model would read it differently.
        if (startedStreaming) return null;
      }
    }
    return null;
  }

  private isModelPaused(modelName: string): boolean {
    return (this.modelPausedUntil.get(modelName) ?? 0) > Date.now();
  }

  /** True when Gemini is configured and at least one candidate model is not paused. */
  private isGeminiAvailable(): boolean {
    return Boolean(this.genAI) && this.candidateModels.some((m) => !this.isModelPaused(m));
  }

  constructor(
    private readonly config: ConfigService,
    private readonly cache: AiCacheService,
    private readonly usage: AiUsageService,
  ) {
    this.initGemini();
  }

  private initGemini() {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (apiKey && apiKey.trim().length > 0) {
      try {
        this.genAI = new GoogleGenerativeAI(apiKey.trim());
        this.logger.log(`🤖 Google Gemini AI client initialized successfully.`);
      } catch (err: any) {
        this.logger.error(`Failed to initialize Google Gemini client: ${err.message}`);
      }
    } else {
      this.logger.warn(
        `⚠️ GEMINI_API_KEY is not set. Intelligent analysis will use heuristic rules fallback. Add GEMINI_API_KEY to backend/.env to activate real AI.`,
      );
    }
  }

  isAvailable(): boolean {
    return !!this.genAI;
  }

  async generateIntelligence(
    title: string,
    summary: string,
    sourceName: string,
  ): Promise<IntelligenceDossier | null> {
    if (!this.genAI) return null;

    const cacheKey = this.cache.generateKey('intelligence-dossier', {
      version: 'v2',
      sourceContent: { title, summary, sourceName },
    });

    return this.cache.getOrSet(
      cacheKey,
      async () => {
        const prompt = `You are a senior strategic intelligence analyst specialized in Bangladesh (economic, career, and predictive radar).
Analyze the following news item:
Title: "${title}"
Source: "${sourceName}"
Summary / Content: "${summary}"

Generate a 6-question strategic intelligence dossier in valid JSON matching this schema:
{
  "whatHappened": "Concise factual 1-2 sentence core event summary",
  "whyItHappened": "Underlying macroeconomic, regulatory, supply chain, or political driver (1-2 sentences)",
  "bdImplications": "Specific significance for Bangladesh economy, dollar liquidity, inflation, or public governance (1-2 sentences)",
  "careerBusinessImpact": "Concrete impact on local businesses, corporate margins, exports, or employment/careers (1-2 sentences)",
  "whatHappensNext": "Plausible predictive forward-looking scenario expected in the next 30-90 days (1-2 sentences)",
  "indicatorsToWatch": ["2-3 specific policy decisions, market benchmarks, or official statistics to monitor"],
  "topics": ["1 to 2 most accurate category slugs from this exact allowed list: sports, economy-inflation, banking-finance, forex-remittance, jobs-recruitment, politics-governance, software-engineering, ai-automation, logistics-freight, energy-fuel, food-agriculture, healthcare, education, infrastructure, global-affairs, culture-society"],
  "sentiment": "POSITIVE" or "NEGATIVE" or "NEUTRAL"
}
Note: If the article is about wars, conflict, geopolitics, UN investigations, or foreign affairs, classify as 'global-affairs' or 'politics-governance', NEVER as 'sports'.
Strictly output raw JSON matching this schema.`;
        for (const modelName of this.candidateModels) {
          if (this.isModelPaused(modelName)) continue;
          try {
            const model = this.trackedModel(
              modelName,
              {
                generationConfig: {
                  responseMimeType: 'application/json',
                  temperature: 0.2,
                  maxOutputTokens: 2048,
                },
              },
              { operation: 'intelligence-dossier', metadata: { title: title.slice(0, 60) } },
            );

            const result = await model.generateContent(prompt);
            const text = result.response.text();
            const parsed = JSON.parse(text);

            const allowedTopics = [
              'sports',
              'economy-inflation',
              'banking-finance',
              'forex-remittance',
              'jobs-recruitment',
              'politics-governance',
              'software-engineering',
              'ai-automation',
              'logistics-freight',
              'energy-fuel',
              'food-agriculture',
              'healthcare',
              'education',
              'infrastructure',
              'global-affairs',
              'culture-society',
            ];

            const validTopics = Array.isArray(parsed.topics)
              ? parsed.topics.filter((t: string) => allowedTopics.includes(t))
              : [];

            this.logger.log(
              `✅ [AI Engine] Successfully generated strategic dossier via ${modelName} for "${title.slice(0, 45)}..."`,
            );

            return {
              whatHappened: parsed.whatHappened || summary,
              whyItHappened: parsed.whyItHappened || 'Market adjustment and regulatory governance.',
              bdImplications: parsed.bdImplications || 'Affects national economic momentum and public administrative clarity.',
              careerBusinessImpact:
                parsed.careerBusinessImpact || 'Market participants should assess operating cost impacts.',
              whatHappensNext:
                parsed.whatHappensNext || 'Further administrative guidance expected within the coming quarter.',
              indicatorsToWatch:
                Array.isArray(parsed.indicatorsToWatch) && parsed.indicatorsToWatch.length > 0
                  ? parsed.indicatorsToWatch
                  : ['Bangladesh Bank bulletins', 'Market prices'],
              topics: validTopics.length > 0 ? validTopics : undefined,
              confidenceLevel: 'high' as const,
              sentiment: parsed.sentiment || 'NEUTRAL',
              modelVersion: modelName,
            };
          } catch (err: any) {
            this.handleGeminiError(modelName, err, 'intelligence dossier');
          }
        }
        return null;
      },
      {
        ttlSeconds: 86400 * 30, // 30 days
        onHit: (latencyMs) => {
          this.usage.recordRequest({
            model: 'gemini-3.1-flash-lite',
            operation: 'intelligence-dossier',
            callingModule: 'ai.service',
            status: 'SUCCESS',
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            responseTimeMs: latencyMs,
            cacheStatus: 'HIT',
            actualApiCalled: false,
            metadata: { title: title.slice(0, 60) },
          });
        },
      },
    );
  }

  /**
   * Fast, reliable multi-provider fallback translation (Google Web GTX / Google Dict / MyMemory).
   * Runs whenever Gemini quota is exhausted, Gemini is unavailable, or Gemini calls fail.
   */
  async fallbackTranslate(text: string, targetLang: 'bn' | 'en' = 'bn'): Promise<string> {
    return (await this.tryFallbackTranslate(text, targetLang)) ?? text;
  }

  /**
   * Like fallbackTranslate, but returns null when no provider could translate the text,
   * so callers never store the original text as if it were a translation.
   */
  async tryFallbackTranslate(text: string, targetLang: 'bn' | 'en' = 'bn'): Promise<string | null> {
    if (!text || !text.trim()) return '';
    const isTargetBn = targetLang === 'bn';
    if (isTargetBn && /[\u0980-\u09FF]/.test(text) && !/[a-zA-Z]{5,}/.test(text)) {
      return text;
    }
    if (!isTargetBn && !/[\u0980-\u09FF]/.test(text)) {
      return text;
    }

    // Split text into paragraphs or sentences (max 1000 chars per chunk)
    const chunks: string[] = [];
    const maxChunk = 1000;
    let remaining = text;
    while (remaining.length > 0) {
      if (remaining.length <= maxChunk) {
        chunks.push(remaining);
        break;
      }
      let idx = remaining.lastIndexOf('\n\n', maxChunk);
      if (idx === -1 || idx < 200) idx = remaining.lastIndexOf('\n', maxChunk);
      if (idx === -1 || idx < 200) idx = remaining.lastIndexOf('. ', maxChunk);
      if (idx === -1 || idx < 200) idx = maxChunk;
      chunks.push(remaining.slice(0, idx));
      remaining = remaining.slice(idx).trimStart();
    }

    const translateChunk = async (chunk: string): Promise<string | null> => {
      // Tier 1: Google Web GTX
      try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(chunk)}`;
        const res = await fetch(url, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: '*/*',
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && Array.isArray(data[0])) {
            const translated = data[0]
              .map((s: any) => (Array.isArray(s) && typeof s[0] === 'string' ? s[0] : ''))
              .join('');
            if (translated && (isTargetBn ? /[\u0980-\u09FF]/.test(translated) : !isMostlyBangla(translated))) {
              return translated;
            }
          }
        }
      } catch {}

      // Tier 2: Google Dict endpoint
      try {
        const dictUrl = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${targetLang}&q=${encodeURIComponent(chunk)}`;
        const res = await fetch(dictUrl, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
        });
        if (res.ok) {
          const data = await res.json();
          const translated = Array.isArray(data) ? data.join('') : typeof data === 'string' ? data : '';
          if (translated && (isTargetBn ? /[\u0980-\u09FF]/.test(translated) : !isMostlyBangla(translated))) {
            return translated;
          }
        }
      } catch {}

      // Tier 3: MyMemory API
      try {
        const langPair = isTargetBn ? 'en|bn' : 'bn|en';
        const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk.slice(0, 500))}&langpair=${langPair}`;
        const res = await fetch(mmUrl);
        if (res.ok) {
          const data = await res.json();
          const translated = data?.responseData?.translatedText;
          if (translated && (isTargetBn ? /[\u0980-\u09FF]/.test(translated) : !isMostlyBangla(translated))) {
            return translated;
          }
        }
      } catch {}

      return null;
    };

    const translatedParts = await Promise.all(chunks.map(translateChunk));
    if (translatedParts.some((part) => part === null)) return null;
    return translatedParts.join('\n\n').trim();
  }

  /**
   * Translates an article (title, summary, full content, and 6-question dossier) into Bengali.
   */
  async translateArticleToBangla(article: {
    title: string;
    summary?: string | null;
    content?: string | null;
    dossier?: {
      whatHappened?: string | null;
      whyItHappened?: string | null;
      bdImplications?: string | null;
      careerBusinessImpact?: string | null;
      whatHappensNext?: string | null;
      indicatorsToWatch?: string[] | null;
    } | null;
  }): Promise<{
    titleBn: string;
    summaryBn: string;
    contentBn: string;
    dossierBn?: {
      whatHappened?: string;
      whyItHappened?: string;
      bdImplications?: string;
      careerBusinessImpact?: string;
      whatHappensNext?: string;
      indicatorsToWatch?: string[];
    };
  } | null> {
    const cacheKey = this.cache.generateKey('article-translation-bn', {
      targetLang: 'bn',
      version: 'v4',
      sourceContent: {
        title: article.title,
        summary: article.summary,
        content: article.content ? article.content.slice(0, 3500) : '',
        dossier: article.dossier,
      },
    });

    return this.cache.getOrSet(
      cacheKey,
      async () => {
        if (this.genAI) {
          const prompt = `You are a professional senior bilingual news journalist and translator.
Translate the following news dispatch and 6-question strategic briefing into fluent, natural, publication-grade Bengali (বাংলা).

Title: "${article.title}"
Summary: "${article.summary || ''}"
Content: "${article.content ? article.content.slice(0, 3500) : ''}"
Dossier: ${JSON.stringify(article.dossier || {})}

Instructions:
1. Translate the title into engaging, idiomatic Bengali news headline style.
2. Translate the summary into a clear Bengali executive summary.
3. Translate the full content into rich, comprehensive Bengali paragraphs, preserving paragraph breaks strictly with double newlines (\\n\\n).
Translate only what is there. Do not add facts, quotes, figures or paragraphs that are not in the original.
4. Translate each field in the dossier into insightful Bengali.
5. Return STRICTLY valid JSON matching this schema:
{
  "titleBn": "...",
  "summaryBn": "...",
  "contentBn": "...",
  "dossierBn": {
    "whatHappened": "...",
    "whyItHappened": "...",
    "bdImplications": "...",
    "careerBusinessImpact": "...",
    "whatHappensNext": "...",
    "indicatorsToWatch": ["...", "..."]
  }
}`;

          if (this.isGeminiAvailable()) {
            for (const modelName of this.candidateModels) {
              if (this.isModelPaused(modelName)) continue;
              try {
                const model = this.trackedModel(
                  modelName,
                  {
                    generationConfig: {
                      responseMimeType: 'application/json',
                      temperature: 0.25,
                      maxOutputTokens: 3500,
                    },
                  },
                  { operation: 'article-translation-bn', metadata: { title: article.title.slice(0, 60) } },
                );

                const result = await model.generateContent(prompt);
                const text = result.response.text();
                const parsed = JSON.parse(text);
                if (parsed.titleBn && /[\u0980-\u09FF]/.test(parsed.titleBn)) {
                  this.logger.log(`✅ [AI Engine] Translated article to Bangla: "${parsed.titleBn.slice(0, 40)}..."`);
                  return {
                    titleBn: parsed.titleBn,
                    summaryBn: parsed.summaryBn || parsed.titleBn,
                    contentBn: parsed.contentBn || parsed.summaryBn,
                    dossierBn: parsed.dossierBn,
                  };
                }
              } catch (err: any) {
                this.handleGeminiError(modelName, err, 'article translation to Bangla');
              }
            }
          }
        }

        // Fast & resilient fallback translation if Gemini fails or quota is exhausted
        this.logger.log(`🔄 Using resilient fallback translation engine for article to Bangla: "${article.title.slice(0, 50)}"`);
        const fallbackStartedAt = Date.now();
        const [titleBn, summaryBn, contentBn] = await Promise.all([
          this.tryFallbackTranslate(article.title, 'bn'),
          article.summary ? this.tryFallbackTranslate(article.summary, 'bn') : Promise.resolve(''),
          article.content ? this.tryFallbackTranslate(article.content, 'bn') : Promise.resolve(''),
        ]);
        // No provider could translate the headline or summary: report "no translation"
        // (null is not cached) instead of returning the untranslated original.
        const fallbackOk = Boolean(titleBn) && summaryBn !== null;
        this.recordFallbackTranslation('article-translation-bn', fallbackOk, fallbackStartedAt, article.title);
        if (!fallbackOk) return null;

        let dossierBn = undefined;
        if (article.dossier) {
          const d = article.dossier;
          const [whatHappened, whyItHappened, bdImplications, careerBusinessImpact, whatHappensNext] =
            await Promise.all([
              d.whatHappened ? this.fallbackTranslate(d.whatHappened, 'bn') : Promise.resolve(undefined),
              d.whyItHappened ? this.fallbackTranslate(d.whyItHappened, 'bn') : Promise.resolve(undefined),
              d.bdImplications ? this.fallbackTranslate(d.bdImplications, 'bn') : Promise.resolve(undefined),
              d.careerBusinessImpact ? this.fallbackTranslate(d.careerBusinessImpact, 'bn') : Promise.resolve(undefined),
              d.whatHappensNext ? this.fallbackTranslate(d.whatHappensNext, 'bn') : Promise.resolve(undefined),
            ]);

          let indicatorsToWatch = undefined;
          if (d.indicatorsToWatch && d.indicatorsToWatch.length > 0) {
            indicatorsToWatch = await Promise.all(
              d.indicatorsToWatch.map((item) => this.fallbackTranslate(item, 'bn')),
            );
          }

          dossierBn = {
            whatHappened,
            whyItHappened,
            bdImplications,
            careerBusinessImpact,
            whatHappensNext,
            indicatorsToWatch,
          };
        }

        return {
          titleBn: titleBn || article.title,
          summaryBn: summaryBn || titleBn || article.summary || '',
          contentBn: contentBn || summaryBn || titleBn || article.content || '',
          dossierBn,
        };
      },
      {
        ttlSeconds: 86400 * 30,
        onHit: (latencyMs) => {
          this.usage.recordRequest({
            model: 'gemini-3.1-flash-lite',
            operation: 'article-translation-bn',
            callingModule: 'ai.service',
            status: 'SUCCESS',
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            responseTimeMs: latencyMs,
            cacheStatus: 'HIT',
            actualApiCalled: false,
            metadata: { title: article.title.slice(0, 60) },
          });
        },
      },
    );
  }

  /**
   * Translates an article (title, summary, full content, and 6-question dossier) into English.
   */
  async translateArticleToEnglish(article: {
    title: string;
    summary?: string | null;
    content?: string | null;
    dossier?: {
      whatHappened?: string | null;
      whyItHappened?: string | null;
      bdImplications?: string | null;
      careerBusinessImpact?: string | null;
      whatHappensNext?: string | null;
      indicatorsToWatch?: string[] | null;
    } | null;
  }): Promise<{
    titleEn: string;
    summaryEn: string;
    contentEn: string;
    dossierEn?: {
      whatHappened?: string;
      whyItHappened?: string;
      bdImplications?: string;
      careerBusinessImpact?: string;
      whatHappensNext?: string;
      indicatorsToWatch?: string[];
    };
  } | null> {
    const cacheKey = this.cache.generateKey('article-translation-en', {
      targetLang: 'en',
      version: 'v4',
      sourceContent: {
        title: article.title,
        summary: article.summary,
        content: article.content ? article.content.slice(0, 3500) : '',
        dossier: article.dossier,
      },
    });

    return this.cache.getOrSet(
      cacheKey,
      async () => {
        if (this.isGeminiAvailable()) {
          const prompt = `You are a professional senior bilingual news journalist and translator.
Translate the following Bengali news dispatch and 6-question strategic briefing into fluent, natural, publication-grade English.

Title: "${article.title}"
Summary: "${article.summary || ''}"
Content: "${article.content ? article.content.slice(0, 3500) : ''}"
Dossier: ${JSON.stringify(article.dossier || {})}

Instructions:
1. Translate the title into engaging, journalistic English news headline style.
2. Translate the summary into a crisp, clear English executive summary.
3. Translate the full content into rich, comprehensive English paragraphs, preserving paragraph breaks strictly with double newlines (\\n\\n).
Translate only what is there. Do not add facts, quotes, figures or paragraphs that are not in the original.
4. Translate each field in the dossier into insightful English.
5. Return STRICTLY valid JSON matching this schema:
{
  "titleEn": "...",
  "summaryEn": "...",
  "contentEn": "...",
  "dossierEn": {
    "whatHappened": "...",
    "whyItHappened": "...",
    "bdImplications": "...",
    "careerBusinessImpact": "...",
    "whatHappensNext": "...",
    "indicatorsToWatch": ["...", "..."]
  }
}`;

          for (const modelName of this.candidateModels) {
            if (this.isModelPaused(modelName)) continue;
            try {
              const model = this.trackedModel(
                modelName,
                {
                  generationConfig: {
                    responseMimeType: 'application/json',
                    temperature: 0.25,
                    maxOutputTokens: 3500,
                  },
                },
                { operation: 'article-translation-en', metadata: { title: article.title.slice(0, 60) } },
              );

              const result = await model.generateContent(prompt);
              const text = result.response.text();
              const parsed = JSON.parse(text);
              if (parsed.titleEn && !isMostlyBangla(parsed.titleEn)) {
                this.logger.log(`✅ [AI Engine] Translated article to English: "${parsed.titleEn.slice(0, 40)}..."`);
                return {
                  titleEn: parsed.titleEn,
                  summaryEn: parsed.summaryEn || parsed.titleEn,
                  contentEn: parsed.contentEn || parsed.summaryEn,
                  dossierEn: parsed.dossierEn,
                };
              }
            } catch (err: any) {
              this.handleGeminiError(modelName, err, 'English article translation');
            }
          }
        }

        // Fast & resilient fallback translation if Gemini fails or quota is exhausted
        this.logger.log(`🔄 Using resilient fallback translation engine for article to English: "${article.title.slice(0, 50)}"`);
        const fallbackStartedAt = Date.now();
        const [titleEn, summaryEn, contentEn] = await Promise.all([
          this.tryFallbackTranslate(article.title, 'en'),
          article.summary ? this.tryFallbackTranslate(article.summary, 'en') : Promise.resolve(''),
          article.content ? this.tryFallbackTranslate(article.content, 'en') : Promise.resolve(''),
        ]);
        // No provider could translate the headline or summary: report "no translation"
        // (null is not cached) instead of returning the untranslated original.
        const fallbackOk = Boolean(titleEn) && summaryEn !== null;
        this.recordFallbackTranslation('article-translation-en', fallbackOk, fallbackStartedAt, article.title);
        if (!fallbackOk) return null;

        let dossierEn = undefined;
        if (article.dossier) {
          const d = article.dossier;
          const [whatHappened, whyItHappened, bdImplications, careerBusinessImpact, whatHappensNext] =
            await Promise.all([
              d.whatHappened ? this.fallbackTranslate(d.whatHappened, 'en') : Promise.resolve(undefined),
              d.whyItHappened ? this.fallbackTranslate(d.whyItHappened, 'en') : Promise.resolve(undefined),
              d.bdImplications ? this.fallbackTranslate(d.bdImplications, 'en') : Promise.resolve(undefined),
              d.careerBusinessImpact ? this.fallbackTranslate(d.careerBusinessImpact, 'en') : Promise.resolve(undefined),
              d.whatHappensNext ? this.fallbackTranslate(d.whatHappensNext, 'en') : Promise.resolve(undefined),
            ]);

          let indicatorsToWatch = undefined;
          if (d.indicatorsToWatch && d.indicatorsToWatch.length > 0) {
            indicatorsToWatch = await Promise.all(
              d.indicatorsToWatch.map((item) => this.fallbackTranslate(item, 'en')),
            );
          }

          dossierEn = {
            whatHappened,
            whyItHappened,
            bdImplications,
            careerBusinessImpact,
            whatHappensNext,
            indicatorsToWatch,
          };
        }

        return {
          titleEn: titleEn || article.title,
          summaryEn: summaryEn || titleEn || article.summary || '',
          contentEn: contentEn || summaryEn || titleEn || article.content || '',
          dossierEn,
        };
      },
      {
        ttlSeconds: 86400 * 30,
        onHit: (latencyMs) => {
          this.usage.recordRequest({
            model: 'gemini-3.1-flash-lite',
            operation: 'article-translation-en',
            callingModule: 'ai.service',
            status: 'SUCCESS',
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            responseTimeMs: latencyMs,
            cacheStatus: 'HIT',
            actualApiCalled: false,
            metadata: { title: article.title.slice(0, 60) },
          });
        },
      },
    );
  }

  /**
   * Batch translates headlines and summaries from Bengali to English.
   */
  async batchTranslateHeadlinesToEnglish(
    articles: { id: string; title: string; summary?: string | null }[],
  ): Promise<{ id: string; titleEn: string; summaryEn?: string }[]> {
    if (articles.length === 0) return [];

    if (this.isGeminiAvailable()) {
      const prompt = `You are a professional bilingual news translator.
Translate the following Bengali news headlines and summaries into crisp, fluent, publication-grade English.

Input Articles:
${JSON.stringify(articles.map((a) => ({ id: a.id, title: a.title, summary: a.summary || '' })))}

Instructions:
1. Translate each item's title into a natural English news headline.
2. Translate each item's summary into a clear English executive summary.
3. Return STRICTLY a valid JSON array matching this schema:
[
  {
    "id": "...",
    "titleEn": "...",
    "summaryEn": "..."
  }
]`;

      for (const modelName of this.candidateModels) {
        if (this.isModelPaused(modelName)) continue;
        try {
          const model = this.trackedModel(
            modelName,
            {
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.2,
                maxOutputTokens: 6000,
              },
            },
            { operation: 'batch-translate-en', metadata: { count: articles.length } },
          );
          const result = await model.generateContent(prompt);
          const text = result.response.text();
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const valid = parsed.filter(
              (p) => p && p.titleEn && !isMostlyBangla(p.titleEn),
            );
            if (valid.length > 0) {
              this.logger.log(`✅ [AI Engine] Batch translated ${valid.length} headlines to English.`);
              return valid;
            }
          }
        } catch (err: any) {
          this.handleGeminiError(modelName, err, 'batch English translation');
        }
      }
    }

    // High-speed resilient fallback batch translator
    this.logger.log(`🔄 Using fallback batch translator for ${articles.length} headlines to English`);
    const results = await Promise.all(
      articles.map(async (a) => {
        try {
          const titleEn = await this.tryFallbackTranslate(a.title, 'en');
          if (!titleEn) return null;
          const summaryEn = a.summary ? ((await this.tryFallbackTranslate(a.summary, 'en')) ?? undefined) : undefined;
          return { id: a.id, titleEn, summaryEn };
        } catch {
          return null;
        }
      }),
    );
    const valid: { id: string; titleEn: string; summaryEn?: string }[] = [];
    for (const r of results) {
      if (r && r.titleEn) valid.push(r);
    }
    return valid;
  }

  /**
   * Batch translates headlines and summaries from English to Bengali.
   */
  async batchTranslateHeadlinesToBangla(
    articles: { id: string; title: string; summary?: string | null }[],
  ): Promise<{ id: string; titleBn: string; summaryBn?: string }[]> {
    if (articles.length === 0) return [];

    if (this.isGeminiAvailable()) {
      const prompt = `You are a professional bilingual news translator.
Translate the following English news headlines and summaries into crisp, fluent, publication-grade Bengali (বাংলা).

Input Articles:
${JSON.stringify(articles.map((a) => ({ id: a.id, title: a.title, summary: a.summary || '' })))}

Instructions:
1. Translate each item's title into natural Bengali news headline style.
2. Translate each item's summary into a clear Bengali executive summary.
3. Return STRICTLY a valid JSON array matching this schema:
[
  {
    "id": "...",
    "titleBn": "...",
    "summaryBn": "..."
  }
]`;

      for (const modelName of this.candidateModels) {
        if (this.isModelPaused(modelName)) continue;
        try {
          const model = this.trackedModel(
            modelName,
            {
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.2,
                maxOutputTokens: 6000,
              },
            },
            { operation: 'batch-translate-bn', metadata: { count: articles.length } },
          );
          const result = await model.generateContent(prompt);
          const text = result.response.text();
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const valid = parsed.filter((p) => p && p.titleBn && /[\u0980-\u09FF]/.test(p.titleBn));
            if (valid.length > 0) {
              this.logger.log(`✅ [AI Engine] Batch translated ${valid.length} headlines to Bangla.`);
              return valid;
            }
          }
        } catch (err: any) {
          this.handleGeminiError(modelName, err, 'batch Bangla translation');
        }
      }
    }

    // High-speed resilient fallback batch translator
    this.logger.log(`🔄 Using fallback batch translator for ${articles.length} headlines to Bangla`);
    const results = await Promise.all(
      articles.map(async (a) => {
        try {
          const titleBn = await this.fallbackTranslate(a.title, 'bn');
          // Only accept if titleBn actually contains Bengali characters
          if (!/[\u0980-\u09FF]/.test(titleBn)) {
            return null;
          }
          const summaryBn = a.summary ? await this.fallbackTranslate(a.summary, 'bn') : undefined;
          return { id: a.id, titleBn, summaryBn };
        } catch {
          return null;
        }
      }),
    );
    const valid: { id: string; titleBn: string; summaryBn?: string }[] = [];
    for (const r of results) {
      if (r && r.titleBn) valid.push(r);
    }
    return valid;
  }

  /**
   * Generates 2 news-specific, highly contextual strategic questions and authoritative answers
   * analyzed directly from the article's story content.
   */
  async generateStrategicQuestions(
    article: {
      title: string;
      summary?: string | null;
      content?: string | null;
      sourceName?: string | null;
    },
    targetLang = 'en',
  ): Promise<{
    questions: Array<{ question: string; answer: string }>;
    suggestedInquiries: string[];
  } | null> {
    if (!this.genAI) return null;

    const cacheKey = this.cache.generateKey('strategic-questions', {
      targetLang,
      version: 'v2',
      sourceContent: {
        title: article.title,
        summary: article.summary,
        content: article.content ? article.content.slice(0, 3500) : '',
        sourceName: article.sourceName,
      },
    });

    return this.cache.getOrSet(
      cacheKey,
      async () => {
        const isBn = targetLang === 'bn';
        const langInstruction = isBn
          ? 'The questions, answers, and suggested inquiries MUST all be written completely and fluently in high-quality Bengali (বাংলা).'
          : 'The questions, answers, and suggested inquiries MUST all be written completely and fluently in crisp, high-level publication English.';

        const prompt = `You are a senior strategic intelligence analyst specialized in Bangladesh economic, national, and political affairs.
Analyze this specific news report:
Headline: "${article.title}"
Source: "${article.sourceName || 'News Media'}"
Article Content / Story: "${(article.content || article.summary || article.title).slice(0, 3500)}"

Objective:
1. Formulate exactly 2 sharp, highly contextual strategic analytical questions with answers that are DIRECTLY and SPECIFICALLY RELATED to this news report.
DO NOT use generic template questions like "What happened?", "Why it happened?", or "Why does this matter?". The questions must explicitly mention the specific key individuals, institutions, policies, matches, or events described in this article.
For each question, provide an authoritative, concise, 2-to-3 sentence analytical answer based on the facts and strategic implications.

2. Formulate 4 dynamic, highly engaging "suggestedInquiries" (quick click-to-ask questions) that a reader would naturally want to ask Radar AI about this SPECIFIC story.
Each suggested inquiry must be tightly grounded on the article's specific subjects (mentioning specific names, organizations, policies, amounts, or timelines from this article).
DO NOT use generic questions like "What are the core takeaways?".

Requirements:
- Question 1: Inquire into the core breakthrough, underlying strategic motivation, or immediate controversy of this event.
- Question 2: Inquire into the broader forward-looking impact, future tournament/policy/economic scenario, or what stakeholders should expect next.
- suggestedInquiries: Exactly 4 context-rich, specific questions about this article.
- ${langInstruction}

Strictly output a valid JSON object matching this schema:
{
  "questions": [
    {
      "question": "Specific question 1 relating directly to the news...",
      "answer": "Concise, high-signal 2-3 sentence analytical answer..."
    },
    {
      "question": "Specific forward-looking question 2 relating directly to the news...",
      "answer": "Concise, predictive 2-3 sentence analytical answer..."
    }
  ],
  "suggestedInquiries": [
    "Specific dynamic inquiry 1 relating strictly to this report...",
    "Specific dynamic inquiry 2 relating strictly to this report...",
    "Specific dynamic inquiry 3 relating strictly to this report...",
    "Specific dynamic inquiry 4 relating strictly to this report..."
  ]
}`;
        for (const modelName of this.candidateModels) {
          if (this.isModelPaused(modelName)) continue;
          try {
            const model = this.trackedModel(
              modelName,
              {
                generationConfig: {
                  responseMimeType: 'application/json',
                  temperature: 0.25,
                  maxOutputTokens: 2500,
                },
              },
              { operation: 'strategic-questions', metadata: { title: article.title.slice(0, 60) } },
            );

            const result = await model.generateContent(prompt);
            const text = result.response.text();
            const parsed = JSON.parse(text);

            if (parsed && Array.isArray(parsed.questions) && parsed.questions.length >= 2) {
              const inquiries = Array.isArray(parsed.suggestedInquiries) && parsed.suggestedInquiries.length > 0
                ? parsed.suggestedInquiries.slice(0, 4)
                : [];
              this.logger.log(`✅ [AI Engine] Generated 2 news-specific strategic questions & ${inquiries.length} dynamic inquiries via ${modelName}`);
              return {
                questions: parsed.questions.slice(0, 2),
                suggestedInquiries: inquiries,
              };
            }
          } catch (err: any) {
            this.handleGeminiError(modelName, err, 'strategic questions');
          }
        }
        return null;
      },
      {
        ttlSeconds: 86400 * 30,
        onHit: (latencyMs) => {
          this.usage.recordRequest({
            model: 'gemini-3.1-flash-lite',
            operation: 'article-translation-bn',
            callingModule: 'ai.service',
            status: 'SUCCESS',
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            responseTimeMs: latencyMs,
            cacheStatus: 'HIT',
            actualApiCalled: false,
            metadata: { title: article.title.slice(0, 60) },
          });
        },
      },
    );
  }

  /**
   * Conducts real-time grounded conversational chat with the user about this specific article.
   */
  async chatWithArticle(
    article: {
      title: string;
      summary?: string | null;
      content?: string | null;
      sourceName?: string | null;
    },
    userMessage: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
    lang = 'en',
    userId?: string | null,
    userProfession?: string | null,
  ): Promise<string> {
    if (!this.genAI) {
      return lang === 'bn'
        ? 'বর্তমানে এআই পরিষেবাটি অনুপলব্ধ রয়েছে। অনুগ্রহ করে কিছুক্ষণ পর পুনরায় চেষ্টা করুন।'
        : 'AI service is currently unavailable. Please try again shortly.';
    }

    const isBn = lang === 'bn';
    const targetLang = isBn ? 'Bengali (বাংলা)' : 'English';

    // Check shared cache for normalized questions (especially initial or common inquiries)
    // Only cache when history is empty or short (standard Q&A) to safely share general answers across users
    const isShareable = history.length <= 1 && !userProfession;
    const cacheKey = isShareable
      ? this.cache.generateKey('article-chat', {
          targetLang: lang,
          version: 'v1',
          sourceContent: {
            title: article.title,
            question: userMessage.trim().toLowerCase(),
            historySummary: history.map((h) => `${h.role}:${h.content.slice(0, 100)}`).join('|'),
          },
        })
      : null;

    const fallbackReply = isBn
      ? 'দুঃখিত, এআই এই মুহূর্তে উত্তর দিতে পারছে না। অনুগ্রহ করে আবার চেষ্টা করুন।'
      : 'Sorry, unable to generate a response at this moment. Please try again.';

    // Returns null on failure so the cache never stores the "sorry" message as an answer.
    const executeChat = async (): Promise<string | null> => {
      const professionContext = userProfession
        ? `\nReader Profile Context: The reader is a "${userProfession}". When they inquire about operational impact, career takeaways, or future outlook, tailor your strategic analysis to how this development specifically affects their professional domain, regulatory environment, and industry peers.`
        : '';

      const prompt = `You are "Radar AI" (রাডার এআই), an elite strategic intelligence analyst and conversational assistant for the Bangladesh Intelligence Radar platform.
The user is reading this specific news dispatch and is asking you questions about it:
Headline: "${article.title}"
Source: "${article.sourceName || 'Verified Source'}"
Full Report / Background:
${(article.content || article.summary || article.title).slice(0, 4500)}${professionContext}

Previous conversation history:
${history.slice(-6).map((m) => `${m.role === 'user' ? 'User' : 'Radar AI'}: ${m.content}`).join('\n')}

User's Latest Question:
"${userMessage}"

Guidelines:
1. Answer the question directly, accurately, and insightfully based on the facts and context of the news report.
2. If the user asks about future scenarios, economic effects, or career/business takeaways, provide grounded strategic intelligence tailored to their field.
3. Keep the tone professional, objective, analytical, and engaging. Keep responses concise (1 to 3 well-crafted paragraphs or formatted bullet points).
4. Strictly answer in ${targetLang}.
5. Do NOT mention Google, Gemini, OpenAI, or other model names. Identify yourself solely as Radar AI if asked.
6. Strictly DO NOT include any greetings, pleasantries, or salutations in your reply (never start with "Hello", "Hi", "Greetings", "আসসালামু আলাইকুম", "নমস্কার", "ধন্যবাদ", "Thank you", etc.). Dive directly into the substantive analysis.`;
      for (const modelName of this.candidateModels) {
        if (this.isModelPaused(modelName)) continue;
        try {
          const model = this.trackedModel(
            modelName,
            {
              generationConfig: {
                temperature: 0.35,
                maxOutputTokens: 2048,
              },
            },
            { operation: 'article-chat', userId: userId || null, metadata: { title: article.title.slice(0, 60), question: userMessage.slice(0, 60) } },
          );

          const result = await model.generateContent(prompt);
          const text = result.response.text();
          if (text && text.trim().length > 0) {
            let cleaned = text.trim();
            cleaned = cleaned.replace(/^(?:(?:hello|hi|greetings|dear user|welcome)[!.,:\s]*|(?:আসসালামু\s*আলাইকুম|নমস্কার|হ্যালো|স্বাগতম|ধন্যবাদ)[!.,:\s]*)+/i, '');

            return cleaned.trim();
          }
        } catch (err: any) {
          this.handleGeminiError(modelName, err, 'chat');
        }
      }

      return null;
    };

    if (cacheKey) {
      const cached = await this.cache.getOrSet(
        cacheKey,
        executeChat,
        {
          ttlSeconds: 86400 * 7,
          onHit: (latencyMs) => {
            this.usage.recordRequest({
              model: 'gemini-3.1-flash-lite',
              operation: 'article-chat',
              callingModule: 'ai.service',
              userId: userId || null,
              status: 'SUCCESS',
              inputTokens: 0,
              outputTokens: 0,
              totalTokens: 0,
              responseTimeMs: latencyMs,
              cacheStatus: 'HIT',
              actualApiCalled: false,
              metadata: { title: article.title.slice(0, 60), question: userMessage.slice(0, 60) },
            });
          },
        },
      );
      return cached ?? fallbackReply;
    }

    return (await executeChat()) ?? fallbackReply;
  }
}

