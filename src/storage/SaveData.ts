import type { MedalTier } from '../tracks/types';
import { medalForTime } from '../tracks/medals';
import type { MedalTimes } from '../tracks/types';

const STORAGE_KEY = 'apex-trials-v1';

export interface GhostFrame {
  t: number;
  x: number;
  y: number;
  angle: number;
  lean: number;
}

export interface GhostRecording {
  trackId: string;
  duration: number;
  frames: GhostFrame[];
}

export interface TrackSave {
  bestTime: number | null;
  bestMedal: MedalTier;
  ghost: GhostRecording | null;
}

export interface SaveState {
  muted: boolean;
  tracks: Record<string, TrackSave>;
}

function emptyTrack(): TrackSave {
  return { bestTime: null, bestMedal: null, ghost: null };
}

export function defaultSave(): SaveState {
  return { muted: false, tracks: {} };
}

export function loadSave(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as SaveState;
    if (!parsed || typeof parsed !== 'object') return defaultSave();
    return {
      muted: !!parsed.muted,
      tracks: parsed.tracks ?? {},
    };
  } catch {
    return defaultSave();
  }
}

export function writeSave(save: SaveState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
}

export function getTrackSave(save: SaveState, trackId: string): TrackSave {
  return save.tracks[trackId] ?? emptyTrack();
}

export function recordFinish(
  save: SaveState,
  trackId: string,
  time: number,
  medals: MedalTimes,
  ghost: GhostRecording | null,
): SaveState {
  const prev = getTrackSave(save, trackId);
  const medal = medalForTime(time, medals);
  const isBest = prev.bestTime == null || time < prev.bestTime;
  const next: TrackSave = {
    bestTime: isBest ? time : prev.bestTime,
    bestMedal: isBest ? medal : prev.bestMedal,
    ghost: isBest && ghost ? ghost : prev.ghost,
  };
  return {
    ...save,
    tracks: { ...save.tracks, [trackId]: next },
  };
}

export function serializeGhost(ghost: GhostRecording): string {
  return JSON.stringify(ghost);
}

export function deserializeGhost(raw: string): GhostRecording {
  const parsed = JSON.parse(raw) as GhostRecording;
  if (!parsed || !Array.isArray(parsed.frames) || typeof parsed.trackId !== 'string') {
    throw new Error('Invalid ghost');
  }
  // Validate frames
  for (const f of parsed.frames) {
    if (
      typeof f.t !== 'number' ||
      typeof f.x !== 'number' ||
      typeof f.y !== 'number' ||
      typeof f.angle !== 'number'
    ) {
      throw new Error('Invalid ghost frame');
    }
  }
  return {
    trackId: parsed.trackId,
    duration: Number(parsed.duration) || 0,
    frames: parsed.frames.map((f) => ({
      t: f.t,
      x: f.x,
      y: f.y,
      angle: f.angle,
      lean: Number(f.lean) || 0,
    })),
  };
}

/** Downsample ghost frames for storage compactness. */
export function compressGhostFrames(frames: GhostFrame[], maxFrames = 900): GhostFrame[] {
  if (frames.length <= maxFrames) return frames.slice();
  const out: GhostFrame[] = [];
  const step = (frames.length - 1) / (maxFrames - 1);
  for (let i = 0; i < maxFrames; i++) {
    const idx = Math.round(i * step);
    out.push(frames[idx]!);
  }
  return out;
}

export function sampleGhost(ghost: GhostRecording, time: number): GhostFrame | null {
  const frames = ghost.frames;
  if (frames.length === 0) return null;
  if (time <= frames[0]!.t) return frames[0]!;
  if (time >= frames[frames.length - 1]!.t) return frames[frames.length - 1]!;

  let lo = 0;
  let hi = frames.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid]!.t <= time) lo = mid;
    else hi = mid;
  }
  const a = frames[lo]!;
  const b = frames[hi]!;
  const span = b.t - a.t || 1;
  const u = (time - a.t) / span;
  return {
    t: time,
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    angle: a.angle + (b.angle - a.angle) * u,
    lean: a.lean + (b.lean - a.lean) * u,
  };
}
