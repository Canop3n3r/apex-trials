import { describe, expect, it } from 'vitest';
import { Bike } from '../src/physics/Bike';
import { Terrain } from '../src/physics/Terrain';
import { Vec2 } from '../src/physics/Vec2';
import { PHYSICS_DT } from '../src/game/World';

describe('suspension physics stability', () => {
  it('settles on flat ground without exploding', () => {
    const terrain = new Terrain([
      { x: 0, y: 5 },
      { x: 40, y: 5 },
    ]);
    const bike = new Bike();
    bike.reset(5, 3.8, 0);

    let maxComp = 0;
    for (let i = 0; i < 240; i++) {
      bike.step(PHYSICS_DT, { gas: 0, brake: 0, lean: 0 }, terrain, []);
      maxComp = Math.max(maxComp, bike.rear.compression, bike.front.compression);
      expect(Number.isFinite(bike.chassisPos.x)).toBe(true);
      expect(Number.isFinite(bike.chassisPos.y)).toBe(true);
      expect(Number.isFinite(bike.chassisAngle)).toBe(true);
      expect(Math.abs(bike.chassisPos.y)).toBeLessThan(20);
      expect(Math.abs(bike.chassisAngVel)).toBeLessThan(50);
    }

    // Compression should be sane (spring preload engaged, not fully collapsed forever)
    expect(maxComp).toBeGreaterThan(0.02);
    expect(maxComp).toBeLessThan(1.01);
    expect(bike.rear.onGround || bike.front.onGround).toBe(true);
    expect(bike.alive).toBe(true);
  });

  it('applies rear drive torque and gains forward speed', () => {
    const terrain = new Terrain([
      { x: 0, y: 5 },
      { x: 80, y: 5 },
    ]);
    const bike = new Bike();
    bike.reset(5, 3.8, 0);

    for (let i = 0; i < 60; i++) {
      bike.step(PHYSICS_DT, { gas: 0, brake: 0, lean: 0 }, terrain, []);
    }
    const startX = bike.chassisPos.x;

    for (let i = 0; i < 240; i++) {
      bike.step(PHYSICS_DT, { gas: 1, brake: 0, lean: 0 }, terrain, []);
    }

    expect(bike.chassisPos.x).toBeGreaterThan(startX + 1.5);
    expect(bike.chassisVel.x).toBeGreaterThan(0.5);
  });

  it('lean torque changes angular velocity in air', () => {
    const terrain = new Terrain([
      { x: 0, y: 20 },
      { x: 40, y: 20 },
    ]);
    const bike = new Bike();
    bike.reset(5, 2, 0);
    bike.chassisVel.set(0, 0);

    for (let i = 0; i < 30; i++) {
      bike.step(PHYSICS_DT, { gas: 0, brake: 0, lean: -1 }, terrain, []);
    }
    expect(bike.chassisAngVel).toBeLessThan(0);
  });

  it('spring-damper energy remains bounded under oscillation', () => {
    const terrain = new Terrain([
      { x: 0, y: 5 },
      { x: 20, y: 5 },
    ]);
    const bike = new Bike();
    bike.reset(4, 2.5, 0);
    bike.chassisVel.set(0, 8);

    let maxSpeed = 0;
    for (let i = 0; i < 480; i++) {
      bike.step(PHYSICS_DT, { gas: 0, brake: 0, lean: 0 }, terrain, []);
      maxSpeed = Math.max(maxSpeed, bike.chassisVel.length());
      expect(Number.isFinite(bike.rear.compression)).toBe(true);
    }
    expect(maxSpeed).toBeLessThan(40);
  });
});

describe('Vec2', () => {
  it('rotates and normalizes', () => {
    const v = new Vec2(1, 0).rotate(Math.PI / 2);
    expect(v.x).toBeCloseTo(0, 5);
    expect(v.y).toBeCloseTo(1, 5);
    expect(new Vec2(3, 4).normalize().length()).toBeCloseTo(1, 5);
  });
});
