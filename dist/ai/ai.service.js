var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var AiService_1;
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { AiCacheService } from '../ai-cache/ai-cache.service.js';
import { AiUsageService } from './ai-usage.service.js';
let AiService = AiService_1 = class AiService {
    config;
    cache;
    usage;
    logger = new Logger(AiService_1.name);
    genAI = null;
    candidateModels = [
        'gemini-3.1-flash-lite',
        'gemini-flash-latest',
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
        'gemini-3.5-flash',
    ];
    geminiQuotaExhaustedUntil = 0;
    handleGeminiError(modelName, err, operation) {
        const msg = String(err?.message || err);
        if (msg.includes('429') ||
            msg.includes('quota') ||
            msg.includes('ResourceExhausted') ||
            msg.includes('limit exceeded')) {
            this.geminiQuotaExhaustedUntil = Date.now() + 15 * 60 * 1000;
            this.logger.warn(`⚠️ [AI Quota Exceeded] ${modelName} during ${operation}. Circuit breaker engaged for 15 mins. Switching immediately to fallback engine.`);
        }
        else {
            this.logger.warn(`AI model ${modelName} error during ${operation}: ${msg}. Trying next...`);
        }
    }
    isGeminiAvailable() {
        return Boolean(this.genAI) && Date.now() > this.geminiQuotaExhaustedUntil;
    }
    constructor(config, cache, usage) {
        this.config = config;
        this.cache = cache;
        this.usage = usage;
        this.initGemini();
    }
    initGemini() {
        const apiKey = this.config.get('GEMINI_API_KEY');
        if (apiKey && apiKey.trim().length > 0) {
            try {
                this.genAI = new GoogleGenerativeAI(apiKey.trim());
                this.logger.log(`🤖 Google Gemini AI client initialized successfully.`);
            }
            catch (err) {
                this.logger.error(`Failed to initialize Google Gemini client: ${err.message}`);
            }
        }
        else {
            this.logger.warn(`⚠️ GEMINI_API_KEY is not set. Intelligent analysis will use heuristic rules fallback. Add GEMINI_API_KEY to backend/.env to activate real AI.`);
        }
    }
    isAvailable() {
        return !!this.genAI;
    }
    async generateIntelligence(title, summary, sourceName) {
        if (!this.genAI)
            return null;
        const cacheKey = this.cache.generateKey('intelligence-dossier', {
            version: 'v2',
            sourceContent: { title, summary, sourceName },
        });
        return this.cache.getOrSet(cacheKey, async () => {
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
            const promptLength = prompt.length;
            for (const modelName of this.candidateModels) {
                try {
                    const model = this.genAI.getGenerativeModel({
                        model: modelName,
                        generationConfig: {
                            responseMimeType: 'application/json',
                            temperature: 0.2,
                            maxOutputTokens: 2048,
                        },
                    });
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
                        ? parsed.topics.filter((t) => allowedTopics.includes(t))
                        : [];
                    this.logger.log(`✅ [AI Engine] Successfully generated strategic dossier via ${modelName} for "${title.slice(0, 45)}..."`);
                    return {
                        whatHappened: parsed.whatHappened || summary,
                        whyItHappened: parsed.whyItHappened || 'Market adjustment and regulatory governance.',
                        bdImplications: parsed.bdImplications || 'Affects national economic momentum and public administrative clarity.',
                        careerBusinessImpact: parsed.careerBusinessImpact || 'Market participants should assess operating cost impacts.',
                        whatHappensNext: parsed.whatHappensNext || 'Further administrative guidance expected within the coming quarter.',
                        indicatorsToWatch: Array.isArray(parsed.indicatorsToWatch) && parsed.indicatorsToWatch.length > 0
                            ? parsed.indicatorsToWatch
                            : ['Bangladesh Bank bulletins', 'Market prices'],
                        topics: validTopics.length > 0 ? validTopics : undefined,
                        confidenceLevel: 'high',
                        sentiment: parsed.sentiment || 'NEUTRAL',
                        modelVersion: modelName,
                    };
                }
                catch (err) {
                    this.logger.warn(`AI model ${modelName} error: ${err.message}. Trying next candidate...`);
                }
            }
            return null;
        }, {
            ttlSeconds: 86400 * 30,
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
            onMiss: (aiDurationMs, res) => {
                const inputTokens = Math.ceil(850 / 4);
                const outputTokens = Math.ceil(600 / 4);
                this.usage.recordRequest({
                    model: res?.modelVersion || 'gemini-3.1-flash-lite',
                    operation: 'intelligence-dossier',
                    callingModule: 'ai.service',
                    status: 'SUCCESS',
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens,
                    responseTimeMs: aiDurationMs,
                    cacheStatus: 'MISS',
                    actualApiCalled: true,
                    metadata: { title: title.slice(0, 60) },
                });
            },
        });
    }
    async expandFullArticle(title, summary, sourceName, language = 'en') {
        if (!this.genAI)
            return null;
        const isBangla = language === 'bn' || /[\u0980-\u09FF]/.test(title);
        const targetLang = isBangla ? 'Bengali (বাংলা)' : 'English';
        const cacheKey = this.cache.generateKey('article-expansion', {
            targetLang: isBangla ? 'bn' : 'en',
            version: 'v2',
            sourceContent: { title, summary, sourceName },
        });
        return this.cache.getOrSet(cacheKey, async () => {
            const prompt = `You are a professional senior news journalist reporting for an authoritative media outlet.
We received an incoming news dispatch that currently has only a brief headline and summary teaser:
Headline: "${title}"
Source: "${sourceName}"
Lead / Teaser: "${summary}"

Objective:
Write the complete, comprehensive, multi-paragraph journalistic news article in ${targetLang}.

Requirements:
1. Provide a full journalistic story composed of 4 to 6 detailed paragraphs:
   - Paragraph 1: Lead paragraph detailing who, what, when, where, and the primary breakthrough or event.
   - Paragraph 2: Comprehensive breakdown of the performance, scores, statistics, key moments, or factual specifics.
   - Paragraph 3: Historical or institutional context, past records, tournament context, or background precedents.
   - Paragraph 4: Key reactions, quotes/perspectives of witnesses, coaches, participants, or sector analysts.
   - Paragraph 5: Future trajectory, upcoming schedule, or broader significance for the sport/industry.
2. The entire article MUST be written completely and fluently in ${targetLang}.
3. Separate each paragraph strictly with two newlines (\\n\\n).
4. Do NOT use markdown symbols, bold text, bullet points, asterisks, or headings (no #, no **). Write solely pure, well-crafted journalistic news prose.`;
            const promptLength = prompt.length;
            for (const modelName of this.candidateModels) {
                try {
                    const model = this.genAI.getGenerativeModel({
                        model: modelName,
                        generationConfig: {
                            temperature: 0.35,
                            maxOutputTokens: 2500,
                        },
                    });
                    const result = await model.generateContent(prompt);
                    const text = result.response.text();
                    if (text && text.trim().length > 250) {
                        this.logger.log(`✅ [AI Engine] Successfully generated full news article body (${text.length} chars) using ${modelName} for "${title.slice(0, 45)}..."`);
                        return text.trim();
                    }
                }
                catch (err) {
                    this.logger.warn(`AI model ${modelName} error during article expansion: ${err.message}. Trying next candidate...`);
                }
            }
            return null;
        }, {
            ttlSeconds: 86400 * 30,
            onHit: (latencyMs) => {
                this.usage.recordRequest({
                    model: 'gemini-3.1-flash-lite',
                    operation: 'article-expansion',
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
            onMiss: (aiDurationMs, res) => {
                const inputTokens = Math.ceil(prompt.length / 4);
                const outputTokens = Math.ceil(((res?.length || 1000)) / 4);
                this.usage.recordRequest({
                    model: 'gemini-3.1-flash-lite',
                    operation: 'article-expansion',
                    callingModule: 'ai.service',
                    status: 'SUCCESS',
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens,
                    responseTimeMs: aiDurationMs,
                    cacheStatus: 'MISS',
                    actualApiCalled: true,
                    metadata: { title: title.slice(0, 60) },
                });
            },
        });
    }
    async fallbackTranslate(text, targetLang = 'bn') {
        if (!text || !text.trim())
            return '';
        const isTargetBn = targetLang === 'bn';
        if (isTargetBn && /[\u0980-\u09FF]/.test(text) && !/[a-zA-Z]{5,}/.test(text)) {
            return text;
        }
        if (!isTargetBn && !/[\u0980-\u09FF]/.test(text)) {
            return text;
        }
        const chunks = [];
        const maxChunk = 1000;
        let remaining = text;
        while (remaining.length > 0) {
            if (remaining.length <= maxChunk) {
                chunks.push(remaining);
                break;
            }
            let idx = remaining.lastIndexOf('\n\n', maxChunk);
            if (idx === -1 || idx < 200)
                idx = remaining.lastIndexOf('\n', maxChunk);
            if (idx === -1 || idx < 200)
                idx = remaining.lastIndexOf('. ', maxChunk);
            if (idx === -1 || idx < 200)
                idx = maxChunk;
            chunks.push(remaining.slice(0, idx));
            remaining = remaining.slice(idx).trimStart();
        }
        const translateChunk = async (chunk) => {
            try {
                const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(chunk)}`;
                const res = await fetch(url, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                        Accept: '*/*',
                    },
                });
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data) && Array.isArray(data[0])) {
                        const translated = data[0]
                            .map((s) => (Array.isArray(s) && typeof s[0] === 'string' ? s[0] : ''))
                            .join('');
                        if (translated && (isTargetBn ? /[\u0980-\u09FF]/.test(translated) : true)) {
                            return translated;
                        }
                    }
                }
            }
            catch { }
            try {
                const dictUrl = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${targetLang}&q=${encodeURIComponent(chunk)}`;
                const res = await fetch(dictUrl, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    },
                });
                if (res.ok) {
                    const data = await res.json();
                    const translated = Array.isArray(data) ? data.join('') : typeof data === 'string' ? data : '';
                    if (translated && (isTargetBn ? /[\u0980-\u09FF]/.test(translated) : true)) {
                        return translated;
                    }
                }
            }
            catch { }
            try {
                const langPair = isTargetBn ? 'en|bn' : 'bn|en';
                const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk.slice(0, 500))}&langpair=${langPair}`;
                const res = await fetch(mmUrl);
                if (res.ok) {
                    const data = await res.json();
                    const translated = data?.responseData?.translatedText;
                    if (translated && (isTargetBn ? /[\u0980-\u09FF]/.test(translated) : true)) {
                        return translated;
                    }
                }
            }
            catch { }
            return chunk;
        };
        const translatedParts = await Promise.all(chunks.map(translateChunk));
        return translatedParts.join('\n\n').trim();
    }
    async translateArticleToBangla(article) {
        const cacheKey = this.cache.generateKey('article-translation-bn', {
            targetLang: 'bn',
            version: 'v3',
            sourceContent: {
                title: article.title,
                summary: article.summary,
                content: article.content ? article.content.slice(0, 3500) : '',
                dossier: article.dossier,
            },
        });
        return this.cache.getOrSet(cacheKey, async () => {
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
CRITICAL FOR CONTENT: If the original content is brief, truncated, or fewer than 3 paragraphs, EXPAND it into a complete, professional, 4 to 5 paragraph journalistic news dispatch in fluent Bengali based on the facts in the title, summary, and context. The report must contain full chronological details, key figures or statements, factual background, and strategic context. Do NOT leave it as a short 1-2 sentence scrap.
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
                        if (!this.isGeminiAvailable())
                            break;
                        try {
                            const model = this.genAI.getGenerativeModel({
                                model: modelName,
                                generationConfig: {
                                    responseMimeType: 'application/json',
                                    temperature: 0.25,
                                    maxOutputTokens: 3500,
                                },
                            });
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
                        }
                        catch (err) {
                            this.handleGeminiError(modelName, err, 'article translation to Bangla');
                        }
                    }
                }
            }
            this.logger.log(`🔄 Using resilient fallback translation engine for article to Bangla: "${article.title.slice(0, 50)}"`);
            const [titleBn, summaryBn, contentBn] = await Promise.all([
                this.fallbackTranslate(article.title, 'bn'),
                article.summary ? this.fallbackTranslate(article.summary, 'bn') : Promise.resolve(''),
                article.content ? this.fallbackTranslate(article.content, 'bn') : Promise.resolve(''),
            ]);
            let dossierBn = undefined;
            if (article.dossier) {
                const d = article.dossier;
                const [whatHappened, whyItHappened, bdImplications, careerBusinessImpact, whatHappensNext] = await Promise.all([
                    d.whatHappened ? this.fallbackTranslate(d.whatHappened, 'bn') : Promise.resolve(undefined),
                    d.whyItHappened ? this.fallbackTranslate(d.whyItHappened, 'bn') : Promise.resolve(undefined),
                    d.bdImplications ? this.fallbackTranslate(d.bdImplications, 'bn') : Promise.resolve(undefined),
                    d.careerBusinessImpact ? this.fallbackTranslate(d.careerBusinessImpact, 'bn') : Promise.resolve(undefined),
                    d.whatHappensNext ? this.fallbackTranslate(d.whatHappensNext, 'bn') : Promise.resolve(undefined),
                ]);
                let indicatorsToWatch = undefined;
                if (d.indicatorsToWatch && d.indicatorsToWatch.length > 0) {
                    indicatorsToWatch = await Promise.all(d.indicatorsToWatch.map((item) => this.fallbackTranslate(item, 'bn')));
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
        }, {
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
            onMiss: (aiDurationMs, res) => {
                const inputTokens = Math.ceil(article.title.length / 4);
                const outputTokens = Math.ceil(650 / 4);
                this.usage.recordRequest({
                    model: 'gemini-3.1-flash-lite',
                    operation: 'article-translation-bn',
                    callingModule: 'ai.service',
                    status: 'SUCCESS',
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens,
                    responseTimeMs: aiDurationMs,
                    cacheStatus: 'MISS',
                    actualApiCalled: true,
                    metadata: { title: article.title.slice(0, 60) },
                });
            },
        });
    }
    async translateArticleToEnglish(article) {
        const cacheKey = this.cache.generateKey('article-translation-en', {
            targetLang: 'en',
            version: 'v3',
            sourceContent: {
                title: article.title,
                summary: article.summary,
                content: article.content ? article.content.slice(0, 3500) : '',
                dossier: article.dossier,
            },
        });
        return this.cache.getOrSet(cacheKey, async () => {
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
CRITICAL FOR CONTENT: If the original content is brief or truncated, EXPAND it into a complete, professional, 4 to 5 paragraph journalistic news dispatch in fluent English based on the facts in the title, summary, and context. The report must contain full chronological details, key figures or statements, factual background, and strategic context. Do NOT leave it as a short 1-2 sentence scrap.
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
                    if (!this.isGeminiAvailable())
                        break;
                    try {
                        const model = this.genAI.getGenerativeModel({
                            model: modelName,
                            generationConfig: {
                                responseMimeType: 'application/json',
                                temperature: 0.25,
                                maxOutputTokens: 3500,
                            },
                        });
                        const result = await model.generateContent(prompt);
                        const text = result.response.text();
                        const parsed = JSON.parse(text);
                        if (parsed.titleEn && (!/[\u0980-\u09FF]/.test(parsed.titleEn) || parsed.titleEn.length > 5)) {
                            this.logger.log(`✅ [AI Engine] Translated article to English: "${parsed.titleEn.slice(0, 40)}..."`);
                            return {
                                titleEn: parsed.titleEn,
                                summaryEn: parsed.summaryEn || parsed.titleEn,
                                contentEn: parsed.contentEn || parsed.summaryEn,
                                dossierEn: parsed.dossierEn,
                            };
                        }
                    }
                    catch (err) {
                        this.handleGeminiError(modelName, err, 'English article translation');
                    }
                }
            }
            this.logger.log(`🔄 Using resilient fallback translation engine for article to English: "${article.title.slice(0, 50)}"`);
            const [titleEn, summaryEn, contentEn] = await Promise.all([
                this.fallbackTranslate(article.title, 'en'),
                article.summary ? this.fallbackTranslate(article.summary, 'en') : Promise.resolve(''),
                article.content ? this.fallbackTranslate(article.content, 'en') : Promise.resolve(''),
            ]);
            let dossierEn = undefined;
            if (article.dossier) {
                const d = article.dossier;
                const [whatHappened, whyItHappened, bdImplications, careerBusinessImpact, whatHappensNext] = await Promise.all([
                    d.whatHappened ? this.fallbackTranslate(d.whatHappened, 'en') : Promise.resolve(undefined),
                    d.whyItHappened ? this.fallbackTranslate(d.whyItHappened, 'en') : Promise.resolve(undefined),
                    d.bdImplications ? this.fallbackTranslate(d.bdImplications, 'en') : Promise.resolve(undefined),
                    d.careerBusinessImpact ? this.fallbackTranslate(d.careerBusinessImpact, 'en') : Promise.resolve(undefined),
                    d.whatHappensNext ? this.fallbackTranslate(d.whatHappensNext, 'en') : Promise.resolve(undefined),
                ]);
                let indicatorsToWatch = undefined;
                if (d.indicatorsToWatch && d.indicatorsToWatch.length > 0) {
                    indicatorsToWatch = await Promise.all(d.indicatorsToWatch.map((item) => this.fallbackTranslate(item, 'en')));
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
        }, {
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
            onMiss: (aiDurationMs, res) => {
                const inputTokens = Math.ceil(article.title.length / 4);
                const outputTokens = Math.ceil(650 / 4);
                this.usage.recordRequest({
                    model: 'gemini-3.1-flash-lite',
                    operation: 'article-translation-en',
                    callingModule: 'ai.service',
                    status: 'SUCCESS',
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens,
                    responseTimeMs: aiDurationMs,
                    cacheStatus: 'MISS',
                    actualApiCalled: true,
                    metadata: { title: article.title.slice(0, 60) },
                });
            },
        });
    }
    async batchTranslateHeadlinesToEnglish(articles) {
        if (articles.length === 0)
            return [];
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
                if (!this.isGeminiAvailable())
                    break;
                try {
                    const model = this.genAI.getGenerativeModel({
                        model: modelName,
                        generationConfig: {
                            responseMimeType: 'application/json',
                            temperature: 0.2,
                            maxOutputTokens: 6000,
                        },
                    });
                    const startMs = Date.now();
                    const result = await model.generateContent(prompt);
                    const text = result.response.text();
                    const parsed = JSON.parse(text);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        const valid = parsed.filter((p) => p && p.titleEn && (!/[\u0980-\u09FF]/.test(p.titleEn) || p.titleEn.length > 5));
                        if (valid.length > 0) {
                            const latency = Date.now() - startMs;
                            const inputTokens = Math.ceil(prompt.length / 4);
                            const outputTokens = Math.ceil(text.length / 4);
                            this.usage.recordRequest({
                                model: modelName,
                                operation: 'batch-translate-en',
                                callingModule: 'ai.service',
                                status: 'SUCCESS',
                                inputTokens,
                                outputTokens,
                                totalTokens: inputTokens + outputTokens,
                                responseTimeMs: latency,
                                cacheStatus: 'MISS',
                                actualApiCalled: true,
                                metadata: { count: valid.length },
                            });
                            this.logger.log(`✅ [AI Engine] Batch translated ${valid.length} headlines to English.`);
                            return valid;
                        }
                    }
                }
                catch (err) {
                    this.handleGeminiError(modelName, err, 'batch English translation');
                }
            }
        }
        this.logger.log(`🔄 Using fallback batch translator for ${articles.length} headlines to English`);
        const results = await Promise.all(articles.map(async (a) => {
            try {
                const titleEn = await this.fallbackTranslate(a.title, 'en');
                const summaryEn = a.summary ? await this.fallbackTranslate(a.summary, 'en') : undefined;
                return { id: a.id, titleEn, summaryEn };
            }
            catch {
                return null;
            }
        }));
        const valid = [];
        for (const r of results) {
            if (r && r.titleEn)
                valid.push(r);
        }
        return valid;
    }
    async batchTranslateHeadlinesToBangla(articles) {
        if (articles.length === 0)
            return [];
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
                if (!this.isGeminiAvailable())
                    break;
                try {
                    const model = this.genAI.getGenerativeModel({
                        model: modelName,
                        generationConfig: {
                            responseMimeType: 'application/json',
                            temperature: 0.2,
                            maxOutputTokens: 6000,
                        },
                    });
                    const startMs = Date.now();
                    const result = await model.generateContent(prompt);
                    const text = result.response.text();
                    const parsed = JSON.parse(text);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        const valid = parsed.filter((p) => p && p.titleBn && /[\u0980-\u09FF]/.test(p.titleBn));
                        if (valid.length > 0) {
                            const latency = Date.now() - startMs;
                            const inputTokens = Math.ceil(prompt.length / 4);
                            const outputTokens = Math.ceil(text.length / 4);
                            this.usage.recordRequest({
                                model: modelName,
                                operation: 'batch-translate-bn',
                                callingModule: 'ai.service',
                                status: 'SUCCESS',
                                inputTokens,
                                outputTokens,
                                totalTokens: inputTokens + outputTokens,
                                responseTimeMs: latency,
                                cacheStatus: 'MISS',
                                actualApiCalled: true,
                                metadata: { count: valid.length },
                            });
                            this.logger.log(`✅ [AI Engine] Batch translated ${valid.length} headlines to Bangla.`);
                            return valid;
                        }
                    }
                }
                catch (err) {
                    this.handleGeminiError(modelName, err, 'batch Bangla translation');
                }
            }
        }
        this.logger.log(`🔄 Using fallback batch translator for ${articles.length} headlines to Bangla`);
        const results = await Promise.all(articles.map(async (a) => {
            try {
                const titleBn = await this.fallbackTranslate(a.title, 'bn');
                if (!/[\u0980-\u09FF]/.test(titleBn)) {
                    return null;
                }
                const summaryBn = a.summary ? await this.fallbackTranslate(a.summary, 'bn') : undefined;
                return { id: a.id, titleBn, summaryBn };
            }
            catch {
                return null;
            }
        }));
        const valid = [];
        for (const r of results) {
            if (r && r.titleBn)
                valid.push(r);
        }
        return valid;
    }
    async generateStrategicQuestions(article, targetLang = 'en') {
        if (!this.genAI)
            return null;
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
        return this.cache.getOrSet(cacheKey, async () => {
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
            const promptLength = prompt.length;
            for (const modelName of this.candidateModels) {
                try {
                    const model = this.genAI.getGenerativeModel({
                        model: modelName,
                        generationConfig: {
                            responseMimeType: 'application/json',
                            temperature: 0.25,
                            maxOutputTokens: 2500,
                        },
                    });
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
                }
                catch (err) {
                    this.logger.warn(`AI model ${modelName} error generating strategic questions: ${err.message}. Trying next...`);
                }
            }
            return null;
        }, {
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
            onMiss: (aiDurationMs, res) => {
                const inputTokens = Math.ceil(prompt.length / 4);
                const outputTokens = Math.ceil(650 / 4);
                this.usage.recordRequest({
                    model: 'gemini-3.1-flash-lite',
                    operation: 'article-translation-bn',
                    callingModule: 'ai.service',
                    status: 'SUCCESS',
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens,
                    responseTimeMs: aiDurationMs,
                    cacheStatus: 'MISS',
                    actualApiCalled: true,
                    metadata: { title: article.title.slice(0, 60) },
                });
            },
        });
    }
    async chatWithArticle(article, userMessage, history = [], lang = 'en', userId, userProfession) {
        if (!this.genAI) {
            return lang === 'bn'
                ? 'বর্তমানে এআই পরিষেবাটি অনুপলব্ধ রয়েছে। অনুগ্রহ করে কিছুক্ষণ পর পুনরায় চেষ্টা করুন।'
                : 'AI service is currently unavailable. Please try again shortly.';
        }
        const isBn = lang === 'bn';
        const targetLang = isBn ? 'Bengali (বাংলা)' : 'English';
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
        const executeChat = async () => {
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
            const startTime = Date.now();
            for (const modelName of this.candidateModels) {
                try {
                    const model = this.genAI.getGenerativeModel({
                        model: modelName,
                        generationConfig: {
                            temperature: 0.35,
                            maxOutputTokens: 2048,
                        },
                    });
                    const result = await model.generateContent(prompt);
                    const text = result.response.text();
                    if (text && text.trim().length > 0) {
                        let cleaned = text.trim();
                        cleaned = cleaned.replace(/^(?:(?:hello|hi|greetings|dear user|welcome)[!.,:\s]*|(?:আসসালামু\s*আলাইকুম|নমস্কার|হ্যালো|স্বাগতম|ধন্যবাদ)[!.,:\s]*)+/i, '');
                        const latency = Date.now() - startTime;
                        const inputTokens = Math.ceil(prompt.length / 4);
                        const outputTokens = Math.ceil(cleaned.length / 4);
                        this.usage.recordRequest({
                            model: modelName,
                            operation: 'article-chat',
                            callingModule: 'ai.service',
                            userId: userId || null,
                            status: 'SUCCESS',
                            inputTokens,
                            outputTokens,
                            totalTokens: inputTokens + outputTokens,
                            responseTimeMs: latency,
                            cacheStatus: 'MISS',
                            actualApiCalled: true,
                            metadata: { title: article.title.slice(0, 60), question: userMessage.slice(0, 60) },
                        });
                        return cleaned.trim();
                    }
                }
                catch (err) {
                    this.logger.warn(`AI model ${modelName} error during chat: ${err.message}. Trying next...`);
                }
            }
            return isBn
                ? 'দুঃখিত, এআই এই মুহূর্তে উত্তর দিতে পারছে না। অনুগ্রহ করে আবার চেষ্টা করুন।'
                : 'Sorry, unable to generate a response at this moment. Please try again.';
        };
        if (cacheKey) {
            const cached = await this.cache.getOrSet(cacheKey, executeChat, {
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
            });
            return cached || (await executeChat());
        }
        return executeChat();
    }
};
AiService = AiService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [ConfigService,
        AiCacheService,
        AiUsageService])
], AiService);
export { AiService };
//# sourceMappingURL=ai.service.js.map