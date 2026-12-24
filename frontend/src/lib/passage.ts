// Makes text extracted from a PDF readable again, and finds the lines closest to a claim.

/** `parts` are sentences, except in a "lines" block (tables, addresses) where they are the original lines. */
export interface Block {
  kind: "heading" | "bullet" | "para" | "lines";
  parts: string[];
}

const BULLET = /^[•▪◦‣●○■□➢✓*–—-]\s+/;
const NUMBERED = /^(?:\d+(?:\.\d+)*[.)]?|\(?[a-z]{1,3}\))\s+\S/i;
// Page headers and footers, or a contact line: "Preprints.org | Not peer-reviewed | Posted: 8 April"
const PIPED = /\S\s+\|\s+\S.*\s\|\s+\S/;
const FOLIO = /^(?:page\s+)?\d{1,4}(?:\s+of\s+\d{1,4})?$/i;
// First halves that usually keep their hyphen when a compound is split over two lines
const COMPOUND =
  /^(?:real|well|long|short|high|low|large|small|self|cross|open|state|non|fine|end|multi|full|part|user|data|time|task|domain|zero|few|one|two|three)$/i;

function isHeading(line: string): boolean {
  if (line.length > 90 || /[.,;।]$/.test(line)) return false;
  const title = line.replace(/^\d+(?:\.\d+)*[.)]?\s+/, "");
  if (!/\p{L}{2}/u.test(title)) return false;
  // \p{Lu}: scripts without capital letters would otherwise always look like capitals
  if (
    /\p{Lu}{2}/u.test(title) &&
    title === title.toUpperCase() &&
    title.length > 5 &&
    title.split(" ").length < 10 &&
    !/\d/.test(title)
  )
    return true;
  if (title === line) return false; // unnumbered and not in capitals: too easy to get wrong
  if (/^\p{Lu}{3,}\s+\p{Lu}{3,}/u.test(title)) return true;
  if (/^\d+\s/.test(line) && !line.endsWith(":")) return false; // "2 Muscular Dystrophy" is a table row
  const words = title.split(" ").filter((w) => w.length > 3);
  return words.length > 0 && words.filter((w) => /^\p{Lu}/u.test(w)).length >= words.length * 0.6;
}

/** Joins two wrapped lines, repairing words the PDF split with a hyphen. */
function joinLines(a: string, b: string, words: Set<string>): string {
  const left = /(\p{L}+)-$/u.exec(a)?.[1];
  if (!left) return `${a} ${b}`;
  const right = /^\p{L}+/u.exec(b)?.[0] ?? "";
  const keep =
    !/^\p{Ll}/u.test(right) || // "Retrieval-" + "Augmented"
    /-\p{L}+-$/u.test(a) || // "state-of-" + "the-art"
    /[/.]\S*-$/.test(a) || // inside a web address
    (left.length > 1 && left === left.toUpperCase()); // "RAG-" + "based"
  if (keep) return a + b;
  const whole = (left + right).toLowerCase();
  const isCompound =
    !words.has(whole) &&
    (COMPOUND.test(left) || (left.length > 3 && words.has(left.toLowerCase())));
  return isCompound ? a + b : a.slice(0, -1) + b;
}

const ABBREVIATION =
  /(?:\b(?:e\.g|i\.e|et al|cf|vs|etc|fig|eq|sec|ref|no|vol|pp|dr|mr|ms|prof|approx)|\b[A-Z])\.$/i;

function sentences(text: string): string[] {
  const out: string[] = [];
  for (const piece of text.split(/(?<=[.!?])\s+(?=[\p{Lu}\p{N}“"‘(])|(?<=।)\s+/u)) {
    const last = out.at(-1);
    if (last && ABBREVIATION.test(last)) out[out.length - 1] = `${last} ${piece}`;
    else out.push(piece);
  }
  return out;
}

export function toBlocks(passage: string): Block[] {
  // ingest.py starts each passage with "[file.pdf]" or "[file.pdf | SECTION]"
  const header = /^\[([^\]\n]*)\]\n/.exec(passage);
  const section = header?.[1].split(" | ")[1]?.trim();
  let lines = passage
    .slice(header?.[0].length ?? 0)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim());

  // Drop the page number printed on the sheet: it often differs from the PDF's own count
  const filled = lines.flatMap((l, i) => (l ? [i] : []));
  const edges = new Set([...filled.slice(0, 4), ...filled.slice(-2)]);
  lines = lines.filter((l, i) => !(edges.has(i) && FOLIO.test(l)));

  const lengths = lines
    .filter(Boolean)
    .map((l) => l.length)
    .sort((a, b) => a - b);
  const wrapAt = (lengths[Math.floor(lengths.length * 0.9)] ?? 0) * 0.7; // a line this long was probably wrapped
  const words = new Set(passage.toLowerCase().match(/\p{L}+(?![\p{L}-])/gu));

  const raw: { kind: Block["kind"]; text: string; short: boolean }[] = [];
  if (section) raw.push({ kind: "heading", text: section, short: false });
  let continues = false;
  for (const line of lines) {
    const last = raw.at(-1);
    if (!line) {
      continues = false;
      continue;
    }
    if (PIPED.test(line)) {
      raw.push({ kind: "para", text: line, short: true });
      continues = false;
      continue;
    }
    if (BULLET.test(line))
      raw.push({ kind: "bullet", text: line.replace(BULLET, ""), short: false });
    else if (isHeading(line) && !(continues && /^\p{Ll}/u.test(line)))
      raw.push({ kind: "heading", text: line, short: false });
    else if (
      continues &&
      last &&
      last.kind !== "heading" &&
      !(NUMBERED.test(line) && /[.:;]$/.test(last.text))
    )
      last.text = joinLines(last.text, line, words);
    else raw.push({ kind: "para", text: line, short: line.length < wrapAt && !/[.:]$/.test(line) });
    continues = raw.at(-1)?.kind !== "heading" && (line.length >= wrapAt || /\p{L}-$/u.test(line));
  }

  const blocks: Block[] = [];
  let run = false;
  for (const b of raw) {
    const last = blocks.at(-1);
    if (b.kind === "para" && b.short) {
      if (run && last && last.parts.length < 8) last.parts.push(b.text);
      else blocks.push({ kind: "lines", parts: [b.text] });
      run = true;
    } else {
      blocks.push({ kind: b.kind, parts: b.kind === "heading" ? [b.text] : sentences(b.text) });
      run = false;
    }
  }
  return blocks;
}

// ---------------------------------------------------------------- matching

const STOP = new Set(
  (
    "the and for with that this from are was were has have had not but its their they them than then into onto over " +
    "such which when while where who whom whose what how why can could may might must shall should will would been being " +
    "also about between both each either more most other some any all only very via per upon these those there here " +
    "based provided document documents include includes including using used use like following follows"
  ).split(" ")
);

function tokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const word of text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []) {
    const lower = word.toLowerCase();
    const isCode = word.length === 2 && word === word.toUpperCase(); // "SC", "UR", "AI"
    if ((word.length < 3 && !isCode && !/\d/.test(word)) || STOP.has(lower)) continue;
    // Light stemming, so "retrieving", "retrieved" and "retrieval" meet
    out.add(lower.replace(/(?:ations?|ingly|edly|ing|ies|ed|es|ly|s)$/, "").slice(0, 7) || lower);
  }
  return out;
}

// Checked against real answers: right pages score well above these, wrong pages well below
const ENOUGH = 0.45; // share of the claim's distinctive words the chosen lines must cover...
const PARTLY = 0.25; // ...or this much, when the best line is mostly about the claim
const MOSTLY = 0.4;
const MIN_GAIN = 0.14; // what each line has to add
const MIN_FOCUS = 0.3; // share of a line's own words that must be about the claim
const MAX_LINES = 4;

/**
 * Finds the sentences that best cover the words of a claim. Returns keys like "3.1" (block 3, part 1).
 * Empty when nothing is close enough: better no highlight than a misleading one.
 */
export function closestLines(claim: string, blocks: Block[]): Set<string> {
  const units = blocks.flatMap((b, i) =>
    b.kind === "lines"
      ? [{ keys: b.parts.map((_, j) => `${i}.${j}`), tokens: tokens(b.parts.join(" ")) }]
      : b.kind === "heading"
        ? []
        : b.parts.map((text, j) => ({ keys: [`${i}.${j}`], tokens: tokens(text) }))
  );
  const wanted = tokens(claim);
  if (units.length === 0 || wanted.size < 2) return new Set();

  // Words found in few sentences say more about where a claim comes from
  const weight = new Map(
    [...wanted].map((t) => [
      t,
      1 / Math.sqrt(Math.max(1, units.filter((u) => u.tokens.has(t)).length)),
    ])
  );
  const total = [...weight.values()].reduce((a, b) => a + b, 0);

  const focus = (u: (typeof units)[number]) =>
    [...u.tokens].filter((t) => wanted.has(t)).length / u.tokens.size;

  const picked: string[] = [];
  const open = new Set(wanted);
  let covered = 0;
  let clear = false;
  for (let n = 0; n < MAX_LINES; n++) {
    let best: { gain: number; unit: (typeof units)[number] } | null = null;
    for (const unit of units) {
      let gain = 0;
      for (const t of open) if (unit.tokens.has(t)) gain += weight.get(t)! / total;
      if (
        gain >= MIN_GAIN &&
        gain > (best?.gain ?? 0) &&
        (gain >= ENOUGH || focus(unit) >= MIN_FOCUS)
      )
        best = { gain, unit };
    }
    if (!best) break;
    if (n === 0) clear = best.gain >= PARTLY && focus(best.unit) >= MOSTLY;
    covered += best.gain;
    picked.push(...best.unit.keys);
    for (const t of best.unit.tokens) open.delete(t);
  }
  return clear || covered >= ENOUGH ? new Set(picked) : new Set();
}
