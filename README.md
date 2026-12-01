# 🌌 Orbit Lab

**Live demo:** https://landgraf0.github.io/orbit-lab/ · **Game:** https://landgraf0.github.io/orbit-lab/play

An interactive universe rendered in real time with **three.js**, built on **Next.js (App Router)** and **TypeScript**. It has two modes: a galaxy **playground** you can tweak live, and **Devour**, a game where you are a black hole eating your way up the cosmic food chain.

## 🎮 Devour (game mode)

You are a supermassive black hole.

- **Green** galaxies are smaller than you: crash into them to blow them up and grow.
- **Red** galaxies are bigger: hit one and you get thrown back and lose mass.
- Nearby edible galaxies are pulled in by your gravity.
- As you grow, red galaxies turn green and bigger ones appear further out — the game never ends.

**Controls:** WASD or arrow keys · or steer with the mouse.

## 🌀 Playground

- Main spiral galaxy with 60,000 particles and live controls (arms, spin, scatter, radius, colors)
- 10 satellite galaxies orbiting inside it, each with its own black hole
- Supermassive black holes with event horizon, photon ring and spinning accretion disk
- Orbit controls (drag to rotate, scroll to zoom) and pointer parallax
- Secret easter egg: type `bigbang`

## 🧱 Tech stack

- [Next.js](https://nextjs.org/) (App Router, static export)
- [React](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/) (strict mode)
- [three.js](https://threejs.org/)
- GitHub Actions → GitHub Pages (auto deploy on every push to `main`)

## 🚀 Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (playground) or [http://localhost:3000/play](http://localhost:3000/play) (game).

## 📁 Structure

```
app/
  page.tsx            # Playground UI + controls panel
  play/page.tsx       # Devour game page
  layout.tsx          # Root layout and metadata
  globals.css         # Styles
components/
  GalaxyScene.tsx     # Playground scene: main galaxy, satellites, black holes
  GalaxyGame.tsx      # Game loop: input, collisions, growth, explosions, HUD
lib/
  galaxy.ts           # Procedural spiral galaxy + satellite generator
  blackHole.ts        # Black hole: horizon, photon ring, accretion disk
.github/workflows/
  deploy.yml          # Build and deploy to GitHub Pages
```

## 🛠️ How it works

**Galaxies.** `lib/galaxy.ts` distributes particles along N spiral arms. Each particle's angle is offset by its distance from the center (radius × spin), and a power curve biases the random scatter so stars cluster tightly around each arm. Colors are interpolated from the core to the edge.

**Infinite growth without precision issues.** In Devour the player never actually grows: it stays at the origin while the whole world shrinks and slides around it. Sizes on screen stay close to 1 forever, and the world group is periodically "rebaked" so local coordinates never blow up — so you can keep eating forever without floating-point problems.

**Explosions.** Each eaten galaxy becomes a burst of particles sampled from its own colors, with drag and fade-out, plus an expanding shockwave ring and camera shake.

## 🗺️ Roadmap

- [ ] AI-controlled rival black holes
- [ ] Live mass leaderboard
- [ ] Online multiplayer (authoritative WebSocket server)
