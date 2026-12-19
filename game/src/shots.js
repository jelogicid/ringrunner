// Deterministic ?shot= scene builder for reproducible screenshots and visual verification.

import { COURSES } from './config.js';
import { createCourseState, spawnRingBurst } from './course.js';
import { createPlaneState } from './flight.js';
import { renderCourseMapOverlay, renderHud } from './hud.js';
import { createCameraState, renderScene, updateCamera } from './render.js';
import { createWorld } from './world.js';

export function renderDeterministicShot(ctx, shotName, seed) {
  const courseIdx = 1; // Volcano Run (12 rings)
  const courseConfig = COURSES[courseIdx];
  const world = createWorld(seed);
  const plane = createPlaneState();
  const course = createCourseState(courseConfig, world, seed);
  const cam = createCameraState();

  if (shotName === 'chase') {
    // Shot 1: Chase view over bay looking toward giant gold ring, volcano, lighthouse & islands
    course.nextIndex = 4;
    for (let i = 0; i < 4; i++) course.rings[i].cleared = true;

    plane.x = -120;
    plane.z = -180;
    plane.y = 112;
    plane.yaw = 0.24;
    plane.pitch = 0.03;
    plane.roll = 0.26;
    plane.speed = 122;
    plane.throttle = 0.84;
    plane.fuel = 86;
    plane.windX = 8;
    plane.windZ = -9;

    // Place ring 4 directly ahead in the archipelago vista
    course.rings[4].x = plane.x + Math.sin(0.24) * 125;
    course.rings[4].z = plane.z + Math.cos(0.24) * 125;
    course.rings[4].y = plane.y + 6;
    course.rings[4].yaw = 0.24;

    // Place ring 5 further ahead toward the volcano
    course.rings[5].x = 120;
    course.rings[5].z = 260;
    course.rings[5].y = 148;
    course.rings[5].yaw = 0.4;

    course.score = 2750;
    course.combo = 2;
    course.timeLeft = 64.5;
    updateCamera(cam, plane, 0.1, true);
    renderScene(ctx, world, plane, course, cam, 14.2);
    renderHud(ctx, world, plane, course, courseConfig, 14.2);
    return;
  }

  if (shotName === 'combo') {
    // Shot 2: Passing through ring center with COMBO x3 + particle burst + next-ring arrow
    course.nextIndex = 5;
    for (let i = 0; i < 5; i++) course.rings[i].cleared = true;
    const clearedRing = course.rings[4];
    const nextRing = course.rings[5];
    const yawToNext = Math.atan2(nextRing.x - clearedRing.x, nextRing.z - clearedRing.z);

    plane.x = clearedRing.x + Math.sin(yawToNext) * 28;
    plane.z = clearedRing.z + Math.cos(yawToNext) * 28;
    plane.y = clearedRing.y + 2;
    plane.yaw = yawToNext - 0.12;
    plane.pitch = 0.04;
    plane.roll = -0.22;
    plane.speed = 134;
    plane.throttle = 0.92;
    plane.fuel = 79;
    plane.windX = -7;
    plane.windZ = 10;

    spawnRingBurst(course.particles, {
      x: plane.x + Math.sin(plane.yaw) * 14,
      y: plane.y + 1,
      z: plane.z + Math.cos(plane.yaw) * 14,
      radius: 26,
    }, 42, true);

    course.score = 4250;
    course.combo = 3;
    course.timeLeft = 71.0;
    course.bannerText = 'COMBO x3!  +1500';
    course.bannerTimer = 1.6;

    updateCamera(cam, plane, 0.1, true);
    renderScene(ctx, world, plane, course, cam, 22.5);
    renderHud(ctx, world, plane, course, courseConfig, 22.5);
    return;
  }

  if (shotName === 'approach') {
    // Shot 3: Low approach toward runway + lighthouse visible at sunset, all 12/12 rings cleared
    course.nextIndex = 12;
    course.allCleared = true;
    for (const r of course.rings) r.cleared = true;

    plane.x = -38;
    plane.z = -310;
    plane.y = 58;
    plane.yaw = 0.14;
    plane.pitch = -0.09;
    plane.roll = 0.12;
    plane.speed = 86;
    plane.throttle = 0.44;
    plane.fuel = 62;
    plane.windX = 11;
    plane.windZ = 5;

    course.score = 8900;
    course.combo = 4;
    course.timeLeft = 28.4;
    course.bannerText = 'ALL RINGS CLEAR! LAND ON RUNWAY';
    course.bannerTimer = 2.0;

    updateCamera(cam, plane, 0.1, true);
    renderScene(ctx, world, plane, course, cam, 48.0);
    renderHud(ctx, world, plane, course, courseConfig, 48.0);
    return;
  }

  if (shotName === 'course') {
    // Shot 4: Course selection & large archipelago tactical chart
    course.nextIndex = 3;
    for (let i = 0; i < 3; i++) course.rings[i].cleared = true;
    plane.x = 60;
    plane.z = -240;
    plane.y = 140;
    plane.yaw = 0.25;
    plane.roll = 0.15;
    updateCamera(cam, plane, 0.1, true);
    renderScene(ctx, world, plane, course, cam, 8.0);
    const sampleBest = {
      'dawn-patrol': 6450,
      'volcano-run': 11200,
      'lighthouse-final': 14850,
    };
    renderCourseMapOverlay(ctx, world, plane, course, 1, sampleBest);
  }
}
