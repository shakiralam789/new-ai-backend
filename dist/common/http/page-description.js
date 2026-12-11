import { fetchPageHtml } from './fetch-page.js';
function decodeEntities(text) {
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
function words(text) {
    return new Set((text.toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) ?? []).filter(Boolean));
}
export function extractPageDescription(html, title) {
    const candidates = [];
    const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
    for (const tag of tags) {
        if (!/(?:name|property)=["'](?:description|og:description|twitter:description)["']/i.test(tag))
            continue;
        const content = /content=["']([^"']*)["']/i.exec(tag)?.[1];
        if (content)
            candidates.push(decodeEntities(content).replace(/\s+/g, ' ').trim());
    }
    const titleWords = words(title);
    const needed = titleWords.size <= 4 ? 1 : 2;
    for (const candidate of candidates) {
        if (candidate.length < 30 || /^(?:https?:\/\/|www\.)\S+$/i.test(candidate))
            continue;
        let shared = 0;
        for (const word of words(candidate))
            if (titleWords.has(word))
                shared++;
        if (shared >= needed)
            return candidate;
    }
    return null;
}
export async function fetchPageDescription(url, title) {
    if (!url || !/^https?:\/\//i.test(url))
        return null;
    const html = await fetchPageHtml(url, { timeoutMs: 5000 });
    return html ? extractPageDescription(html, title) : null;
}
//# sourceMappingURL=page-description.js.map