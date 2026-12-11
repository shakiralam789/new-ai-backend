import { type SpeechMode, type SpeechVoice } from '../speech-voices.js';
export declare class TranslateArticleDto {
    targetLang?: 'bn' | 'en';
}
export declare class ArticleFeedbackDto {
    type: string;
}
export declare class RecordReadDto {
    durationSecs?: number;
}
export declare class ChatHistoryItemDto {
    role: 'user' | 'assistant';
    content: string;
}
export declare class ChatWithArticleDto {
    message: string;
    history?: ChatHistoryItemDto[];
    lang?: 'bn' | 'en';
}
export declare class ArticleSpeechPlanQueryDto {
    lang: 'bn' | 'en';
    mode?: SpeechMode;
}
export declare class ArticleSpeechQueryDto {
    voice: SpeechVoice;
    v?: string;
    t?: string;
    lang: 'bn' | 'en';
    mode?: SpeechMode;
}
