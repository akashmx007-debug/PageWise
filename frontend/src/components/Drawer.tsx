import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  side: "left" | "bottom";
  label: string;
  children: ReactNode;
}

const SIDES = {
  left: "drawer-left mr-auto h-dvh max-h-none w-72 max-w-[85vw]",
  bottom: "drawer-bottom mt-auto h-[72dvh] max-h-none w-full max-w-none rounded-t-2xl",
};

/** A panel over the page. The native dialog keeps focus inside it and closes on Escape. */
export default function Drawer({ open, onClose, side, label, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // a click on the backdrop
      }}
      className={`drawer m-0 bg-desk p-0 text-ink shadow-xl ${SIDES[side]}`}
    >
      {open && <div className="flex h-full flex-col">{children}</div>}
    </dialog>
  );
}
