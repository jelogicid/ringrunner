// Flight physics model: pitch/roll/throttle, banking turns, stall, wind drift, and crash/landing checks.

import { PHYSICS } from './config.js';

export function createPlaneState() {
  return {
    x: 0,
    y: 95,
    z: -190,
    yaw: 0,
    pitch: 0.02,
    roll: 0,
    speed: PHYSICS.cruiseSpeed,
    throttle: 0.72,
    fuel: 100,
    stalling: false,
    propAngle: 0,
    crashed: false,
    crashReason: '',
    onRunway: false,
    landed: false,
    windX: 0,
    windZ: 0,
  };
}

export function updateFlight(plane, input, world, courseConfig, elapsed, dt) {
  if (plane.crashed || plane.landed) return;

  // Throttle control (Shift / + / W-optional or explicit throttle keys)
  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + 0.55 * dt);
  if (input.throttleDown) plane.throttle = Math.max(0.08, plane.throttle - 0.55 * dt);

  // Fuel consumption
  const burn = PHYSICS.fuelBurnBase + plane.throttle * PHYSICS.fuelBurnThrottle;
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  if (plane.fuel <= 0) {
    plane.throttle = 0;
  }

  // Target airspeed from throttle + gravity energy exchange
  const targetSpeed = PHYSICS.minSpeed + plane.throttle * (PHYSICS.maxSpeed - PHYSICS.minSpeed);
  const thrustAccel = (targetSpeed - plane.speed) * 1.15;
  const gravityAccel = -Math.sin(plane.pitch) * PHYSICS.gravity * 1.35;
  plane.speed = Math.max(24, Math.min(PHYSICS.maxSpeed + 25, plane.speed + (thrustAccel + gravityAccel) * dt));

  // Stall check
  plane.stalling = plane.speed < PHYSICS.stallSpeed && !plane.onRunway;

  // Control authority scales smoothly with airspeed
  const authority = Math.min(1.1, Math.max(0.35, plane.speed / PHYSICS.cruiseSpeed));

  // Roll input (A/D or Left/Right or mouse)
  const rollInput = input.roll;
  if (Math.abs(rollInput) > 0.02) {
    plane.roll += rollInput * PHYSICS.rollRate * authority * dt;
  } else {
    // Gentle self-leveling when hands off
    plane.roll *= Math.exp(-1.9 * dt);
  }
  plane.roll = Math.max(-1.18, Math.min(1.18, plane.roll));

  // Pitch input (W/S or Up/Down or mouse)
  const pitchInput = input.pitch;
  if (Math.abs(pitchInput) > 0.02) {
    plane.pitch += pitchInput * PHYSICS.pitchRate * authority * dt;
  } else {
    plane.pitch *= Math.exp(-0.9 * dt);
  }

  if (plane.stalling) {
    plane.pitch -= PHYSICS.stallNoseDrop * dt;
  }
  plane.pitch = Math.max(-0.85, Math.min(0.85, plane.pitch));

  // Banking turns heading
  const turnRate = Math.sin(plane.roll) * PHYSICS.bankTurnFactor * (0.55 + 0.45 * authority);
  plane.yaw += turnRate * dt;

  // Wind gusts
  const baseRad = (courseConfig.windDirDeg * Math.PI) / 180;
  const gust = 1 + Math.sin(elapsed * 0.7) * 0.35 * courseConfig.gustiness + Math.cos(elapsed * 1.3) * 0.2 * courseConfig.gustiness;
  const windMag = courseConfig.windSpeed * gust;
  plane.windX = Math.sin(baseRad) * windMag;
  plane.windZ = Math.cos(baseRad) * windMag;

  // Integrate position
  const cosP = Math.cos(plane.pitch);
  const sinP = Math.sin(plane.pitch);
  const vx = Math.sin(plane.yaw) * cosP * plane.speed + plane.windX * 0.42;
  const vz = Math.cos(plane.yaw) * cosP * plane.speed + plane.windZ * 0.42;
  const vy = sinP * plane.speed - (plane.stalling ? 9 : 0);

  plane.x += vx * dt;
  plane.z += vz * dt;
  plane.y += vy * dt;

  // Soft world boundary turn-back
  const distFromCenter = Math.hypot(plane.x, plane.z);
  if (distFromCenter > PHYSICS.worldRadius) {
    const toCenter = Math.atan2(-plane.x, -plane.z);
    let diff = toCenter - plane.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    plane.yaw += diff * 1.6 * dt;
    plane.x *= 0.996;
    plane.z *= 0.996;
  }

  // Propeller spin
  plane.propAngle = (plane.propAngle + (12 + plane.throttle * 28) * dt) % (Math.PI * 2);

  // Terrain / runway / water collision
  const terrainY = world.getTerrainHeight(plane.x, plane.z);
  const floorY = Math.max(0, terrainY);
  const rw = world.runway;
  const overRunway =
    Math.abs(plane.x - rw.cx) <= rw.halfW + 1.5 &&
    Math.abs(plane.z - rw.cz) <= rw.halfL + 4;

  plane.onRunway = false;
  if (plane.y <= floorY + 2.2) {
    if (overRunway && plane.pitch > -0.26 && Math.abs(plane.roll) < 0.36 && plane.speed < 135) {
      plane.y = rw.y + 2.2;
      plane.pitch = Math.max(0, plane.pitch * 0.5);
      plane.roll *= 0.6;
      plane.onRunway = true;
    } else {
      plane.y = floorY + 1.2;
      plane.crashed = true;
      plane.crashReason = terrainY < 0.4 ? 'WATER IMPACT' : 'TERRAIN COLLISION';
    }
  }
}

export function getHeadingDegrees(yaw) {
  const deg = ((yaw * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}
