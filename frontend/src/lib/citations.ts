// Turns the "[Source 1, Source 3]" markers in an answer into page links the UI can open.
import type { Source } from "../types";

/** One page link in an answer: the source it opens and the words it backs up. */
export interface Citation {
  source: Source;
  claim: string;
  label: string; // "p. 11", or "rag_survey p. 11" when the answer quotes several files
}

export interface ParsedAnswer {
  markdown: string; // the answer with each marker replaced by [p. 11](#cite-0)
  citations: Citation[]; // in reading order; the number in #cite-N is the index here
  unused: Source[]; // pages the model was given but did not cite, one entry per page
  inline: boolean; // false when the answer named no sources, so the links are listed below it
}

export const CITE_HREF = "#cite-";

const MARKER = /[[(]\s*sources?\s*\d+(?:\s*(?:,|;|&|and)\s*(?:sources?\s*)?\d+)*\s*[\])]/gi;
const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]+`)/;

/** Markdown to plain words, enough for comparing a claim with a passage. */
function plain(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/^\s*(?:[-*+•]|\d+[.)]|#{1,6}|>)\s+/gm, "")
    .replace(/[*_`~|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const samePage = (a: Source, b: Source) => a.file === b.file && a.page === b.page;

export function shortName(file: string, max = 18): string {
  const name = file.replace(/\.pdf$/i, "");
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

export function parseAnswer(answer: string, sources: Source[]): ParsedAnswer {
  const byNumber = new Map(sources.map((s) => [s.n, s]));
  const found: { source: Source; claim: string }[] = [];
  let lastClaim = "";
  let written = ""; // plain answer text since the last marker, across lines

  // Leave code alone: "[Source 1]" inside a code sample is not a citation
  const markdown = answer
    .split(CODE)
    .map((part, i) => {
      if (i % 2 === 1) return part;
      let out = "";
      let from = 0;
      for (const match of part.matchAll(MARKER)) {
        const cited = [...new Set(match[0].match(/\d+/g))].flatMap(
          (n) => byNumber.get(Number(n)) ?? []
        );
        if (cited.length === 0) continue; // a source that was never sent: keep the text as written

        const before = part.slice(from, match.index);
        // The claim is what stands before the marker in the same line or table cell
        const cell = before.split(/\n|\||<br\s*\/?>/i).pop() ?? "";
        const sameLine = plain(cell).replace(/^[\s.,;:]+/, "");
        written = `${written} ${plain(before)}`.trim();
        const adjacent = /^[\s.,;]*$/.test(before) && from > 0;
        const claim = sameLine || (adjacent ? lastClaim : written);

        // Put closing punctuation before the link: "documents. p. 11", not "documents p. 11."
        const end = match.index + match[0].length;
        const mark = /^[.,;:]/.exec(part.slice(end))?.[0] ?? "";
        out += before.trimEnd() + mark;
        for (const source of cited) {
          out += ` [p. ${source.page}](${CITE_HREF}${found.length})`;
          found.push({ source, claim });
        }
        from = end + mark.length;
        lastClaim = claim;
        written = "";
      }
      return out + part.slice(from);
    })
    .join("");

  const inline = found.length > 0;
  const cited = inline ? found : sources.map((source) => ({ source, claim: plain(answer) }));
  const severalFiles = new Set(cited.map((c) => c.source.file)).size > 1;
  return {
    markdown,
    inline,
    citations: cited.map((c) => ({
      ...c,
      label: severalFiles
        ? `${shortName(c.source.file)} p. ${c.source.page}`
        : `p. ${c.source.page}`,
    })),
    unused: inline
      ? sources.filter(
          (s, i) =>
            !found.some((c) => samePage(c.source, s)) &&
            sources.findIndex((other) => samePage(other, s)) === i
        )
      : [],
  };
}

/** "page 3", "pages 11 and 12"; with file names when there are several files. */
export function describePages(sources: Source[]): string {
  const files = new Map<string, Set<number>>();
  for (const s of sources) files.set(s.file, (files.get(s.file) ?? new Set()).add(s.page));
  const list = (items: (string | number)[]) =>
    items.length < 2
      ? String(items[0] ?? "")
      : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
  const parts = [...files].map(([file, set]) => {
    const pages = [...set].sort((a, b) => a - b);
    const text = `${pages.length > 1 ? "pages" : "page"} ${list(pages)}`;
    return files.size > 1 ? `${file} ${text}` : text;
  });
  return list(parts);
}

/** The answer as text to paste elsewhere, with page numbers in place of source numbers. */
export function copyText(answer: string, sources: Source[]): string {
  const byNumber = new Map(sources.map((s) => [s.n, s]));
  const files = [...new Set(sources.map((s) => s.file))];
  const text = answer.replace(MARKER, (marker) => {
    const cited = [...new Set(marker.match(/\d+/g))].flatMap((n) => byNumber.get(Number(n)) ?? []);
    if (cited.length === 0) return marker;
    return `(${cited.map((s) => (files.length > 1 ? `${s.file}, p. ${s.page}` : `p. ${s.page}`)).join("; ")})`;
  });
  return files.length === 1 ? `${text.trim()}\n\nSource: ${files[0]}` : text.trim();
}
