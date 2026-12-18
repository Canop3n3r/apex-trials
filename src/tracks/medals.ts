import type { MedalTier, MedalTimes } from './types';

export function medalForTime(time: number, medals: MedalTimes): MedalTier {
  if (!Number.isFinite(time) || time < 0) return null;
  if (time <= medals.platinum) return 'platinum';
  if (time <= medals.gold) return 'gold';
  if (time <= medals.silver) return 'silver';
  if (time <= medals.bronze) return 'bronze';
  return null;
}

export function nextMedalTarget(time: number, medals: MedalTimes): { tier: MedalTier; time: number } {
  if (time <= medals.platinum) return { tier: 'platinum', time: medals.platinum };
  if (time <= medals.gold) return { tier: 'platinum', time: medals.platinum };
  if (time <= medals.silver) return { tier: 'gold', time: medals.gold };
  if (time <= medals.bronze) return { tier: 'silver', time: medals.silver };
  return { tier: 'bronze', time: medals.bronze };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function medalLabel(tier: MedalTier): string {
  if (!tier) return 'None';
  return tier.charAt(0).toUpperCase() + tier.slice(1);
}

export function medalColor(tier: MedalTier): string {
  switch (tier) {
    case 'platinum':
      return '#e8f0ff';
    case 'gold':
      return '#f0c14a';
    case 'silver':
      return '#c0c7d1';
    case 'bronze':
      return '#c47a45';
    default:
      return '#888';
  }
}
