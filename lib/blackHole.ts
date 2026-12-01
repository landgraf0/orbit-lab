import * as THREE from "three";

export interface BlackHole {
  object: THREE.Group;
  /** Spins the accretion disk; call every frame. */
  update(delta: number): void;
  dispose(): void;
}

/**
 * A supermassive black hole: an event horizon that hides everything behind it,
 * a thin bright photon ring, and a hot accretion disk that spins faster near the center.
 */
export function createBlackHole(size: number, diskColor = "#ffb36b"): BlackHole {
  const group = new THREE.Group();

  // Event horizon: pure black and depth-writing, so stars behind it disappear.
  const horizonGeo = new THREE.SphereGeometry(size, 48, 48);
  const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  group.add(new THREE.Mesh(horizonGeo, horizonMat));

  // Photon ring: light orbiting right at the edge of the horizon.
  const ringGeo = new THREE.TorusGeometry(size * 1.08, size * 0.035, 12, 96);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff1dc, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  // Accretion disk: particles from white-hot (inner) to deep red (outer).
  const count = Math.round(4000 + size * 9000);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const hot = new THREE.Color("#ffffff");
  const warm = new THREE.Color(diskColor);
  const cold = new THREE.Color("#7a1a12");
  const c = new THREE.Color();
  const inner = size * 1.4;
  const outer = size * 4.5;

  for (let i = 0; i < count; i++) {
    const t = Math.pow(Math.random(), 1.8); // denser near the center
    const r = inner + t * (outer - inner);
    const a = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = (Math.random() - 0.5) * size * 0.12 * (1 - t);
    positions[i * 3 + 2] = Math.sin(a) * r;
    if (t < 0.3) c.copy(hot).lerp(warm, t / 0.3);
    else c.copy(warm).lerp(cold, (t - 0.3) / 0.7);
    colors.set([c.r, c.g, c.b], i * 3);
  }

  const diskGeo = new THREE.BufferGeometry();
  diskGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  diskGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const diskMat = new THREE.PointsMaterial({
    size: Math.max(0.012, size * 0.04),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  // Two layers spinning at different speeds fake the faster inner orbits.
  const diskInner = new THREE.Points(diskGeo, diskMat);
  const diskOuter = new THREE.Points(diskGeo, diskMat);
  diskOuter.scale.setScalar(1.15);
  group.add(diskInner, diskOuter);

  // Slight tilt so the disk reads as 3D from the default camera.
  group.rotation.z = 0.25;

  return {
    object: group,
    update(delta) {
      diskInner.rotation.y += delta * 2.2;
      diskOuter.rotation.y += delta * 1.1;
    },
    dispose() {
      horizonGeo.dispose();
      horizonMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      diskGeo.dispose();
      diskMat.dispose();
    },
  };
}
