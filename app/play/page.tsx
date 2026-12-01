"use client";

import dynamic from "next/dynamic";
import Link from "next/link";

const GalaxyGame = dynamic(() => import("@/components/GalaxyGame"), { ssr: false });

export default function Play() {
  return (
    <main>
      <GalaxyGame />
      <section className="hero small">
        <p className="eyebrow">Orbit Lab · Game mode</p>
        <h1>Devour</h1>
        <p>You are a black hole. Crash into green galaxies to blow them up and grow. Red ones are bigger than you — for now. Move with WASD, arrow keys or the mouse.</p>
      </section>
      <Link className="mode-link" href="/">← Back to the playground</Link>
    </main>
  );
}
