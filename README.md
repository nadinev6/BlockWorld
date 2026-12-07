<p align="center">
  <img src="public/pwa-192x192.png" alt="Block World Adventures Icon" width="112" height="112" />
</p>

<h1 align="center">Block World Adventures</h1>

<p align="center">
  A bright, wordless, iPad-friendly 3D voxel playground built with plain HTML, CSS, JavaScript, and Three.js.
</p>

<p align="center">
  <a href="https://blockworld.nadine-72e.workers.dev/"><strong>Play Full Game</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="https://codepen.io/editor/N-V-the-sans/pen/01a213de-97b7-7681-ac0e-12ddd1705991"><strong>Legacy CodePen Version</strong></a>
</p>

---

## About

**Block World Adventures** is a gentle 3D sandbox designed for kids under 10 on touchscreens (and just as fun on desktop). Every control is 100% wordless—relying on crisp icons, pixel-art block swatches, tactile drag-and-drop, and synthesized Web Audio sound effects instead of written menus.

## Highlights

- **Four Themed Floating Islands:** Explore **Meadow Village**, **Frosty Island**, **Sky Candy Deck**, and the **Volcano Space Pad**—plus freely roam and build across the ocean and distant outer islands.
- **100% Wordless Glassmorphic HUD:** Icon-driven controls, pixel block swatches, color-coded island teleports, and a collapsible bottom dock with frosted scrollbars and sliders.
- **iPad-First Controls:** Circular analog thumb joystick, pinch/slider zoom calibrated to keep the board framed, smooth 1-block auto-stepping up ledges, and horizontal swatch scrolling that separates cleanly from upward block drag-and-drop.
- **Neutral Explore Mode & Drag-to-Move:** Tapping never spawns accidental blocks. Pick up and move any block, friend, or star freely, drop items into the Trash icon to delete, or toggle explicit Build (Hammer) and Erase modes.
- **Compact 6-Slot Star Case:** Walk into stars or drag them into the top-left Star Case—and drag collected stars back out onto any island to decorate.
- **12 Interactive Voxel Friends:** Tap the unicorn, cat, pups, dragon, knight, princess, fire truck, snowman, cloud buddy, space rover, or treasure chest for a playful spring hop and custom Web Audio sound—or drag them anywhere.
- **Seasons & Custom Gravity:** Toggle between sunny Summer and snowy Winter (complete with falling snow and snowy block swatches), or switch between Feather, Moon, Earth, and Heavy gravity.
- **Fast & Offline-Ready (PWA):** Batched `THREE.InstancedMesh` island terrain (~12 draw calls), automatic `localStorage` world saving, custom Home Screen icons, and offline service worker caching.

## Controls

| Action | iPad / Touch | Desktop |
| --- | --- | --- |
| Move | Left circular thumb joystick | `W` `A` `S` `D` or Arrow keys |
| Look around | Drag on open sky/ground | Click & drag |
| Zoom (Close ↔ Sky) | Pinch or right vertical zoom bar | Scroll wheel or zoom bar |
| Jump | Right Jump button | `Space` |
| Move block / friend / star | Drag directly in Explore mode | Click & drag in Explore mode |
| Play friend hop & sound | Short tap on any friend | Click any friend |
| Place / Erase block | Drag swatch upward, or tap Hammer / Trash | `B` (Build), `E` (Erase), `1`–`9` (Swatches) |
| Toggle bottom dock | Chevron pill | `H` or `Esc` |

## Run Locally

Requires Node.js 18+.

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

To create a production build:

```bash
npm run build
npm run preview
```

## Deploy to Cloudflare Pages

1. Push this repository to GitHub.
2. In the Cloudflare dashboard, open **Workers & Pages → Create → Pages → Connect to Git**.
3. Select this repository and use:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Click **Save and Deploy**. Every push to `main` redeploys automatically.

## Add to iPad Home Screen (PWA)

1. Open [blockworld.nadine-72e.workers.dev](https://blockworld.nadine-72e.workers.dev/) in **Safari** on an iPad or iPhone.
2. Tap the **Share** button (or the in-app install icon in the top-right corner).
3. Choose **Add to Home Screen** to launch full-screen with offline support.

## Legacy CodePen Version

An earlier standalone prototype is also available to view and remix directly on CodePen: [Block World Adventures (Legacy CodePen)](https://codepen.io/editor/N-V-the-sans/pen/01a213de-97b7-7681-ac0e-12ddd1705991).

## Tech Stack

- **HTML5, CSS3 & Vanilla ES Modules** (no UI framework)
- **[Three.js](https://threejs.org/)** (`InstancedMesh`, procedural 16×16 pixel textures, custom gradient sky shader)
- **Web Audio API** (zero external audio files)
- **Vite + `vite-plugin-pwa`** (Workbox offline caching & Web App Manifest)

## License

MIT
