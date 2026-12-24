import { useSyncExternalStore } from "react";

export type View = "ask" | "library";

// The view lives in the address (#library), so the browser's Back button works without a router.
function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

export function useView(): View {
  return useSyncExternalStore(subscribe, () =>
    window.location.hash === "#library" ? "library" : "ask"
  );
}

export function goTo(view: View) {
  window.location.hash = view;
}
