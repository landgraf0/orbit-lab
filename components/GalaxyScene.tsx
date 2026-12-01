"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createGalaxyGeometry, createSatellites, type GalaxyParams } from "@/lib/galaxy";
import { createBlackHole, type BlackHole } from "@/lib/blackHole";

interface Props {
  params: GalaxyParams;
  autoRotate: boolean;
}

export default function GalaxyScene({ params, autoRotate }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const pointsRef = useRef<THREE.Points | null>(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  // Scene, camera, renderer and animation loop: created once.
  // (Satellites use the initial params; the sliders reshape only the main galaxy.)
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.set(4, 3.5, 7);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 2;
    controls.maxDistance = 20;

    const material = new THREE.PointsMaterial({
      size: 0.02,
      sizeAttenuation: true,
      vertexColors: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(new THREE.BufferGeometry(), material);
    pointsRef.current = points;
    scene.add(points);

    // Supermassive black hole at the heart of the main galaxy.
    const holes: BlackHole[] = [];
    const core = createBlackHole(0.28);
    holes.push(core);
    points.add(core.object);

    // 10 smaller galaxies living inside the main one, each with its own black hole.
    const satellites = createSatellites(params).map((spec) => {
      const pivot = new THREE.Group(); // rotates around the main core
      const holder = new THREE.Group(); // sits on the orbit, tilted
      holder.position.x = spec.orbitRadius;
      holder.rotation.copy(spec.tilt);
      const mini = new THREE.Points(createGalaxyGeometry(spec.params), material);
      const hole = createBlackHole(spec.blackHoleSize, spec.params.insideColor);
      holes.push(hole);
      holder.add(mini, hole.object);
      pivot.add(holder);
      pivot.rotation.y = spec.orbitAngle;
      points.add(pivot);
      return { pivot, mini, speed: spec.orbitSpeed, spin: Math.sign(spec.params.spin) };
    });

    const clock = new THREE.Clock();
    const pointer = new THREE.Vector2();
    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX / window.innerWidth - 0.5;
      pointer.y = e.clientY / window.innerHeight - 0.5;
    };

    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };

    // Easter egg: type "bigbang" anywhere to collapse the galaxy and blow it back out.
    const secret = "bigbang";
    let typed = "";
    let bangStart = -1;
    const onKeyDown = (e: KeyboardEvent) => {
      typed = (typed + e.key.toLowerCase()).slice(-secret.length);
      if (typed === secret) bangStart = clock.getElapsedTime();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("resize", onResize);

    let frame = 0;
    const tick = () => {
      const delta = clock.getDelta();
      if (autoRotateRef.current) points.rotation.y += delta * 0.08;
      // Subtle parallax that follows the pointer.
      points.rotation.x += (pointer.y * 0.25 - points.rotation.x) * 0.03;

      for (const s of satellites) {
        s.pivot.rotation.y += delta * s.speed;
        s.mini.rotation.y -= delta * 0.6 * s.spin;
      }
      for (const h of holes) h.update(delta);

      if (bangStart >= 0) {
        const t = clock.getElapsedTime() - bangStart;
        if (t < 0.6) {
          // Collapse into a single point while spinning faster and faster.
          const k = 1 - t / 0.6;
          points.scale.setScalar(Math.max(k * k, 0.001));
          points.rotation.y += delta * 12 * (1 - k);
        } else if (t < 3) {
          // Explode back out with an elastic overshoot.
          const u = (t - 0.6) / 2.4;
          points.scale.setScalar(1 + Math.sin(u * Math.PI * 3) * Math.exp(-u * 4) * 0.6 - Math.exp(-u * 10));
        } else {
          points.scale.setScalar(1);
          bangStart = -1;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      points.geometry.dispose();
      for (const s of satellites) s.mini.geometry.dispose();
      for (const h of holes) h.dispose();
      material.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      pointsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild only the geometry when the galaxy parameters change.
  useEffect(() => {
    const points = pointsRef.current;
    if (!points) return;
    const previous = points.geometry;
    points.geometry = createGalaxyGeometry(params);
    previous.dispose();
  }, [params]);

  return <div ref={mountRef} className="scene" aria-label="Interactive 3D galaxy" />;
}
