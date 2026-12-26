// L1-L4 (2026-11-11): internal links on words that are already in the text. A link never adds or changes words:
// it wraps the FIRST occurrence of an exact phrase. Phrases that are not in the text are skipped, and the build
// warns, so a later copy edit can't silently drop a link.

/** A phrase already in the text and the page it should link to. */
export type InlineLink = { text: string; href: string };
export type Segment = string | { text: string; href: string };

/** Splits `text` into plain strings and link segments; earlier phrases win where two would overlap. */
export function linkify(text: string, links: InlineLink[] = []): Segment[] {
  const hits: { at: number; end: number; href: string }[] = [];
  for (const l of links) {
    const at = text.indexOf(l.text);
    if (at < 0) { console.warn(`[greystrom] link phrase "${l.text}" not found in: ${text.slice(0, 60)}...`); continue; }
    const end = at + l.text.length;
    if (hits.some((h) => at < h.end && end > h.at)) continue;
    hits.push({ at, end, href: l.href });
  }
  hits.sort((a, b) => a.at - b.at);
  const out: Segment[] = [];
  let i = 0;
  for (const h of hits) {
    if (h.at > i) out.push(text.slice(i, h.at));
    out.push({ text: text.slice(h.at, h.end), href: h.href });
    i = h.end;
  }
  if (i < text.length) out.push(text.slice(i));
  return out;
}
