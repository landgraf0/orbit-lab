"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { defaultGalaxy, type GalaxyParams } from "@/lib/galaxy";

// three.js needs the browser (WebGL), so the scene is rendered client-side only.
const GalaxyScene = dynamic(() => import("@/components/GalaxyScene"), { ssr: false });

type NumericKey = "branches" | "spin" | "randomness" | "radius";

const sliders: { key: NumericKey; label: string; min: number; max: number; step: number }[] = [
  { key: "branches", label: "Arms", min: 2, max: 8, step: 1 },
  { key: "spin", label: "Spin", min: -3, max: 3, step: 0.1 },
  { key: "randomness", label: "Scatter", min: 0, max: 1, step: 0.01 },
  { key: "radius", label: "Radius", min: 2, max: 10, step: 0.5 },
];

export default function Home() {
  const [params, setParams] = useState<GalaxyParams>(defaultGalaxy);
  const [autoRotate, setAutoRotate] = useState(true);

  const update = <K extends keyof GalaxyParams>(key: K, value: GalaxyParams[K]) =>
    setParams((p) => ({ ...p, [key]: value }));

  return (
    <main>
      <GalaxyScene params={params} autoRotate={autoRotate} />

      <section className="hero">
        <p className="eyebrow">Next.js · TypeScript · three.js</p>
        <h1>Orbit Lab</h1>
        <p>A real-time spiral galaxy with 10 satellite galaxies and supermassive black holes. Drag to orbit, scroll to zoom.</p>
      </section>

      <Link className="mode-link" href="/play">Play: become the black hole →</Link>

      <aside className="panel">
        {sliders.map((s) => (
          <label key={s.key}>
            <span>
              {s.label} <b>{params[s.key]}</b>
            </span>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={params[s.key]}
              onChange={(e) => update(s.key, Number(e.target.value))}
            />
          </label>
        ))}
        <div className="colors">
          <label>
            Core <input type="color" value={params.insideColor} onChange={(e) => update("insideColor", e.target.value)} />
          </label>
          <label>
            Edge <input type="color" value={params.outsideColor} onChange={(e) => update("outsideColor", e.target.value)} />
          </label>
        </div>
        <div className="actions">
          <button onClick={() => setAutoRotate((v) => !v)}>{autoRotate ? "Pause" : "Rotate"}</button>
          <button onClick={() => setParams(defaultGalaxy)}>Reset</button>
        </div>
      </aside>
    </main>
  );
}
