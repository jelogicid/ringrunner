// Lit flight instruments HUD, compass strip, next-ring arrow, minimap, and game state overlays.

import { CANVAS_HEIGHT, CANVAS_WIDTH, COURSES, PALETTE, PHYSICS } from './config.js';
import { getHeadingDegrees } from './flight.js';

export function renderHud(ctx, world, plane, course, courseConfig, elapsed, options = {}) {
  const hdg = Math.round(getHeadingDegrees(plane.yaw));
  const altFt = Math.max(0, Math.round(plane.y * 3.28));
  const spdKt = Math.round(plane.speed * 1.15);

  drawCompassStrip(ctx, hdg);
  drawTopLeftStats(ctx, course, courseConfig);
  drawTopRightWindFuel(ctx, plane, courseConfig);
  drawLitInstruments(ctx, plane, altFt, spdKt);
  drawMinimap(ctx, world, plane, course, 1086, 536, 174, 166);

  if (!course.allCleared && course.rings[course.nextIndex]) {
    drawNextRingArrow(ctx, plane, course.rings[course.nextIndex], 'RING');
  } else if (course.allCleared) {
    drawNextRingArrow(ctx, plane, { x: world.runway.cx, y: world.runway.y + 12, z: world.runway.cz }, 'RUNWAY');
  }

  if (plane.stalling && !plane.crashed) {
    drawStallWarning(ctx, elapsed);
  }

  if (course.bannerTimer > 0 && course.bannerText && !options.hideBanner) {
    drawActionBanner(ctx, course.bannerText, course.combo);
  }
}

function drawCompassStrip(ctx, hdg) {
  const w = 310;
  const h = 40;
  const x = (CANVAS_WIDTH - w) * 0.5;
  const y = 14;

  drawPanel(ctx, x, y, w, h, PALETTE.hudCyan);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 8, y + 2, w - 16, h - 4);
  ctx.clip();

  const pxPerDeg = 2.6;
  const cx = x + w * 0.5;
  const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };

  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const raw = hdg + d;
    const norm = ((Math.round(raw / 15) * 15) % 360 + 360) % 360;
    const tickDeg = Math.round(raw / 15) * 15;
    const tx = cx + (tickDeg - hdg) * pxPerDeg;
    ctx.strokeStyle = 'rgba(91, 240, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 8);
    ctx.lineTo(tx, y + h - 2);
    ctx.stroke();

    const lbl = labels[norm] ?? String(norm).padStart(3, '0');
    ctx.fillStyle = labels[norm] ? '#ffbe44' : '#b8e8f5';
    ctx.fillText(lbl, tx, y + 17);
  }
  ctx.restore();

  // Heading readout pill
  ctx.fillStyle = '#0c1626';
  ctx.strokeStyle = PALETTE.hudCyan;
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - 36, y + h - 13, 72, 22, 5, true, true);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, cx, y + h + 3);
}

function drawTopLeftStats(ctx, course, courseConfig) {
  drawPanel(ctx, 18, 14, 290, 96, PALETTE.hudAmber);

  const timeStr = course.timeLeft.toFixed(1).padStart(4, '0');
  const urgent = course.timeLeft < 15;

  ctx.textAlign = 'left';
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#9ac6d8';
  ctx.fillText('TIMER', 32, 34);
  ctx.fillText('RINGS', 148, 34);

  ctx.font = 'bold 30px monospace';
  ctx.fillStyle = urgent ? PALETTE.hudRed : '#ffd466';
  ctx.fillText(`${timeStr}s`, 32, 66);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${course.nextIndex}/${courseConfig.ringCount}`, 148, 66);

  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.fillText(`SCORE ${course.score.toLocaleString('en-US')}`, 32, 95);

  if (course.combo > 1) {
    ctx.fillStyle = '#ff9838';
    roundRect(ctx, 212, 78, 82, 22, 5, true, false);
    ctx.fillStyle = '#0d1021';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`COMBO x${course.combo}`, 253, 94);
  }
}

function drawTopRightWindFuel(ctx, plane, courseConfig) {
  drawPanel(ctx, CANVAS_WIDTH - 258, 14, 240, 78, PALETTE.hudCyan);

  ctx.textAlign = 'left';
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#ffd466';
  ctx.fillText(courseConfig.name.toUpperCase(), CANVAS_WIDTH - 244, 34);

  const windKt = Math.round(Math.hypot(plane.windX, plane.windZ));
  ctx.fillStyle = '#b4e4f2';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`WIND ${windKt}KT`, CANVAS_WIDTH - 244, 54);

  // Wind arrow
  const wx = CANVAS_WIDTH - 134;
  const wy = 49;
  const wa = Math.atan2(plane.windX, plane.windZ) - plane.yaw;
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(wa);
  ctx.strokeStyle = PALETTE.hudCyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(0, -8);
  ctx.lineTo(-4, -3);
  ctx.moveTo(0, -8);
  ctx.lineTo(4, -3);
  ctx.stroke();
  ctx.restore();

  // Fuel bar
  ctx.fillStyle = '#b4e4f2';
  ctx.fillText('FUEL', CANVAS_WIDTH - 244, 77);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(CANVAS_WIDTH - 196, 67, 158, 11);
  const fuelPct = Math.max(0, Math.min(1, plane.fuel / 100));
  ctx.fillStyle = fuelPct < 0.25 ? PALETTE.hudRed : PALETTE.hudGreen;
  ctx.fillRect(CANVAS_WIDTH - 196, 67, 158 * fuelPct, 11);
}

function drawLitInstruments(ctx, plane, altFt, spdKt) {
  // Bottom-left lit instrument cluster: SPD dial, Attitude Horizon, ALT dial, Throttle bar
  drawPanel(ctx, 18, CANVAS_HEIGHT - 146, 368, 128, PALETTE.hudCyan);

  // 1. Airspeed Gauge
  drawArcGauge(ctx, 76, CANVAS_HEIGHT - 84, 42, spdKt, 200, 'SPD', `${spdKt}`, 'KT', plane.stalling ? PALETTE.hudRed : PALETTE.hudCyan);

  // 2. Artificial Horizon (lit glass attitude indicator)
  const hx = 178;
  const hy = CANVAS_HEIGHT - 84;
  const hr = 42;
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(hx, hy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * 48;
  ctx.fillStyle = '#1b507a';
  ctx.fillRect(-hr * 2, -hr * 2, hr * 4, hr * 2 + pitchPx);
  ctx.fillStyle = '#6b4228';
  ctx.fillRect(-hr * 2, pitchPx, hr * 4, hr * 2);
  ctx.strokeStyle = '#ffdf78';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-hr * 1.5, pitchPx);
  ctx.lineTo(hr * 1.5, pitchPx);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = PALETTE.hudCyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed aircraft reference wings
  ctx.strokeStyle = '#ffbe44';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(hx - 18, hy);
  ctx.lineTo(hx - 6, hy);
  ctx.lineTo(hx, hy + 5);
  ctx.lineTo(hx + 6, hy);
  ctx.lineTo(hx + 18, hy);
  ctx.stroke();

  // 3. Altimeter Gauge
  drawArcGauge(ctx, 280, CANVAS_HEIGHT - 84, 42, altFt, 1200, 'ALT', `${altFt}`, 'FT', PALETTE.hudAmber);

  // 4. Throttle vertical bar
  const tx = 342;
  const ty = CANVAS_HEIGHT - 128;
  const th = 84;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(tx, ty, 16, th);
  const fillH = th * plane.throttle;
  ctx.fillStyle = plane.throttle > 0.85 ? '#ff7b3b' : PALETTE.hudGreen;
  ctx.fillRect(tx, ty + th - fillH, 16, fillH);
  ctx.strokeStyle = 'rgba(91, 240, 255, 0.5)';
  ctx.strokeRect(tx, ty, 16, th);
  ctx.fillStyle = '#b4e4f2';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('THR', tx + 8, ty + th + 14);
}

function drawArcGauge(ctx, cx, cy, r, value, maxVal, title, mainText, unit, color) {
  ctx.fillStyle = 'rgba(7, 13, 24, 0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const startA = Math.PI * 0.75;
  const spanA = Math.PI * 1.5;
  const frac = Math.max(0, Math.min(1, value / maxVal));

  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, startA, startA + spanA);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, startA, startA + spanA * frac);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9ac6d8';
  ctx.font = 'bold 10px monospace';
  ctx.fillText(title, cx, cy - 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(mainText, cx, cy + 6);
  ctx.fillStyle = color;
  ctx.font = 'bold 10px monospace';
  ctx.fillText(unit, cx, cy + 22);
}

export function drawMinimap(ctx, world, plane, course, x, y, w, h) {
  drawPanel(ctx, x, y, w, h, PALETTE.hudCyan);

  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const scale = Math.min(w, h) / 2500;

  const toMap = (wx, wz) => ({
    mx: cx + wx * scale,
    my: cy - wz * scale,
  });

  // Islands
  for (const isl of world.islands) {
    const p = toMap(isl.cx, isl.cz);
    ctx.fillStyle = isl.volcano ? 'rgba(180, 92, 62, 0.75)' : 'rgba(66, 152, 86, 0.72)';
    ctx.beginPath();
    ctx.ellipse(p.mx, p.my, Math.max(4, isl.rx * scale), Math.max(4, isl.rz * scale), 0, 0, Math.PI * 2);
    ctx.fill();
    if (w > 300) {
      ctx.fillStyle = 'rgba(220, 242, 255, 0.75)';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isl.name.toUpperCase(), p.mx, p.my + Math.max(14, isl.rz * scale + 12));
    }
  }

  // Course route line on large chart
  if (w > 300 && course.rings.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(91, 240, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    for (let i = 0; i < course.rings.length; i++) {
      const p = toMap(course.rings[i].x, course.rings[i].z);
      if (i === 0) ctx.moveTo(p.mx, p.my);
      else ctx.lineTo(p.mx, p.my);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Runway
  const rw = toMap(world.runway.cx, world.runway.cz);
  ctx.fillStyle = '#dce6f0';
  ctx.fillRect(rw.mx - 2, rw.my - 8, 4, 16);

  // Rings
  for (let i = 0; i < course.rings.length; i++) {
    const r = course.rings[i];
    if (r.cleared) continue;
    const p = toMap(r.x, r.z);
    const isNext = i === course.nextIndex;
    ctx.fillStyle = isNext ? '#ffd94a' : 'rgba(91, 240, 255, 0.6)';
    ctx.beginPath();
    ctx.arc(p.mx, p.my, isNext ? 5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (isNext) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Player plane icon
  const pp = toMap(plane.x, plane.z);
  ctx.save();
  ctx.translate(pp.mx, pp.my);
  ctx.rotate(plane.yaw);
  ctx.fillStyle = '#ff6542';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawNextRingArrow(ctx, plane, target, label) {
  const dx = target.x - plane.x;
  const dz = target.z - plane.z;
  const distM = Math.round(Math.hypot(dx, target.y - plane.y, dz));
  const targetYaw = Math.atan2(dx, dz);
  let relYaw = targetYaw - plane.yaw;
  while (relYaw > Math.PI) relYaw -= Math.PI * 2;
  while (relYaw < -Math.PI) relYaw += Math.PI * 2;

  const ax = CANVAS_WIDTH * 0.5;
  const ay = 104;

  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(relYaw);
  ctx.fillStyle = label === 'RUNWAY' ? PALETTE.hudGreen : '#ffd648';
  ctx.strokeStyle = '#121828';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(14, 10);
  ctx.lineTo(0, 3);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#ffe588';
  ctx.fillText(`NEXT ${label}: ${distM}M`, ax, ay + 28);
}

function drawStallWarning(ctx, elapsed) {
  if (Math.floor(elapsed * 8) % 2 === 0) return;
  ctx.fillStyle = 'rgba(255, 50, 70, 0.85)';
  roundRect(ctx, CANVAS_WIDTH * 0.5 - 115, 160, 230, 36, 8, true, false);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STALL — NOSE DOWN!', CANVAS_WIDTH * 0.5, 184);
}

function drawActionBanner(ctx, text, combo) {
  const isCombo = combo > 1 || text.includes('COMBO');
  ctx.save();
  ctx.fillStyle = isCombo ? 'rgba(255, 152, 40, 0.92)' : 'rgba(22, 40, 68, 0.88)';
  ctx.strokeStyle = isCombo ? '#fff3a8' : PALETTE.hudCyan;
  ctx.lineWidth = 2.5;
  roundRect(ctx, CANVAS_WIDTH * 0.5 - 210, 152, 420, 48, 10, true, true);
  ctx.fillStyle = isCombo ? '#120e1c' : '#ffffff';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, CANVAS_WIDTH * 0.5, 184);
  ctx.restore();
}

export function renderTitleOverlay(ctx, selectedIdx, bestScores) {
  ctx.fillStyle = 'rgba(9, 13, 26, 0.56)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  drawPanel(ctx, 190, 96, 900, 528, PALETTE.hudAmber);

  ctx.textAlign = 'center';
  ctx.font = 'bold 54px monospace';
  ctx.fillStyle = '#ffd764';
  ctx.fillText('RINGRUNNER', CANVAS_WIDTH * 0.5, 174);

  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText('ISLAND AIR-COURIER  •  FLY THE GOLD RINGS BEFORE THE CLOCK RUNS OUT', CANVAS_WIDTH * 0.5, 206);

  // Course cards
  const cardW = 252;
  const startX = 240;
  for (let i = 0; i < COURSES.length; i++) {
    const c = COURSES[i];
    const x = startX + i * (cardW + 22);
    const y = 238;
    const sel = i === selectedIdx;
    ctx.fillStyle = sel ? 'rgba(255, 196, 68, 0.2)' : 'rgba(18, 28, 48, 0.85)';
    ctx.strokeStyle = sel ? '#ffd764' : 'rgba(91, 240, 255, 0.35)';
    ctx.lineWidth = sel ? 3 : 1.5;
    roundRect(ctx, x, y, cardW, 145, 10, true, true);

    ctx.textAlign = 'left';
    ctx.fillStyle = sel ? '#ffd764' : '#ffffff';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(`${i + 1}. ${c.name}`, x + 16, y + 32);

    ctx.fillStyle = '#a8d4e6';
    ctx.font = '13px sans-serif';
    ctx.fillText(c.subtitle, x + 16, y + 56);

    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = PALETTE.hudCyan;
    ctx.fillText(`${c.ringCount} RINGS  •  ${c.timeLimit}s`, x + 16, y + 86);
    ctx.fillStyle = '#ffb472';
    ctx.fillText(`WIND ${c.windSpeed} KT`, x + 16, y + 108);

    const best = bestScores[c.id] ?? 0;
    ctx.fillStyle = '#7effa8';
    ctx.fillText(`BEST: ${best.toLocaleString('en-US')}`, x + 16, y + 130);
  }

  // Controls
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#e0f4ff';
  ctx.fillText('WASD / ARROWS: PITCH & BANK   •   SHIFT / CTRL: THROTTLE   •   P: PAUSE   •   R: RESTART   •   M: MUTE', CANVAS_WIDTH * 0.5, 434);
  ctx.fillStyle = '#ffd764';
  ctx.font = '14px sans-serif';
  ctx.fillText('Hit the center of each gold ring for COMBO multipliers & bonus seconds. Clear all rings then land on the runway!', CANVAS_WIDTH * 0.5, 466);

  // Start prompt
  ctx.fillStyle = '#ff9838';
  roundRect(ctx, CANVAS_WIDTH * 0.5 - 180, 506, 360, 56, 12, true, false);
  ctx.fillStyle = '#0d1021';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('PRESS SPACE OR CLICK TO FLY', CANVAS_WIDTH * 0.5, 542);
}

export function renderCourseMapOverlay(ctx, world, plane, course, selectedIdx, bestScores) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.62)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Left: Course list
  drawPanel(ctx, 44, 52, 540, 616, PALETTE.hudAmber);
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px monospace';
  ctx.fillStyle = '#ffd764';
  ctx.fillText('FLIGHT COURSES & CHART', 74, 102);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#a6d6e8';
  ctx.fillText('Select a sortie (1-3 or Click). Bullseye centers build up to x8 COMBO.', 74, 130);

  for (let i = 0; i < COURSES.length; i++) {
    const c = COURSES[i];
    const y = 160 + i * 145;
    const sel = i === selectedIdx;
    ctx.fillStyle = sel ? 'rgba(255, 200, 72, 0.18)' : 'rgba(14, 24, 42, 0.85)';
    ctx.strokeStyle = sel ? '#ffd764' : 'rgba(91, 240, 255, 0.35)';
    ctx.lineWidth = sel ? 3 : 1.5;
    roundRect(ctx, 74, y, 480, 124, 10, true, true);

    ctx.fillStyle = sel ? '#ffd764' : '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`0${i + 1}  ${c.name.toUpperCase()}`, 96, y + 34);

    ctx.fillStyle = '#b4dce8';
    ctx.font = '14px sans-serif';
    ctx.fillText(c.subtitle, 96, y + 60);

    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = PALETTE.hudCyan;
    ctx.fillText(`RINGS: ${c.ringCount}   TIME: ${c.timeLimit}s   WIND: ${c.windSpeed}KT`, 96, y + 90);

    const best = bestScores[c.id] ?? 0;
    ctx.fillStyle = '#7effa8';
    ctx.fillText(`BEST SCORE: ${best.toLocaleString('en-US')}`, 96, y + 112);
  }

  ctx.fillStyle = '#ff9838';
  roundRect(ctx, 74, 600, 480, 46, 8, true, false);
  ctx.fillStyle = '#0d1021';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS SPACE TO LAUNCH SORTIE', 314, 630);

  // Right: Large archipelago tactical map
  drawMinimap(ctx, world, plane, course, 616, 52, 620, 616);
}

export function renderEndOverlay(ctx, title, subtitle, course, courseConfig, isWin) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.68)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  drawPanel(ctx, 340, 150, 600, 420, isWin ? PALETTE.hudGreen : PALETTE.hudRed);
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px monospace';
  ctx.fillStyle = isWin ? PALETTE.hudGreen : PALETTE.hudRed;
  ctx.fillText(title, CANVAS_WIDTH * 0.5, 224);

  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = '#d4eef8';
  ctx.fillText(subtitle, CANVAS_WIDTH * 0.5, 260);

  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#ffd764';
  ctx.fillText(`FINAL SCORE: ${course.score.toLocaleString('en-US')}`, CANVAS_WIDTH * 0.5, 326);
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.fillText(`RINGS: ${course.nextIndex}/${courseConfig.ringCount}   •   MAX COMBO: x${course.maxCombo}`, CANVAS_WIDTH * 0.5, 366);

  ctx.fillStyle = '#ff9838';
  roundRect(ctx, CANVAS_WIDTH * 0.5 - 165, 444, 330, 52, 10, true, false);
  ctx.fillStyle = '#0d1021';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(isWin ? 'ENTER: NEXT  •  R: REPLAY' : 'PRESS R OR SPACE TO RETRY', CANVAS_WIDTH * 0.5, 476);
}

export function renderPauseOverlay(ctx) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.58)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawPanel(ctx, 430, 240, 420, 220, PALETTE.hudCyan);
  ctx.textAlign = 'center';
  ctx.font = 'bold 36px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', CANVAS_WIDTH * 0.5, 320);
  ctx.font = '16px monospace';
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.fillText('P / ESC: RESUME   •   R: RESTART', CANVAS_WIDTH * 0.5, 380);
}

function drawPanel(ctx, x, y, w, h, borderColor) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10, true, true);
}

function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}
