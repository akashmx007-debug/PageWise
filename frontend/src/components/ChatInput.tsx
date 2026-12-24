import { useLayoutEffect, type Ref, type RefObject } from "react";
import { Button } from "./Button";

interface Props {
  value: string;
  onChange: (text: string) => void;
  onSend: (question: string) => void;
  placeholder: string;
  disabled: boolean; // nothing to ask yet
  busy: boolean; // a question is already being answered
  inputRef: RefObject<HTMLTextAreaElement | null>;
}

export default function ChatInput({
  value,
  onChange,
  onSend,
  placeholder,
  disabled,
  busy,
  inputRef,
}: Props) {
  // Grow with the text, up to the max height set below
  useLayoutEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight}px`;
  }, [value, inputRef]);

  function submit() {
    const question = value.trim();
    if (!question || disabled || busy) return;
    onSend(question);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={`flex items-end gap-2.5 rounded-[13px] border-[1.5px] bg-panel py-1.5 pr-1.5 pl-4.5 ${
        disabled ? "border-line-strong" : "border-ink-3 focus-within:border-ink"
      }`}
    >
      <label htmlFor="question" className="sr-only">
        Your question
      </label>
      <textarea
        id="question"
        ref={inputRef as Ref<HTMLTextAreaElement>}
        rows={1}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        enterKeyHint="send"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Shift+Enter starts a new line. isComposing: Enter is picking a word in an input method.
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        className="max-h-40 min-w-0 flex-1 resize-none bg-transparent py-2.25 text-[16.5px]/6 outline-none placeholder:text-ink-3 disabled:cursor-not-allowed"
      />
      <Button
        type="submit"
        variant="solid"
        disabled={disabled || busy || !value.trim()}
        className="px-5"
      >
        Ask
      </Button>
    </form>
  );
}
