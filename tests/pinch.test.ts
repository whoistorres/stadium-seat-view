import { describe, expect, it } from 'vitest';
import { pinchFov } from '../src/camera/cameraController.ts';

describe('pinching in seat view', () => {
  it('zooms in as the fingers spread and out as they close', () => {
    expect(pinchFov(80, 100, 120)).toBeLessThan(80);
    expect(pinchFov(80, 100, 90)).toBeGreaterThan(80);
    expect(pinchFov(80, 100, 100)).toBe(80);
  });

  it('scales the scene by the change in finger distance', () => {
    const half = (fov: number) => Math.tan((fov * Math.PI) / 360);
    expect(half(80) / half(pinchFov(80, 100, 120))).toBeCloseTo(1.2, 1);
  });

  it('keeps to the range of the field of view slider', () => {
    expect(pinchFov(70, 100, 1000)).toBe(60);
    expect(pinchFov(70, 100, 1)).toBe(100);
    expect(pinchFov(70, 0, 0)).toBe(70);
  });
});
