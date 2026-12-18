import { Vec2 } from '../physics/Vec2';

export class Camera {
  pos = new Vec2(0, 0);
  zoom = 42; // pixels per meter
  punch = 0;
  private target = new Vec2();
  private shake = 0;

  follow(bikePos: Vec2, bikeVel: Vec2, dt: number): void {
    const lookAhead = Math.max(-2, Math.min(5, bikeVel.x * 0.35));
    this.target.set(bikePos.x + lookAhead, bikePos.y - 0.8);
    const smooth = 1 - Math.exp(-dt * 6);
    this.pos.x += (this.target.x - this.pos.x) * smooth;
    this.pos.y += (this.target.y - this.pos.y) * smooth;
    this.punch = Math.max(0, this.punch - dt * 4);
    this.shake = Math.max(0, this.shake - dt * 5);
  }

  addPunch(amount = 0.35): void {
    this.punch = Math.min(1, this.punch + amount);
  }

  addShake(amount = 0.4): void {
    this.shake = Math.min(1.2, this.shake + amount);
  }

  /** Responsive zoom based on viewport. */
  updateZoom(viewW: number, viewH: number): void {
    const base = Math.min(viewW, viewH);
    const portrait = viewH > viewW;
    this.zoom = portrait ? base / 11.5 : base / 14.5;
    this.zoom *= 1 + this.punch * 0.04;
  }

  worldToScreen(wx: number, wy: number, viewW: number, viewH: number): Vec2 {
    const shakeX = (Math.random() - 0.5) * this.shake * 6;
    const shakeY = (Math.random() - 0.5) * this.shake * 6;
    return new Vec2(
      (wx - this.pos.x) * this.zoom + viewW * 0.5 + shakeX,
      (wy - this.pos.y) * this.zoom + viewH * 0.55 + shakeY,
    );
  }

  screenToWorld(sx: number, sy: number, viewW: number, viewH: number): Vec2 {
    return new Vec2(
      (sx - viewW * 0.5) / this.zoom + this.pos.x,
      (sy - viewH * 0.55) / this.zoom + this.pos.y,
    );
  }
}
