# Intervls brand kit

The app and website use Sean's supplied wordmarks:

- `intervls-light2.pdf` — original logo for light surfaces.
- `intervls-dark2.png` — original logo for dark surfaces.

Keep these source files unchanged. The importer trims transparent padding in the PDF/SVG layout, gives both appearances the same logical canvas, and preserves the supplied lettering. The dark website SVG embeds the original PNG bytes unchanged. The light website SVG embeds a 2x transparent rendering of the supplied PDF. No wordmark font is substituted or recreated.

These sources contain raster artwork. PDF/SVG containers do not make the lettering vector artwork. The iOS light PDF retains the original PDF drawing; the dark/share PDFs contain the supplied PNG. The catalog's preserve-vector-representation setting retains the PDF containers at runtime; it does not add resolution to embedded images.

`import-manifest.json` records source hashes, transparent crop bounds, image dimensions, and the shared canvas. Larger vector originals can replace these supplied sources in a future update. Current promotional layouts cap the logo size at the supplied PNG's native resolution rather than enlarging it.

## App icon

The Backword target uses `Backword/Resources/IntervlsIcon.icon`. Edit it in Icon Composer. It places the vector coral waveform over black with the waveform layer's glass effects turned off. The XcodeGen spec preserves the package file type that Xcode uses to compile this icon.

`Coral Intervls Waveform Icon.png` supplies the web app icon. `import-icon.swift` takes a centered 1026 × 1026 crop and exports an opaque 1024 × 1024 PNG to `web/public/brand/intervls-icon.png`. The waveform covers about 80% of the icon width. The importer also exports the 180 × 180 Apple touch icon and copies the original `intervls-icon.png` artwork with lettering into the iOS splash image set. Keep both source files unchanged. Earlier versions remain as `IV-icon.png`, `intervls-icon-draft.png`, and `previous-app-icon.png`.

The website favicon is managed separately. To refresh the web app icons and iOS splash artwork from the repository root:

```sh
CLANG_MODULE_CACHE_PATH=/private/tmp/intervls-swift-module-cache \
SWIFT_MODULECACHE_PATH=/private/tmp/intervls-swift-module-cache \
swift docs/intervls-brand/import-icon.swift "$PWD"
```

## Outputs

The browser-tab favicon uses `web/public/brand/intervls-coral-favicon.png`,
linked from `web/index.html`. It takes the 64 × 64 `intervls-tab-icon.png` waveform
crop and uses the red channel to make the dark background transparent. The
900 × 900 source crop begins 180 pixels from the left and 147 from the top
of `Coral Intervls Waveform Icon.png`. The default `web/public/favicon.ico`
contains 16 × 16, 32 × 32, and 64 × 64 copies of the transparent artwork.

The Apple touch icon uses the same waveform artwork as the iOS app icon,
resized to 180 × 180 for Home Screen shortcuts by `import-icon.swift` above.
The importer also exports `web/public/brand/intervls-coral.png` for the game
menu using the same crop and transparency as the iOS sign-in logo.

| Export | Purpose |
| --- | --- |
| `intervls-light.svg` / `.pdf` | Cropped supplied logo on light surfaces |
| `intervls-pro-stripe-902x700.png` | Stripe product image, matching the supplied Backword Pro reference dimensions |
| `intervls-dark.svg` / `.pdf` | Cropped supplied logo on dark surfaces and share cards |
| `social-cover-1640x624.png` | Social cover using the supplied dark logo |
| `Intervals Social Logo.png` | Supplied square website link preview, copied to `web/public/brand/intervls-social-preview-square.png` |
| `social-preview-1200x630.png` | Landscape artwork served at the legacy website preview URL |
| `app-store-header-3840x1646.png` | Product-page promotional header |
| `app-store-header-5244x2950.png` | Larger product-page promotional header |
| `app-store-search-3840x2560.png` | Search promotional artwork |

Regenerate from the repository root:

```sh
CLANG_MODULE_CACHE_PATH=/private/tmp/intervls-swift-module-cache \
SWIFT_MODULECACHE_PATH=/private/tmp/intervls-swift-module-cache \
swift docs/intervls-brand/render-brand.swift "$PWD"
```

This updates the website wordmarks and legacy landscape preview, iOS wordmark image sets, and wordmark-based promotional exports. Outfit is used only for the existing tagline. Game logos, source files, icons, and original screenshots are preserved. Review the updated app in Xcode before release; fresh screenshots/video remain outstanding.

The social artwork uses **Free daily word games to challenge your mind** in
light blue `#7FA9E3` for legibility on the near-black background. Both App Store
header sizes center the coral waveform and Intervls lettering on pure black (`#000000`).
`intervls-coral-header.pdf` contains vector outlines traced from the supplied
logo's transparent crop (`web/public/brand/intervls-coral.png`). The renderer
draws those outlines directly at each export size to keep the edges sharp.
Check both crops in App Store Connect Preview after upload.
Add `--promotional-only` to regenerate only PNG promotional artwork and the
legacy landscape preview while preserving the imported wordmark PDFs/SVGs.

The Stripe image is a separate imagegen export with a white Intervls wordmark
and a trailing gold PRO badge on a near-black background. It is ready for manual
upload to Stripe; the brand renderer does not regenerate it. Its generation
prompt is saved in `stripe-product-prompt.txt`.
