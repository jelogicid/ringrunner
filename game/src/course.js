// Ring course generator, ring-pass & bullseye combo scoring, and particle bursts.

import { PHYSICS, SCORING } from './config.js';
import { createRng } from './random.js';

const STORAGE_KEY = 'ringrunner_best_scores_v1';

export function generateCourse(courseConfig, world, baseSeed = 1) {
  const rng = createRng(baseSeed + courseConfig.seedOffset);
  const rings = [];
  const count = courseConfig.ringCount;

  // Waypoints weaving over islands, volcano, lighthouse, and back toward the runway
  const anchors = [
    { x: 0, z: 120, y: 92 },
    { x: 140, z: 320, y: 118 },
    { x: 330, z: 520, y: 245 }, // near volcano caldera
    { x: 210, z: 810, y: 145 },
    { x: -120, z: 900, y: 130 },
    { x: -340, z: 580, y: 122 },
    { x: -350, z: 300, y: 112 }, // over lighthouse cape
    { x: -420, z: -120, y: 95 },
    { x: -210, z: -320, y: 90 },
    { x: 220, z: -300, y: 105 },
    { x: 380, z: -60, y: 115 },
    { x: 40, z: -340, y: 78 },
  ];

  for (let i = 0; i < count; i++) {
    const t = i / count;
    const anchorIdx = t * anchors.length;
    const a0 = anchors[Math.floor(anchorIdx) % anchors.length];
    const a1 = anchors[(Math.floor(anchorIdx) + 1) % anchors.length];
    const frac = anchorIdx - Math.floor(anchorIdx);

    const jitterX = (rng() - 0.5) * 65;
    const jitterZ = (rng() - 0.5) * 65;
    const x = a0.x + (a1.x - a0.x) * frac + jitterX;
    const z = a0.z + (a1.z - a0.z) * frac + jitterZ;
    const ground = Math.max(0, world.getTerrainHeight(x, z));
    const baseAlt = a0.y + (a1.y - a0.y) * frac + (rng() - 0.5) * 24;
    const y = Math.max(ground + 46, baseAlt);

    rings.push({
      index: i,
      x,
      y,
      z,
      yaw: 0,
      radius: PHYSICS.ringRadius,
      cleared: false,
      bullseye: false,
    });
  }

  for (let i = 0; i < rings.length; i++) {
    const curr = rings[i];
    const next = rings[(i + 1) % rings.length];
    curr.yaw = Math.atan2(next.x - curr.x, next.z - curr.z);
  }

  return rings;
}

export function createCourseState(courseConfig, world, seed) {
  return {
    rings: generateCourse(courseConfig, world, seed),
    nextIndex: 0,
    score: 0,
    combo: 1,
    maxCombo: 1,
    timeLeft: courseConfig.timeLimit,
    elapsed: 0,
    particles: [],
    bannerText: '',
    bannerTimer: 0,
    allCleared: false,
  };
}

export function updateCourse(course, plane, prevPos, dt) {
  course.elapsed += dt;
  course.timeLeft = Math.max(0, course.timeLeft - dt);
  if (course.bannerTimer > 0) {
    course.bannerTimer = Math.max(0, course.bannerTimer - dt);
  }

  // Update particles
  for (let i = course.particles.length - 1; i >= 0; i--) {
    const p = course.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vy -= 18 * dt;
    p.life -= dt;
    if (p.life <= 0) course.particles.splice(i, 1);
  }

  if (course.allCleared) {
    // Check runway landing bonus
    if (plane.onRunway && plane.speed < 95) {
      plane.landed = true;
      course.score += SCORING.landingBonus + Math.round(course.timeLeft * SCORING.timeRemainingMult);
      course.bannerText = `RUNWAY LANDING +${SCORING.landingBonus}`;
      course.bannerTimer = 3.0;
    }
    return;
  }

  const ring = course.rings[course.nextIndex];
  if (!ring) return;

  // Segment-to-ring-center distance check
  const dist = distPointToSegment(ring, prevPos, plane);
  if (dist <= ring.radius + 3.5) {
    ring.cleared = true;
    const isBullseye = dist <= PHYSICS.bullseyeRadius;
    ring.bullseye = isBullseye;

    if (isBullseye) {
      course.combo = Math.min(8, course.combo + 1);
      course.maxCombo = Math.max(course.maxCombo, course.combo);
      const pts = (SCORING.ringBasePoints + SCORING.bullseyeBonus) * course.combo;
      course.score += pts;
      course.timeLeft += SCORING.ringTimeBonus + SCORING.bullseyeTimeBonus;
      course.bannerText = `COMBO x${course.combo}!  +${pts}`;
      course.bannerTimer = 2.1;
    } else {
      course.combo = 1;
      const pts = SCORING.ringBasePoints;
      course.score += pts;
      course.timeLeft += SCORING.ringTimeBonus;
      course.bannerText = `RING CLEAR  +${pts}`;
      course.bannerTimer = 1.4;
    }

    plane.fuel = Math.min(100, plane.fuel + 6);
    spawnRingBurst(course.particles, ring, isBullseye ? 36 : 18, isBullseye);

    course.nextIndex++;
    if (course.nextIndex >= course.rings.length) {
      course.allCleared = true;
      course.bannerText = 'ALL RINGS CLEAR! LAND ON RUNWAY';
      course.bannerTimer = 4.0;
    }
  }
}

export function spawnRingBurst(particles, ring, count, gold) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const spd = 34 + (i % 6) * 14;
    const ringR = ring.radius * (0.45 + (i % 3) * 0.22);
    particles.push({
      x: ring.x + Math.cos(a) * ringR,
      y: ring.y + Math.sin(a) * ringR,
      z: ring.z + ((i % 5) - 2) * 3.5,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd + 8,
      vz: ((i % 3) - 1) * 14,
      life: 0.75 + (i % 4) * 0.18,
      maxLife: 1.25,
      color: gold ? (i % 2 === 0 ? '#ffe875' : '#ff8a3b') : '#5bf0ff',
      size: gold ? 1.8 + (i % 3) * 0.45 : 1.5,
    });
  }
}

function distPointToSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / lenSq));
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  const cz = a.z + abz * t;
  return Math.hypot(p.x - cx, p.y - cy, p.z - cz);
}

export function loadBestScores() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveBestScore(courseId, score) {
  try {
    const scores = loadBestScores();
    if (!scores[courseId] || score > scores[courseId]) {
      scores[courseId] = score;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
    }
    return scores;
  } catch {
    return {};
  }
}
