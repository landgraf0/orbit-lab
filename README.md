# 🌌 Orbit Lab

An interactive **3D spiral galaxy** rendered in real time with **three.js**, built on **Next.js (App Router)** and **TypeScript**.

Tweak the galaxy live — number of arms, spin, scatter, radius and colors — and orbit around it with the mouse.

## ✨ Features

- 60,000 particles generated procedurally with per-vertex color gradients
- Orbit controls with damping (drag to rotate, scroll to zoom)
- Pointer-driven parallax and optional auto-rotation
- Live controls panel; only the geometry is rebuilt on change (no scene re-creation)
- Proper cleanup of WebGL resources on unmount
- Responsive layout

## 🧱 Tech stack

- [Next.js](https://nextjs.org/) (App Router)
- [React](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/) (strict mode)
- [three.js](https://threejs.org/)

## 🚀 Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 📁 Structure

```
app/
  layout.tsx          # Root layout and metadata
  page.tsx            # UI + controls panel
  globals.css         # Styles
components/
  GalaxyScene.tsx     # three.js scene, camera, renderer, animation loop
lib/
  galaxy.ts           # Procedural galaxy geometry generator
```

## 🛠️ How it works

`lib/galaxy.ts` distributes particles along N spiral arms. Each particle's angle is offset by its distance from the center (radius × spin), and a power curve biases the random scatter so stars cluster tightly around each arm. Colors are interpolated from the core to the edge.

`GalaxyScene.tsx` creates the scene once and keeps the render loop running; when the parameters change, only the BufferGeometry is swapped and the old one is disposed.
