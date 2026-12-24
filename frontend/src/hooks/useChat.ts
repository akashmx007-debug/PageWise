import { useRef, useState } from "react";
import { ApiError, sendChat } from "../api";
import { parseAnswer } from "../lib/citations";
import type { HistoryMessage, Turn } from "../types";

// api.py replies with this sentence when the documents hold no answer
const NOT_FOUND = "i could not find";

function describeError(err: unknown): Turn["error"] {
  if (err instanceof ApiError) {
    if (err.status === 429)
      return { title: "The demo has reached today’s limit", message: err.message };
    const message = err.message.length > 220 ? `${err.message.slice(0, 220)}…` : err.message;
    return {
      title: "The server couldn’t answer",
      message: message || `It replied with an error (${err.status}).`,
    };
  }
  return {
    title: "Can’t reach the server",
    message: "It may be waking up, or you may be offline. Try again in a minute.",
  };
}

/** Earlier questions and answers, for follow-ups like "what about the second one?" */
function toHistory(turns: Turn[]): HistoryMessage[] {
  return turns
    .filter((t) => t.text)
    .flatMap((t): HistoryMessage[] => [
      { role: "user", content: t.question },
      { role: "assistant", content: t.text ?? "" },
    ]);
}

export function useChat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const request = useRef<AbortController | null>(null);

  /** Sends the question and resolves with the finished turn, whatever came of it. */
  async function run(turn: Turn, earlier: Turn[]): Promise<Turn> {
    const controller = new AbortController();
    request.current = controller;
    let result: Partial<Turn>;
    try {
      const res = await sendChat(
        { question: turn.question, history: toHistory(earlier), source: turn.scope || null },
        controller.signal
      );
      // A "not found" reply has nothing to cite, so don't show pages for it
      const notFound = res.answer.trim().toLowerCase().startsWith(NOT_FOUND);
      result = {
        status: notFound ? "notFound" : "done",
        text: res.answer,
        answer: parseAnswer(res.answer, notFound ? [] : res.sources),
      };
    } catch (err) {
      const stopped = err instanceof DOMException && err.name === "AbortError";
      result = stopped ? { status: "stopped" } : { status: "error", error: describeError(err) };
    }
    if (request.current === controller) request.current = null;
    const finished: Turn = { ...turn, ...result };
    // After "Clear" the turn is gone from the list, so a late reply changes nothing
    setTurns((prev) => prev.map((t) => (t.id === turn.id ? finished : t)));
    return finished;
  }

  return {
    turns,
    pending: turns.some((t) => t.status === "pending"),

    ask(question: string, scope: string): Promise<Turn> {
      const turn: Turn = { id: crypto.randomUUID(), question, scope, status: "pending" };
      setTurns((prev) => [...prev, turn]);
      return run(turn, turns);
    },

    /** Asks the same question again, in place, optionally in other documents. */
    retry({ id, question, scope: before }: Turn, scope = before): Promise<Turn> {
      const turn: Turn = { id, question, scope, status: "pending" };
      setTurns((prev) => prev.map((t) => (t.id === id ? turn : t)));
      return run(
        turn,
        turns.slice(
          0,
          turns.findIndex((t) => t.id === id)
        )
      );
    },

    stop: () => request.current?.abort(),

    clear() {
      request.current?.abort();
      setTurns([]);
    },
  };
}
