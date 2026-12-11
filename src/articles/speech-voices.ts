/**
 * Gemini prebuilt voices offered to readers. Keep in sync with
 * frontend/src/lib/speech-voices.ts (labels live there).
 */
export const SPEECH_VOICES = ['Kore', 'Aoede', 'Leda', 'Charon', 'Puck', 'Orus'] as const;
export type SpeechVoice = (typeof SPEECH_VOICES)[number];

export const SPEECH_MODES = ['summary', 'full'] as const;
export type SpeechMode = (typeof SPEECH_MODES)[number];
