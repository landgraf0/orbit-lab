"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createGalaxyGeometry, defaultGalaxy } from "@/lib/galaxy";
import { createBlackHole } from "@/lib/blackHole";

/*
 * Game idea: you are a black hole. Crash into galaxies smaller than you to blow them up
 * and absorb them; crash into bigger ones and you get thrown back and shrink.
 *
 * The player never actually grows on screen. Instead the whole world shrinks around it,
 * so sizes stay close to 1 forever and the game never runs out of float precision.
 */

const PALETTES: [string, string][] = [
  ["#ff7a3d", "#5b6cff"],
  ["#ffd27a", "#ff4f8b"],
  ["#9cf6ff", "#3b4bff"],
  ["#ffffff", "#8a5cff"],
  ["#b8ffb0", "#2fa8ff"],
  ["#ff9ad5", "#7b2cff"],
];
const GALAXY_COUNT = 34;
const EDIBLE = new THREE.Color("#5dffb1");
const DANGER = new THREE.Color("#ff3b4f");

interface Galaxy {
  body: THREE.Points;
  marker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  group: THREE.Group;
  spin: number;
  drift: THREE.Vector3;
}

interface Burst {
  points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  velocities: Float32Array;
  wave: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
}

export interface HudState {
  mass: number; // in billions of suns
  eaten: number;
  message: string;
}

/** Mass is stored in billions of suns; past the named units it switches to powers of ten. */
function formatMass(billions: number): string {
  const units = ["billion", "trillion", "quadrillion", "quintillion", "sextillion"];
  let m = billions;
  let i = 0;
  while (m >= 1000 && i < units.length - 1) {
    m /= 1000;
    i++;
  }
  if (m >= 1000) return `${(billions * 1e9).toExponential(2).replace("e+", "×10^")}`;
  return `${m.toFixed(m < 10 ? 2 : 1)} ${units[i]}`;
}

export default function GalaxyGame() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hud, setHud] = useState<HudState>({ mass: 4, eaten: 0, message: "Steer with WASD, arrow keys or the mouse. Eat the green ones." });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // ---------- renderer / camera ----------
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, mount.clientWidth / mount.clientHeight, 0.1, 400);
    camera.position.set(0, 11, 9);
    camera.lookAt(0, 0, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setClearColor("#030308");
    mount.appendChild(renderer.domElement);

    // Distant stars that never move: gives a sense of depth without affecting gameplay.
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(3000 * 3);
    for (let i = 0; i < starPos.length; i++) starPos[i] = (Math.random() - 0.5) * 300;
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.25, color: "#8890c0" });
    scene.add(new THREE.Points(starGeo, starMat));

    // ---------- player ----------
    const player = createBlackHole(0.25);
    scene.add(player.object);

    // ---------- world (everything that moves and shrinks around the player) ----------
    const world = new THREE.Group();
    scene.add(world);

    // A few galaxy shapes at radius 1, reused (scaled) by every galaxy on screen.
    const shapes = PALETTES.map(([insideColor, outsideColor], i) =>
      createGalaxyGeometry({ ...defaultGalaxy, count: 3500, radius: 1, branches: 2 + (i % 4), spin: 2 + i * 0.6, randomness: 0.3, insideColor, outsideColor }),
    );
    const galaxyMat = new THREE.PointsMaterial({ size: 0.03, vertexColors: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const markerGeo = new THREE.RingGeometry(1.08, 1.14, 64);

    const galaxies: Galaxy[] = [];
    const bursts: Burst[] = [];
    const tmp = new THREE.Vector3();
    const gp = new THREE.Vector3();

    /** World-space (player = origin) position/size → world-group local coordinates. */
    const toLocal = (v: THREE.Vector3) => v.sub(world.position).divideScalar(world.scale.x);

    function spawn(near: boolean) {
      const shape = Math.floor(Math.random() * shapes.length);
      const group = new THREE.Group();
      const body = new THREE.Points(shapes[shape], galaxyMat);
      const marker = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
      marker.rotation.x = -Math.PI / 2;
      group.add(body, marker);
      group.rotation.set((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5);

      // 60% edible, 40% dangerous; dangerous ones get rarer the bigger they are.
      const size = Math.random() < 0.6 ? 0.35 + Math.random() * 0.55 : 1.15 + Math.pow(Math.random(), 2) * 2.5;
      const angle = Math.random() * Math.PI * 2;
      const dist = near ? 5 + Math.random() * 22 : 24 + Math.random() * 8;
      tmp.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      group.position.copy(toLocal(tmp));
      group.scale.setScalar(size / world.scale.x);

      world.add(group);
      galaxies.push({
        body,
        marker,
        group,
        spin: (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.4),
        drift: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4),
      });
    }

    function remove(g: Galaxy) {
      world.remove(g.group);
      g.marker.material.dispose();
      galaxies.splice(galaxies.indexOf(g), 1);
    }

    function explode(g: Galaxy, worldPos: THREE.Vector3, size: number) {
      const n = 2500;
      const src = g.body.geometry.getAttribute("color") as THREE.BufferAttribute;
      const pos = new Float32Array(n * 3);
      const col = new Float32Array(n * 3);
      const vel = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const dir = new THREE.Vector3().randomDirection();
        dir.y *= 0.35;
        const speed = (0.5 + Math.random() * 2.5) * size * 2.2;
        vel.set([dir.x * speed, dir.y * speed, dir.z * speed], i * 3);
        const c = Math.floor(Math.random() * src.count);
        col.set([src.getX(c), src.getY(c), src.getZ(c)], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const wave = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1, 96),
        new THREE.MeshBasicMaterial({ color: "#fff3d6", transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      wave.rotation.x = -Math.PI / 2;
      const holder = new THREE.Group();
      holder.position.copy(toLocal(worldPos.clone()));
      holder.scale.setScalar(1 / world.scale.x);
      holder.add(points, wave);
      world.add(holder);
      bursts.push({ points, velocities: vel, wave, age: 0 });
    }

    for (let i = 0; i < GALAXY_COUNT; i++) spawn(true);

    // ---------- input ----------
    const steer = new THREE.Vector2();
    const onPointerMove = (e: PointerEvent) => {
      const r = mount.getBoundingClientRect();
      steer.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    // Keyboard: WASD or arrow keys. While any is held it overrides the mouse.
    const keys = new Set<string>();
    const KEYMAP: Record<string, string> = { w: "up", arrowup: "up", s: "down", arrowdown: "down", a: "left", arrowleft: "left", d: "right", arrowright: "right" };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = KEYMAP[e.key.toLowerCase()];
      if (!k) return;
      keys.add(k);
      e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = KEYMAP[e.key.toLowerCase()];
      if (k) keys.delete(k);
    };
    const onBlur = () => keys.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("resize", onResize);

    // ---------- game state ----------
    let mass = 4; // billions of suns
    let eaten = 0;
    let pendingGrowth = 1; // world shrink still to apply, animated over a few frames
    let shake = 0;
    let hurtCooldown = 0;
    let message = "";
    let messageTime = 0;
    let hudTimer = 0;
    const velocity = new THREE.Vector3();
    const clock = new THREE.Clock();
    let frame = 0;

    const say = (text: string) => {
      message = text;
      messageTime = 2.2;
    };

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);

      // Steering: the player stays at the origin, the world slides the other way.
      if (keys.size > 0) {
        const kx = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
        const kz = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0);
        tmp.set(kx, 0, kz).normalize().multiplyScalar(7);
      } else {
        const len = Math.min(steer.length(), 1);
        tmp.set(steer.x, 0, steer.y).normalize().multiplyScalar(len * len * 7);
      }
      velocity.lerp(tmp, 1 - Math.exp(-dt * 4));
      world.position.addScaledVector(velocity, -dt);

      // Smooth growth: shrink the world around the origin (the player).
      if (pendingGrowth !== 1) {
        const step = Math.abs(pendingGrowth - 1) < 0.002 ? pendingGrowth : Math.pow(pendingGrowth, Math.min(1, dt * 4));
        world.scale.divideScalar(step);
        world.position.divideScalar(step);
        pendingGrowth /= step;
      }

      // Rebake now and then so local coordinates never explode in magnitude.
      if (world.scale.x < 0.25 || world.scale.x > 4) {
        for (const child of world.children) {
          child.position.multiplyScalar(world.scale.x).add(world.position);
          child.scale.multiplyScalar(world.scale.x);
        }
        world.position.set(0, 0, 0);
        world.scale.setScalar(1);
      }

      player.update(dt);
      hurtCooldown -= dt;

      // Galaxies: spin, drift, collide, recycle.
      for (const g of [...galaxies]) {
        g.body.rotation.y += g.spin * dt;
        g.group.position.addScaledVector(g.drift, dt / world.scale.x);
        const size = g.group.scale.x * world.scale.x;
        const pos = g.group.getWorldPosition(gp);
        let dist = Math.hypot(pos.x, pos.z);
        const edible = size < 1;
        g.marker.material.color.copy(edible ? EDIBLE : DANGER);
        g.marker.material.opacity = edible ? 0.55 : 0.45;

        // Gravity: nearby edible galaxies get dragged into the hole, like a magnet.
        if (edible && dist < 4.5) {
          const pull = (dt * 2.2) / Math.max(dist, 0.5);
          g.group.position.sub(tmp.set(pos.x, 0, pos.z).multiplyScalar(pull / world.scale.x));
          pos.x *= 1 - pull;
          pos.z *= 1 - pull;
          dist = Math.hypot(pos.x, pos.z);
        }

        if (dist < 0.55 + size * 0.35) {
          if (edible) {
            explode(g, pos.clone(), size);
            const growth = Math.sqrt(1 + size * size * 0.35);
            pendingGrowth *= growth;
            mass *= growth * growth;
            eaten++;
            shake = 0.35 + size * 0.5;
            if (eaten % 5 === 0) say(`${eaten} galaxies devoured — keep hunting bigger ones`);
            remove(g);
            spawn(false);
          } else if (hurtCooldown <= 0) {
            // Too big: get thrown away and lose some mass.
            velocity.copy(tmp.set(pos.x, 0, pos.z).normalize().multiplyScalar(-14));
            pendingGrowth *= 0.9;
            mass *= 0.81;
            shake = 0.6;
            hurtCooldown = 0.8;
            say("Too big! Eat more before taking that one on");
          }
          continue;
        }
        // Gone too far, or so small it no longer matters: replace it.
        if (dist > 40 || size < 0.12) {
          remove(g);
          spawn(false);
        }
      }

      // Explosions.
      for (const b of [...bursts]) {
        b.age += dt;
        const p = b.points.geometry.getAttribute("position") as THREE.BufferAttribute;
        const drag = Math.exp(-dt * 1.6);
        for (let i = 0; i < b.velocities.length; i++) {
          (p.array as Float32Array)[i] += b.velocities[i] * dt;
          b.velocities[i] *= drag;
        }
        p.needsUpdate = true;
        b.points.material.opacity = Math.max(0, 1 - b.age / 2.2);
        b.wave.scale.setScalar(1 + b.age * 9);
        b.wave.material.opacity = Math.max(0, 0.9 - b.age * 1.4);
        if (b.age > 2.2) {
          const holder = b.points.parent!;
          world.remove(holder);
          b.points.geometry.dispose();
          b.points.material.dispose();
          b.wave.geometry.dispose();
          b.wave.material.dispose();
          bursts.splice(bursts.indexOf(b), 1);
        }
      }

      // Camera shake.
      shake = Math.max(0, shake - dt * 1.5);
      camera.position.set((Math.random() - 0.5) * shake, 11 + (Math.random() - 0.5) * shake, 9);
      camera.lookAt(0, 0, 0);

      // HUD at ~6 fps, enough for numbers.
      messageTime -= dt;
      hudTimer -= dt;
      if (hudTimer <= 0) {
        hudTimer = 0.15;
        setHud({ mass, eaten, message: messageTime > 0 ? message : "" });
      }

      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", onResize);
      for (const g of [...galaxies]) remove(g);
      shapes.forEach((s) => s.dispose());
      galaxyMat.dispose();
      markerGeo.dispose();
      starGeo.dispose();
      starMat.dispose();
      player.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <>
      <div ref={mountRef} className="scene" aria-label="Black hole game" />
      <div className="hud">
        <div>
          <span>Mass</span>
          <b>{formatMass(hud.mass)} suns</b>
        </div>
        <div>
          <span>Galaxies devoured</span>
          <b>{hud.eaten}</b>
        </div>
      </div>
      {hud.message && <p className="toast">{hud.message}</p>}
    </>
  );
}
