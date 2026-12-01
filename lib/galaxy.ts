import * as THREE from "three";

export interface GalaxyParams {
  count: number;
  radius: number;
  branches: number;
  spin: number;
  randomness: number;
  randomnessPower: number;
  insideColor: string;
  outsideColor: string;
}

export const defaultGalaxy: GalaxyParams = {
  count: 60000,
  radius: 6,
  branches: 4,
  spin: 1.1,
  randomness: 0.35,
  randomnessPower: 3,
  insideColor: "#ff7a3d",
  outsideColor: "#5b6cff",
};

/** Random offset biased towards 0, so stars cluster around each arm. */
function scatter(power: number, amount: number, radius: number): number {
  const sign = Math.random() < 0.5 ? -1 : 1;
  return Math.pow(Math.random(), power) * sign * amount * radius;
}

/** Builds a spiral-galaxy point cloud with per-vertex colors. */
export function createGalaxyGeometry(p: GalaxyParams): THREE.BufferGeometry {
  const positions = new Float32Array(p.count * 3);
  const colors = new Float32Array(p.count * 3);
  const inside = new THREE.Color(p.insideColor);
  const outside = new THREE.Color(p.outsideColor);
  const mixed = new THREE.Color();

  for (let i = 0; i < p.count; i++) {
    const i3 = i * 3;
    const r = Math.random() * p.radius;
    const branchAngle = ((i % p.branches) / p.branches) * Math.PI * 2;
    const spinAngle = r * p.spin;

    positions[i3] = Math.cos(branchAngle + spinAngle) * r + scatter(p.randomnessPower, p.randomness, r);
    positions[i3 + 1] = scatter(p.randomnessPower, p.randomness * 0.6, r);
    positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * r + scatter(p.randomnessPower, p.randomness, r);

    mixed.copy(inside).lerp(outside, r / p.radius);
    colors[i3] = mixed.r;
    colors[i3 + 1] = mixed.g;
    colors[i3 + 2] = mixed.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}
