import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { brand } from "./brand";
import { inflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const root = resolve(process.cwd(), "..");
function read(path: string) { return readFileSync(resolve(root, path)); }

// Decode the RGB PNG scanlines to check the exported pixels, including PNG filters.
function pixelBounds(png: Buffer, matches: (r: number, g: number, b: number) => boolean) {
  expect(png[24]).toBe(8);
  expect(png[25]).toBe(2);
  expect(png[28]).toBe(0);
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  const chunks: Buffer[] = [];
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    if (png.toString("ascii", offset + 4, offset + 8) === "IDAT") chunks.push(png.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const data = inflateSync(Buffer.concat(chunks));
  const stride = width * 3;
  let previous = Buffer.alloc(stride), count = 0;
  let minX = width, maxX = -1;
  let minY = height, maxY = -1;
  const matchingRows: number[] = [];
  for (let y = 0; y < height; y++) {
    const start = y * (stride + 1), filter = data[start];
    const row = Buffer.alloc(stride);
    expect(filter).toBeLessThanOrEqual(4);
    for (let x = 0; x < stride; x++) {
      const left = x >= 3 ? row[x - 3] : 0, up = previous[x], corner = x >= 3 ? previous[x - 3] : 0;
      const prediction = left + up - corner;
      const dl = Math.abs(prediction - left), du = Math.abs(prediction - up), dc = Math.abs(prediction - corner);
      const paeth = dl <= du && dl <= dc ? left : du <= dc ? up : corner;
      const adjustment = [0, left, up, Math.floor((left + up) / 2), paeth][filter];
      row[x] = (data[start + 1 + x] + adjustment) & 255;
    }
    const countBeforeRow = count;
    for (let x = 0; x < stride; x += 3) {
      if (matches(row[x], row[x + 1], row[x + 2])) {
        count++;
        minX = Math.min(minX, x / 3);
        maxX = Math.max(maxX, x / 3);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    if (count > countBeforeRow) matchingRows.push(y);
    previous = row;
  }
  return { count, minX, maxX, minY, maxY, matchingRows };
}

const promotionalBlue = [127, 169, 227] as const;
const isPromotionalBlue = (r: number, g: number, b: number) =>
  r === promotionalBlue[0] && g === promotionalBlue[1] && b === promotionalBlue[2];
function luminance(rgb: readonly number[]) {
  const linear = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

describe("Intervls release artifacts", () => {
  it.each([
    "docs/intervls-brand/social-cover-1640x624.png",
    "docs/intervls-brand/social-preview-1200x630.png",
    "web/public/brand/intervls-social-preview.png"
  ])("uses legible light-blue promotional text in %s", (path) => {
    expect(pixelBounds(read(path), isPromotionalBlue).count).toBeGreaterThan(500);
    expect((luminance(promotionalBlue) + 0.05) / (luminance([24, 24, 24]) + 0.05)).toBeGreaterThan(7);
  });
  it("provides a vector master for the coral App Store headers", () => {
    const master = read("docs/intervls-brand/intervls-coral-header.pdf").toString("latin1");
    expect(master).toMatch(/^%PDF-/);
    expect(master).not.toMatch(/\/Subtype\s*\/Image\b/);
  });
  it.each(["app-store-header-3840x1646.png", "app-store-header-5244x2950.png"])(
    "centers the coral waveform above its lettering on pure black in %s",
    (name) => {
      const png = read(`docs/intervls-brand/${name}`);
      const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
      const coral = pixelBounds(png, (r, g, b) => r > 180 && g < 100 && b < 120);
      const bandStarts = coral.matchingRows.filter((row, index, rows) => index === 0 || row > rows[index - 1] + 1);
      expect(bandStarts).toHaveLength(2);
      expect(bandStarts[1] / height).toBeGreaterThan(0.60);
      expect((coral.minX + coral.maxX) / (2 * width)).toBeCloseTo(0.5, 2);
      expect((coral.minY + coral.maxY) / (2 * height)).toBeCloseTo(0.5, 2);
      expect((coral.maxX - coral.minX) / width).toBeGreaterThan(0.38);
      expect(coral.minY / height).toBeGreaterThanOrEqual(0.26);
      expect(coral.maxY / height).toBeLessThanOrEqual(0.74);
      const unexpectedColors = pixelBounds(png, (r, g, b) => {
        const secondaryChannel = Math.max(g, b);
        return secondaryChannel > 0 && r <= 1.5 * secondaryChannel;
      });
      expect(unexpectedColors.count).toBe(0);
    }
  );
  it("keeps the legacy landscape preview identical to the social export", () => {
    expect(read("web/public/brand/intervls-social-preview.png"))
      .toEqual(read("docs/intervls-brand/social-preview-1200x630.png"));
  });
  it("advertises the supplied square wordmark for website link previews", () => {
    const html = new DOMParser().parseFromString(read("web/index.html").toString(), "text/html");
    const image = html.querySelector('meta[property="og:image"]')?.getAttribute("content");
    expect(image).toBe("https://intervls.com/brand/intervls-social-preview-square.png");
    const png = read(`web/public${new URL(image!).pathname}`);
    expect(png).toEqual(read("docs/intervls-brand/Intervals Social Logo.png"));
    expect(png.readUInt32BE(16)).toBe(1024);
    expect(png.readUInt32BE(20)).toBe(1024);
    expect(html.querySelector('meta[property="og:image:width"]')?.getAttribute("content")).toBe("1024");
    expect(html.querySelector('meta[property="og:image:height"]')?.getAttribute("content")).toBe("1024");
    expect(html.querySelector('meta[name="twitter:card"]')?.getAttribute("content")).toBe("summary");
  });
  it("keeps the approved marketing line in launch copy and the artwork renderer", () => {
    const metadata = JSON.parse(read("docs/intervls-rebrand/app-store-metadata.en-GB.json").toString());
    expect(metadata.subtitle).toBe("Free daily word games");
    expect(metadata.description).toMatch(new RegExp(`^${brand.tagline}`));
    for (const path of ["docs/intervls-rebrand/social-and-support-copy.md", "docs/intervls-rebrand/capture-manifest.json", "docs/intervls-brand/render-brand.swift"]) {
      const copy = read(path).toString();
      expect(copy).toContain(brand.tagline);
      expect(copy).not.toMatch(/daily (?:word game )?ritual/i);
    }
  });
  it("supplies store copy within Apple's field limits and retains purchase identity", () => {
    const metadata = JSON.parse(read("docs/intervls-rebrand/app-store-metadata.en-GB.json").toString());
    expect(metadata.name).toBe(brand.name);
    expect(metadata.subscription_group_display_name).toBe(brand.proName);
    expect(metadata.subscriptions.map((item: { display_name: string }) => item.display_name)).toEqual(["Intervls Pro Monthly", "Intervls Pro Annual"]);
    for (const [key, max] of [["name", 30], ["subtitle", 30], ["promotional_text", 170], ["keywords", 100], ["description", 4000], ["whats_new", 4000]] as const) {
      expect(metadata[key].length, key).toBeLessThanOrEqual(max);
      expect(metadata[key].length, key).toBeGreaterThan(0);
    }
    expect(metadata.bundle_id).toBe("com.backword.app");
    expect(metadata.app_store_id).toBe("6773428497");
    expect(metadata.release_option).toBe("MANUAL");
    expect(metadata.subscriptions.map((item: { product_id: string }) => item.product_id)).toEqual(["com.backword.monthlypro", "com.backword.annualpro"]);
    expect(metadata.support_email).toBe("support@intervls.com");
    expect(metadata.description).toContain("Backword: guess");
    expect(metadata.description).toContain("Midword: find");
  });

  it("explains the guest-history reset consistently without promising a recovery flow", () => {
    const metadata = JSON.parse(read("docs/intervls-rebrand/app-store-metadata.en-GB.json").toString());
    expect(metadata.review_notes).toContain("browser-only history and unsynced saves do not transfer");
    expect(metadata.review_notes).toContain("iOS update retains existing local data");
    const support = read("docs/intervls-rebrand/social-and-support-copy.md").toString();
    expect(support).toContain("History already synced to your account");
    expect(support).toContain("There is no self-service transfer or recovery screen.");
    expect(support).not.toMatch(/recover-history|Sync and check my saves/);
  });
  it.each([
    ["web/public/brand/intervls-icon.png", 1024, 1024],
    ["web/public/apple-touch-icon.png", 180, 180],
    ["docs/intervls-brand/social-cover-1640x624.png", 1640, 624],
    ["web/public/brand/intervls-social-preview.png", 1200, 630],
    ["docs/intervls-brand/app-store-header-3840x1646.png", 3840, 1646],
    ["docs/intervls-brand/app-store-header-5244x2950.png", 5244, 2950],
    ["docs/intervls-brand/app-store-search-3840x2560.png", 3840, 2560]
  ])("exports %s at its declared dimensions with no alpha channel", (path, width, height) => {
    const png = read(path);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(width);
    expect(png.readUInt32BE(20)).toBe(height);
    expect(png[25]).toBe(2); // Truecolour RGB, without an alpha channel.
  });
  it("records Home and iPad as ready for review and keeps the other captures pending", () => {
    const manifest = JSON.parse(read("docs/intervls-rebrand/capture-manifest.json").toString());
    expect(manifest.status).toBe("partially_refreshed_pending_review");
    expect(manifest.screenshots).toHaveLength(9);
    expect(manifest.screenshots.find((image: { key: string }) => image.key === "home").status).toBe("ready_for_review");
    expect(manifest.screenshots.find((image: { key: string }) => image.key === "ipad").status).toBe("ready_for_review");
    expect(manifest.screenshots.filter((image: { key: string }) => !["home", "ipad"].includes(image.key))
      .every((image: { status: string }) => image.status === "awaiting_fresh_capture")).toBe(true);
    expect(manifest.website_assets).toContain("web/public/screenshots/home.png");
    expect(manifest.website_assets).not.toContain("web/public/screenshots/home.mp4");
  });
  it.each(["home", "ipad"])("supplies refreshed %s artwork at its declared size with its source preserved", (key) => {
    const manifest = JSON.parse(read("docs/intervls-rebrand/capture-manifest.json").toString());
    const image = manifest.screenshots.find((entry: { key: string }) => entry.key === key);
    const exported = read(`${manifest.release_root}/${image.file}`);
    expect(exported.subarray(1, 4).toString()).toBe("PNG");
    expect(exported.readUInt32BE(16)).toBe(image.width);
    expect(exported.readUInt32BE(20)).toBe(image.height);
    expect(exported[25]).toBe(2);
    expect(exported.equals(read(`${manifest.release_root}/generated/${key}.png`))).toBe(true);
    expect(createHash("sha256").update(read(`${manifest.release_root}/${image.source}`)).digest("hex"))
      .toBe(image.source_sha256);
  });
  it("selects the flat vector waveform from Icon Composer as the iOS app icon", () => {
    const directory = "Backword/Resources/IntervlsIcon.icon";
    const icon = JSON.parse(read(`${directory}/icon.json`).toString());
    const waveform = icon.groups[0].layers[0];
    expect(icon.fill.solid).toBe("gray:0.00000,1.00000");
    expect(waveform).toMatchObject({ "image-name": "intervls-coral-waveform.svg", glass: false, hidden: false });

    const svg = new DOMParser().parseFromString(read(`${directory}/Assets/${waveform["image-name"]}`).toString(), "image/svg+xml");
    expect(svg.documentElement.getAttribute("viewBox")).toBe("0 0 1024 1024");
    expect(svg.querySelectorAll("path")).toHaveLength(6);
    expect(svg.querySelector("image")).toBeNull();

    const project = read("Backword.xcodeproj/project.pbxproj").toString();
    expect(project).toContain("lastKnownFileType = folder.iconcomposer.icon; path = IntervlsIcon.icon;");
    expect(project.match(/ASSETCATALOG_COMPILER_APPICON_NAME = IntervlsIcon;/g)).toHaveLength(2);
    expect(read("project.yml").toString()).toContain("ASSETCATALOG_COMPILER_APPICON_NAME: IntervlsIcon");
  });
  it("preserves the original lockup on the iOS splash", () => {
    const original = read("docs/intervls-brand/intervls-icon.png");
    const splashDirectory = "Backword/Resources/Assets.xcassets/IntervlsSplashLogo.imageset";
    const splashCatalog = JSON.parse(read(`${splashDirectory}/Contents.json`).toString());
    expect(read(`${splashDirectory}/${splashCatalog.images[0].filename}`).equals(original)).toBe(true);
  });
  it.each([
    "web/public/brand/intervls-icon.png",
    "web/public/apple-touch-icon.png"
  ])("centres the coral waveform across about 80 percent of the icon width in %s", (path) => {
    const icon = read(path);
    const width = icon.readUInt32BE(16);
    const waveform = pixelBounds(icon, (r, g, b) => r > 150 && r > g * 2 && r > b * 2);

    const waveformWidth = waveform.maxX - waveform.minX + 1;
    expect(Math.abs(waveformWidth - width * 0.8)).toBeLessThanOrEqual(2);
    expect((waveform.minX + waveform.maxX + 1) / (2 * width)).toBeCloseTo(0.5, 2);
  });
  it("links the browser tab to a transparent waveform PNG at a fresh URL", () => {
    const html = new DOMParser().parseFromString(read("web/index.html").toString(), "text/html");
    const favicons = html.querySelectorAll('link[rel="icon"]');
    expect(favicons).toHaveLength(1);
    const favicon = favicons[0];
    expect(favicon.getAttribute("href")).toBe("/brand/intervls-coral-favicon.png");
    expect(favicon.getAttribute("type")).toBe("image/png");
    expect(favicon.getAttribute("sizes")).toBe("64x64");

    const png = read(`web/public${favicon.getAttribute("href")}`);
    expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(png.readUInt32BE(16)).toBe(64);
    expect(png.readUInt32BE(20)).toBe(64);
    expect(png[25]).toBe(6); // RGBA with an alpha channel.
  });
  it("serves a default favicon with the same waveform artwork", () => {
    const ico = read("web/public/favicon.ico");
    expect(ico.subarray(0, 6)).toEqual(Buffer.from([0, 0, 1, 0, 3, 0]));
    const sizes = [16, 32, 64];
    const images = sizes.map((size, index) => {
      const entry = 6 + index * 16;
      expect(ico[entry]).toBe(size);
      expect(ico[entry + 1]).toBe(size);
      const length = ico.readUInt32LE(entry + 8);
      const offset = ico.readUInt32LE(entry + 12);
      const png = ico.subarray(offset, offset + length);
      expect(png.readUInt32BE(16)).toBe(size);
      expect(png.readUInt32BE(20)).toBe(size);
      return png;
    });
    expect(images[2]).toEqual(read("web/public/brand/intervls-coral-favicon.png"));
  });
  it.runIf(process.platform === "darwin")("uses a 180px export of the supplied Intervls icon for Apple Home Screen shortcuts", () => {
    const html = new DOMParser().parseFromString(read("web/index.html").toString(), "text/html");
    const icon = html.querySelector('link[rel="apple-touch-icon"]');
    expect(icon?.getAttribute("href")).toBe("/apple-touch-icon.png");
    expect(icon?.getAttribute("sizes")).toBe("180x180");
    const fixture = mkdtempSync(join(tmpdir(), "intervls-touch-icon-"));
    try {
      const expected = join(fixture, "apple-touch-icon.png");
      execFileSync("/usr/bin/sips", ["-z", "180", "180", resolve(root, "web/public/brand/intervls-icon.png"), "--out", expected], { stdio: "pipe" });
      expect(read(`web/public${icon?.getAttribute("href")}`).equals(readFileSync(expected))).toBe(true);
    } finally { rmSync(fixture, { recursive: true, force: true }); }
  });
  it("ships self-contained supplied wordmarks and keeps the old game asset", () => {
    for (const appearance of ["light", "dark"]) {
      const svg = read(`web/public/brand/intervls-${appearance}.svg`).toString();
      const document = new DOMParser().parseFromString(svg, "image/svg+xml");
      expect(document.documentElement.getAttribute("aria-label")).toBe("Intervls");
      expect(document.querySelector("image")?.getAttribute("href")?.startsWith("data:image/png;base64,")).toBe(true);
      expect(document.querySelector("text")).toBeNull();
      expect(document.querySelector("path")).toBeNull();
    }
    const catalog = JSON.parse(read("Backword/Resources/Assets.xcassets/IntervlsLogo.imageset/Contents.json").toString());
    expect(catalog.images).toHaveLength(2);
    expect(catalog.properties["preserves-vector-representation"]).toBe(true);
    expect(read("web/public/brand/backword-logo.png").length).toBeGreaterThan(0);
  });
});
