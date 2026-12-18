import { Vec2 } from './Vec2';

export interface SeesawDef {
  pivotX: number;
  pivotY: number;
  halfLength: number;
  thickness: number;
  mass: number;
  initialAngle?: number;
}

/**
 * Dynamic teeter-totter: rigid plank rotating about a fixed pivot with spring
 * restoring torque and viscous damping. Wheel contacts apply torque.
 */
export class Seesaw {
  angle: number;
  angularVel = 0;
  readonly pivot: Vec2;
  readonly halfLength: number;
  readonly thickness: number;
  readonly mass: number;
  readonly inertia: number;

  private readonly maxAngle = 0.55;
  private readonly spring = 45;
  private readonly damp = 8;

  constructor(def: SeesawDef) {
    this.pivot = new Vec2(def.pivotX, def.pivotY);
    this.halfLength = def.halfLength;
    this.thickness = def.thickness;
    this.mass = def.mass;
    this.inertia = (1 / 12) * def.mass * (2 * def.halfLength) ** 2;
    this.angle = def.initialAngle ?? 0;
  }

  reset(initialAngle = 0): void {
    this.angle = initialAngle;
    this.angularVel = 0;
  }

  /** World-space endpoints of the plank top surface. */
  endpoints(): { left: Vec2; right: Vec2 } {
    const dir = Vec2.fromAngle(this.angle, this.halfLength);
    return {
      left: Vec2.sub(this.pivot, dir),
      right: Vec2.add(this.pivot, dir),
    };
  }

  /** Sample height/normal along the plank if x is within span; else null. */
  sample(x: number): { height: number; normal: Vec2; slope: number } | null {
    const { left, right } = this.endpoints();
    const minX = Math.min(left.x, right.x);
    const maxX = Math.max(left.x, right.x);
    if (x < minX - 2 || x > maxX + 2) return null;

    const dx = right.x - left.x;
    const t = dx === 0 ? 0.5 : (x - left.x) / dx;
    if (t < -0.02 || t > 1.02) return null;
    const height = left.y + (right.y - left.y) * t - this.thickness * 0.5;
    const slope = Math.tan(this.angle);
    // Skyward normal of the plank (y-down)
    const normal = new Vec2(Math.sin(this.angle), -Math.cos(this.angle));
    return { height, normal, slope };
  }

  applyContactForce(worldX: number, forceY: number, dt: number): void {
    const lever = worldX - this.pivot.x;
    const torque = -lever * forceY;
    this.angularVel += (torque / this.inertia) * dt;
  }

  step(dt: number): void {
    // Restoring spring toward level + damping
    const torque = -this.spring * this.angle - this.damp * this.angularVel;
    this.angularVel += (torque / this.inertia) * dt;
    this.angle += this.angularVel * dt;
    if (this.angle > this.maxAngle) {
      this.angle = this.maxAngle;
      this.angularVel = Math.min(0, this.angularVel);
    } else if (this.angle < -this.maxAngle) {
      this.angle = -this.maxAngle;
      this.angularVel = Math.max(0, this.angularVel);
    }
  }

  cloneState(): { angle: number; angularVel: number } {
    return { angle: this.angle, angularVel: this.angularVel };
  }

  restoreState(s: { angle: number; angularVel: number }): void {
    this.angle = s.angle;
    this.angularVel = s.angularVel;
  }
}
