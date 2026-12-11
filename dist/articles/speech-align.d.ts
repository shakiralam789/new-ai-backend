export type WordSpan = [number, number];
export interface SegmentTiming {
    duration: number;
    sentences: {
        start: number;
        end: number;
        words: WordSpan[];
    }[];
}
export declare const ALIGN_TUNING: {
    durationWeight: number;
    silenceLevel: number;
    levelPower: number;
    onsetWeight: number;
};
export declare function wordWeight(word: string): number;
export declare function alignSpeech(wav: Buffer, sentences: string[][]): SegmentTiming;
