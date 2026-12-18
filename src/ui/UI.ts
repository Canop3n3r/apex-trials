import { TRACKS } from '../tracks/TrackData';
import { formatTime, medalLabel, medalForTime } from '../tracks/medals';
import type { MedalTier } from '../tracks/types';
import type { SaveState } from '../storage/SaveData';
import { getTrackSave } from '../storage/SaveData';

export type UICallbacks = {
  onSelectTrack: (trackId: string) => void;
  onRestart: () => void;
  onCheckpoint: () => void;
  onTracks: () => void;
  onToggleSound: () => void;
  onContinue: () => void;
  onRetryCrash: () => void;
};

export class UI {
  private root: HTMLElement;
  private titleScreen!: HTMLElement;
  private hud!: HTMLElement;
  private touchLayer!: HTMLElement;
  private finishOverlay!: HTMLElement;
  private crashHint!: HTMLElement;
  private popupStack!: HTMLElement;
  private timerEl!: HTMLElement;
  private paceEl!: HTMLElement;
  private comboEl!: HTMLElement;
  private soundBtn!: HTMLElement;
  private callbacks: UICallbacks;

  readonly pads: {
    leanBack: HTMLElement;
    leanFwd: HTMLElement;
    brake: HTMLElement;
    gas: HTMLElement;
  };

  constructor(root: HTMLElement, callbacks: UICallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.root.innerHTML = '';

    this.titleScreen = this.el('div', 'screen', this.root);
    this.titleScreen.innerHTML = `
      <div class="brand">APEX TRIALS</div>
      <p class="tagline">Spring-damper suspension skill grind. Clean landings. Instant restarts. Six progressive tracks.</p>
      <div class="track-grid" id="track-grid"></div>
      <p class="desktop-hint">Desktop: W gas · S brake · A/D lean · R restart · B checkpoint</p>
    `;

    this.hud = this.el('div', 'hud hidden', this.root);
    this.hud.innerHTML = `
      <div class="hud-cluster">
        <div class="hud-stat" id="hud-timer">0:00.00</div>
        <div class="hud-stat pace" id="hud-pace">Gold 0:46.00</div>
        <div class="hud-stat combo" id="hud-combo">—</div>
      </div>
      <div class="hud-actions">
        <button class="hud-btn" id="btn-restart" type="button">Restart</button>
        <button class="hud-btn" id="btn-cp" type="button">Checkpoint</button>
        <button class="hud-btn" id="btn-tracks" type="button">Tracks</button>
        <button class="hud-btn" id="btn-sound" type="button">Sound</button>
      </div>
    `;

    this.touchLayer = this.el('div', 'touch-layer hidden', this.root);
    this.touchLayer.innerHTML = `
      <button class="touch-pad lean-back" id="pad-lean-back" type="button">Lean<br/>Back</button>
      <button class="touch-pad lean-fwd" id="pad-lean-fwd" type="button">Lean<br/>Fwd</button>
      <button class="touch-pad brake" id="pad-brake" type="button">Brake</button>
      <button class="touch-pad gas" id="pad-gas" type="button">Gas</button>
    `;

    this.popupStack = this.el('div', 'popup-stack', this.root);
    this.crashHint = this.el('div', 'crash-hint hidden', this.root);
    this.crashHint.textContent = 'TAP TO RETRY';

    this.finishOverlay = this.el('div', 'overlay hidden', this.root);
    this.finishOverlay.innerHTML = `
      <div class="modal" id="finish-modal">
        <h2 id="finish-title">Finished</h2>
        <p class="time" id="finish-time">0:00.00</p>
        <p id="finish-medal">Medal: —</p>
        <p id="finish-best">Personal Best: —</p>
        <div class="modal-actions">
          <button class="btn primary" id="finish-retry" type="button">Retry</button>
          <button class="btn" id="finish-tracks" type="button">Tracks</button>
          <button class="btn" id="finish-continue" type="button">Continue</button>
        </div>
      </div>
    `;

    this.pads = {
      leanBack: this.touchLayer.querySelector('#pad-lean-back') as HTMLElement,
      leanFwd: this.touchLayer.querySelector('#pad-lean-fwd') as HTMLElement,
      brake: this.touchLayer.querySelector('#pad-brake') as HTMLElement,
      gas: this.touchLayer.querySelector('#pad-gas') as HTMLElement,
    };

    this.timerEl = this.hud.querySelector('#hud-timer') as HTMLElement;
    this.paceEl = this.hud.querySelector('#hud-pace') as HTMLElement;
    this.comboEl = this.hud.querySelector('#hud-combo') as HTMLElement;
    this.soundBtn = this.hud.querySelector('#btn-sound') as HTMLElement;

    this.hud.querySelector('#btn-restart')!.addEventListener('click', () => this.callbacks.onRestart());
    this.hud.querySelector('#btn-cp')!.addEventListener('click', () => this.callbacks.onCheckpoint());
    this.hud.querySelector('#btn-tracks')!.addEventListener('click', () => this.callbacks.onTracks());
    this.soundBtn.addEventListener('click', () => this.callbacks.onToggleSound());

    this.finishOverlay.querySelector('#finish-retry')!.addEventListener('click', () => this.callbacks.onRestart());
    this.finishOverlay.querySelector('#finish-tracks')!.addEventListener('click', () => this.callbacks.onTracks());
    this.finishOverlay.querySelector('#finish-continue')!.addEventListener('click', () => this.callbacks.onContinue());

    this.crashHint.addEventListener('click', () => this.callbacks.onRetryCrash());
    // Also tap anywhere on canvas area for retry — handled by game via continue
  }

  private el(tag: string, className: string, parent: HTMLElement): HTMLElement {
    const node = document.createElement(tag);
    node.className = className;
    parent.appendChild(node);
    return node;
  }

  renderTrackSelect(save: SaveState): void {
    const grid = this.titleScreen.querySelector('#track-grid')!;
    grid.innerHTML = '';
    for (const track of TRACKS) {
      const ts = getTrackSave(save, track.id);
      const btn = document.createElement('button');
      btn.className = 'track-card';
      btn.type = 'button';
      const order = { platinum: 0, gold: 1, silver: 2, bronze: 3 } as const;
      const pills = (['bronze', 'silver', 'gold', 'platinum'] as const)
        .map((tier) => {
          const has = ts.bestMedal != null && order[ts.bestMedal] <= order[tier];
          return `<span class="medal-pill ${has ? 'earned' : ''}">${tier.slice(0, 1).toUpperCase()} ${formatTime(track.medals[tier])}</span>`;
        })
        .join('');
      btn.innerHTML = `
        <h3>${track.name}</h3>
        <p>${track.blurb}</p>
        <p style="margin-top:0.4rem;color:#f4ebe0;font-size:0.78rem;">PB: ${ts.bestTime != null ? formatTime(ts.bestTime) : '—'}</p>
        <div class="medal-row">${pills}</div>
      `;
      btn.addEventListener('click', () => this.callbacks.onSelectTrack(track.id));
      grid.appendChild(btn);
    }
  }

  showTitle(): void {
    this.titleScreen.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.touchLayer.classList.add('hidden');
    this.finishOverlay.classList.add('hidden');
    this.crashHint.classList.add('hidden');
    this.popupStack.innerHTML = '';
  }

  showPlaying(): void {
    this.titleScreen.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.touchLayer.classList.remove('hidden');
    this.finishOverlay.classList.add('hidden');
    this.crashHint.classList.add('hidden');
  }

  showCrash(): void {
    this.crashHint.classList.remove('hidden');
  }

  hideCrash(): void {
    this.crashHint.classList.add('hidden');
  }

  showFinish(opts: {
    time: number;
    medal: MedalTier;
    bestTime: number | null;
    trackName: string;
  }): void {
    this.finishOverlay.classList.remove('hidden');
    this.crashHint.classList.add('hidden');
    (this.finishOverlay.querySelector('#finish-title') as HTMLElement).textContent =
      `${opts.trackName}`;
    (this.finishOverlay.querySelector('#finish-time') as HTMLElement).textContent = formatTime(
      opts.time,
    );
    (this.finishOverlay.querySelector('#finish-medal') as HTMLElement).textContent =
      `Medal: ${medalLabel(opts.medal)}`;
    (this.finishOverlay.querySelector('#finish-best') as HTMLElement).textContent =
      `Personal Best: ${opts.bestTime != null ? formatTime(opts.bestTime) : formatTime(opts.time)}`;
  }

  hideFinish(): void {
    this.finishOverlay.classList.add('hidden');
  }

  updateHud(opts: {
    time: number;
    paceLabel: string;
    combo: number;
    cleanLandings: number;
    muted: boolean;
  }): void {
    this.timerEl.textContent = formatTime(opts.time);
    this.paceEl.textContent = opts.paceLabel;
    if (opts.combo > 1) {
      this.comboEl.textContent = `Clean x${opts.combo}`;
    } else if (opts.combo === 1) {
      this.comboEl.textContent = 'Clean';
    } else if (opts.cleanLandings > 0) {
      this.comboEl.textContent = `CL ${opts.cleanLandings}`;
    } else {
      this.comboEl.textContent = 'Ready';
    }
    this.soundBtn.textContent = opts.muted ? 'Muted' : 'Sound';
  }

  popup(text: string, kind: 'clean' | 'flip' | 'wheelie' | '' = ''): void {
    const node = document.createElement('div');
    node.className = `popup ${kind}`;
    node.textContent = text;
    this.popupStack.appendChild(node);
    window.setTimeout(() => node.remove(), 1100);
  }

  isFinishVisible(): boolean {
    return !this.finishOverlay.classList.contains('hidden');
  }
}

export function paceLabelForTime(time: number, medals: import('../tracks/types').MedalTimes): string {
  const tiers = [
    ['Platinum', medals.platinum],
    ['Gold', medals.gold],
    ['Silver', medals.silver],
    ['Bronze', medals.bronze],
  ] as const;
  for (const [name, t] of tiers) {
    if (time <= t) return `${name} ${formatTime(t)}`;
  }
  return `Bronze ${formatTime(medals.bronze)}`;
}

export { medalForTime };
