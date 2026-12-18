import { Vec2 } from './Vec2';
import type { Terrain } from './Terrain';
import type { Seesaw } from './Seesaw';

export interface BikeInput {
  gas: number;
  brake: number;
  lean: number;
}

export interface WheelState {
  pos: Vec2;
  vel: Vec2;
  angle: number;
  angularVel: number;
  compression: number;
  onGround: boolean;
  contactNormal: Vec2;
}

export interface BikeSnapshot {
  chassisPos: { x: number; y: number };
  chassisAngle: number;
  chassisVel: { x: number; y: number };
  chassisAngVel: number;
  rear: {
    pos: { x: number; y: number };
    vel: { x: number; y: number };
    angle: number;
    angularVel: number;
    compression: number;
  };
  front: {
    pos: { x: number; y: number };
    vel: { x: number; y: number };
    angle: number;
    angularVel: number;
    compression: number;
  };
  lean: number;
  airFlips: number;
  wheelieTime: number;
  alive: boolean;
  crashed: boolean;
}

const WHEEL_RADIUS = 0.38;
const WHEELBASE = 1.55;
const REAR_ANCHOR = new Vec2(-0.72, 0.05);
const FRONT_ANCHOR = new Vec2(0.78, 0.02);
const REST_LENGTH = 0.62;
const MAX_TRAVEL = 0.42;
const SPRING_K = 1100;
const DAMP_C = 95;
const PRELOAD_FORCE = 480;
const CHASSIS_MASS = 60;
const CHASSIS_INERTIA = 16;
const WHEEL_INERTIA = 0.5;
const GRAVITY = 18;
const DRIVE_TORQUE = 72;
const BRAKE_TORQUE = 75;
const REVERSE_TORQUE = 20;
const LEAN_TORQUE = 48;
const AIR_LEAN_TORQUE = 32;
const MAX_SPEED = 26;
const MAX_WHEEL_SPIN = 48;
const TRACTION = 0.85;
const HEAD_OFFSET = new Vec2(0.08, -0.92);

export class Bike {
  chassisPos = new Vec2();
  chassisVel = new Vec2();
  chassisAngle = 0;
  chassisAngVel = 0;

  rear: WheelState;
  front: WheelState;

  lean = 0;
  alive = true;
  crashed = false;
  crashReason: 'head' | 'upside-down' | null = null;

  airborne = false;
  airTime = 0;
  flipAccumulator = 0;
  airFlips = 0;
  lastFlipPopup = 0;
  wheelieTime = 0;
  wasWheelie = false;
  lastLandingClean = false;
  lastImpactSpeed = 0;
  cleanLandingBoost = 0;
  rpm = 0;
  ignoreCrashFrames = 0;

  readonly wheelRadius = WHEEL_RADIUS;

  constructor() {
    this.rear = this.makeWheel();
    this.front = this.makeWheel();
  }

  private makeWheel(): WheelState {
    return {
      pos: new Vec2(),
      vel: new Vec2(),
      angle: 0,
      angularVel: 0,
      compression: 0,
      onGround: false,
      contactNormal: new Vec2(0, -1),
    };
  }

  reset(x: number, y: number, angle = 0): void {
    this.chassisPos.set(x, y);
    this.chassisVel.set(0, 0);
    this.chassisAngle = angle;
    this.chassisAngVel = 0;
    this.lean = 0;
    this.alive = true;
    this.crashed = false;
    this.crashReason = null;
    this.airborne = false;
    this.airTime = 0;
    this.flipAccumulator = 0;
    this.airFlips = 0;
    this.lastFlipPopup = 0;
    this.wheelieTime = 0;
    this.wasWheelie = false;
    this.lastLandingClean = false;
    this.lastImpactSpeed = 0;
    this.cleanLandingBoost = 0;
    this.rpm = 0;
    this.ignoreCrashFrames = 45;

    this.rear.angularVel = 0;
    this.front.angularVel = 0;
    this.rear.angle = 0;
    this.front.angle = 0;
    this.rear.vel.set(0, 0);
    this.front.vel.set(0, 0);
    this.rear.compression = 0.2;
    this.front.compression = 0.2;
    this.rear.onGround = false;
    this.front.onGround = false;
    this.syncWheelPositions(null, []);
  }

  headWorldPos(): Vec2 {
    const leanOffset = this.lean * 0.18;
    return this.localToWorld(new Vec2(HEAD_OFFSET.x + leanOffset, HEAD_OFFSET.y));
  }

  rearAnchorWorld(): Vec2 {
    return this.localToWorld(REAR_ANCHOR);
  }

  frontAnchorWorld(): Vec2 {
    return this.localToWorld(FRONT_ANCHOR);
  }

  private localToWorld(local: Vec2): Vec2 {
    const c = Math.cos(this.chassisAngle);
    const s = Math.sin(this.chassisAngle);
    return new Vec2(
      this.chassisPos.x + local.x * c - local.y * s,
      this.chassisPos.y + local.x * s + local.y * c,
    );
  }

  /** Bike-local "down" in world space (toward wheels). */
  private downDir(): Vec2 {
    return Vec2.fromAngle(this.chassisAngle + Math.PI / 2, 1);
  }

  step(
    dt: number,
    input: BikeInput,
    terrain: Terrain,
    seesaws: Seesaw[],
  ): { events: BikeEvent[] } {
    const events: BikeEvent[] = [];
    if (!this.alive) return { events };

    if (this.cleanLandingBoost > 0) {
      this.cleanLandingBoost = Math.max(0, this.cleanLandingBoost - dt);
    }
    if (this.ignoreCrashFrames > 0) this.ignoreCrashFrames -= 1;

    // --- Forces on chassis ---
    const force = new Vec2(0, GRAVITY * CHASSIS_MASS);
    let torque = 0;

    const grounded = this.rear.onGround || this.front.onGround;
    const leanScale = grounded ? LEAN_TORQUE : AIR_LEAN_TORQUE;
    torque += leanScale * input.lean;

    // Suspension + wheel contacts
    this.resolveWheel(this.rear, REAR_ANCHOR, dt, input, terrain, seesaws, true, force, (t) => {
      torque += t;
    });
    this.resolveWheel(this.front, FRONT_ANCHOR, dt, input, terrain, seesaws, false, force, (t) => {
      torque += t;
    });

    // Integrate chassis
    this.chassisVel.addScaled(force, dt / CHASSIS_MASS);
    this.chassisAngVel += (torque / CHASSIS_INERTIA) * dt;
    this.chassisAngVel *= 1 - Math.min(0.4, dt * 1.2);

    // Soft speed clamp
    const spd = this.chassisVel.length();
    if (spd > MAX_SPEED) this.chassisVel.scale(MAX_SPEED / spd);

    this.chassisPos.addScaled(this.chassisVel, dt);
    this.chassisAngle += this.chassisAngVel * dt;

    this.syncWheelPositions(terrain, seesaws);

    // Skill tracking
    const wasAir = this.airborne;
    this.airborne = !this.rear.onGround && !this.front.onGround;
    if (this.airborne) {
      this.airTime += dt;
      this.flipAccumulator += this.chassisAngVel * dt;
    } else {
      if (wasAir && this.airTime > 0.15) {
        const flips = Math.round(this.flipAccumulator / (Math.PI * 2));
        if (Math.abs(flips) >= 1) {
          this.airFlips += flips;
          events.push({ type: 'flip', count: flips });
          this.lastFlipPopup = flips;
        }
        const slope = this.estimateLandingSlope(terrain, seesaws);
        const angleDiff = Math.abs(this.normalizeAngle(this.chassisAngle - Math.atan(slope)));
        const impact = Math.max(0, -this.chassisVel.y);
        this.lastImpactSpeed = impact;
        if (angleDiff < 0.32 && impact < 14 && this.ignoreCrashFrames <= 0) {
          this.lastLandingClean = true;
          this.cleanLandingBoost = 0.55;
          const forward = Vec2.fromAngle(this.chassisAngle, 1);
          this.chassisVel.addScaled(forward, 3.4);
          events.push({ type: 'cleanLanding', impact });
        } else {
          this.lastLandingClean = false;
        }
        if (impact > 16 && Math.abs(Math.cos(this.chassisAngle)) < 0.22) {
          if (this.ignoreCrashFrames <= 0) {
            this.triggerCrash('upside-down');
            events.push({ type: 'crash', reason: 'upside-down' });
          }
        }
      }
      this.airTime = 0;
      this.flipAccumulator = 0;
    }

    const wheelie =
      this.rear.onGround &&
      !this.front.onGround &&
      this.chassisAngle < -0.28 &&
      this.chassisAngle > -1.15;
    if (wheelie) {
      this.wheelieTime += dt;
      if (!this.wasWheelie && this.wheelieTime > 0.35) {
        events.push({ type: 'wheelie' });
      }
    } else {
      this.wheelieTime = 0;
    }
    this.wasWheelie = wheelie;

    this.lean += (input.lean - this.lean) * Math.min(1, dt * 10);
    this.rpm =
      Math.min(1, Math.abs(this.rear.angularVel) / MAX_WHEEL_SPIN) * 0.55 +
      Math.max(0, input.gas) * 0.45;

    if (this.ignoreCrashFrames <= 0) {
      const head = this.headWorldPos();
      const ground = this.sampleSurface(head.x, terrain, seesaws);
      if (ground && head.y > ground.height - 0.05) {
        this.triggerCrash('head');
        events.push({ type: 'crash', reason: 'head' });
      }

      if (
        (this.rear.onGround || this.front.onGround) &&
        Math.abs(this.normalizeAngle(this.chassisAngle)) > 2.15
      ) {
        this.triggerCrash('upside-down');
        events.push({ type: 'crash', reason: 'upside-down' });
      }
    }

    return { events };
  }

  private resolveWheel(
    wheel: WheelState,
    anchorLocal: Vec2,
    dt: number,
    input: BikeInput,
    terrain: Terrain,
    seesaws: Seesaw[],
    isRear: boolean,
    forceAcc: Vec2,
    addTorque: (t: number) => void,
  ): void {
    const anchor = this.localToWorld(anchorLocal);
    const down = this.downDir();

    // Raycast along suspension from min to max travel
    const maxLen = REST_LENGTH + MAX_TRAVEL * 0.15;
    const probe = Vec2.add(anchor, Vec2.scale(down, maxLen + WHEEL_RADIUS));
    const surface = this.sampleSurface(probe.x, terrain, seesaws);

    wheel.onGround = false;
    let springF = 0;

    if (surface) {
      // Distance from anchor down to wheel-center height above ground
      const wheelTarget = new Vec2(anchor.x, surface.height - WHEEL_RADIUS);
      let groundAlong = Vec2.sub(wheelTarget, anchor).dot(down);

      // Hard bottom-out: if ground is closer than min strut length, shove chassis up
      const minLen = REST_LENGTH - MAX_TRAVEL;
      if (groundAlong < minLen) {
        const lift = minLen - groundAlong;
        this.chassisPos.addScaled(down, -lift);
        const vn = this.chassisVel.dot(down);
        if (vn > 0) this.chassisVel.addScaled(down, -vn);
        // Recompute anchor after lift
        const liftedAnchor = this.localToWorld(anchorLocal);
        groundAlong = Vec2.sub(
          new Vec2(liftedAnchor.x, surface.height - WHEEL_RADIUS),
          liftedAnchor,
        ).dot(down);
        anchor.x = liftedAnchor.x;
        anchor.y = liftedAnchor.y;
      }

      if (groundAlong < maxLen && groundAlong > minLen - 0.05) {
        wheel.onGround = true;
        wheel.contactNormal.copy(surface.normal);
        const length = Math.min(maxLen, Math.max(minLen, groundAlong));
        wheel.pos.copy(Vec2.add(anchor, Vec2.scale(down, length)));

        const compression = Math.max(0, REST_LENGTH - length);
        wheel.compression = Math.min(1, compression / MAX_TRAVEL);

        const anchorVel = this.pointVelocity(anchor);
        const extRate = anchorVel.dot(down); // positive if anchor moving into ground
        springF = SPRING_K * compression + PRELOAD_FORCE + DAMP_C * Math.max(0, extRate);

        const fSpring = Vec2.scale(down, -springF); // up on chassis
        forceAcc.add(fSpring);
        const r = Vec2.sub(anchor, this.chassisPos);
        addTorque(r.cross(fSpring));

        // Surface tangent aligned with bike forward
        const forward = Vec2.fromAngle(this.chassisAngle, 1);
        let tangent = new Vec2(-surface.normal.y, surface.normal.x);
        if (tangent.dot(forward) < 0) tangent.scale(-1);

        // Drive / reverse as chassis force; spin follows from rolling
        if (isRear) {
          if (input.gas > 0) {
            const driveForce = input.gas * DRIVE_TORQUE * 2.6;
            forceAcc.addScaled(tangent, driveForce);
            addTorque(Vec2.sub(anchor, this.chassisPos).cross(Vec2.scale(tangent, driveForce * 0.05)));
          } else if (input.brake > 0.25 && Math.abs(this.chassisVel.dot(tangent)) < 1.2) {
            forceAcc.addScaled(tangent, -input.brake * REVERSE_TORQUE * 1.4);
          }
        }

        if (input.brake > 0) {
          const vTan = this.chassisVel.dot(tangent);
          const brakeForce = Math.sign(vTan) * Math.min(Math.abs(vTan) * 40, input.brake * BRAKE_TORQUE * (isRear ? 0.7 : 1.1));
          forceAcc.addScaled(tangent, -brakeForce);
        }

        // Rolling contact: lightly match wheel spin to travel (y-down: +x ⇒ negative ω)
        const vTan = this.chassisVel.dot(tangent);
        const desiredSpin = -vTan / WHEEL_RADIUS;
        wheel.angularVel += (desiredSpin - wheel.angularVel) * Math.min(1, dt * 12);
        wheel.angularVel = Math.max(-MAX_WHEEL_SPIN, Math.min(MAX_WHEEL_SPIN, wheel.angularVel));

        // Static friction damping against sideways sliding when idle
        if (input.gas < 0.05 && input.brake < 0.05) {
          forceAcc.addScaled(tangent, -vTan * TRACTION * 8);
        }

        wheel.vel.copy(this.chassisVel);

        // Seesaw load
        for (const saw of seesaws) {
          const s = saw.sample(wheel.pos.x);
          if (s && Math.abs(s.height - surface.height) < 0.1) {
            saw.applyContactForce(wheel.pos.x, springF + 200, dt);
          }
        }
      }
    }

    if (!wheel.onGround) {
      // Hang at rest length
      wheel.pos.copy(Vec2.add(anchor, Vec2.scale(down, REST_LENGTH)));
      wheel.compression = Math.max(0, wheel.compression - dt * 2);
      wheel.vel.copy(this.chassisVel);
      // Air spin damping / drive freewheel
      if (isRear && input.gas > 0) {
        wheel.angularVel -= (input.gas * DRIVE_TORQUE * 0.35 / WHEEL_INERTIA) * dt;
      }
      wheel.angularVel *= 1 - dt * 0.4;
      wheel.angularVel = Math.max(-MAX_WHEEL_SPIN, Math.min(MAX_WHEEL_SPIN, wheel.angularVel));
    }

    wheel.angle += wheel.angularVel * dt;
  }

  private syncWheelPositions(terrain: Terrain | null, seesaws: Seesaw[]): void {
    const down = this.downDir();
    const rearAnchor = this.rearAnchorWorld();
    const frontAnchor = this.frontAnchorWorld();

    if (!this.rear.onGround) {
      this.rear.pos.copy(Vec2.add(rearAnchor, Vec2.scale(down, REST_LENGTH)));
    }
    if (!this.front.onGround) {
      this.front.pos.copy(Vec2.add(frontAnchor, Vec2.scale(down, REST_LENGTH)));
    }

    // Keep wheelbase roughly consistent when both grounded
    if (terrain && this.rear.onGround && this.front.onGround) {
      const delta = Vec2.sub(this.front.pos, this.rear.pos);
      const dist = delta.length();
      if (dist > 1e-4) {
        const err = dist - WHEELBASE;
        if (Math.abs(err) > 0.05) {
          const dir = Vec2.scale(delta, 1 / dist);
          this.front.pos.addScaled(dir, -err * 0.1);
          this.rear.pos.addScaled(dir, err * 0.1);
        }
      }
    }
    void seesaws;
  }

  private pointVelocity(worldPoint: Vec2): Vec2 {
    const r = Vec2.sub(worldPoint, this.chassisPos);
    return new Vec2(
      this.chassisVel.x - this.chassisAngVel * r.y,
      this.chassisVel.y + this.chassisAngVel * r.x,
    );
  }

  private sampleSurface(
    x: number,
    terrain: Terrain,
    seesaws: Seesaw[],
  ): { height: number; normal: Vec2; slope: number } | null {
    let best = terrain.sample(x);
    for (const saw of seesaws) {
      const s = saw.sample(x);
      if (s && s.height < best.height) {
        best = { height: s.height, normal: s.normal, slope: s.slope, grounded: true };
      }
    }
    return best;
  }

  private estimateLandingSlope(terrain: Terrain, seesaws: Seesaw[]): number {
    const midX = (this.rear.pos.x + this.front.pos.x) * 0.5;
    return this.sampleSurface(midX, terrain, seesaws)?.slope ?? 0;
  }

  private normalizeAngle(a: number): number {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  }

  private triggerCrash(reason: 'head' | 'upside-down'): void {
    if (!this.alive) return;
    this.alive = false;
    this.crashed = true;
    this.crashReason = reason;
  }

  snapshot(): BikeSnapshot {
    return {
      chassisPos: { x: this.chassisPos.x, y: this.chassisPos.y },
      chassisAngle: this.chassisAngle,
      chassisVel: { x: this.chassisVel.x, y: this.chassisVel.y },
      chassisAngVel: this.chassisAngVel,
      rear: {
        pos: { x: this.rear.pos.x, y: this.rear.pos.y },
        vel: { x: this.rear.vel.x, y: this.rear.vel.y },
        angle: this.rear.angle,
        angularVel: this.rear.angularVel,
        compression: this.rear.compression,
      },
      front: {
        pos: { x: this.front.pos.x, y: this.front.pos.y },
        vel: { x: this.front.vel.x, y: this.front.vel.y },
        angle: this.front.angle,
        angularVel: this.front.angularVel,
        compression: this.front.compression,
      },
      lean: this.lean,
      airFlips: this.airFlips,
      wheelieTime: this.wheelieTime,
      alive: this.alive,
      crashed: this.crashed,
    };
  }

  restore(s: BikeSnapshot): void {
    this.chassisPos.set(s.chassisPos.x, s.chassisPos.y);
    this.chassisAngle = s.chassisAngle;
    this.chassisVel.set(s.chassisVel.x, s.chassisVel.y);
    this.chassisAngVel = s.chassisAngVel;
    this.rear.pos.set(s.rear.pos.x, s.rear.pos.y);
    this.rear.vel.set(s.rear.vel.x, s.rear.vel.y);
    this.rear.angle = s.rear.angle;
    this.rear.angularVel = s.rear.angularVel;
    this.rear.compression = s.rear.compression;
    this.front.pos.set(s.front.pos.x, s.front.pos.y);
    this.front.vel.set(s.front.vel.x, s.front.vel.y);
    this.front.angle = s.front.angle;
    this.front.angularVel = s.front.angularVel;
    this.front.compression = s.front.compression;
    this.lean = s.lean;
    this.airFlips = s.airFlips;
    this.wheelieTime = s.wheelieTime;
    this.alive = s.alive;
    this.crashed = s.crashed;
    this.crashReason = null;
    this.ignoreCrashFrames = 20;
  }
}

export type BikeEvent =
  | { type: 'cleanLanding'; impact: number }
  | { type: 'flip'; count: number }
  | { type: 'wheelie' }
  | { type: 'crash'; reason: 'head' | 'upside-down' };

export const BIKE_CONSTANTS = {
  WHEEL_RADIUS,
  WHEELBASE,
  REST_LENGTH,
  SPRING_K,
  DAMP_C,
  GRAVITY,
};
