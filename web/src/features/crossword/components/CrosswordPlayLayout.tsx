import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { CrosswordClueList } from "./CrosswordClueList";

type CrosswordPlayLayoutProps = Omit<ComponentProps<typeof CrosswordClueList>, "onClose"> & {
  children: ReactNode;
  showClueSidebar: boolean;
};

export function CrosswordPlayLayout({ children, showClueSidebar, ...clues }: CrosswordPlayLayoutProps) {
  const layoutRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const layout = layoutRef.current;
    const grid = layout?.querySelector<HTMLElement>(".cw-grid");
    if (!layout || !grid) return;

    // A short viewport can make the square grid narrower than the play column.
    const updateWidth = () => {
      layout.style.setProperty("--cw-grid-width", `${grid.getBoundingClientRect().width}px`);
    };
    updateWidth();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="cw-play-layout" ref={layoutRef}>
      <div className="cw-play-column">{children}</div>
      {showClueSidebar && <CrosswordClueList {...clues} />}
    </div>
  );
}
