import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(process.cwd(), "..");

describe("supplied app icon import", () => {
  it.runIf(process.platform === "darwin")("exports the web waveform icons, original splash, and transparent menu logo", () => {
    const fixture = mkdtempSync(join(tmpdir(), "intervls-icon-import-"));
    const waveformSource = "docs/intervls-brand/Coral Intervls Waveform Icon.png";
    const splashSource = "docs/intervls-brand/intervls-icon.png";
    const splashOutput = "Backword/Resources/Assets.xcassets/IntervlsSplashLogo.imageset/intervls-splash-logo.png";
    const menuLogoOutput = "web/public/brand/intervls-coral.png";
    const outputs = [
      { path: "web/public/brand/intervls-icon.png", size: 1024 },
      { path: "web/public/apple-touch-icon.png", size: 180 }
    ];
    const legacyIconOutput = "Backword/Resources/Assets.xcassets/AppIcon.appiconset/intervls-icon.png";
    const protectedFiles = [
      "Backword/Resources/IntervlsIcon.icon/icon.json",
      "Backword/Resources/IntervlsIcon.icon/Assets/intervls-coral-waveform.svg",
      "docs/intervls-brand/IV-icon.png",
      "docs/intervls-brand/intervls-icon-draft.png",
      "docs/intervls-brand/previous-app-icon.png",
      "web/public/brand/intervls-tab-icon.png"
    ];
    const sentinel = Buffer.from("Preserve earlier icons and the separate browser-tab artwork.");
    try {
      for (const path of [...outputs.map((output) => output.path), splashOutput, menuLogoOutput, ...protectedFiles]) {
        mkdirSync(dirname(join(fixture, path)), { recursive: true });
        writeFileSync(join(fixture, path), sentinel);
      }
      for (const source of [waveformSource, splashSource]) {
        mkdirSync(dirname(join(fixture, source)), { recursive: true });
        cpSync(resolve(root, source), join(fixture, source));
      }
      mkdirSync(dirname(join(fixture, legacyIconOutput)), { recursive: true });
      execFileSync("/usr/bin/swift", [resolve(root, "docs/intervls-brand/import-icon.swift"), fixture], {
        env: { ...process.env, CLANG_MODULE_CACHE_PATH: join(tmpdir(), "intervls-icon-test-module-cache"), SWIFT_MODULECACHE_PATH: join(tmpdir(), "intervls-icon-test-module-cache") },
        timeout: 30000, stdio: "pipe"
      });
      for (const source of [waveformSource, splashSource]) {
        expect(readFileSync(join(fixture, source)), source).toEqual(readFileSync(resolve(root, source)));
      }
      expect(readFileSync(join(fixture, splashOutput))).toEqual(readFileSync(resolve(root, splashSource)));
      const menuLogo = readFileSync(join(fixture, menuLogoOutput));
      expect(menuLogo).toEqual(readFileSync(resolve(root, menuLogoOutput)));
      expect(menuLogo.readUInt32BE(16)).toBe(700);
      expect(menuLogo.readUInt32BE(20)).toBe(360);
      expect(menuLogo[25]).toBe(6); // RGBA with an alpha channel.
      for (const path of protectedFiles) expect(readFileSync(join(fixture, path)), path).toEqual(sentinel);
      expect(existsSync(join(fixture, legacyIconOutput))).toBe(false);
      for (const { path, size } of outputs) {
        const exported = readFileSync(join(fixture, path));
        expect(exported, path).toEqual(readFileSync(resolve(root, path)));
        expect(exported.readUInt32BE(16)).toBe(size);
        expect(exported.readUInt32BE(20)).toBe(size);
        expect(exported[25]).toBe(2); // RGB without an alpha channel.
      }
    } finally { rmSync(fixture, { recursive: true, force: true }); }
  }, 35000);
});
