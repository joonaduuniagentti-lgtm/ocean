import { describe, expect, it } from 'vitest';
import { clampCenter, createCameraState, followCamera } from '../src/core/camera.ts';
import { CAMERA } from '../src/config/tuning.ts';

const bounds = { left: 0, right: 10240, top: -120, bottom: 4400 };

describe('camera', () => {
  it('looks ahead in the swim direction', () => {
    const c = createCameraState(2000, 1000);
    for (let i = 0; i < 600; i++) followCamera(c, 2000, 1000, 300, 0, 1560, 720, bounds, CAMERA, 1 / 60);
    expect(c.cx - 2000).toBeGreaterThan(100);
    expect(c.cx - 2000).toBeLessThanOrEqual(CAMERA.maxLookAheadX + 1);
  });

  it('stays inside the world bounds', () => {
    const c = createCameraState(0, 0);
    for (let i = 0; i < 300; i++) followCamera(c, 50, -500, -300, -300, 1560, 720, bounds, CAMERA, 1 / 60);
    expect(c.cx - 780).toBeGreaterThanOrEqual(0);
    expect(c.cy - 360).toBeGreaterThanOrEqual(bounds.top - 1e-9);
    const d = createCameraState(99999, 99999);
    clampCenter(d, 1560, 720, bounds);
    expect(d.cx + 780).toBeLessThanOrEqual(bounds.right + 1e-9);
    expect(d.cy + 360).toBeLessThanOrEqual(bounds.bottom + 1e-9);
  });

  it('follows smoothly rather than jumping', () => {
    const c = createCameraState(1000, 1000);
    followCamera(c, 2000, 1000, 0, 0, 1560, 720, bounds, CAMERA, 1 / 60);
    expect(c.cx).toBeGreaterThan(1000);
    expect(c.cx).toBeLessThan(1100);
  });
});
