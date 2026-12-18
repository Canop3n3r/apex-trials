import type { TrackDef } from './types';

/** Helper to build smooth-ish terrain from control points. */
function pts(...coords: number[]): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < coords.length; i += 2) {
    out.push({ x: coords[i]!, y: coords[i + 1]! });
  }
  return out;
}

export const TRACKS: TrackDef[] = [
  {
    id: 'dust-bowl',
    name: 'Dust Bowl',
    blurb: 'Rollers, kickers, and clean-landing rhythm under a desert sunset.',
    start: { x: 2, y: 4.2 },
    finishX: 118,
    checkpoints: [{ x: 28 }, { x: 55 }, { x: 88 }],
    medals: { platinum: 38, gold: 46, silver: 56, bronze: 70 },
    palette: {
      skyTop: '#3a1d28',
      skyBottom: '#e8a05a',
      haze: 'rgba(232,160,90,0.25)',
      far: '#6b3a2e',
      mid: '#8a4e34',
      near: '#a8643c',
      dirtTop: '#c48a52',
      dirtMid: '#8f5a32',
      dirtDeep: '#4a2a18',
      accent: '#ffb35a',
      sun: '#ffcf7a',
    },
    points: pts(
      0, 5.2, 4, 5.0, 8, 4.85, 12, 5.1, 16, 4.4, 20, 5.3, 24, 4.2, 28, 5.4, 32, 4.0, 36, 5.5,
      40, 4.5, 44, 3.2, 48, 5.0, 52, 4.8, 56, 3.0, 60, 5.2, 64, 4.6, 68, 3.4, 72, 5.0, 76, 4.2,
      80, 2.8, 84, 4.8, 88, 4.5, 92, 3.6, 96, 5.1, 100, 4.0, 104, 2.6, 108, 4.6, 112, 4.4,
      116, 4.2, 120, 4.2, 124, 4.2,
    ),
  },
  {
    id: 'timber-yard',
    name: 'Timber Yard',
    blurb: 'Step-ups, short gaps, and throttle discipline through stacked lumber.',
    start: { x: 2, y: 5.0 },
    finishX: 122,
    checkpoints: [{ x: 32 }, { x: 62 }, { x: 92 }],
    medals: { platinum: 42, gold: 52, silver: 64, bronze: 80 },
    palette: {
      skyTop: '#1c2430',
      skyBottom: '#6b4a3a',
      haze: 'rgba(120,90,60,0.2)',
      far: '#2e3a28',
      mid: '#3f4e32',
      near: '#556340',
      dirtTop: '#7a6240',
      dirtMid: '#4e3a28',
      dirtDeep: '#2a1c12',
      accent: '#c4a06a',
      sun: '#d8b07a',
    },
    points: pts(
      0, 5.8, 5, 5.8, 10, 5.8, 14, 5.2, 18, 5.2, 22, 4.4, 26, 4.4, 30, 3.6, 34, 3.6, 38, 5.0,
      42, 5.0, 46, 3.2, 50, 5.2, 54, 5.2, 58, 4.0, 62, 4.0, 66, 2.8, 70, 2.8, 74, 4.6, 78, 4.6,
      82, 3.0, 86, 5.0, 90, 5.0, 94, 3.8, 98, 3.8, 102, 2.4, 106, 2.4, 110, 4.2, 114, 4.2,
      118, 3.6, 122, 3.6, 126, 3.6, 130, 3.6,
    ),
  },
  {
    id: 'canyon-spine',
    name: 'Canyon Spine',
    blurb: 'Big airtime ramps, steep downhill landings, and flip lines.',
    start: { x: 2, y: 6.5 },
    finishX: 130,
    checkpoints: [{ x: 34 }, { x: 70 }, { x: 100 }],
    medals: { platinum: 40, gold: 50, silver: 62, bronze: 78 },
    palette: {
      skyTop: '#241810',
      skyBottom: '#d4923a',
      haze: 'rgba(212,146,58,0.22)',
      far: '#5a3820',
      mid: '#7a4a28',
      near: '#9a5e30',
      dirtTop: '#b87840',
      dirtMid: '#7a4828',
      dirtDeep: '#3a2010',
      accent: '#ffb040',
      sun: '#ffd080',
    },
    points: pts(
      0, 7.2, 6, 7.0, 12, 6.8, 18, 6.2, 24, 4.0, 28, 7.5, 34, 7.2, 40, 5.0, 44, 2.5, 48, 6.8,
      54, 6.5, 60, 4.2, 64, 1.8, 68, 6.2, 74, 6.0, 80, 3.5, 84, 1.2, 88, 5.5, 94, 5.2, 100, 3.0,
      104, 5.8, 110, 5.5, 116, 2.8, 120, 5.0, 126, 4.6, 132, 4.4, 136, 4.4,
    ),
  },
  {
    id: 'ironworks',
    name: 'Ironworks',
    blurb: 'Seesaw bridges, technical climbs, and concrete ledges at twilight.',
    start: { x: 2, y: 5.5 },
    finishX: 128,
    checkpoints: [{ x: 30 }, { x: 64 }, { x: 98 }],
    medals: { platinum: 48, gold: 58, silver: 72, bronze: 90 },
    seesaws: [
      { pivotX: 36, pivotY: 4.6, halfLength: 4.5, thickness: 0.28, mass: 40, initialAngle: -0.12 },
      { pivotX: 72, pivotY: 3.8, halfLength: 5.0, thickness: 0.3, mass: 48, initialAngle: 0.18 },
      { pivotX: 104, pivotY: 3.2, halfLength: 4.2, thickness: 0.28, mass: 42, initialAngle: -0.08 },
    ],
    palette: {
      skyTop: '#12161c',
      skyBottom: '#3a4450',
      haze: 'rgba(80,100,120,0.2)',
      far: '#2a3038',
      mid: '#3a424c',
      near: '#4a5460',
      dirtTop: '#6a7078',
      dirtMid: '#3e444c',
      dirtDeep: '#1c2026',
      accent: '#7ec8e0',
      sun: '#a0c4d8',
    },
    points: pts(
      0, 6.2, 6, 6.2, 12, 6.0, 18, 5.4, 24, 5.0, 28, 5.0, 32, 6.5, 40, 6.5, 44, 4.2, 50, 4.0,
      56, 3.2, 60, 3.2, 64, 5.0, 68, 5.2, 76, 5.2, 80, 3.0, 86, 2.8, 92, 2.4, 96, 2.4, 100, 4.0,
      108, 4.0, 112, 2.6, 118, 2.4, 124, 2.2, 128, 2.2, 132, 2.2, 136, 2.2,
    ),
  },
  {
    id: 'switchback-ridge',
    name: 'Switchback Ridge',
    blurb: 'Fast whoops, double gaps, and precision drops along an alpine crest.',
    start: { x: 2, y: 4.8 },
    finishX: 134,
    checkpoints: [{ x: 36 }, { x: 72 }, { x: 106 }],
    medals: { platinum: 44, gold: 54, silver: 68, bronze: 85 },
    palette: {
      skyTop: '#1a2838',
      skyBottom: '#7aa0b8',
      haze: 'rgba(140,180,200,0.22)',
      far: '#3a5048',
      mid: '#4a6858',
      near: '#5a8068',
      dirtTop: '#8a9a7a',
      dirtMid: '#4a5a40',
      dirtDeep: '#243028',
      accent: '#a8d0e8',
      sun: '#d0e8f4',
    },
    points: pts(
      0, 5.5, 4, 5.4, 8, 5.6, 12, 5.1, 16, 5.7, 20, 5.0, 24, 5.8, 28, 4.8, 32, 5.6, 36, 3.5,
      40, 5.4, 44, 5.2, 48, 3.2, 52, 5.6, 56, 4.0, 60, 5.8, 64, 3.0, 68, 5.4, 72, 5.0, 76, 2.8,
      80, 5.2, 84, 4.8, 88, 2.4, 92, 5.0, 96, 4.6, 100, 3.0, 104, 4.8, 108, 2.2, 112, 4.4,
      116, 4.0, 120, 2.0, 124, 3.8, 128, 3.6, 134, 3.4, 138, 3.4,
    ),
  },
  {
    id: 'apex-summit',
    name: 'Apex Summit',
    blurb: 'Mastery gauntlet — big air, seesaws, and tight technical commits.',
    start: { x: 2, y: 6.8 },
    finishX: 148,
    checkpoints: [{ x: 32 }, { x: 68 }, { x: 104 }, { x: 128 }],
    medals: { platinum: 55, gold: 68, silver: 84, bronze: 105 },
    seesaws: [
      { pivotX: 58, pivotY: 4.0, halfLength: 4.8, thickness: 0.3, mass: 50, initialAngle: 0.15 },
      { pivotX: 118, pivotY: 3.0, halfLength: 4.4, thickness: 0.28, mass: 44, initialAngle: -0.1 },
    ],
    palette: {
      skyTop: '#0e1420',
      skyBottom: '#3a4860',
      haze: 'rgba(100,120,160,0.25)',
      far: '#243040',
      mid: '#304058',
      near: '#3c5068',
      dirtTop: '#6a7888',
      dirtMid: '#384450',
      dirtDeep: '#181e28',
      accent: '#9ab4d8',
      sun: '#c8d8f0',
    },
    points: pts(
      0, 7.5, 6, 7.3, 12, 7.0, 18, 5.0, 22, 7.8, 28, 7.4, 32, 5.2, 36, 3.0, 40, 6.5, 46, 6.2,
      50, 4.0, 54, 5.5, 62, 5.5, 66, 3.2, 70, 5.8, 76, 5.4, 80, 2.5, 84, 5.6, 90, 5.2, 94, 3.4,
      98, 5.0, 104, 4.6, 108, 2.0, 112, 4.4, 116, 4.2, 122, 4.2, 126, 2.4, 130, 4.0, 136, 3.6,
      140, 2.2, 144, 3.4, 148, 3.2, 152, 3.2, 156, 3.2,
    ),
  },
];

export function getTrackById(id: string): TrackDef | undefined {
  return TRACKS.find((t) => t.id === id);
}

export function getTrackIndex(id: string): number {
  return TRACKS.findIndex((t) => t.id === id);
}
