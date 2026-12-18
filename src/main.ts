import { Game } from './game/Game';

const canvas = document.getElementById('game') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root') as HTMLElement | null;

if (!canvas || !uiRoot) {
  throw new Error('Missing #game canvas or #ui-root');
}

const game = new Game(canvas, uiRoot);
game.start();

// Helpful for Playwright / debugging
(window as unknown as { __apexGame: Game }).__apexGame = game;
