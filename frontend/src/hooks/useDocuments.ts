import { useCallback, useEffect, useState } from "react";
import { getDocuments } from "../api";
import type { DocumentInfo } from "../types";

const POLL_MS = 5000;
const MAX_ATTEMPTS = 60; // about five minutes

/** connecting: first moments. waking: no reply yet. ready: it answered. offline: we gave up. */
export type ServerState = "connecting" | "waking" | "ready" | "offline";

export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [server, setServer] = useState<ServerState>("connecting");
  const [preparing, setPreparing] = useState(true); // the server may still be indexing its sample
  const [round, setRound] = useState(0);

  const show = useCallback((docs: DocumentInfo[]) => {
    setServer("ready");
    setDocuments(docs);
    if (docs.length > 0) setPreparing(false);
  }, []);

  // Poll until the backend answers with at least one document
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    const stillNothing = () => setServer((s) => (s === "connecting" ? "waking" : s));
    const slow = setTimeout(stillNothing, 1500);

    const poll = async () => {
      attempts += 1;
      try {
        const docs = await getDocuments();
        if (cancelled) return;
        show(docs);
        if (docs.length > 0) return;
      } catch {
        if (cancelled) return;
        stillNothing();
      }
      if (attempts >= MAX_ATTEMPTS) {
        setPreparing(false); // never leave a "please wait" message stuck
        setServer((s) => (s === "ready" ? s : "offline"));
        return;
      }
      timer = setTimeout(poll, POLL_MS);
    };

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(slow);
    };
  }, [round, show]);

  const refresh = useCallback(async () => {
    try {
      show(await getDocuments());
    } catch {
      /* the list is refreshed again after the next upload */
    }
  }, [show]);

  const reconnect = useCallback(() => {
    setServer("connecting");
    setPreparing(true);
    setRound((n) => n + 1);
  }, []);

  return { documents, server, preparing, refresh, reconnect };
}
