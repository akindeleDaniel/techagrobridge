TECHAGROBRIDGE — APPROVED BRAND ASSETS
S06A · A2 bridge-and-field monogram · v1.0

INSTALL
Copy the included brand/ folder into the existing project's assets/ directory.
The result should be assets/brand/stacked-reversed.svg, etc.
Do not overwrite unrelated assets or modify the original approved master artwork.

LOGO VARIANTS
symbol-primary         Teal + lime for light surfaces
symbol-reversed        Cloud white + lime for deep teal surfaces
stacked-primary        Full logo on light surfaces; teal wordmark
stacked-reversed       Full logo on deep teal; cloud white/lime wordmark
horizontal-primary     Compact full logo for light surfaces
horizontal-reversed    Compact full logo for deep teal surfaces
symbol-monochrome-teal / symbol-monochrome-white — single-colour alternate marks

Each is an SVG master plus a transparent PNG alternative.
All lettering in logo masters is outlined from the repository's Plus Jakarta
Sans Bold and Medium fonts, so no separate font is needed to render the artwork.
Approved palette: deep teal #033C43, electric lime #B0D62B, cloud white #F5F8F4.

PLATFORM PNGS
app-icon.png                  1024px square, deep teal background
android-adaptive-foreground.png 1024px transparent with safe-area symbol
android-adaptive-monochrome.png transparent single-colour symbol
favicon.png                   64px square
splash-stacked.png            1024px transparent, full reversed stacked lockup
splash-symbol.png             1024px transparent, native-safe symbol fallback
Set splash and adaptive icon backgrounds to #033C43.
Do not retain an unrelated Android adaptive background image.

PLACEMENT
Startup: full reversed stacked; no forced loading delay.
Welcome/role selection: reversed symbol; retain existing functionality.
Manager overview hero: reversed symbol, no duplicate brand text.
Switch account and desktop sidebar: compact horizontal reversed (primary on light).
Operational pages: no logo; preserve role/title/header/navigation.
App icon/favicon: symbol.
Documents: primary full logo on light surfaces.

NATIVE INTEGRATION
React Native does not generally support rendering local SVG files directly as
ordinary Image sources. Use the existing react-native-svg package to render
approved vectors in a shared BrandLogo component, or the supplied transparent PNGs
where an image is required. Do not install an SVG transformer just for this.
Native Android splash behavior differs from Expo Go: verify a release build.
Use the safe-area symbol native fallback if the OS masks the stacked artwork,
while retaining the full reversed stacked artwork in the app startup UI.
This package is visual assets only; no app code or configuration has been changed.
