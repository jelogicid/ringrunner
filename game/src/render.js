// Software 3D renderer: sunset sky, ocean sun-path, terrain shading, lighthouse beam, rings, and low-poly aircraft.

import { CANVAS_HEIGHT, CANVAS_WIDTH, PALETTE } from './config.js';

const SUN_DIR = normalize3({ x: -0.22, y: 0.24, z: 0.94 });
const FOG_COLOR = [224, 128, 92];
const NEAR_Z = 2.5;
const FOV = 740;

export function createCameraState() {
  return {
    x: 0,
    y: 105,
    z: -228,
    yaw: 0,
    pitch: -0.06,
    roll: 0,
  };
}

export function updateCamera(cam, plane, dt, instant = false) {
  const followDist = 34 + (plane.speed - 60) * 0.05;
  const targetX = plane.x - Math.sin(plane.yaw) * Math.cos(plane.pitch) * followDist;
  const targetZ = plane.z - Math.cos(plane.yaw) * Math.cos(plane.pitch) * followDist;
  const targetY = plane.y - Math.sin(plane.pitch) * followDist + 9.5;

  const targetYaw = plane.yaw;
  const targetPitch = plane.pitch * 0.75 - 0.11;
  const targetRoll = plane.roll * 0.24;

  if (instant) {
    cam.x = targetX;
    cam.y = targetY;
    cam.z = targetZ;
    cam.yaw = targetYaw;
    cam.pitch = targetPitch;
    cam.roll = targetRoll;
    return;
  }

  const posBlend = 1 - Math.exp(-8.5 * dt);
  const rotBlend = 1 - Math.exp(-7.0 * dt);
  cam.x += (targetX - cam.x) * posBlend;
  cam.y += (targetY - cam.y) * posBlend;
  cam.z += (targetZ - cam.z) * posBlend;

  let dyaw = targetYaw - cam.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  cam.yaw += dyaw * rotBlend;
  cam.pitch += (targetPitch - cam.pitch) * rotBlend;
  cam.roll += (targetRoll - cam.roll) * rotBlend;
}

export function renderScene(ctx, world, plane, course, cam, elapsed) {
  const basis = makeCameraBasis(cam);

  drawSkyAndSea(ctx, cam, basis, elapsed);

  const drawList = [];

  // 1. Static world terrain, runway, lighthouse
  for (let i = 0; i < world.triangles.length; i++) {
    const t = world.triangles[i];
    const cx = (t.a.x + t.b.x + t.c.x) / 3 - cam.x;
    const cy = (t.a.y + t.b.y + t.c.y) / 3 - cam.y;
    const cz = (t.a.z + t.b.z + t.c.z) / 3 - cam.z;
    const distSq = cx * cx + cy * cy + cz * cz;
    if (distSq > 2350 * 2350) continue;

    pushClippedTri(drawList, t.a, t.b, t.c, t.color, t.kind, basis, cam);
  }

  // 2. Palm trees
  for (let i = 0; i < world.trees.length; i++) {
    const tr = world.trees[i];
    const dx = tr.x - cam.x;
    const dz = tr.z - cam.z;
    if (dx * dx + dz * dz > 1150 * 1150) continue;
    const top = { x: tr.x, y: tr.y + tr.h, z: tr.z };
    const a = { x: tr.x - 4.2, y: tr.y + 3, z: tr.z - 2.5 };
    const b = { x: tr.x + 4.2, y: tr.y + 3, z: tr.z - 2.5 };
    const c = { x: tr.x, y: tr.y + 3, z: tr.z + 4.5 };
    pushClippedTri(drawList, a, b, top, [38, 108, 52], 'terrain', basis, cam);
    pushClippedTri(drawList, b, c, top, [46, 124, 60], 'terrain', basis, cam);
    pushClippedTri(drawList, c, a, top, [34, 96, 48], 'terrain', basis, cam);
  }

  // 3. Clouds
  for (let i = 0; i < world.clouds.length; i++) {
    const cl = world.clouds[i];
    const p0 = { x: cl.x - cl.scaleX, y: cl.y, z: cl.z };
    const p1 = { x: cl.x + cl.scaleX, y: cl.y, z: cl.z };
    const p2 = { x: cl.x, y: cl.y + cl.scaleY, z: cl.z + cl.scaleZ * 0.4 };
    const p3 = { x: cl.x, y: cl.y, z: cl.z - cl.scaleZ };
    pushClippedTri(drawList, p0, p1, p2, [255, 208, 178], 'cloud', basis, cam);
    pushClippedTri(drawList, p0, p2, p3, [242, 184, 168], 'cloud', basis, cam);
    pushClippedTri(drawList, p1, p3, p2, [248, 194, 172], 'cloud', basis, cam);
  }

  // 4. Target rings (active + upcoming 2)
  for (let i = course.nextIndex; i < Math.min(course.rings.length, course.nextIndex + 3); i++) {
    const ring = course.rings[i];
    const isNext = i === course.nextIndex;
    pushRingGeometry(drawList, ring, isNext, elapsed, basis, cam);
  }

  // 5. Player aircraft
  if (!plane.crashed || Math.floor(elapsed * 12) % 2 === 0) {
    pushPlaneGeometry(drawList, plane, elapsed, basis, cam);
  }

  // Painter's sort back-to-front
  drawList.sort((u, v) => v.depth - u.depth);

  for (let i = 0; i < drawList.length; i++) {
    const item = drawList[i];
    ctx.beginPath();
    ctx.moveTo(item.x0, item.y0);
    ctx.lineTo(item.x1, item.y1);
    ctx.lineTo(item.x2, item.y2);
    ctx.closePath();
    ctx.fillStyle = item.fill;
    ctx.fill();
    if (item.stroke) {
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Overlay effects in screen space: lighthouse beam, volcano smoke, runway edge lights, ring glow, particles
  drawLighthouseBeam(ctx, world.lighthouse, elapsed, basis, cam);
  drawVolcanoPlume(ctx, world.volcano, elapsed, basis, cam);
  drawRunwayLights(ctx, world.runway, elapsed, basis, cam);
  drawParticles(ctx, course.particles, basis, cam);

  // Active ring inner bullseye halo & next-ring directional arrow
  if (!course.allCleared && course.rings[course.nextIndex]) {
    const nextRing = course.rings[course.nextIndex];
    drawRingTargetOverlay(ctx, nextRing, elapsed, basis, cam);
  }
}

function drawSkyAndSea(ctx, cam, basis, elapsed) {
  // Compute horizon line in screen space
  const forwardWorld = basis.forward;
  const horizonPitch = Math.asin(Math.max(-0.98, Math.min(0.98, forwardWorld.y)));
  const horizonY = CANVAS_HEIGHT * 0.5 + Math.tan(horizonPitch) * FOV;

  ctx.save();
  ctx.translate(CANVAS_WIDTH * 0.5, CANVAS_HEIGHT * 0.5);
  ctx.rotate(-cam.roll);
  ctx.translate(-CANVAS_WIDTH * 0.5, -CANVAS_HEIGHT * 0.5);

  const skyGrad = ctx.createLinearGradient(0, -300, 0, horizonY + 40);
  skyGrad.addColorStop(0, PALETTE.skyTop);
  skyGrad.addColorStop(0.45, PALETTE.skyMid);
  skyGrad.addColorStop(0.84, PALETTE.skyHorizon);
  skyGrad.addColorStop(1, PALETTE.skyGlow);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-350, -400, CANVAS_WIDTH + 700, horizonY + 440);

  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, CANVAS_HEIGHT + 400);
  seaGrad.addColorStop(0, '#c86a4b');
  seaGrad.addColorStop(0.08, PALETTE.seaMid);
  seaGrad.addColorStop(0.55, PALETTE.seaDeep);
  seaGrad.addColorStop(1, '#09192b');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-350, horizonY - 2, CANVAS_WIDTH + 700, CANVAS_HEIGHT - horizonY + 450);

  // Sun disc projected into camera space
  const sunPt = {
    x: cam.x + SUN_DIR.x * 1600,
    y: cam.y + SUN_DIR.y * 1600,
    z: cam.z + SUN_DIR.z * 1600,
  };
  const sp = projectWorldPoint(sunPt, basis, cam);
  ctx.restore();

  if (sp && sp.z > 10) {
    const glow = ctx.createRadialGradient(sp.sx, sp.sy, 8, sp.sx, sp.sy, 175);
    glow.addColorStop(0, 'rgba(255, 248, 200, 0.95)');
    glow.addColorStop(0.22, 'rgba(255, 198, 102, 0.65)');
    glow.addColorStop(0.55, 'rgba(255, 122, 64, 0.22)');
    glow.addColorStop(1, 'rgba(255, 100, 50, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sp.sx, sp.sy, 175, 0, Math.PI * 2);
    ctx.fill();

    // Sun-path shimmer on sea
    const shimmerTop = Math.max(horizonY, sp.sy + 28);
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const y = shimmerTop + t * (CANVAS_HEIGHT - shimmerTop) * 0.85;
      const w = 18 + t * 95 + Math.sin(elapsed * 3.2 + i) * 12;
      ctx.fillStyle = `rgba(255, 198, 110, ${(0.34 - t * 0.26).toFixed(3)})`;
      ctx.fillRect(sp.sx - w * 0.5, y, w, 2.5);
    }
  }
}

function pushRingGeometry(drawList, ring, isNext, elapsed, basis, cam) {
  const segs = isNext ? 14 : 10;
  const rOuter = ring.radius + (isNext ? 4.4 : 3.2);
  const rInner = ring.radius - (isNext ? 1.5 : 1.0);
  const thickness = isNext ? 3.2 : 2.2;
  const cosY = Math.cos(ring.yaw);
  const sinY = Math.sin(ring.yaw);

  const pulse = isNext ? 1 + Math.sin(elapsed * 6) * 0.12 : 0.72;
  const colFront = isNext
    ? [Math.min(255, Math.round(255 * pulse)), Math.min(255, Math.round(212 * pulse)), 58]
    : [110, 215, 235];
  const colSide = isNext ? [225, 145, 28] : [72, 155, 185];

  const toWorld = (lx, ly, lz) => ({
    x: ring.x + lx * cosY + lz * sinY,
    y: ring.y + ly,
    z: ring.z - lx * sinY + lz * cosY,
  });

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const f00 = toWorld(c0 * rInner, s0 * rInner, -thickness);
    const f10 = toWorld(c0 * rOuter, s0 * rOuter, -thickness);
    const f01 = toWorld(c1 * rInner, s1 * rInner, -thickness);
    const f11 = toWorld(c1 * rOuter, s1 * rOuter, -thickness);

    const b00 = toWorld(c0 * rInner, s0 * rInner, thickness);
    const b10 = toWorld(c0 * rOuter, s0 * rOuter, thickness);
    const b01 = toWorld(c1 * rInner, s1 * rInner, thickness);
    const b11 = toWorld(c1 * rOuter, s1 * rOuter, thickness);

    pushClippedTri(drawList, f00, f10, f11, colFront, 'emissive', basis, cam);
    pushClippedTri(drawList, f00, f11, f01, colFront, 'emissive', basis, cam);
    pushClippedTri(drawList, b00, b11, b10, colSide, 'emissive', basis, cam);
    pushClippedTri(drawList, b00, b01, b11, colSide, 'emissive', basis, cam);
    pushClippedTri(drawList, f10, b10, b11, colSide, 'emissive', basis, cam);
    pushClippedTri(drawList, f10, b11, f11, colSide, 'emissive', basis, cam);
  }
}

function pushPlaneGeometry(drawList, plane, elapsed, basis, cam) {
  const cy = Math.cos(plane.yaw);
  const sy = Math.sin(plane.yaw);
  const cp = Math.cos(plane.pitch);
  const sp = Math.sin(plane.pitch);
  const cr = Math.cos(plane.roll);
  const sr = Math.sin(plane.roll);

  const xf = (lx, ly, lz) => {
    // Roll around Z
    const x1 = lx * cr + ly * sr;
    const y1 = -lx * sr + ly * cr;
    const z1 = lz;
    // Pitch around X
    const x2 = x1;
    const y2 = y1 * cp + z1 * sp;
    const z2 = -y1 * sp + z1 * cp;
    // Yaw around Y
    return {
      x: plane.x + x2 * cy + z2 * sy,
      y: plane.y + y2,
      z: plane.z - x2 * sy + z2 * cy,
    };
  };

  const orange = [242, 92, 46];
  const cream = [244, 240, 232];
  const dark = [46, 54, 68];
  const canopy = [110, 238, 255];

  const pushPart = (a, b, c, color, kind = 'plane') => {
    pushClippedTri(drawList, xf(...a), xf(...b), xf(...c), color, kind, basis, cam);
  };

  // Fuselage top & sides
  const nose = [0, 0, 5.4];
  const tail = [0, 0.35, -5.8];
  const topF = [0, 1.05, 1.4];
  const botF = [0, -0.85, 1.2];
  const leftF = [-1.05, 0.05, 1.2];
  const rightF = [1.05, 0.05, 1.2];

  pushPart(nose, rightF, topF, orange);
  pushPart(nose, topF, leftF, orange);
  pushPart(nose, botF, rightF, cream);
  pushPart(nose, leftF, botF, cream);
  pushPart(tail, topF, rightF, cream);
  pushPart(tail, leftF, topF, cream);
  pushPart(tail, rightF, botF, dark);
  pushPart(tail, botF, leftF, dark);

  // Lit cockpit canopy
  const canFront = [0, 1.0, 2.0];
  const canPeak = [0, 1.85, 0.4];
  const canBack = [0, 1.05, -1.3];
  const canL = [-0.72, 0.95, 0.3];
  const canR = [0.72, 0.95, 0.3];
  pushPart(canFront, canR, canPeak, canopy, 'emissive');
  pushPart(canFront, canPeak, canL, canopy, 'emissive');
  pushPart(canBack, canPeak, canR, [80, 200, 235], 'emissive');
  pushPart(canBack, canL, canPeak, [80, 200, 235], 'emissive');

  // Swept main wings
  pushPart([-0.9, 0.1, 1.4], [-8.8, 0.45, -0.6], [-8.6, 0.45, -2.0], orange);
  pushPart([-0.9, 0.1, 1.4], [-8.6, 0.45, -2.0], [-0.9, 0.1, -1.1], cream);
  pushPart([0.9, 0.1, 1.4], [8.6, 0.45, -2.0], [8.8, 0.45, -0.6], orange);
  pushPart([0.9, 0.1, 1.4], [0.9, 0.1, -1.1], [8.6, 0.45, -2.0], cream);

  // Tailplane & vertical fin
  pushPart([0, 0.35, -4.2], [-3.2, 0.45, -5.6], [-3.2, 0.45, -6.4], orange);
  pushPart([0, 0.35, -4.2], [3.2, 0.45, -6.4], [3.2, 0.45, -5.6], orange);
  pushPart([0, 0.35, -3.6], [0, 2.55, -5.4], [0, 0.45, -5.9], orange);

  // Spinning propeller blades
  const pa = plane.propAngle;
  for (let b = 0; b < 2; b++) {
    const ang = pa + b * Math.PI;
    const px = Math.cos(ang) * 2.1;
    const py = Math.sin(ang) * 2.1;
    const ox = -Math.sin(ang) * 0.22;
    const oy = Math.cos(ang) * 0.22;
    pushPart([0, 0, 5.55], [px + ox, py + oy, 5.55], [px - ox, py - oy, 5.55], [220, 232, 245], 'emissive');
  }

  // Wingtip navigation lights (port red, starboard green)
  const portTip = projectWorldPoint(xf(-8.8, 0.45, -1.1), basis, cam);
  const stbdTip = projectWorldPoint(xf(8.8, 0.45, -1.1), basis, cam);
  const engineGlow = projectWorldPoint(xf(0, 0.1, -5.9), basis, cam);
  if (portTip) {
    drawList.push({
      depth: portTip.z - 1,
      x0: portTip.sx - 3, y0: portTip.sy - 3,
      x1: portTip.sx + 3, y1: portTip.sy,
      x2: portTip.sx - 3, y2: portTip.sy + 3,
      fill: '#ff4455',
    });
  }
  if (stbdTip) {
    drawList.push({
      depth: stbdTip.z - 1,
      x0: stbdTip.sx - 3, y0: stbdTip.sy - 3,
      x1: stbdTip.sx + 3, y1: stbdTip.sy,
      x2: stbdTip.sx - 3, y2: stbdTip.sy + 3,
      fill: '#44ff88',
    });
  }
  if (engineGlow && Math.sin(elapsed * 20) > -0.8) {
    drawList.push({
      depth: engineGlow.z - 0.5,
      x0: engineGlow.sx - 3, y0: engineGlow.sy,
      x1: engineGlow.sx + 3, y1: engineGlow.sy - 2.5,
      x2: engineGlow.sx + 3, y2: engineGlow.sy + 2.5,
      fill: '#ffaa44',
    });
  }
}

function drawLighthouseBeam(ctx, lh, elapsed, basis, cam) {
  const top = { x: lh.x, y: lh.baseY + lh.height + 5, z: lh.z };
  const angle = elapsed * 0.9;
  const tip = {
    x: lh.x + Math.cos(angle) * 280,
    y: top.y - 18,
    z: lh.z + Math.sin(angle) * 280,
  };
  const p0 = projectWorldPoint(top, basis, cam);
  const p1 = projectWorldPoint(tip, basis, cam);
  if (!p0 || !p1) return;

  const grad = ctx.createLinearGradient(p0.sx, p0.sy, p1.sx, p1.sy);
  grad.addColorStop(0, 'rgba(255, 236, 150, 0.55)');
  grad.addColorStop(1, 'rgba(255, 236, 150, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(p0.sx, p0.sy);
  ctx.lineTo(p1.sx - 18, p1.sy - 14);
  ctx.lineTo(p1.sx + 18, p1.sy + 14);
  ctx.closePath();
  ctx.fill();
}

function drawVolcanoPlume(ctx, volcano, elapsed, basis, cam) {
  for (let i = 0; i < 6; i++) {
    const phase = (elapsed * 0.25 + i / 6) % 1;
    const pt = {
      x: volcano.x + Math.sin(elapsed * 0.8 + i) * 14 + phase * 32,
      y: volcano.rimY + 12 + phase * 110,
      z: volcano.z + Math.cos(elapsed * 0.6 + i) * 12,
    };
    const p = projectWorldPoint(pt, basis, cam);
    if (!p) continue;
    const rad = Math.max(4, (14 + phase * 36) * (FOV / p.z) * 0.6);
    ctx.fillStyle = `rgba(92, 68, 72, ${(0.38 * (1 - phase)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRunwayLights(ctx, rw, elapsed, basis, cam) {
  const blink = 0.65 + 0.35 * Math.sin(elapsed * 5);
  for (let z = -rw.halfL; z <= rw.halfL; z += 44) {
    for (const side of [-1, 1]) {
      const p = projectWorldPoint({ x: side * (rw.halfW + 1.5), y: rw.y + 1.0, z }, basis, cam);
      if (!p || p.z > 1200) continue;
      const r = Math.max(1.5, Math.min(4.5, 900 / p.z));
      ctx.fillStyle = z <= -rw.halfL + 44 ? `rgba(92, 255, 141, ${blink})` : `rgba(255, 208, 96, ${blink})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawParticles(ctx, particles, basis, cam) {
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    const p = projectWorldPoint(pt, basis, cam);
    if (!p) continue;
    const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    const r = Math.min(9, Math.max(2, (pt.size * FOV) / p.z));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRingTargetOverlay(ctx, ring, elapsed, basis, cam) {
  const p = projectWorldPoint(ring, basis, cam);
  if (!p) return;
  const ringPx = Math.max(14, (ring.radius * FOV) / p.z);
  const pulse = 0.45 + 0.35 * Math.sin(elapsed * 7);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 232, 110, ${pulse.toFixed(2)})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, ringPx * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function pushClippedTri(out, wa, wb, wc, baseColor, kind, basis, cam) {
  const va = toCameraSpace(wa, basis, cam);
  const vb = toCameraSpace(wb, basis, cam);
  const vc = toCameraSpace(wc, basis, cam);

  if (va.z < NEAR_Z && vb.z < NEAR_Z && vc.z < NEAR_Z) return;

  // Backface / winding skip for solid terrain & structures
  const abx = wb.x - wa.x;
  const aby = wb.y - wa.y;
  const abz = wb.z - wa.z;
  const acx = wc.x - wa.x;
  const acy = wc.y - wa.y;
  const acz = wc.z - wa.z;
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;
  const nLen = Math.hypot(nx, ny, nz) || 1;
  const unx = nx / nLen;
  const uny = ny / nLen;
  const unz = nz / nLen;

  let r = baseColor[0];
  let g = baseColor[1];
  let b = baseColor[2];

  if (kind !== 'emissive' && kind !== 'cloud') {
    const ndotl = Math.abs(unx * SUN_DIR.x + uny * SUN_DIR.y + unz * SUN_DIR.z);
    const light = 0.42 + 0.58 * ndotl;
    r = Math.round(r * light);
    g = Math.round(g * light);
    b = Math.round(b * light);
  }

  const clipped = clipTriNear([va, vb, vc], NEAR_Z);
  if (clipped.length < 3) return;

  const avgZ = (clipped[0].z + clipped[1].z + clipped[2].z) / 3;
  const fog = kind === 'plane' ? 0 : Math.max(0, Math.min(0.82, (avgZ - 420) / 1650));
  const fr = Math.round(r * (1 - fog) + FOG_COLOR[0] * fog);
  const fg = Math.round(g * (1 - fog) + FOG_COLOR[1] * fog);
  const fb = Math.round(b * (1 - fog) + FOG_COLOR[2] * fog);
  const fill = `rgb(${fr},${fg},${fb})`;

  for (let i = 1; i < clipped.length - 1; i++) {
    const p0 = projectCamPoint(clipped[0]);
    const p1 = projectCamPoint(clipped[i]);
    const p2 = projectCamPoint(clipped[i + 1]);
    if (
      Math.max(p0.sx, p1.sx, p2.sx) < -50 ||
      Math.min(p0.sx, p1.sx, p2.sx) > CANVAS_WIDTH + 50 ||
      Math.max(p0.sy, p1.sy, p2.sy) < -50 ||
      Math.min(p0.sy, p1.sy, p2.sy) > CANVAS_HEIGHT + 50
    ) {
      continue;
    }
    const depth = (clipped[0].z + clipped[i].z + clipped[i + 1].z) / 3 - (kind === 'runway' ? 16 : 0);
    out.push({
      depth,
      x0: p0.sx, y0: p0.sy,
      x1: p1.sx, y1: p1.sy,
      x2: p2.sx, y2: p2.sy,
      fill,
      stroke: kind === 'plane' ? 'rgba(20,24,36,0.28)' : null,
    });
  }
}

function clipTriNear(verts, nearZ) {
  const res = [];
  for (let i = 0; i < verts.length; i++) {
    const curr = verts[i];
    const prev = verts[(i + verts.length - 1) % verts.length];
    const currIn = curr.z >= nearZ;
    const prevIn = prev.z >= nearZ;
    if (currIn !== prevIn) {
      const t = (nearZ - prev.z) / (curr.z - prev.z);
      res.push({
        x: prev.x + (curr.x - prev.x) * t,
        y: prev.y + (curr.y - prev.y) * t,
        z: nearZ,
      });
    }
    if (currIn) res.push(curr);
  }
  return res;
}

export function makeCameraBasis(cam) {
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const cr = Math.cos(cam.roll);
  const sr = Math.sin(cam.roll);

  const forward = { x: sy * cp, y: sp, z: cy * cp };
  const right0 = { x: cy, y: 0, z: -sy };
  const up0 = { x: -sy * sp, y: cp, z: -cy * sp };

  const right = {
    x: right0.x * cr - up0.x * sr,
    y: right0.y * cr - up0.y * sr,
    z: right0.z * cr - up0.z * sr,
  };
  const up = {
    x: right0.x * sr + up0.x * cr,
    y: right0.y * sr + up0.y * cr,
    z: right0.z * sr + up0.z * cr,
  };

  return { forward, right, up };
}

function toCameraSpace(pt, basis, cam) {
  const dx = pt.x - cam.x;
  const dy = pt.y - cam.y;
  const dz = pt.z - cam.z;
  return {
    x: dx * basis.right.x + dy * basis.right.y + dz * basis.right.z,
    y: dx * basis.up.x + dy * basis.up.y + dz * basis.up.z,
    z: dx * basis.forward.x + dy * basis.forward.y + dz * basis.forward.z,
  };
}

function projectCamPoint(v) {
  const scale = FOV / v.z;
  return {
    sx: CANVAS_WIDTH * 0.5 + v.x * scale,
    sy: CANVAS_HEIGHT * 0.5 - v.y * scale,
    z: v.z,
  };
}

export function projectWorldPoint(pt, basis, cam) {
  const v = toCameraSpace(pt, basis, cam);
  if (v.z < NEAR_Z) return null;
  return projectCamPoint(v);
}

function normalize3(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}
