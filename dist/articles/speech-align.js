const FRAME_SEC = 0.01;
export const ALIGN_TUNING = { durationWeight: 3, silenceLevel: 0.2, levelPower: 3, onsetWeight: 0.3 };
const MIN_PAUSE_FRAMES = 7;
export function wordWeight(word) {
    const banglaSyllables = word.match(/[অ-ঔ]|[ক-হৎড়-য়](?!্)/g)?.length ?? 0;
    const latinSyllables = word.match(/[aeiouy]+/gi)?.length ?? 0;
    const digits = word.match(/[0-9০-৯]/g)?.length ?? 0;
    const units = banglaSyllables + latinSyllables + digits * 1.4;
    if (units === 0)
        return /[\p{L}\p{N}]/u.test(word) ? 1 : 0.2;
    return units + 0.4;
}
function readWav(wav) {
    const channels = wav.readUInt16LE(22);
    const sampleRate = wav.readUInt32LE(24);
    let offset = 12;
    while (offset + 8 <= wav.length) {
        const id = wav.toString('ascii', offset, offset + 4);
        const size = wav.readUInt32LE(offset + 4);
        if (id === 'data') {
            const start = offset + 8;
            const end = Math.min(start + size, wav.length);
            const copy = Buffer.from(wav.subarray(start, end - ((end - start) % 2)));
            return { samples: new Int16Array(copy.buffer, copy.byteOffset, copy.length / 2), sampleRate, channels };
        }
        offset += 8 + size + (size % 2);
    }
    throw new Error('WAV has no data chunk');
}
function frameEnergy(samples, sampleRate, channels) {
    const hop = Math.round(sampleRate * FRAME_SEC) * channels;
    const count = Math.floor(samples.length / hop);
    const raw = new Float64Array(count);
    for (let f = 0; f < count; f++) {
        let sum = 0;
        for (let i = f * hop; i < (f + 1) * hop; i++)
            sum += (samples[i] / 32768) ** 2;
        raw[f] = 10 * Math.log10(sum / hop + 1e-10);
    }
    const smooth = new Float64Array(count);
    for (let f = 0; f < count; f++) {
        const a = raw[Math.max(0, f - 1)];
        const b = raw[f];
        const c = raw[Math.min(count - 1, f + 1)];
        smooth[f] = (a + 2 * b + c) / 4;
    }
    return smooth;
}
function percentile(values, p) {
    const sorted = Array.from(values).sort((x, y) => x - y);
    return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)))];
}
export function alignSpeech(wav, sentences) {
    const { samples, sampleRate, channels } = readWav(wav);
    const energy = frameEnergy(samples, sampleRate, channels);
    const frames = energy.length;
    const duration = samples.length / channels / sampleRate;
    const round = (frame) => Math.round(frame * FRAME_SEC * 1000) / 1000;
    if (frames < 3 || sentences.length === 0) {
        return { duration, sentences: sentences.map((words) => ({ start: 0, end: duration, words: words.map(() => [0, duration]) })) };
    }
    const floor = percentile(energy, 5);
    const peak = percentile(energy, 95);
    const range = Math.max(peak - floor, 1);
    const level = (f) => Math.min(1, Math.max(0, (energy[f] - floor) / range));
    const silent = (f) => level(f) < ALIGN_TUNING.silenceLevel;
    let first = 0;
    while (first < frames - 1 && silent(first))
        first++;
    let last = frames - 1;
    while (last > first && silent(last))
        last--;
    const pauses = [];
    for (let f = first; f <= last; f++) {
        if (!silent(f))
            continue;
        let end = f;
        while (end + 1 <= last && silent(end + 1))
            end++;
        if (end - f + 1 >= MIN_PAUSE_FRAMES)
            pauses.push({ start: f, end });
        f = end;
    }
    const sentenceWeights = sentences.map((words) => words.reduce((n, w) => n + wordWeight(w), 0) + 1.5);
    const totalWeight = sentenceWeights.reduce((a, b) => a + b, 0);
    const speechFrames = last - first;
    const expected = [];
    let acc = 0;
    for (let s = 0; s < sentences.length - 1; s++) {
        acc += sentenceWeights[s];
        expected.push(first + (acc / totalWeight) * speechFrames);
    }
    const boundaryPause = matchBoundariesToPauses(expected, pauses, speechFrames);
    const sentenceSpans = [];
    let cursor = first;
    for (let s = 0; s < sentences.length; s++) {
        let start = cursor;
        let end = last;
        if (s < sentences.length - 1) {
            const pause = boundaryPause[s];
            if (pause) {
                end = pause.start;
                cursor = pause.end + 1;
            }
            else {
                const center = Math.round(expected[s]);
                let best = Math.min(Math.max(center, start + 1), last);
                for (let f = Math.max(start + 1, center - 25); f <= Math.min(last - 1, center + 25); f++) {
                    if (level(f) < level(best))
                        best = f;
                }
                end = best;
                cursor = best;
            }
        }
        while (start < end && silent(start))
            start++;
        sentenceSpans.push([start, Math.max(end, start + 1)]);
    }
    return {
        duration: Math.round(duration * 1000) / 1000,
        sentences: sentences.map((words, s) => {
            const [a, b] = sentenceSpans[s];
            const bounds = alignWords(words, a, b, level, silent);
            return {
                start: round(a),
                end: round(b),
                words: words.map((_, w) => [round(bounds[w][0]), round(bounds[w][1])]),
            };
        }),
    };
}
function matchBoundariesToPauses(expected, pauses, speechFrames) {
    const n = expected.length;
    const m = pauses.length;
    if (n === 0)
        return [];
    const scale = Math.max(speechFrames * 0.15, 60);
    const skipCost = 1.2;
    const matchCost = (i, j) => {
        const p = pauses[j];
        const mid = (p.start + p.end) / 2;
        return Math.abs(mid - expected[i]) / scale - Math.min((p.end - p.start) / 40, 0.6);
    };
    const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
    const choice = Array.from({ length: n + 1 }, () => new Int8Array(m + 1));
    for (let j = 0; j <= m; j++)
        dp[0][j] = 0;
    for (let i = 1; i <= n; i++) {
        dp[i][0] = dp[i - 1][0] + skipCost;
        choice[i][0] = 1;
        for (let j = 1; j <= m; j++) {
            let best = dp[i][j - 1];
            let pick = 0;
            if (dp[i - 1][j] + skipCost < best) {
                best = dp[i - 1][j] + skipCost;
                pick = 1;
            }
            const matched = dp[i - 1][j - 1] + matchCost(i - 1, j - 1);
            if (matched < best) {
                best = matched;
                pick = 2;
            }
            dp[i][j] = best;
            choice[i][j] = pick;
        }
    }
    const result = new Array(n).fill(null);
    let i = n;
    let j = m;
    while (i > 0) {
        const pick = choice[i][j];
        if (pick === 2) {
            result[i - 1] = pauses[j - 1];
            i--;
            j--;
        }
        else if (pick === 1 || j === 0) {
            i--;
        }
        else {
            j--;
        }
    }
    return result;
}
function alignWords(words, a, b, level, silent) {
    const n = words.length;
    if (n === 0)
        return [];
    if (n === 1 || b - a < n * 2)
        return splitBySyllables(words, a, b);
    const weights = words.map(wordWeight);
    const total = weights.reduce((x, y) => x + y, 0);
    const span = b - a;
    const expectedLen = weights.map((w) => Math.max(2, (span * w) / total));
    const durationCost = (len, k) => {
        const dev = (len - expectedLen[k]) / expectedLen[k];
        return ALIGN_TUNING.durationWeight * dev * dev;
    };
    const onset = (f) => Math.max(0, level(Math.min(f + 4, b)) - level(f));
    const boundaryCost = (f) => (silent(f) ? 0 : level(f) ** ALIGN_TUNING.levelPower) - ALIGN_TUNING.onsetWeight * onset(f);
    const width = span + 1;
    const cost = [];
    const from = [];
    for (let k = 0; k < n - 1; k++) {
        const row = new Float64Array(width).fill(Infinity);
        const back = new Int32Array(width).fill(-1);
        const minLen = Math.max(1, Math.floor(expectedLen[k] * 0.3));
        const maxLen = Math.ceil(expectedLen[k] * 2.8) + 4;
        for (let f = a + 1; f < b; f++) {
            const bc = boundaryCost(f);
            if (k === 0) {
                const len = f - a;
                if (len < minLen || len > maxLen)
                    continue;
                row[f - a] = durationCost(len, 0) + bc;
                back[f - a] = a;
                continue;
            }
            const prev = cost[k - 1];
            for (let len = minLen; len <= maxLen; len++) {
                const p = f - len;
                if (p <= a)
                    break;
                const c = prev[p - a];
                if (c === Infinity)
                    continue;
                const total = c + durationCost(len, k) + bc;
                if (total < row[f - a]) {
                    row[f - a] = total;
                    back[f - a] = p;
                }
            }
        }
        cost.push(row);
        from.push(back);
    }
    let bestEnd = -1;
    let bestCost = Infinity;
    const lastRow = cost[n - 2];
    for (let f = a + 1; f < b; f++) {
        if (lastRow[f - a] === Infinity)
            continue;
        const c = lastRow[f - a] + durationCost(b - f, n - 1);
        if (c < bestCost) {
            bestCost = c;
            bestEnd = f;
        }
    }
    if (bestEnd < 0)
        return splitBySyllables(words, a, b);
    const ends = new Array(n - 1);
    let f = bestEnd;
    for (let k = n - 2; k >= 0; k--) {
        ends[k] = f;
        f = from[k][f - a];
    }
    const spans = [];
    let start = a;
    for (let k = 0; k < n; k++) {
        if (k === n - 1) {
            spans.push([start, b]);
            break;
        }
        const boundary = ends[k];
        let end = boundary;
        let next = boundary;
        if (silent(boundary)) {
            while (end - 1 > start && silent(end - 1))
                end--;
            while (next + 1 < b && silent(next + 1))
                next++;
        }
        spans.push([start, end]);
        start = next;
    }
    return spans;
}
function splitBySyllables(words, a, b) {
    const weights = words.map(wordWeight);
    const total = weights.reduce((x, y) => x + y, 0) || 1;
    let at = a;
    return weights.map((w) => {
        const start = at;
        at += ((b - a) * w) / total;
        return [Math.round(start), Math.round(at)];
    });
}
//# sourceMappingURL=speech-align.js.map