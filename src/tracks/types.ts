export interface MedalTimes {
  platinum: number;
  gold: number;
  silver: number;
  bronze: number;
}

export type MedalTier = 'platinum' | 'gold' | 'silver' | 'bronze' | null;

export interface CheckpointDef {
  x: number;
  label?: string;
}

export interface SeesawTrackDef {
  pivotX: number;
  pivotY: number;
  halfLength: number;
  thickness?: number;
  mass?: number;
  initialAngle?: number;
}

export interface TrackPalette {
  skyTop: string;
  skyBottom: string;
  haze: string;
  far: string;
  mid: string;
  near: string;
  dirtTop: string;
  dirtMid: string;
  dirtDeep: string;
  accent: string;
  sun: string;
}

export interface TrackDef {
  id: string;
  name: string;
  blurb: string;
  points: Array<{ x: number; y: number }>;
  start: { x: number; y: number; angle?: number };
  finishX: number;
  checkpoints: CheckpointDef[];
  medals: MedalTimes;
  seesaws?: SeesawTrackDef[];
  palette: TrackPalette;
}
