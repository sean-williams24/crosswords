# Intervls App Store artwork

Refreshed 13 December 2026 from the three supplied captures. Ready for review.

| Placement | Upload PNG | Headline |
| --- | --- | --- |
| iPhone Home | [1206 × 2622 PNG](upload-ready/iphone-6.1-6.3/01-home-1206x2622.png) | Five free / daily games |
| iPhone Decifr | [1206 × 2622 PNG](upload-ready/iphone-6.1-6.3/10-decifr-1206x2622.png) | Crack the six-letter word |
| iPad Home | [2064 × 2752 PNG](upload-ready/ipad-13/05-ipad-2064x2752.png) | Free daily word games / to challenge your mind |

Original captures are preserved byte-for-byte in `sources/`: Home and Decifr
are 1170 × 2532; iPad is 2064 × 2752. Native Core Graphics renderers retain the
approved blue-to-navy background, matte black devices and Outfit Bold headlines.
Each screenshot is downsampled once, with its aspect ratio preserved. The iPad
renderer masks the simulator resize handle over empty background in the corner.
No image generation was used.

To reproduce from the repository root:

```sh
swift output/app-store/intervls/render-iphone.swift "$PWD/output/app-store/intervls" home decifr
swift output/app-store/intervls/render-ipad.swift "$PWD/output/app-store/intervls"
```

Each `generated/` master matches its upload PNG. The per-placement validation
JSON files record dimensions, hashes, source preservation and visual review.
`CrosswordsTests/AppStoreScreenshotAssetsTests.swift` checks export dimensions,
opaque sRGB encoding, matching masters and manifest source hashes.

Previous November originals and exports are retained locally under the ignored
`previous-exports/2026-11-04/` folder. The historical October set is unchanged.
Other placements remain pending fresh captures in
`docs/intervls-rebrand/capture-manifest.json`. No app build or simulator was run;
these files have not been uploaded to App Store Connect or committed.
