import { useContext, useMemo, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { CITE_HREF, type ParsedAnswer } from "../lib/citations";
import rehypeCitations from "../lib/rehypeCitations";
import { CitationContext } from "./citationContext";
import PageChip from "./PageChip";

function Link({ href = "", children }: { href?: string; children?: ReactNode }) {
  const { citations, active, linkId, open } = useContext(CitationContext);
  if (!href.startsWith(CITE_HREF)) {
    return (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  }
  const index = Number(href.slice(CITE_HREF.length));
  const citation = citations[index];
  if (!citation) return null;
  return (
    <PageChip
      id={linkId(index)}
      label={citation.label}
      title={`${citation.source.file}, page ${citation.source.page}`}
      active={active === index}
      onClick={() => open(index)}
    />
  );
}

/** Spans with data-cites hold the words a page link backs up. */
function Span(props: { className?: string; children?: ReactNode; "data-cites"?: string }) {
  const { active } = useContext(CitationContext);
  const cites = props["data-cites"];
  if (cites === undefined) return <span className={props.className}>{props.children}</span>;
  const isActive = active !== null && cites.split(" ").includes(String(active));
  return (
    <span className={`marked transition-colors ${isActive ? "bg-marker-soft" : ""}`}>
      {props.children}
    </span>
  );
}

// Defined once: new component functions on every render would make React rebuild the whole answer
const components: Components = {
  a: Link,
  span: Span,
  table: ({ children }) => (
    <div className="table-scroll overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
};

interface Props {
  answer: ParsedAnswer;
  active: number | null;
  linkId: (index: number) => string;
  onOpen: (index: number) => void;
}

export default function Answer({ answer, active, linkId, onOpen }: Props) {
  const state = useMemo(
    () => ({ citations: answer.citations, active, linkId, open: onOpen }),
    [answer, active, linkId, onOpen]
  );
  return (
    <CitationContext value={state}>
      <div className="answer">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeCitations]}
          components={components}
        >
          {answer.markdown}
        </ReactMarkdown>
      </div>
    </CitationContext>
  );
}
