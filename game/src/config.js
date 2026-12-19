// Game constants, flight envelope, scoring, and course definitions for RINGRUNNER.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const PHYSICS = {
  gravity: 22,
  minSpeed: 38,
  stallSpeed: 54,
  cruiseSpeed: 105,
  maxSpeed: 175,
  accelRate: 48,
  dragCoeff: 0.0022,
  pitchRate: 1.55,
  rollRate: 2.35,
  bankTurnFactor: 1.15,
  liftFactor: 0.24,
  stallNoseDrop: 0.95,
  fuelBurnBase: 0.35,
  fuelBurnThrottle: 0.85,
  ringRadius: 28,
  bullseyeRadius: 11,
  worldRadius: 2400,
};

export const SCORING = {
  ringBasePoints: 250,
  bullseyeBonus: 250,
  ringTimeBonus: 5.5,
  bullseyeTimeBonus: 2.0,
  landingBonus: 1200,
  timeRemainingMult: 35,
};

export const COURSES = [
  {
    id: 'dawn-patrol',
    name: 'Dawn Patrol',
    subtitle: 'Calm archipelago warm-up',
    ringCount: 8,
    timeLimit: 75,
    windSpeed: 6,
    windDirDeg: 65,
    gustiness: 0.25,
    seedOffset: 101,
  },
  {
    id: 'volcano-run',
    name: 'Volcano Run',
    subtitle: 'Thread the caldera & sea stacks',
    ringCount: 12,
    timeLimit: 95,
    windSpeed: 12,
    windDirDeg: 140,
    gustiness: 0.55,
    seedOffset: 202,
  },
  {
    id: 'lighthouse-final',
    name: 'Lighthouse Final',
    subtitle: 'Crosswind circuit to runway',
    ringCount: 16,
    timeLimit: 115,
    windSpeed: 18,
    windDirDeg: 225,
    gustiness: 0.8,
    seedOffset: 303,
  },
];

export const PALETTE = {
  skyTop: '#161436',
  skyMid: '#4f2a5b',
  skyHorizon: '#f27d42',
  skyGlow: '#ffd175',
  seaDeep: '#102d4c',
  seaMid: '#184b6e',
  seaSun: '#ffae52',
  hudCyan: '#5bf0ff',
  hudAmber: '#ffbe44',
  hudGreen: '#5cff8d',
  hudRed: '#ff4f5e',
  hudBg: 'rgba(10, 16, 30, 0.72)',
};
