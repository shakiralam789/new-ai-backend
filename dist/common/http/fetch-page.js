import { execFile } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const HTML_ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
const MAX_REDIRECTS = 5;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
export function isPrivateAddress(ip) {
    if (isIP(ip) === 4) {
        const [a, b] = ip.split('.').map(Number);
        return (a === 0 ||
            a === 10 ||
            a === 127 ||
            (a === 100 && b >= 64 && b <= 127) ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            (a === 198 && (b === 18 || b === 19)) ||
            a >= 224);
    }
    const v6 = ip.toLowerCase();
    if (v6.startsWith('::ffff:'))
        return isPrivateAddress(v6.slice(7));
    return (v6 === '::' ||
        v6 === '::1' ||
        v6.startsWith('fc') ||
        v6.startsWith('fd') ||
        v6.startsWith('fe8') ||
        v6.startsWith('fe9') ||
        v6.startsWith('fea') ||
        v6.startsWith('feb') ||
        v6.startsWith('ff'));
}
export async function assertPublicHttpUrl(rawUrl) {
    const url = new URL(rawUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error(`Blocked URL scheme: ${url.protocol}`);
    }
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
    if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
        throw new Error(`Blocked non-public host: ${host}`);
    }
    return url;
}
async function readCapped(res, maxBytes) {
    const declared = Number(res.headers.get('content-length') || 0);
    if (declared > maxBytes)
        return null;
    if (!res.body)
        return res.text();
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done)
            break;
        total += value.byteLength;
        if (total > maxBytes) {
            await reader.cancel();
            return null;
        }
        chunks.push(value);
    }
    return Buffer.concat(chunks).toString('utf-8');
}
async function directFetch(rawUrl, timeoutMs, maxBytes) {
    let current = rawUrl;
    const signal = AbortSignal.timeout(timeoutMs);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        await assertPublicHttpUrl(current);
        const res = await fetch(current, {
            redirect: 'manual',
            signal,
            headers: { 'User-Agent': BROWSER_UA, Accept: HTML_ACCEPT, 'Accept-Language': 'en-US,en;q=0.9,bn;q=0.8' },
        });
        if (res.status >= 300 && res.status < 400) {
            const location = res.headers.get('location');
            if (!location)
                return null;
            current = new URL(location, current).toString();
            continue;
        }
        return res.ok ? readCapped(res, maxBytes) : null;
    }
    return null;
}
async function curlFetch(rawUrl, timeoutSecs, maxBytes) {
    await assertPublicHttpUrl(rawUrl);
    const { stdout } = await execFileAsync('curl', [
        '--silent',
        '--fail',
        '--proto', '=http,https',
        '--max-time', String(timeoutSecs),
        '--max-filesize', String(maxBytes),
        '--http1.1',
        '-A', BROWSER_UA,
        '-H', `Accept: ${HTML_ACCEPT}`,
        '-H', 'Accept-Language: en-US,en;q=0.5',
        '--',
        rawUrl,
    ], { encoding: 'utf-8', maxBuffer: maxBytes, timeout: (timeoutSecs + 2) * 1000 });
    return stdout || null;
}
export async function fetchPageHtml(rawUrl, options = {}) {
    const { timeoutMs = 5000, curlTimeoutSecs = 6, maxBytes = DEFAULT_MAX_BYTES, isBlocked } = options;
    let html = null;
    try {
        html = await directFetch(rawUrl, timeoutMs, maxBytes);
    }
    catch {
    }
    if (!html || (isBlocked && isBlocked(html))) {
        try {
            html = await curlFetch(rawUrl, curlTimeoutSecs, maxBytes);
        }
        catch {
        }
    }
    return html;
}
//# sourceMappingURL=fetch-page.js.map