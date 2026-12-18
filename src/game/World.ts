import { Bike, type BikeEvent, type BikeInput, type BikeSnapshot } from '../physics/Bike';
import { Terrain } from '../physics/Terrain';
import { Seesaw } from '../physics/Seesaw';
import type { TrackDef } from '../tracks/types';

export const PHYSICS_HZ = 120;
export const PHYSICS_DT = 1 / PHYSICS_HZ;

export type WorldEvent =
  | BikeEvent
  | { type: 'checkpoint'; index: number }
  | { type: 'finish'; time: number };

export interface CheckpointState {
  index: number;
  bike: BikeSnapshot;
  seesaws: Array<{ angle: number; angularVel: number }>;
  time: number;
}

export class World {
  terrain: Terrain;
  seesaws: Seesaw[] = [];
  bike = new Bike();
  track: TrackDef;
  time = 0;
  finished = false;
  finishTime = 0;
  checkpointIndex = -1;
  lastCheckpoint: CheckpointState | null = null;
  cleanLandings = 0;
  combo = 0;

  constructor(track: TrackDef) {
    this.track = track;
    this.terrain = new Terrain(track.points);
    this.rebuildSeesaws();
    this.resetFull();
  }

  loadTrack(track: TrackDef): void {
    this.track = track;
    this.terrain = new Terrain(track.points);
    this.rebuildSeesaws();
    this.resetFull();
  }

  private rebuildSeesaws(): void {
    this.seesaws = (this.track.seesaws ?? []).map(
      (s) =>
        new Seesaw({
          pivotX: s.pivotX,
          pivotY: s.pivotY,
          halfLength: s.halfLength,
          thickness: s.thickness ?? 0.28,
          mass: s.mass ?? 40,
          initialAngle: s.initialAngle ?? 0,
        }),
    );
  }

  resetFull(): void {
    const start = this.track.start;
    // Place bike so wheels sit on terrain
    const ground = this.terrain.sample(start.x);
    this.bike.reset(start.x, ground.height - 1.15, start.angle ?? 0);
    // Settle briefly
    for (let i = 0; i < 60; i++) {
      this.bike.step(PHYSICS_DT, { gas: 0, brake: 0, lean: 0 }, this.terrain, this.seesaws);
    }
    this.bike.chassisVel.set(0, 0);
    this.bike.rear.vel.set(0, 0);
    this.bike.front.vel.set(0, 0);
    this.bike.chassisAngVel = 0;
    this.bike.alive = true;
    this.bike.crashed = false;
    this.bike.crashReason = null;
    this.bike.ignoreCrashFrames = 30;

    for (const s of this.seesaws) {
      const def = this.track.seesaws?.find((d) => Math.abs(d.pivotX - s.pivot.x) < 0.01);
      s.reset(def?.initialAngle ?? 0);
    }

    this.time = 0;
    this.finished = false;
    this.finishTime = 0;
    this.checkpointIndex = -1;
    this.lastCheckpoint = null;
    this.cleanLandings = 0;
    this.combo = 0;
    this.saveCheckpoint(-1);
  }

  resetToCheckpoint(): void {
    if (!this.lastCheckpoint) {
      this.resetFull();
      return;
    }
    const cp = this.lastCheckpoint;
    this.bike.restore(cp.bike);
    this.bike.alive = true;
    this.bike.crashed = false;
    this.bike.crashReason = null;
    this.seesaws.forEach((s, i) => {
      const st = cp.seesaws[i];
      if (st) s.restoreState(st);
    });
    this.time = cp.time;
    this.checkpointIndex = cp.index;
    this.finished = false;
    this.finishTime = 0;
  }

  saveCheckpoint(index: number): void {
    this.lastCheckpoint = {
      index,
      bike: this.bike.snapshot(),
      seesaws: this.seesaws.map((s) => s.cloneState()),
      time: this.time,
    };
    this.checkpointIndex = index;
  }

  step(input: BikeInput): WorldEvent[] {
    if (this.finished || !this.bike.alive) {
      return [];
    }

    const { events: bikeEvents } = this.bike.step(PHYSICS_DT, input, this.terrain, this.seesaws);
    const events: WorldEvent[] = [...bikeEvents];
    for (const s of this.seesaws) s.step(PHYSICS_DT);

    this.time += PHYSICS_DT;

    for (const ev of bikeEvents) {
      if (ev.type === 'cleanLanding') {
        this.cleanLandings += 1;
        this.combo += 1;
      }
      if (ev.type === 'crash') {
        this.combo = 0;
      }
    }

    // Checkpoints
    const cps = this.track.checkpoints;
    for (let i = 0; i < cps.length; i++) {
      if (i > this.checkpointIndex && this.bike.chassisPos.x >= cps[i]!.x) {
        this.saveCheckpoint(i);
        events.push({ type: 'checkpoint', index: i });
      }
    }

    // Finish
    if (this.bike.chassisPos.x >= this.track.finishX) {
      this.finished = true;
      this.finishTime = this.time;
      events.push({ type: 'finish', time: this.time });
    }

    return events;
  }
}
