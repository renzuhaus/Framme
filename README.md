# Framme — Instax Collage, SCRL Carousel & Magic FX Studio

**Framme** (`com.framme.studio`) is a 100% offline Android APK crafted with a tactile analog camera aesthetic (including a 1-tap Darkroom toggle).

## Features

- **Unified Layered Studio + Quick Single-Photo Flow**: Jump straight into framing & FX for one photo, design scrapbook collages, or compose seamless **2–10 slide SCRL-style Instagram carousels**.
- **Parametric Frame Engine + Saved Presets**: Instax Mini, Instax Square, Instax Wide, Polaroid 600, 35mm Film Strip with sprockets, Torn/Deckled Paper Edge, Classic Gallery Mat, Clean Border, and Borderless—with customizable chin/border widths, gradients, patterns, finishes (Matte, Glossy, Aged, Linen, Holographic), shadows, anchored chin captions, retro LED date stamps, inner photo pan/zoom crop, and saved custom presets.
- **Interactive Magical, Elemental & Analog FX**:
  - **Magical**: Highlight-reactive & tap-to-place **Starburst / Kira-Kira Glints**, **Fairy Dust**, **Dreamy Bokeh** (circle/star/heart/hex), **Ethereal Aura**, **Prism Flare**.
  - **Elemental**: Animated **Fire & Flame Wisps**, dual-layer **Embers & Floating Charcoal Ash**, **Mist / Sakura Petals / Snow**.
  - **Analog**: Draggable **Light Leaks**, **Instax & Film Color Grading**, **Film Grain**, **Halation**, **Vignette**, **Dust & Scratches**.
  - Stack effects **per-photo** or **canvas-wide** (spilling across frames & seams), shuffle seeds, hold-to-compare, save custom FX recipes, apply FX across all photos, and paint/erase with a **Soft Mask Brush**.
- **High-Res Static & Animated Exports (Zero Watermark)**:
  - `1x` (1080p) and `2x` (2K HD) PNG/JPEG auto-sliced carousel slides in exact swipe order, plus full stitched panorama strip.
  - Seamless `3–6s` looping **H.264 MP4** (hardware `MediaCodec`/`MediaMuxer` on Android) & **GIF** exports—both per-slide loops and gliding **Carousel Pan Reels**.
  - Built-in **Instagram Swipe Simulator** and Pan Reel preview.

---

## Building the Android APK via GitHub Actions (No Local Android SDK Needed)

1. Push this repository to GitHub (`main` or `master` branch).
2. Wait ~2–3 minutes for **Actions → Build Framme Android Release APK** to finish.
3. Download **`Framme-release.apk`** directly in 1 tap from **Releases → Framme — Latest Android APK** (or download the `Framme-release-apk` artifact from the Actions run) and install it on your Android 10+ phone.

### Optional: Pinning a Persistent Release Keystore (For Seamless In-Place Upgrades)

By default, GitHub Actions auto-generates a self-signed release keystore so your very first build succeeds immediately. To keep the same signing certificate across future updates (so you don't need to uninstall before upgrading), generate a keystore once and add four GitHub repository secrets:

```bash
keytool -genkeypair -v -keystore framme-release.jks -storetype PKCS12 -keyalg RSA -keysize 2048 -validity 10000 -alias framme
base64 -w 0 framme-release.jks
```

Add these under **GitHub Repo → Settings → Secrets and variables → Actions**:
- `KEYSTORE_BASE64`: base64 contents of `framme-release.jks`
- `KEYSTORE_PASSWORD`: your keystore password
- `KEY_ALIAS`: `framme`
- `KEY_PASSWORD`: your key password

---

## Local Development & Testing

```bash
npm install
npm run dev      # Live studio preview in browser
npm test         # Run unit & engine tests (Vitest)
npm run build    # TypeScript strict check + production Vite bundle
npx cap sync android
```
