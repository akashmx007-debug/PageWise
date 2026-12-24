import type { Turn } from "../types";
import { IconButton } from "./Button";

interface Props {
  turns: Turn[];
  onOpen: (turnId: string, index: number) => void;
  onShow: () => void;
}

/** The closed reader: a tab for every page cited so far. */
export default function PageRail({ turns, onOpen, onShow }: Props) {
  const found = new Map<string, { turnId: string; index: number; page: number; file: string }>();
  for (const turn of turns) {
    turn.answer?.citations.forEach(({ source: { file, page } }, index) => {
      if (!found.has(`${file}|${page}`))
        found.set(`${file}|${page}`, { turnId: turn.id, index, page, file });
    });
  }
  const tabs = [...found.values()].sort((a, b) => a.file.localeCompare(b.file) || a.page - b.page);

  return (
    <aside aria-label="Cited pages" className="flex w-16 shrink-0 flex-col items-end gap-5 pt-3">
      <IconButton icon="page" label="Show the cited page" onClick={onShow} className="mr-3.5" />
      <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {tabs.map(({ turnId, index, page, file }) => (
          <li key={`${file}|${page}`}>
            <button
              type="button"
              title={`${file}, page ${page}`}
              aria-label={`${page}, open page ${page} of ${file}`}
              onClick={() => onOpen(turnId, index)}
              className="ml-auto block h-10 w-11.5 rounded-l-[5px] bg-marker text-[15px] font-bold text-on-marker transition-[width] hover:w-13.5"
            >
              {page}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
