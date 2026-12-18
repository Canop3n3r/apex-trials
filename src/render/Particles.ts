interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dirt' | 'spark' | 'dust' | 'exhaust';
}

export class Particles {
  private list: Particle[] = [];

  clear(): void {
    this.list.length = 0;
  }

  burst(
    x: number,
    y: number,
    count: number,
    opts: {
      color?: string;
      kind?: Particle['kind'];
      speed?: number;
      life?: number;
      size?: number;
      upward?: boolean;
    } = {},
  ): void {
    const kind = opts.kind ?? 'dirt';
    const speed = opts.speed ?? 3;
    for (let i = 0; i < count; i++) {
      const a = opts.upward
        ? -Math.PI / 2 + (Math.random() - 0.5) * 1.4
        : Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random());
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: opts.life ?? 0.4 + Math.random() * 0.35,
        maxLife: opts.life ?? 0.55,
        size: (opts.size ?? 0.08) * (0.6 + Math.random()),
        color: opts.color ?? '#a87848',
        kind,
      });
    }
  }

  exhaust(x: number, y: number, dir: number): void {
    this.list.push({
      x,
      y,
      vx: -Math.cos(dir) * (0.6 + Math.random()),
      vy: -0.3 - Math.random() * 0.5,
      life: 0.35 + Math.random() * 0.2,
      maxLife: 0.5,
      size: 0.1 + Math.random() * 0.08,
      color: 'rgba(60,55,50,0.5)',
      kind: 'exhaust',
    });
  }

  step(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind !== 'spark') p.vy += 6 * dt;
      else p.vy += 2 * dt;
      p.vx *= 1 - dt * 1.5;
    }
  }

  draw(
    ctx: CanvasRenderingContext2D,
    toScreen: (x: number, y: number) => { x: number; y: number },
    zoom: number,
  ): void {
    for (const p of this.list) {
      const s = toScreen(p.x, p.y);
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const r = p.size * zoom;
      if (p.kind === 'spark') {
        ctx.fillRect(s.x - r * 0.3, s.y - r, r * 0.6, r * 2);
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
