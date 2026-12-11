/** WAV helpers for the raw 16-bit PCM that Gemini TTS returns (e.g. "audio/L16;rate=24000"). */

/** A 44-byte WAV header. Without `dataLength` the length is left open, for live streaming. */
export function wavHeader(mimeType: string, dataLength?: number): Buffer {
  const sampleRate = Number(/rate=(\d+)/i.exec(mimeType)?.[1] ?? 24000);
  const channels = Number(/channels=(\d+)/i.exec(mimeType)?.[1] ?? 1);
  const bitsPerSample = 16;
  const blockAlign = (channels * bitsPerSample) / 8;
  // Players read an open-ended stream until it ends; this is the largest valid length.
  const length = dataLength ?? 0xffffffff - 36;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * blockAlign, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(length, 40);
  return header;
}

/** Wraps raw PCM in a WAV header (WAV input is returned unchanged). */
export function toWav(data: Buffer, mimeType: string): Buffer {
  if (/wav/i.test(mimeType) || data.subarray(0, 4).toString('ascii') === 'RIFF') return data;
  return Buffer.concat([wavHeader(mimeType, data.length), data]);
}
