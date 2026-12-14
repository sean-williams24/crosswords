import { useLayoutEffect, type RefObject } from "react";

const titleSelector = ".home-game-card__heading > :not(.home-game-card__issue)";

/** Share the tallest natural title row across all six cards, including separate grid rows. */
export function useHomeCardPreviewAlignment(gridRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    let active = true;

    const measure = () => {
      if (!active) return;
      if (window.innerWidth <= 540) {
        grid.style.removeProperty("--home-card-title-height");
        return;
      }
      const selector = window.innerWidth > 800
        ? `${titleSelector}, .home-game-card__streak`
        : titleSelector;
      const heights = [...grid.querySelectorAll<HTMLElement>(selector)].map(element => {
        const style = window.getComputedStyle(element);
        // Logo artwork trims its transparent bottom padding with a negative margin.
        return element.getBoundingClientRect().height
          + (Number.parseFloat(style.marginTop) || 0)
          + (Number.parseFloat(style.marginBottom) || 0);
      });
      const height = Math.max(0, ...heights);
      if (height > 0) grid.style.setProperty("--home-card-title-height", `${height}px`);
      else grid.style.removeProperty("--home-card-title-height");
    };

    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    const observeTitles = () => {
      resizeObserver?.disconnect();
      grid.querySelectorAll(`${titleSelector}, .home-game-card__streak`).forEach(element => resizeObserver?.observe(element));
      measure();
    };
    const mutationObserver = new MutationObserver(observeTitles);
    mutationObserver.observe(grid, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", measure);
    grid.addEventListener("load", measure, true);
    void document.fonts?.ready.then(measure);
    observeTitles();

    return () => {
      active = false;
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", measure);
      grid.removeEventListener("load", measure, true);
      grid.style.removeProperty("--home-card-title-height");
    };
  }, [gridRef]);
}
