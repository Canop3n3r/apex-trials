import { describe, expect, it } from 'vitest';
import {
  serializeGhost,
  deserializeGhost,
  compressGhostFrames,
  sampleGhost,
  recordFinish,
  defaultSave,
  type GhostRecording,
  type GhostFrame,
} from '../src/storage/SaveData';

function makeFrames(n: number): GhostFrame[] {
  const frames: GhostFrame[] = [];
  for (let i = 0; i < n; i++) {
    frames.push({ t: i * 0.05, x: i * 0.5, y: 3 + Math.sin(i / 10), angle: i * 0.01, lean: 0 });
  }
  return frames;
}

describe('ghost serialization', () => {
  it('round-trips ghost recordings', () => {
    const ghost: GhostRecording = {
      trackId: 'dust-bowl',
      duration: 12.5,
      frames: makeFrames(40),
    };
    const raw = serializeGhost(ghost);
    const back = deserializeGhost(raw);
    expect(back.trackId).toBe('dust-bowl');
    expect(back.duration).toBe(12.5);
    expect(back.frames).toHaveLength(40);
    expect(back.frames[10]).toEqual(ghost.frames[10]);
  });

  it('compresses long recordings', () => {
    const frames = makeFrames(2000);
    const compressed = compressGhostFrames(frames, 900);
    expect(compressed.length).toBeLessThanOrEqual(900);
    expect(compressed[0]).toEqual(frames[0]);
    expect(compressed[compressed.length - 1]).toEqual(frames[frames.length - 1]);
  });

  it('samples interpolated ghost pose', () => {
    const ghost: GhostRecording = {
      trackId: 'dust-bowl',
      duration: 1,
      frames: [
        { t: 0, x: 0, y: 0, angle: 0, lean: 0 },
        { t: 1, x: 10, y: 4, angle: 1, lean: 1 },
      ],
    };
    const mid = sampleGhost(ghost, 0.5)!;
    expect(mid.x).toBeCloseTo(5);
    expect(mid.y).toBeCloseTo(2);
    expect(mid.angle).toBeCloseTo(0.5);
  });

  it('stores best ghost only on personal best', () => {
    let save = defaultSave();
    const medals = { platinum: 10, gold: 20, silver: 30, bronze: 40 };
    const g1: GhostRecording = { trackId: 'dust-bowl', duration: 35, frames: makeFrames(10) };
    const g2: GhostRecording = { trackId: 'dust-bowl', duration: 25, frames: makeFrames(12) };
    const g3: GhostRecording = { trackId: 'dust-bowl', duration: 28, frames: makeFrames(8) };

    save = recordFinish(save, 'dust-bowl', 35, medals, g1);
    expect(save.tracks['dust-bowl']!.bestTime).toBe(35);
    expect(save.tracks['dust-bowl']!.ghost!.frames).toHaveLength(10);

    save = recordFinish(save, 'dust-bowl', 25, medals, g2);
    expect(save.tracks['dust-bowl']!.bestTime).toBe(25);
    expect(save.tracks['dust-bowl']!.bestMedal).toBe('silver');
    expect(save.tracks['dust-bowl']!.ghost!.frames).toHaveLength(12);

    save = recordFinish(save, 'dust-bowl', 28, medals, g3);
    expect(save.tracks['dust-bowl']!.bestTime).toBe(25);
    expect(save.tracks['dust-bowl']!.ghost!.frames).toHaveLength(12);
  });

  it('rejects invalid ghost payloads', () => {
    expect(() => deserializeGhost('{"frames":[]}')).toThrow();
    expect(() => deserializeGhost('{"trackId":"x","frames":[{"t":"bad"}]}')).toThrow();
  });
});
