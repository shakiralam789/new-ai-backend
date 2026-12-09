import { execFile } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const HTML_ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
const MAX_REDIRECTS = 5;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

export interface FetchPageOptions {
  /** Timeout for the direct fetch, in ms. */
  timeoutMs?: number;
  /** Timeout for the curl fallback, in seconds. */
  curlTimeoutSecs?: number;
  /** Largest response body accepted, in bytes. */
  maxBytes?: number;
  /** Returns true when the fetched HTML is a bot-block page, so the curl fallback is tried. */
  isBlocked?: (html: string) => boolean;
}

/** True for loopback, private, link-local, CGNAT, multicast and other non-public addresses. */
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith('::ffff:')) return isPrivateAddress(v6.slice(7));
  return (
    v6 === '::' ||
    v6 === '::1' ||
    v6.startsWith('fc') ||
    v6.startsWith('fd') ||
    v6.startsWith('fe8') ||
    v6.startsWith('fe9') ||
    v6.startsWith('fea') ||
    v6.startsWith('feb') ||
    v6.startsWith('ff')
  );
}

/**
 * Throws unless `rawUrl` is an http(s) URL whose host resolves only to public addresses.
 * This keeps server-side fetches of feed-supplied URLs away from localhost, the
 * Docker network, and cloud metadata endpoints.
 */
export async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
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

async function readCapped(res: Response, maxBytes: number): Promise<string | null> {
  const declared = Number(res.headers.get('content-length') || 0);
  if (declared > maxBytes) return null;
  if (!res.body) return res.text();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf-8');
}

/** Fetches a page, validating every redirect hop against the public-host rule. */
async function directFetch(rawUrl: string, timeoutMs: number, maxBytes: number): Promise<string | null> {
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
      if (!location) return null;
      current = new URL(location, current).toString();
      continue;
    }
    return res.ok ? readCapped(res, maxBytes) : null;
  }
  return null;
}

/**
 * Fallback for sites that block Node's fetch (e.g. some Cloudflare setups).
 * Runs curl through execFile (no shell, so the URL cannot inject commands),
 * restricted to http(s) and without following redirects, since curl's redirect
 * targets would bypass the public-host check.
 */
async function curlFetch(rawUrl: string, timeoutSecs: number, maxBytes: number): Promise<string | null> {
  await assertPublicHttpUrl(rawUrl);
  const { stdout } = await execFileAsync(
    'curl',
    [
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
    ],
    { encoding: 'utf-8', maxBuffer: maxBytes, timeout: (timeoutSecs + 2) * 1000 },
  );
  return stdout || null;
}

/**
 * Safely downloads the HTML of a public web page. Returns null on any failure,
 * including URLs that point at private or loopback addresses.
 */
export async function fetchPageHtml(rawUrl: string, options: FetchPageOptions = {}): Promise<string | null> {
  const { timeoutMs = 5000, curlTimeoutSecs = 6, maxBytes = DEFAULT_MAX_BYTES, isBlocked } = options;

  let html: string | null = null;
  try {
    html = await directFetch(rawUrl, timeoutMs, maxBytes);
  } catch {
    // fetch failed, timed out, or the URL was blocked
  }

  if (!html || (isBlocked && isBlocked(html))) {
    try {
      html = await curlFetch(rawUrl, curlTimeoutSecs, maxBytes);
    } catch {
      // curl failed, timed out, or the URL was blocked
    }
  }
  return html;
}
