import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { brand, isLegacyOrigin } from "./brand";
import { routeMetadata } from "./SiteMetadata";
import { siteConfig } from "../../lib/siteConfig";

describe("Intervls URLs and release protection", () => {
  it("capitalizes the app and Pro display names, including social metadata and page titles", () => {
    expect(brand.name).toBe("Intervls");
    expect(brand.proName).toBe("Intervls Pro");
    const html = new DOMParser().parseFromString(readFileSync(resolve(process.cwd(), "index.html"), "utf8"), "text/html");
    expect(html.querySelector('meta[property="og:site_name"]')?.getAttribute("content")).toBe(brand.name);
    expect(routeMetadata("/pro", brand.origin, true).title).toBe("Intervls Pro | Intervls");
    expect(routeMetadata("/unknown", brand.origin, true).title).toBe("Intervls");
  });
  it("uses the approved Home title and marketing line before and after hydration", () => {
    const html = new DOMParser().parseFromString(readFileSync(resolve(process.cwd(), "index.html"), "utf8"), "text/html");
    expect(brand.homeTitle).toBe("Intervls — Free daily word games");
    expect(siteConfig.tagline).toBe("Free daily word games to challenge your mind");
    expect(html.title).toBe(brand.homeTitle);
    const metadata = routeMetadata("/", brand.origin, true);
    expect(metadata.title).toBe(html.title);
    expect(html.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(metadata.socialTitle);
    for (const selector of ['meta[name="description"]', 'meta[property="og:description"]']) {
      expect(html.querySelector(selector)?.getAttribute("content")).toContain(siteConfig.tagline);
    }
  });
  it("leaves the canonical link out of the HTML shared by all routes", () => {
    const html = new DOMParser().parseFromString(readFileSync(resolve(process.cwd(), "index.html"), "utf8"), "text/html");
    expect(html.querySelector('link[rel="canonical"]')).toBeNull();
  });
  it("includes the Daily Games to Play verification in the static HTML head", () => {
    const html = new DOMParser().parseFromString(readFileSync(resolve(process.cwd(), "index.html"), "utf8"), "text/html");
    const tags = html.head.querySelectorAll('meta[name="dailygamestoplay-verification"]');
    expect(tags).toHaveLength(1);
    expect(tags[0].getAttribute("content")).toBe("dai-0cd5b3c3975521527cca1ed9");
  });
  it("recognizes both historical origins without treating Intervls as legacy", () => {
    expect(isLegacyOrigin("https://www.playbackword.com")).toBe(true);
    expect(isLegacyOrigin("https://playbackword.com")).toBe(true);
    expect(isLegacyOrigin(brand.origin)).toBe(false);
  });
  it("keeps previews, legacy origins, and account pages out of search", () => {
    expect(routeMetadata("/", brand.origin, false).robots).toBe("noindex,follow");
    expect(routeMetadata("/", "https://preview.vercel.app", true).robots).toBe("noindex,follow");
    expect(routeMetadata("/", brand.legacyOrigins[0], true).robots).toBe("noindex,follow");
    expect(routeMetadata("/stats", brand.origin, true).robots).toBe("noindex,follow");
    expect(routeMetadata("/player-profile", brand.origin, true).robots).toBe("noindex,follow");
    expect(routeMetadata("/backword/2026-10-29", brand.origin, true)).toMatchObject({ title: "Backword | Intervls", robots: "index,follow", canonical: "https://intervls.com/backword/2026-10-29" });
  });
  it("uses the existing App Store listing and the confirmed support inbox", () => {
    expect(siteConfig.appName).toBe("Intervls");
    expect(siteConfig.appStoreUrl).toBe("https://apps.apple.com/app/id6773428497");
    expect(siteConfig.supportEmail).toBe("support@intervls.com");
  });
  it.each([
    "Backword/Models/FeedbackEmailContent.swift",
    "CONVENTIONS.md",
    "docs/intervls-rebrand/README.md",
    "docs/intervls-rebrand/app-store-metadata.en-GB.json",
    "docs/intervls-rebrand/social-and-support-copy.md"
  ])("uses the confirmed support inbox consistently in %s", (path) => {
    const content = readFileSync(resolve(process.cwd(), "..", path), "utf8");
    const addresses = content.match(/[\w.%+-]+@[\w.-]+\.[a-z]{2,}/gi) ?? [];

    expect(addresses.length).toBeGreaterThan(0);
    expect([...new Set(addresses)]).toEqual([siteConfig.supportEmail]);
  });
  it("keeps the new-domain canonical redirect ready while old-domain redirects wait for launch settings", () => {
    const config = JSON.parse(readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"));
    expect(config.redirects).toContainEqual({
      source: "/:path*",
      has: [{ type: "host", value: "www.intervls.com" }],
      destination: "https://intervls.com/:path*",
      permanent: true
    });
  });
  it("serves the waveform SVG at the legacy favicon URL", () => {
    const config = JSON.parse(readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"));
    const waveform = "/brand/intervls-waveform-tab-icon.svg";
    expect(config.rewrites).toContainEqual({ source: "/brand/intervls-tab-icon.svg", destination: waveform });
    const svg = readFileSync(resolve(process.cwd(), `public${waveform}`), "utf8");
    expect(svg).toMatch(/^<svg\b/);
  });
  it("permanently redirects alternate URLs for public pages", () => {
    const config = JSON.parse(readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"));
    expect(config.cleanUrls).toBe(true);
    expect(config.trailingSlash).toBe(false);
    expect(config.redirects).toContainEqual({ source: "/home", destination: "/", permanent: true });
    expect(config.redirects).toContainEqual({ source: "/deduce", destination: "/decifr", permanent: true });
    expect(config.redirects).toContainEqual({ source: "/privacy-choice", destination: "/privacy-choices", permanent: true });
  });
  it("serves the app shell for every supported deep link and lets unknown paths return 404", () => {
    const { rewrites }: { rewrites: { source: string; destination: string }[] } =
      JSON.parse(readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"));
    const shellRoutes = rewrites
      .filter(({ destination }) => destination === "/")
      .map(({ source }) => new RegExp(`^${source}$`));
    const app = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
    const aliases = new Set(["/", "*", "/home", "/deduce", "/privacy-choice"]);
    for (const [, route] of app.matchAll(/<Route path="([^"]+)"/g)) {
      if (aliases.has(route)) continue;
      const path = route.replace(":date", "2026-10-30");
      expect(shellRoutes.some((pattern) => pattern.test(path)), path).toBe(true);
    }
    for (const path of ["/missing", "/missing.js", "/backword/missing", "/info/2026-10-30", "/move", "/recover-history"]) {
      expect(shellRoutes.some((pattern) => pattern.test(path)), path).toBe(false);
    }
    const robots = readFileSync(resolve(process.cwd(), "public/robots.txt"), "utf8");
    expect(robots).not.toMatch(/^Disallow: \/(move|recover-history)$/m);
  });
});
