import { fetchPageHtml } from './fetch-page.js';

/**
 * The publisher's own short description of a page (meta description / og:description).
 *
 * Used for posts whose feed has no text at all, such as Prothom Alo video posts: the feed
 * gives only a link, but the page describes the story in a sentence or two. The text is the
 * publisher's, not AI-written.
 */

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

/** Words of 3+ letters (Bangla vowel signs count as part of the word). */
function words(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) ?? []).filter(Boolean));
}

/**
 * Reads the description from page HTML. Returns null unless it is clearly about this story:
 * long enough, and sharing words with the headline. That rejects the site-wide description
 * many publishers put on every page ("latest news from Bangladesh and the world...").
 */
export function extractPageDescription(html: string, title: string): string | null {
  const candidates: string[] = [];
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    if (!/(?:name|property)=["'](?:description|og:description|twitter:description)["']/i.test(tag)) continue;
    const content = /content=["']([^"']*)["']/i.exec(tag)?.[1];
    if (content) candidates.push(decodeEntities(content).replace(/\s+/g, ' ').trim());
  }

  const titleWords = words(title);
  const needed = titleWords.size <= 4 ? 1 : 2;
  for (const candidate of candidates) {
    if (candidate.length < 30 || /^(?:https?:\/\/|www\.)\S+$/i.test(candidate)) continue;
    let shared = 0;
    for (const word of words(candidate)) if (titleWords.has(word)) shared++;
    if (shared >= needed) return candidate;
  }
  return null;
}

/** Fetches a page and returns its story description (see extractPageDescription), or null. */
export async function fetchPageDescription(url: string | null | undefined, title: string): Promise<string | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const html = await fetchPageHtml(url, { timeoutMs: 5000 });
  return html ? extractPageDescription(html, title) : null;
}
