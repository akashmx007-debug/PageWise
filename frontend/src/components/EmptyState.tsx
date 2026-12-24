import { SAMPLE_FILE } from "../limits";
import Icon from "./Icon";

const FOR_SAMPLE = [
  "Give me a short summary of this document",
  "What are the main challenges of retrieval-augmented generation?",
  "What is the difference between dense and sparse retrieval?",
  "What applications of RAG are discussed?",
];
// General questions that held up when tried on very different files. Broad ones such as
// "What are the most important points?" often come back as "not found".
const FOR_ONE = [
  "Give me a short summary of this document",
  "What rules or requirements are mentioned?",
  "Which dates, numbers or deadlines are mentioned?",
  "Which people or organisations are mentioned?",
];
const FOR_ALL = [
  "What are the main topics in these documents?",
  "Which dates, numbers or deadlines are mentioned?",
  "Which people or organisations are mentioned?",
];

interface Props {
  scope: string; // "" = all documents
  onPick: (question: string) => void;
}

/** Shown before the first question. */
export default function EmptyState({ scope, onPick }: Props) {
  const suggestions = scope === SAMPLE_FILE ? FOR_SAMPLE : scope ? FOR_ONE : FOR_ALL;
  return (
    <div className="m-auto w-full max-w-150 space-y-6.5">
      <h1 className="font-serif text-[30px]/[1.18] font-medium tracking-[-0.02em] text-balance sm:text-[38px]/[1.18]">
        What would you like to look up?
      </h1>
      <ul className="border-t border-line">
        {suggestions.map((q) => (
          <li key={q} className="border-b border-line">
            <button
              type="button"
              onClick={() => onPick(q)}
              className="group flex min-h-15 w-full items-center gap-4 py-2 text-left text-[16.5px]/[1.4] font-medium"
            >
              <span className="flex-1">{q}</span>
              <span className="text-ink-3 transition-transform group-hover:translate-x-1 group-hover:text-ink">
                <Icon name="right" />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
