# Framme — Instax Collage, SCRL Carousel & Magic FX Studio

**Framme** (`com.framme.studio`) is a 100% offline Android APK crafted with a tactile analog camera aesthetic (including a 1-tap Darkroom toggle).

## Features (v2.0)

- **Mobile-Optimized Studio & 60–120fps GPU Pinch-Zoom**: Collapsible mobile bottom tool sheet giving ~80% of the screen to your canvas, hardware GPU-composited 2-finger pinch zoom & pan, large 44px touch handles, cached backgrounds, and adaptive preview proxy resolution.
- **Unified Layered Studio + Quick Single-Photo Flow**: Jump straight into framing & VFX for one photo, design scrapbook collages, or compose seamless **2–10 slide SCRL-style Instagram carousels**.
- **Parametric Frame Engine with Master ON/OFF Toggle**: Prominent 1-tap **Photo Frame ON/OFF** switch (preserving your settings when turned back on), **Auto-Frame New Photos** toggle, **Disable All Frames** batch action, plus Instax Mini/Square/Wide, Polaroid 600, 35mm Film Strip, Torn Paper, Gallery Mat, Clean Border, material finishes, shadows, anchored chin captions, retro LED date stamps, and saved custom presets.
- **Full 7-Category 100% Offline VFX & Manipulation Studio (45+ Effects)**:
  - **Cleanup & Invisible VFX**: Healing/Patch Removal Brush (objects, logos, power lines, wrinkles, blemishes), Clone Stamp Brush, Skin & Glare Smooth Brush, Barrel/Pincushion Lens Distortion & Keystone Perspective Correction, Color/Lighting Match, and Contact Shadows.
  - **Compositing & Photo Manipulation**: **1-Tap Offline AI Subject Cutout** (bundled Google ML Kit Selfie/Subject Segmentation in APK) + Soft Cutout Refine Brush, **Sky Replacement** (6 built-in skies + custom sky), **Double & Multi-Exposure** Layer Blend Modes, Crowd/Subject Cloning, and Green Screen / Chroma & Luma Key.
  - **Practical & In-Camera VFX**: Fire & Flames, Pyro & Explosions, Smoke & Haze Plumes, Water & Liquid Splashes, Light Painting, Projection Mapping, and Water/Mirror Reflections.
  - **Particles & Simulation**: Embers & Charcoal Ash, Ash Disintegration, Magic Fairy Dust, Energy & Lightning Trails, Dust & Debris, Volumetric God Rays, Ink & Cloud Swirl, and Rain/Snow/Petals/Mist.
  - **Light & Lens FX**: Highlight-Reactive & Tap-Placed Starbursts, Light Leaks, Lens/Anamorphic Flares, Studio Relighting, Rain-on-Lens & Lens Dirt, Chromatic Aberration, Neon Glow, Bokeh, Ethereal Bloom, Film Grading, Halation, Grain, Vignette, and Dust/Scratches.
  - **Motion & Time-Based FX**: Directional/Panning Motion Blur, Zoom/Radial Blur, Stroboscopic Ghost Echoes, Long-Exposure Light Trails, Action Speed Lines, and **Burst Sequence & Stop-Motion Composer** (2–8 photos).
  - **Stylized & Retro FX**: Glitch & Datamosh, Pixel Sort, VHS Tape, CRT Scanlines, Film Burn, Duotone, Infrared Aerochrome, Thermal FLIR Vision, Night Vision (NVG), X-Ray Radiograph, Comic/Halftone, and Hypnagogic Dreamscape.
- **High-Res Static & Animated Exports (Zero Watermark)**:
  - `1x` (1080p) and `2x` (2K HD) PNG/JPEG auto-sliced carousel slides in exact swipe order, plus full stitched panorama strip.
  - Seamless `3–6s` looping **H.264 MP4** (hardware `MediaCodec`/`MediaMuxer` on Android) & **GIF** exports—per-slide loops, Stop-Motion sequences, and gliding **Carousel Pan Reels**.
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
