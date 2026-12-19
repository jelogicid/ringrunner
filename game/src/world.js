// Procedural tropical archipelago terrain, volcano, lighthouse, runway, and cloud bank.

import { createRng, fbm2D } from './random.js';

export function createWorld(seed = 1) {
  const rng = createRng(seed);

  const islands = [
    { name: 'Courier Airfield', cx: 0, cz: 0, rx: 190, rz: 240, peak: 14, flatRunway: true },
    { name: 'Mount Caldera', cx: 360, cz: 580, rx: 280, rz: 260, peak: 235, volcano: true },
    { name: 'Beacon Point', cx: -350, cz: 300, rx: 150, rz: 150, peak: 42, lighthouse: true },
    { name: 'Emerald Atoll', cx: -460, cz: -320, rx: 210, rz: 180, peak: 78 },
    { name: 'Suncrest Isle', cx: 450, cz: -280, rx: 200, rz: 220, peak: 92 },
    { name: 'Northwind Cay', cx: 60, cz: 1020, rx: 230, rz: 170, peak: 84 },
    { name: 'Coral Reefs', cx: -220, cz: 760, rx: 140, rz: 130, peak: 48 },
  ];

  const runway = {
    cx: 0,
    cz: 0,
    halfW: 16,
    halfL: 155,
    y: 8.2,
    headingDeg: 0,
  };

  const lighthouse = {
    x: -350,
    z: 300,
    baseY: 0,
    height: 68,
    radius: 10,
  };

  const volcano = {
    x: 360,
    z: 580,
    craterY: 205,
    rimY: 232,
  };

  function getTerrainHeight(x, z) {
    let h = -8;
    for (const isl of islands) {
      const dx = (x - isl.cx) / isl.rx;
      const dz = (z - isl.cz) / isl.rz;
      const distSq = dx * dx + dz * dz;
      if (distSq > 1.35) continue;

      const dist = Math.sqrt(distSq);
      const falloff = Math.max(0, 1 - dist);
      const n = fbm2D(x * 0.008, z * 0.008, seed + 17, 3);
      let elev = Math.pow(falloff, 1.35) * isl.peak * (0.68 + 0.62 * n);

      if (isl.volcano) {
        const cone = Math.max(0, 1 - dist * 1.15);
        elev = Math.pow(cone, 1.15) * isl.peak + (n - 0.5) * 26 * falloff;
        if (dist < 0.16) {
          const rim = (0.16 - dist) / 0.16;
          elev -= rim * 34;
        }
      }

      if (isl.flatRunway) {
        const rx = Math.abs(x - runway.cx);
        const rz = Math.abs(z - runway.cz);
        if (rx < runway.halfW + 34 && rz < runway.halfL + 34) {
          const blend = Math.max(
            Math.max(0, rx - runway.halfW - 10) / 24,
            Math.max(0, rz - runway.halfL - 10) / 24,
          );
          const t = Math.min(1, blend);
          elev = runway.y * (1 - t) + elev * t;
        }
      }

      if (elev > h) h = elev;
    }
    return h;
  }

  lighthouse.baseY = Math.max(6, getTerrainHeight(lighthouse.x, lighthouse.z));

  const triangles = [];
  const step = 42;
  for (const isl of islands) {
    const minX = Math.floor((isl.cx - isl.rx * 1.12) / step) * step;
    const maxX = Math.ceil((isl.cx + isl.rx * 1.12) / step) * step;
    const minZ = Math.floor((isl.cz - isl.rz * 1.12) / step) * step;
    const maxZ = Math.ceil((isl.cz + isl.rz * 1.12) / step) * step;

    for (let x = minX; x < maxX; x += step) {
      for (let z = minZ; z < maxZ; z += step) {
        const y00 = getTerrainHeight(x, z);
        const y10 = getTerrainHeight(x + step, z);
        const y01 = getTerrainHeight(x, z + step);
        const y11 = getTerrainHeight(x + step, z + step);

        if (y00 <= 0.2 && y10 <= 0.2 && y01 <= 0.2 && y11 <= 0.2) continue;

        const p00 = { x, y: Math.max(-1, y00), z };
        const p10 = { x: x + step, y: Math.max(-1, y10), z };
        const p01 = { x, y: Math.max(-1, y01), z: z + step };
        const p11 = { x: x + step, y: Math.max(-1, y11), z: z + step };

        addTerrainTri(triangles, p00, p10, p11, isl);
        addTerrainTri(triangles, p00, p11, p01, isl);
      }
    }
  }

  // Runway deck and markings
  const runwayQuads = buildRunwayGeometry(runway);
  for (const q of runwayQuads) triangles.push(q);

  // Lighthouse tower
  const lhTris = buildLighthouseGeometry(lighthouse);
  for (const t of lhTris) triangles.push(t);

  // Clouds (high altitude, compact puffs)
  const clouds = [];
  for (let i = 0; i < 20; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = 380 + rng() * 1450;
    clouds.push({
      x: Math.cos(angle) * rad,
      y: 310 + rng() * 120,
      z: Math.sin(angle) * rad + 250,
      scaleX: 46 + rng() * 48,
      scaleY: 16 + rng() * 14,
      scaleZ: 38 + rng() * 42,
    });
  }

  // Palm / tree clusters on islands for scale
  const trees = [];
  for (const isl of islands) {
    const count = isl.volcano ? 14 : 10;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = 0.25 + rng() * 0.55;
      const tx = isl.cx + Math.cos(a) * isl.rx * r;
      const tz = isl.cz + Math.sin(a) * isl.rz * r;
      if (isl.flatRunway && Math.abs(tx) < 42 && Math.abs(tz) < 180) continue;
      const ty = getTerrainHeight(tx, tz);
      if (ty > 4 && ty < 85) {
        trees.push({ x: tx, y: ty, z: tz, h: 10 + rng() * 8 });
      }
    }
  }

  return {
    islands,
    runway,
    lighthouse,
    volcano,
    triangles,
    clouds,
    trees,
    getTerrainHeight,
  };
}

function addTerrainTri(out, a, b, c, isl) {
  const avgY = (a.y + b.y + c.y) / 3;
  const maxY = Math.max(a.y, b.y, c.y);
  let color = [46, 128, 72];

  if (avgY < 3.6) {
    color = [214, 186, 128]; // sandy beach
  } else if (isl.volcano && maxY > 188) {
    color = [245, 92, 34]; // glowing caldera rim
  } else if (isl.volcano && avgY > 105) {
    color = [74, 62, 70]; // volcanic basalt
  } else if (avgY > 75) {
    color = [76, 114, 72]; // highland ridge
  } else if (avgY > 30) {
    color = [45, 118, 66]; // lush jungle
  } else {
    color = [66, 142, 76]; // coastal meadow
  }

  out.push({ a, b, c, color, kind: 'terrain' });
}

function buildRunwayGeometry(runway) {
  const tris = [];
  const y = runway.y + 1.1;
  const hw = runway.halfW;
  const hl = runway.halfL;

  const pushRect = (x0, x1, z0, z1, yy, color) => {
    const p00 = { x: x0, y: yy, z: z0 };
    const p10 = { x: x1, y: yy, z: z0 };
    const p01 = { x: x0, y: yy, z: z1 };
    const p11 = { x: x1, y: yy, z: z1 };
    tris.push({ a: p00, b: p10, c: p11, color, kind: 'runway' });
    tris.push({ a: p00, b: p11, c: p01, color, kind: 'runway' });
  };

  pushRect(-hw, hw, -hl, hl, y, [44, 48, 58]);
  // Centerline dashes
  for (let z = -hl + 14; z < hl - 14; z += 26) {
    pushRect(-1.4, 1.4, z, z + 14, y + 0.15, [242, 238, 220]);
  }
  // Threshold bars
  pushRect(-hw + 2, hw - 2, -hl + 4, -hl + 10, y + 0.18, [255, 206, 86]);
  pushRect(-hw + 2, hw - 2, hl - 10, hl - 4, y + 0.18, [255, 206, 86]);

  return tris;
}

function buildLighthouseGeometry(lh) {
  const tris = [];
  const sides = 8;
  const bands = 4;
  const bandH = lh.height / bands;

  for (let b = 0; b < bands; b++) {
    const y0 = lh.baseY + b * bandH;
    const y1 = y0 + bandH;
    const r0 = lh.radius * (1 - b * 0.12);
    const r1 = lh.radius * (1 - (b + 1) * 0.12);
    const color = b % 2 === 0 ? [232, 68, 56] : [245, 240, 232];

    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      const p00 = { x: lh.x + Math.cos(a0) * r0, y: y0, z: lh.z + Math.sin(a0) * r0 };
      const p10 = { x: lh.x + Math.cos(a1) * r0, y: y0, z: lh.z + Math.sin(a1) * r0 };
      const p01 = { x: lh.x + Math.cos(a0) * r1, y: y1, z: lh.z + Math.sin(a0) * r1 };
      const p11 = { x: lh.x + Math.cos(a1) * r1, y: y1, z: lh.z + Math.sin(a1) * r1 };
      tris.push({ a: p00, b: p10, c: p11, color, kind: 'structure' });
      tris.push({ a: p00, b: p11, c: p01, color, kind: 'structure' });
    }
  }

  // Glowing lantern room
  const topY = lh.baseY + lh.height;
  const lanR = lh.radius * 0.56;
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const p00 = { x: lh.x + Math.cos(a0) * lanR, y: topY, z: lh.z + Math.sin(a0) * lanR };
    const p10 = { x: lh.x + Math.cos(a1) * lanR, y: topY, z: lh.z + Math.sin(a1) * lanR };
    const p01 = { x: lh.x + Math.cos(a0) * lanR, y: topY + 10, z: lh.z + Math.sin(a0) * lanR };
    const p11 = { x: lh.x + Math.cos(a1) * lanR, y: topY + 10, z: lh.z + Math.sin(a1) * lanR };
    tris.push({ a: p00, b: p10, c: p11, color: [255, 232, 128], kind: 'emissive' });
    tris.push({ a: p00, b: p11, c: p01, color: [255, 232, 128], kind: 'emissive' });
  }

  return tris;
}
