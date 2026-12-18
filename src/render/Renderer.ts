import type { Bike } from '../physics/Bike';
import type { Terrain } from '../physics/Terrain';
import type { Seesaw } from '../physics/Seesaw';
import type { TrackDef } from '../tracks/types';
import type { GhostFrame } from '../storage/SaveData';
import { Camera } from './Camera';
import { Particles } from './Particles';
import { Vec2 } from '../physics/Vec2';

export class Renderer {
  readonly camera = new Camera();
  readonly particles = new Particles();
  private w = 1;
  private h = 1;
  private dpr = 1;
  private scarfPhase = 0;

  constructor(private canvas: HTMLCanvasElement) {}

  resize(): void {
    const parent = this.canvas.parentElement ?? document.body;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = parent.clientWidth || window.innerWidth;
    this.h = parent.clientHeight || window.innerHeight;
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.camera.updateZoom(this.w, this.h);
  }

  get size(): { w: number; h: number } {
    return { w: this.w, h: this.h };
  }

  clearParticles(): void {
    this.particles.clear();
  }

  stepParticles(dt: number): void {
    this.particles.step(dt);
    this.scarfPhase += dt * 10;
  }

  render(opts: {
    track: TrackDef;
    terrain: Terrain;
    seesaws: Seesaw[];
    bike: Bike;
    ghost: GhostFrame | null;
    finishX: number;
    checkpoints: number[];
    activeCheckpoint: number;
    playing: boolean;
  }): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawBackground(ctx, opts.track);
    this.drawParallax(ctx, opts.track);

    const toScreen = (x: number, y: number) =>
      this.camera.worldToScreen(x, y, this.w, this.h);

    this.drawTerrain(ctx, opts.terrain, opts.track, toScreen);
    this.drawSeesaws(ctx, opts.seesaws, opts.track, toScreen);
    this.drawMarkers(ctx, opts.checkpoints, opts.activeCheckpoint, opts.finishX, opts.terrain, toScreen);

    if (opts.ghost) {
      this.drawGhost(ctx, opts.ghost, toScreen);
    }

    this.drawBike(ctx, opts.bike, opts.track, toScreen, 1);
    this.particles.draw(ctx, toScreen, this.camera.zoom);
  }

  private drawBackground(ctx: CanvasRenderingContext2D, track: TrackDef): void {
    const g = ctx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, track.palette.skyTop);
    g.addColorStop(1, track.palette.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);

    // Sun / moon glow
    const sunX = this.w * 0.72;
    const sunY = this.h * 0.22;
    const rad = Math.min(this.w, this.h) * 0.18;
    const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, rad);
    sg.addColorStop(0, track.palette.sun);
    sg.addColorStop(0.35, track.palette.haze);
    sg.addColorStop(1, 'transparent');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  private drawParallax(ctx: CanvasRenderingContext2D, track: TrackDef): void {
    const camX = this.camera.pos.x;
    const layers = [
      { color: track.palette.far, speed: 0.15, base: this.h * 0.55, amp: 28, freq: 0.08 },
      { color: track.palette.mid, speed: 0.3, base: this.h * 0.62, amp: 36, freq: 0.12 },
      { color: track.palette.near, speed: 0.5, base: this.h * 0.7, amp: 42, freq: 0.18 },
    ];
    for (const layer of layers) {
      ctx.beginPath();
      ctx.moveTo(0, this.h);
      const offset = camX * layer.speed * 8;
      for (let x = 0; x <= this.w; x += 8) {
        const y =
          layer.base +
          Math.sin((x + offset) * layer.freq * 0.05) * layer.amp +
          Math.sin((x + offset) * layer.freq * 0.13) * layer.amp * 0.4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(this.w, this.h);
      ctx.closePath();
      ctx.fillStyle = layer.color;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  private drawTerrain(
    ctx: CanvasRenderingContext2D,
    terrain: Terrain,
    track: TrackDef,
    toScreen: (x: number, y: number) => Vec2,
  ): void {
    const left = this.camera.screenToWorld(0, 0, this.w, this.h).x - 2;
    const right = this.camera.screenToWorld(this.w, 0, this.w, this.h).x + 2;
    const step = 0.35;

    const topPts: Vec2[] = [];
    for (let x = left; x <= right; x += step) {
      const s = terrain.sample(x);
      topPts.push(toScreen(x, s.height));
    }

    // Deep fill
    ctx.beginPath();
    const first = topPts[0]!;
    const last = topPts[topPts.length - 1]!;
    ctx.moveTo(first.x, first.y);
    for (const p of topPts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(last.x, this.h + 20);
    ctx.lineTo(first.x, this.h + 20);
    ctx.closePath();
    const dirt = ctx.createLinearGradient(0, 0, 0, this.h);
    dirt.addColorStop(0, track.palette.dirtTop);
    dirt.addColorStop(0.35, track.palette.dirtMid);
    dirt.addColorStop(1, track.palette.dirtDeep);
    ctx.fillStyle = dirt;
    ctx.fill();

    // Strata lines
    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
    ctx.lineWidth = 1;
    for (let band = 1; band <= 3; band++) {
      ctx.beginPath();
      let started = false;
      for (let x = left; x <= right; x += step * 2) {
        const s = terrain.sample(x);
        const p = toScreen(x, s.height + band * 0.55);
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // Crisp surface edge
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    for (const p of topPts) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = track.palette.accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private drawSeesaws(
    ctx: CanvasRenderingContext2D,
    seesaws: Seesaw[],
    track: TrackDef,
    toScreen: (x: number, y: number) => Vec2,
  ): void {
    for (const saw of seesaws) {
      const { left, right } = saw.endpoints();
      const a = toScreen(left.x, left.y);
      const b = toScreen(right.x, right.y);
      const pivot = toScreen(saw.pivot.x, saw.pivot.y);
      const thick = saw.thickness * this.camera.zoom;

      ctx.strokeStyle = '#2a2e34';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pivot.x, pivot.y);
      ctx.lineTo(pivot.x, pivot.y + 28);
      ctx.stroke();

      ctx.lineWidth = thick;
      ctx.lineCap = 'square';
      ctx.strokeStyle = '#6a7380';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.fillStyle = track.palette.accent;
      ctx.beginPath();
      ctx.arc(pivot.x, pivot.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawMarkers(
    ctx: CanvasRenderingContext2D,
    checkpoints: number[],
    active: number,
    finishX: number,
    terrain: Terrain,
    toScreen: (x: number, y: number) => Vec2,
  ): void {
    checkpoints.forEach((x, i) => {
      const h = terrain.sample(x).height;
      const p = toScreen(x, h);
      const lit = i <= active;
      ctx.strokeStyle = lit ? '#9de0a8' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - 48);
      ctx.stroke();
      ctx.fillStyle = lit ? '#9de0a8' : 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 48);
      ctx.lineTo(p.x + 16, p.y - 40);
      ctx.lineTo(p.x, p.y - 32);
      ctx.closePath();
      ctx.fill();
    });

    const fh = terrain.sample(finishX).height;
    const f = toScreen(finishX, fh);
    ctx.fillStyle = '#fff';
    const postH = 56;
    const stripe = 8;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#f4ebe0' : '#1a1410';
      ctx.fillRect(f.x - 10, f.y - postH + i * stripe, 20, stripe);
    }
    ctx.fillStyle = '#e8a04a';
    ctx.fillRect(f.x - 14, f.y - postH - 8, 28, 8);
  }

  private drawGhost(
    ctx: CanvasRenderingContext2D,
    ghost: GhostFrame,
    toScreen: (x: number, y: number) => Vec2,
  ): void {
    const p = toScreen(ghost.x, ghost.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ghost.angle);
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#9ec8ff';
    ctx.lineWidth = 2;
    const z = this.camera.zoom;
    ctx.strokeRect(-0.7 * z, -0.25 * z, 1.4 * z, 0.4 * z);
    ctx.beginPath();
    ctx.arc(-0.55 * z, 0.35 * z, 0.28 * z, 0, Math.PI * 2);
    ctx.arc(0.55 * z, 0.35 * z, 0.28 * z, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawBike(
    ctx: CanvasRenderingContext2D,
    bike: Bike,
    track: TrackDef,
    toScreen: (x: number, y: number) => Vec2,
    alpha: number,
  ): void {
    ctx.globalAlpha = alpha;
    const z = this.camera.zoom;

    // Wheels
    this.drawWheel(ctx, bike.rear.pos, bike.rear.angle, toScreen, z, track);
    this.drawWheel(ctx, bike.front.pos, bike.front.angle, toScreen, z, track);

    // Suspension coils
    this.drawSpring(ctx, bike.rearAnchorWorld(), bike.rear.pos, bike.rear.compression, toScreen, z);
    this.drawSpring(ctx, bike.frontAnchorWorld(), bike.front.pos, bike.front.compression, toScreen, z);

    // Chassis
    const c = toScreen(bike.chassisPos.x, bike.chassisPos.y);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(bike.chassisAngle);

    // Frame
    ctx.strokeStyle = '#e8e0d4';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.55 * z, 0.05 * z);
    ctx.lineTo(0.15 * z, -0.15 * z);
    ctx.lineTo(0.65 * z, 0.05 * z);
    ctx.lineTo(0.2 * z, 0.22 * z);
    ctx.lineTo(-0.5 * z, 0.22 * z);
    ctx.closePath();
    ctx.stroke();

    // Engine block
    ctx.fillStyle = '#3a342e';
    ctx.fillRect(-0.15 * z, 0.0 * z, 0.35 * z, 0.22 * z);
    ctx.strokeStyle = track.palette.accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-0.15 * z, 0.0 * z, 0.35 * z, 0.22 * z);

    // Seat
    ctx.fillStyle = '#2a2420';
    ctx.fillRect(-0.35 * z, -0.22 * z, 0.4 * z, 0.1 * z);

    // Handlebar
    ctx.strokeStyle = '#d0c8bc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0.45 * z, -0.05 * z);
    ctx.lineTo(0.55 * z, -0.35 * z);
    ctx.lineTo(0.7 * z, -0.4 * z);
    ctx.stroke();

    // Rider
    const lean = bike.lean * 0.2 * z;
    ctx.fillStyle = '#2d5a7a';
    // torso
    ctx.beginPath();
    ctx.moveTo(-0.05 * z + lean, -0.25 * z);
    ctx.lineTo(0.2 * z + lean, -0.7 * z);
    ctx.lineTo(0.05 * z + lean, -0.72 * z);
    ctx.lineTo(-0.22 * z + lean, -0.3 * z);
    ctx.closePath();
    ctx.fill();

    // jersey stripe
    ctx.strokeStyle = track.palette.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-0.05 * z + lean, -0.4 * z);
    ctx.lineTo(0.12 * z + lean, -0.65 * z);
    ctx.stroke();

    // helmet
    ctx.fillStyle = '#e8a04a';
    ctx.beginPath();
    ctx.arc(0.12 * z + lean, -0.88 * z, 0.16 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(0.12 * z + lean, -0.92 * z, 0.14 * z, 0.08 * z);

    // scarf
    ctx.strokeStyle = '#d4543a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const scarfBaseX = 0.05 * z + lean;
    const scarfBaseY = -0.72 * z;
    ctx.moveTo(scarfBaseX, scarfBaseY);
    for (let i = 1; i <= 4; i++) {
      const sx = scarfBaseX - i * 0.08 * z + Math.sin(this.scarfPhase + i) * 0.04 * z;
      const sy = scarfBaseY + i * 0.06 * z + Math.cos(this.scarfPhase * 1.3 + i) * 0.03 * z;
      ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // arms
    ctx.strokeStyle = '#2d5a7a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0.05 * z + lean, -0.55 * z);
    ctx.lineTo(0.55 * z, -0.38 * z);
    ctx.stroke();

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private drawWheel(
    ctx: CanvasRenderingContext2D,
    pos: Vec2,
    angle: number,
    toScreen: (x: number, y: number) => Vec2,
    z: number,
    track: TrackDef,
  ): void {
    const p = toScreen(pos.x, pos.y);
    const r = bikeWheelRadius() * z;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1410';
    ctx.fill();
    ctx.strokeStyle = '#3a342e';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Spokes
    ctx.strokeStyle = '#c4b5a4';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = track.palette.accent;
    ctx.fill();
    ctx.restore();
  }

  private drawSpring(
    ctx: CanvasRenderingContext2D,
    a: Vec2,
    b: Vec2,
    compression: number,
    toScreen: (x: number, y: number) => Vec2,
    z: number,
  ): void {
    const p0 = toScreen(a.x, a.y);
    const p1 = toScreen(b.x, b.y);
    const coils = 7;
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const amp = (4 + (1 - compression) * 3) * (z / 42);

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const side = i % 2 === 0 ? 1 : -1;
      ctx.lineTo(p0.x + dx * t + nx * amp * side, p0.y + dy * t + ny * amp * side);
    }
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = `rgb(${180 + compression * 60 | 0}, ${140 - compression * 40 | 0}, ${80})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
}

function bikeWheelRadius(): number {
  return 0.38;
}
