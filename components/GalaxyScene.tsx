"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createGalaxyGeometry, type GalaxyParams } from "@/lib/galaxy";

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

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let frame = 0;
    const tick = () => {
      const delta = clock.getDelta();
      if (autoRotateRef.current) points.rotation.y += delta * 0.08;
      // Subtle parallax that follows the pointer.
      points.rotation.x += (pointer.y * 0.25 - points.rotation.x) * 0.03;
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      points.geometry.dispose();
      material.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      pointsRef.current = null;
    };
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
