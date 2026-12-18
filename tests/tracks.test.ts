import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/tracks/TrackData';
import { Terrain } from '../src/physics/Terrain';
import { World } from '../src/game/World';

describe('track geometry & finish reachability', () => {
  it('defines exactly 6 progressive tracks', () => {
    expect(TRACKS).toHaveLength(6);
    const ids = TRACKS.map((t) => t.id);
    expect(new Set(ids).size).toBe(6);
  });

  it('every track has reachable finish and ordered checkpoints', () => {
    for (const track of TRACKS) {
      const terrain = new Terrain(track.points);
      expect(terrain.isFinishReachable(track.finishX)).toBe(true);
      expect(track.finishX).toBeGreaterThan(track.start.x);

      let prev = track.start.x;
      for (const cp of track.checkpoints) {
        expect(cp.x).toBeGreaterThan(prev);
        expect(cp.x).toBeLessThan(track.finishX);
        prev = cp.x;
      }

      // Points are strictly increasing in x
      for (let i = 1; i < track.points.length; i++) {
        expect(track.points[i]!.x).toBeGreaterThan(track.points[i - 1]!.x);
      }

      // Medals ordered platinum < gold < silver < bronze
      expect(track.medals.platinum).toBeLessThan(track.medals.gold);
      expect(track.medals.gold).toBeLessThan(track.medals.silver);
      expect(track.medals.silver).toBeLessThan(track.medals.bronze);
    }
  });

  it('world can reset and bike spawns before finish', () => {
    for (const track of TRACKS) {
      const world = new World(track);
      expect(world.bike.chassisPos.x).toBeLessThan(track.finishX);
      expect(world.bike.alive).toBe(true);
      world.resetFull();
      const t0 = performance.now();
      world.resetToCheckpoint();
      expect(performance.now() - t0).toBeLessThan(100);
    }
  });

  it('ironworks and apex summit include seesaws', () => {
    const iron = TRACKS.find((t) => t.id === 'ironworks')!;
    const apex = TRACKS.find((t) => t.id === 'apex-summit')!;
    expect(iron.seesaws?.length).toBeGreaterThan(0);
    expect(apex.seesaws?.length).toBeGreaterThan(0);
    const world = new World(iron);
    expect(world.seesaws.length).toBe(iron.seesaws!.length);
  });
});
