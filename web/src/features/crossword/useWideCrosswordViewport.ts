import { useSyncExternalStore } from "react";

function subscribe(onResize: () => void) {
  window.addEventListener("resize", onResize);
  return () => window.removeEventListener("resize", onResize);
}

function hasSidebarSpace() {
  return window.innerWidth >= 1536;
}

export function useWideCrosswordViewport() {
  return useSyncExternalStore(subscribe, hasSidebarSpace, () => false);
}
