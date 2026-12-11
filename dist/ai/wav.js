export function wavHeader(mimeType, dataLength) {
    const sampleRate = Number(/rate=(\d+)/i.exec(mimeType)?.[1] ?? 24000);
    const channels = Number(/channels=(\d+)/i.exec(mimeType)?.[1] ?? 1);
    const bitsPerSample = 16;
    const blockAlign = (channels * bitsPerSample) / 8;
    const length = dataLength ?? 0xffffffff - 36;
    const header = Buffer.alloc(44);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(36 + length, 4);
    header.write('WAVE', 8, 'ascii');
    header.write('fmt ', 12, 'ascii');
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(sampleRate * blockAlign, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36, 'ascii');
    header.writeUInt32LE(length, 40);
    return header;
}
export function toWav(data, mimeType) {
    if (/wav/i.test(mimeType) || data.subarray(0, 4).toString('ascii') === 'RIFF')
        return data;
    return Buffer.concat([wavHeader(mimeType, data.length), data]);
}
//# sourceMappingURL=wav.js.map