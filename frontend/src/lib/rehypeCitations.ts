// Runs inside react-markdown. For each run of page links it wraps the sentence in front of them,
// so that opening a link can highlight the words it backs up.
import { CITE_HREF } from "./citations";

interface Node {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

const text = (value: string): Node => ({ type: "text", value });
const element = (tagName: string, properties: Record<string, unknown>, children: Node[]): Node => ({
  type: "element",
  tagName,
  properties,
  children,
});

const href = (n: Node) => (n.tagName === "a" ? String(n.properties?.href ?? "") : "");
const isCite = (n: Node) => href(n).startsWith(CITE_HREF);
const isBlank = (n: Node) => n.type === "text" && !n.value?.trim();
const endsRun = (n: Node) =>
  ["ul", "ol", "p", "pre", "table", "blockquote", "br"].includes(n.tagName ?? "");
const content = (n: Node): string => n.value ?? (n.children ?? []).map(content).join("");

/** Splits inline nodes at the start of the last sentence, or after a bold label such as "Latency:". */
function lastSentence(nodes: Node[]): [Node[], Node[]] {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (node.type === "text" && node.value) {
      const ends = [...node.value.matchAll(/[.!?]["”’)]?\s+(?=\S)/g)];
      const end = ends.at(-1);
      if (end) {
        const at = end.index + end[0].length;
        return [
          [...nodes.slice(0, i), text(node.value.slice(0, at))],
          [text(node.value.slice(at)), ...nodes.slice(i + 1)],
        ];
      }
    }
    if (node.tagName === "strong" && /:\s*$/.test(content(node)))
      return [nodes.slice(0, i + 1), nodes.slice(i + 1)];
  }
  return [[], nodes];
}

function markClaims(nodes: Node[]): Node[] {
  const out: Node[] = [];
  let run: Node[] = [];

  for (let i = 0; i < nodes.length; i++) {
    if (!isCite(nodes[i])) {
      if (endsRun(nodes[i])) out.push(...run.splice(0), nodes[i]);
      else run.push(nodes[i]);
      continue;
    }

    // Neighbouring links back the same words
    const links = [nodes[i]];
    while (i + 1 < nodes.length) {
      const next = isBlank(nodes[i + 1]) ? i + 2 : i + 1;
      if (next >= nodes.length || !isCite(nodes[next])) break;
      links.push(nodes[next]);
      i = next;
    }

    const cites = links.map((l) => href(l).slice(CITE_HREF.length)).join(" ");
    const claim = (children: Node[]) => element("span", { dataCites: cites }, children);
    const [before, sentence] = lastSentence(run);
    run = [];
    out.push(...before);

    // Leave the spaces around the sentence unmarked
    const first = sentence[0];
    if (first?.type === "text" && first.value) {
      const space = /^\s*/.exec(first.value)?.[0] ?? "";
      if (space) out.push(text(space));
      sentence[0] = text(first.value.slice(space.length));
    }
    const last = sentence.at(-1);
    const words = last?.type === "text" ? /^([\s\S]*?)(\S{1,24})\s*$/.exec(last.value ?? "") : null;
    if (words) {
      // Keep the first link on the same line as the last word
      const head = [...sentence.slice(0, -1), text(words[1])].filter(
        (n) => n.type !== "text" || n.value
      );
      if (head.length > 0) out.push(claim(head));
      out.push(
        element("span", { className: ["whitespace-nowrap"] }, [
          claim([text(words[2])]),
          text(" "),
          links[0],
        ])
      );
    } else {
      if (sentence.length > 0) out.push(claim(sentence), text(" "));
      out.push(links[0]);
    }
    for (const link of links.slice(1)) out.push(text(" "), link);
  }
  return [...out, ...run];
}

function walk(parent: Node) {
  if (!parent.children) return;
  // Models write <br> inside table cells. It is the only HTML tag let through.
  parent.children = parent.children.map((n) =>
    n.type === "raw" && /^<br\s*\/?>$/i.test(n.value ?? "") ? element("br", {}, []) : n
  );
  if (parent.children.some(isCite)) parent.children = markClaims(parent.children);
  parent.children.forEach(walk);
}

export default function rehypeCitations() {
  return walk;
}
