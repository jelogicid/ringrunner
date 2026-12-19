// Main game loop, state machine (title, course, playing, paused, crash, finish), and ?seed=/?shot= bootstrap.

import { createAudio } from './audio.js';
import { CANVAS_HEIGHT, CANVAS_WIDTH, COURSES } from './config.js';
import { createCourseState, loadBestScores, saveBestScore, updateCourse } from './course.js';
import { createPlaneState, updateFlight } from './flight.js';
import {
  renderCourseMapOverlay,
  renderEndOverlay,
  renderHud,
  renderPauseOverlay,
  renderTitleOverlay,
} from './hud.js';
import { createInput } from './input.js';
import { createCameraState, renderScene, updateCamera } from './render.js';
import { renderDeterministicShot } from './shots.js';
import { createWorld } from './world.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 1;
const shotParam = params.get('shot');

if (shotParam) {
  renderDeterministicShot(ctx, shotParam, seed);
} else {
  startInteractiveGame();
}

function startInteractiveGame() {
  const audio = createAudio();
  let selectedCourseIdx = 1; // default Volcano Run (12 rings)
  let bestScores = loadBestScores();
  let state = 'title'; // title | course | playing | paused | crash | finish
  let endReason = '';

  let world = createWorld(seed);
  let courseConfig = COURSES[selectedCourseIdx];
  let plane = createPlaneState();
  let course = createCourseState(courseConfig, world, seed);
  let cam = createCameraState();
  updateCamera(cam, plane, 0.1, true);

  function startSortie(idx = selectedCourseIdx) {
    selectedCourseIdx = idx;
    courseConfig = COURSES[selectedCourseIdx];
    world = createWorld(seed);
    plane = createPlaneState();
    course = createCourseState(courseConfig, world, seed);
    cam = createCameraState();
    updateCamera(cam, plane, 0.1, true);
    state = 'playing';
    audio.ensureContext();
  }

  const readInput = createInput(canvas, {
    onKeyPress(code) {
      if (code === 'KeyM') {
        audio.toggleMute();
        return;
      }
      if (state === 'title' || state === 'course') {
        if (code === 'Digit1') selectedCourseIdx = 0;
        if (code === 'Digit2') selectedCourseIdx = 1;
        if (code === 'Digit3') selectedCourseIdx = 2;
        if (code === 'ArrowLeft') selectedCourseIdx = (selectedCourseIdx + 2) % 3;
        if (code === 'ArrowRight') selectedCourseIdx = (selectedCourseIdx + 1) % 3;
        if (code === 'KeyC') state = state === 'title' ? 'course' : 'title';
        if (code === 'Space' || code === 'Enter') startSortie(selectedCourseIdx);
        return;
      }
      if (state === 'playing') {
        if (code === 'KeyP' || code === 'Escape') {
          state = 'paused';
          audio.updateEngine(0, 0, false);
        } else if (code === 'KeyR') {
          startSortie(selectedCourseIdx);
        }
        return;
      }
      if (state === 'paused') {
        if (code === 'KeyP' || code === 'Escape') state = 'playing';
        else if (code === 'KeyR') startSortie(selectedCourseIdx);
        return;
      }
      if (state === 'crash' || state === 'finish') {
        if (code === 'KeyR' || code === 'Space') startSortie(selectedCourseIdx);
        if (state === 'finish' && code === 'Enter') {
          startSortie((selectedCourseIdx + 1) % COURSES.length);
        }
        if (code === 'KeyC') state = 'course';
      }
    },
    onClick(cx, cy) {
      if (state === 'title') {
        for (let i = 0; i < 3; i++) {
          const x = 240 + i * 274;
          if (cx >= x && cx <= x + 252 && cy >= 238 && cy <= 383) {
            selectedCourseIdx = i;
            return;
          }
        }
        if (cy >= 490) startSortie(selectedCourseIdx);
      } else if (state === 'course') {
        for (let i = 0; i < 3; i++) {
          const y = 160 + i * 145;
          if (cx >= 74 && cx <= 554 && cy >= y && cy <= y + 124) {
            selectedCourseIdx = i;
            return;
          }
        }
        if (cx >= 74 && cx <= 554 && cy >= 595) startSortie(selectedCourseIdx);
      }
    },
  });

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (state === 'title' || state === 'course') {
      // Gentle scenic orbit over the archipelago
      const t = now * 0.00025;
      plane.x = Math.sin(t) * 260;
      plane.z = 220 + Math.cos(t) * 260;
      plane.y = 140;
      plane.yaw = t + Math.PI * 0.5;
      plane.roll = 0.18;
      plane.propAngle = (plane.propAngle + 28 * dt) % (Math.PI * 2);
      updateCamera(cam, plane, dt, true);
      renderScene(ctx, world, plane, course, cam, now * 0.001);
      if (state === 'title') renderTitleOverlay(ctx, selectedCourseIdx, bestScores);
      else renderCourseMapOverlay(ctx, world, plane, course, selectedCourseIdx, bestScores);
    } else if (state === 'playing') {
      const inp = readInput();
      const prevPos = { x: plane.x, y: plane.y, z: plane.z };
      const prevNext = course.nextIndex;

      updateFlight(plane, inp, world, courseConfig, course.elapsed, dt);
      updateCourse(course, plane, prevPos, dt);
      updateCamera(cam, plane, dt, false);

      if (course.nextIndex > prevNext) {
        audio.playRingChime(course.combo);
      }

      if (plane.crashed) {
        state = 'crash';
        endReason = plane.crashReason;
        audio.playCrash();
        audio.updateEngine(0, 0, false);
      } else if (course.timeLeft <= 0 && !plane.landed) {
        state = 'crash';
        endReason = 'OUT OF TIME';
        audio.updateEngine(0, 0, false);
      } else if (plane.landed) {
        state = 'finish';
        bestScores = saveBestScore(courseConfig.id, course.score);
        audio.playRingChime(4);
        audio.updateEngine(0, 0, false);
      } else {
        audio.updateEngine(plane.throttle, plane.speed, true);
      }

      renderScene(ctx, world, plane, course, cam, course.elapsed);
      renderHud(ctx, world, plane, course, courseConfig, course.elapsed);
    } else if (state === 'paused') {
      renderScene(ctx, world, plane, course, cam, course.elapsed);
      renderHud(ctx, world, plane, course, courseConfig, course.elapsed);
      renderPauseOverlay(ctx);
    } else if (state === 'crash') {
      renderScene(ctx, world, plane, course, cam, course.elapsed);
      renderHud(ctx, world, plane, course, courseConfig, course.elapsed);
      renderEndOverlay(ctx, 'SORTIE FAILED', endReason, course, courseConfig, false);
    } else if (state === 'finish') {
      renderScene(ctx, world, plane, course, cam, course.elapsed);
      renderHud(ctx, world, plane, course, courseConfig, course.elapsed);
      renderEndOverlay(ctx, 'SORTIE COMPLETE!', 'CLEAN RUNWAY LANDING', course, courseConfig, true);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
