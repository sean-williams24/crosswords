import { useRef } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { HomeGameCardHeading } from "./HomeGameCardHeading";
import { useHomeCardPreviewAlignment } from "./useHomeCardPreviewAlignment";

let resizeTitles: () => void;
const originalWidth = window.innerWidth;

function Cards({ heights, logoMargin = 0, streakHeight = 26 }: {
  heights: number[]; logoMargin?: number; streakHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useHomeCardPreviewAlignment(ref);
  return <div className="home-dashboard__games-grid" data-testid="grid" ref={ref}>
    {heights.map((height, index) => <div className="home-dashboard__game" key={index}>
      <HomeGameCardHeading issueNumber={index + 1}>
        <span data-height={height} style={{ marginBottom: index === 1 ? logoMargin : 0 }}>Game {index}</span>
      </HomeGameCardHeading>
      {index === 0 ? <span className="home-game-card__streak" data-height={streakHeight}>3</span> : null}
    </div>)}
  </div>;
}

function sharedHeight() {
  return screen.getByTestId("grid").style.getPropertyValue("--home-card-title-height");
}

beforeEach(() => {
  window.innerWidth = 900;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, 0, 100, Number(this.dataset.height ?? 0));
  });
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: ResizeObserverCallback) {
      resizeTitles = () => callback([], this as unknown as ResizeObserver);
    }
    observe() {}
    disconnect() {}
  });
});

afterEach(() => {
  window.innerWidth = originalWidth;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shares the tallest title across all six cards, including the second row", () => {
  render(<Cards heights={[22, 48, 40, 22, 64, 32]} />);
  expect(sharedHeight()).toBe("64px");
});

it("accounts for the trimmed transparent padding on logo artwork", () => {
  render(<Cards heights={[22, 48, 40, 22, 32, 16]} logoMargin={-12} />);
  expect(sharedHeight()).toBe("40px");
});

it("can shrink again when a wrapped title or enlarged font becomes smaller", () => {
  const { rerender } = render(<Cards heights={[22, 48, 40, 22, 64, 32]} />);
  rerender(<Cards heights={[22, 48, 40, 22, 32, 32]} />);
  act(() => resizeTitles());
  expect(sharedHeight()).toBe("48px");
});

it("updates when loaded cards replace the placeholders", async () => {
  const { rerender } = render(<Cards heights={[]} />);
  expect(sharedHeight()).toBe("");
  rerender(<Cards heights={[22, 48, 40, 22, 32, 32]} />);
  await waitFor(() => expect(sharedHeight()).toBe("48px"));
});

it("includes top-row streaks, and excludes them when they move beside the issue", () => {
  render(<Cards heights={[22, 48, 40, 22, 32, 32]} streakHeight={60} />);
  expect(sharedHeight()).toBe("60px");
  act(() => { window.innerWidth = 700; window.dispatchEvent(new Event("resize")); });
  expect(sharedHeight()).toBe("48px");
});

it("clears detailed sizing on compact screens and restores it on return", () => {
  render(<Cards heights={[22, 48, 40, 22, 32, 32]} />);
  act(() => { window.innerWidth = 540; window.dispatchEvent(new Event("resize")); });
  expect(sharedHeight()).toBe("");
  act(() => { window.innerWidth = 1200; window.dispatchEvent(new Event("resize")); });
  expect(sharedHeight()).toBe("48px");
});

it("remeasures when a logo loads, including without ResizeObserver", () => {
  vi.stubGlobal("ResizeObserver", undefined);
  const { rerender } = render(<Cards heights={[22, 0, 40, 22, 32, 32]} />);
  expect(sharedHeight()).toBe("40px");
  rerender(<Cards heights={[22, 48, 40, 22, 32, 32]} />);
  act(() => screen.getByText("Game 1").dispatchEvent(new Event("load")));
  expect(sharedHeight()).toBe("48px");
});
