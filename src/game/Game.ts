import { Renderer } from '../render/Renderer';
import { Input } from '../input/Input';
import { GameAudio } from '../audio/Audio';
import { World, PHYSICS_DT, type WorldEvent } from './World';
import { TRACKS, getTrackById } from '../tracks/TrackData';
import { UI, paceLabelForTime, medalForTime } from '../ui/UI';
import {
  loadSave,
  writeSave,
  recordFinish,
  getTrackSave,
  compressGhostFrames,
  sampleGhost,
  type GhostFrame,
  type GhostRecording,
  type SaveState,
} from '../storage/SaveData';

type Mode = 'title' | 'playing' | 'crashed' | 'finished';

export class Game {
  private renderer: Renderer;
  private input = new Input();
  private audio = new GameAudio();
  private ui: UI;
  private world: World;
  private save: SaveState;
  private mode: Mode = 'title';
  private accumulator = 0;
  private lastTs = 0;
  private raf = 0;
  private ghostFrames: GhostFrame[] = [];
  private ghostRecordAcc = 0;
  private activeGhost: GhostRecording | null = null;
  private restartAt = 0;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.renderer = new Renderer(canvas);
    this.save = loadSave();
    this.audio.setMuted(this.save.muted);
    this.world = new World(TRACKS[0]!);

    this.ui = new UI(uiRoot, {
      onSelectTrack: (id) => this.startTrack(id),
      onRestart: () => this.restartFull(),
      onCheckpoint: () => this.restartCheckpoint(),
      onTracks: () => this.showTitle(),
      onToggleSound: () => this.toggleSound(),
      onContinue: () => this.onContinue(),
      onRetryCrash: () => this.restartCheckpoint(),
    });

    this.input.bind(this.ui.pads);
    this.ui.renderTrackSelect(this.save);
    this.ui.showTitle();

    window.addEventListener('resize', () => this.renderer.resize());
    this.renderer.resize();

    // Unlock audio on first gesture
    const unlock = () => {
      void this.audio.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    // Tap-to-retry when crashed (canvas)
    canvas.addEventListener('pointerdown', () => {
      if (this.mode === 'crashed') this.restartCheckpoint();
    });
  }

  start(): void {
    this.lastTs = performance.now();
    const frame = (ts: number) => {
      this.raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.update(dt);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  private showTitle(): void {
    this.mode = 'title';
    this.ui.renderTrackSelect(this.save);
    this.ui.showTitle();
    this.audio.updateEngine(0, false);
  }

  private startTrack(trackId: string): void {
    const track = getTrackById(trackId) ?? TRACKS[0]!;
    this.world.loadTrack(track);
    this.activeGhost = getTrackSave(this.save, track.id).ghost;
    this.ghostFrames = [];
    this.ghostRecordAcc = 0;
    this.renderer.clearParticles();
    this.renderer.camera.pos.set(track.start.x, track.start.y);
    this.mode = 'playing';
    this.ui.showPlaying();
    this.ui.hideFinish();
    this.ui.hideCrash();
    this.restartAt = performance.now();
  }

  private restartFull(): void {
    const t0 = performance.now();
    this.world.resetFull();
    this.ghostFrames = [];
    this.ghostRecordAcc = 0;
    this.renderer.clearParticles();
    this.mode = 'playing';
    this.ui.showPlaying();
    this.ui.hideFinish();
    this.ui.hideCrash();
    this.restartAt = performance.now();
    // Instant restart budget check (dev-friendly)
    void (performance.now() - t0);
  }

  private restartCheckpoint(): void {
    this.world.resetToCheckpoint();
    this.renderer.clearParticles();
    this.mode = 'playing';
    this.ui.showPlaying();
    this.ui.hideFinish();
    this.ui.hideCrash();
    this.restartAt = performance.now();
  }

  private toggleSound(): void {
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    writeSave(this.save);
    void this.audio.unlock();
  }

  private onContinue(): void {
    // After finish, continue opens track select
    this.showTitle();
  }

  private update(dt: number): void {
    if (this.input.consumeRestart() && this.mode !== 'title') {
      this.restartFull();
    }
    if (this.input.consumeCheckpoint() && this.mode !== 'title') {
      this.restartCheckpoint();
    }
    if (this.input.consumeContinue()) {
      if (this.mode === 'crashed') this.restartCheckpoint();
      else if (this.mode === 'finished') this.showTitle();
    }

    if (this.mode === 'title') {
      this.drawTitleBackdrop();
      return;
    }

    const input = this.input.sample();
    if (this.mode === 'playing') {
      this.accumulator += dt;
      // Fixed timestep physics
      let steps = 0;
      while (this.accumulator >= PHYSICS_DT && steps < 8) {
        const events = this.world.step(input);
        this.handleEvents(events);
        this.accumulator -= PHYSICS_DT;
        steps++;
      }

      // Ghost recording @ ~20Hz
      this.ghostRecordAcc += dt;
      if (this.ghostRecordAcc >= 0.05) {
        this.ghostRecordAcc = 0;
        this.ghostFrames.push({
          t: this.world.time,
          x: this.world.bike.chassisPos.x,
          y: this.world.bike.chassisPos.y,
          angle: this.world.bike.chassisAngle,
          lean: this.world.bike.lean,
        });
      }

      // Tire dirt / exhaust particles
      if (this.world.bike.rear.onGround && input.gas > 0) {
        this.renderer.particles.burst(
          this.world.bike.rear.pos.x,
          this.world.bike.rear.pos.y + 0.3,
          1,
          { kind: 'dirt', speed: 2, size: 0.07, color: this.world.track.palette.dirtMid },
        );
      }
      if (input.gas > 0.2) {
        this.renderer.particles.exhaust(
          this.world.bike.chassisPos.x - 0.4,
          this.world.bike.chassisPos.y + 0.2,
          this.world.bike.chassisAngle,
        );
      }
    }

    this.renderer.camera.follow(this.world.bike.chassisPos, this.world.bike.chassisVel, dt);
    this.renderer.camera.updateZoom(this.renderer.size.w, this.renderer.size.h);
    this.renderer.stepParticles(dt);

    const ghost = this.activeGhost ? sampleGhost(this.activeGhost, this.world.time) : null;

    this.renderer.render({
      track: this.world.track,
      terrain: this.world.terrain,
      seesaws: this.world.seesaws,
      bike: this.world.bike,
      ghost,
      finishX: this.world.track.finishX,
      checkpoints: this.world.track.checkpoints.map((c) => c.x),
      activeCheckpoint: this.world.checkpointIndex,
      playing: this.mode === 'playing',
    });

    this.ui.updateHud({
      time: this.world.finished ? this.world.finishTime : this.world.time,
      paceLabel: paceLabelForTime(this.world.time, this.world.track.medals),
      combo: this.world.combo,
      cleanLandings: this.world.cleanLandings,
      muted: this.save.muted,
    });

    this.audio.updateEngine(this.world.bike.rpm, this.mode === 'playing');
  }

  private drawTitleBackdrop(): void {
    // Gentle idle render of first track silhouette
    const track = TRACKS[0]!;
    if (this.world.track.id !== track.id) {
      this.world.loadTrack(track);
    }
    this.renderer.camera.pos.set(20, 4);
    this.renderer.camera.updateZoom(this.renderer.size.w, this.renderer.size.h);
    this.renderer.render({
      track: this.world.track,
      terrain: this.world.terrain,
      seesaws: this.world.seesaws,
      bike: this.world.bike,
      ghost: null,
      finishX: this.world.track.finishX,
      checkpoints: this.world.track.checkpoints.map((c) => c.x),
      activeCheckpoint: -1,
      playing: false,
    });
  }

  private handleEvents(events: WorldEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'cleanLanding':
          this.ui.popup('CLEAN LANDING', 'clean');
          this.audio.cleanLandingChime();
          this.audio.landingThump(0.4);
          this.renderer.camera.addPunch(0.45);
          this.renderer.particles.burst(
            this.world.bike.chassisPos.x,
            this.world.bike.chassisPos.y + 0.5,
            18,
            { kind: 'spark', color: '#ffd89a', speed: 5, upward: true, size: 0.06 },
          );
          this.renderer.particles.burst(
            this.world.bike.rear.pos.x,
            this.world.bike.rear.pos.y + 0.3,
            10,
            { kind: 'dust', color: this.world.track.palette.dirtTop, speed: 3 },
          );
          break;
        case 'flip':
          // y-down: positive rotation = nose-down frontflip; negative = backflip
          this.ui.popup(
            ev.count > 0 ? `FRONTFLIP x${Math.abs(ev.count)}` : `BACKFLIP x${Math.abs(ev.count)}`,
            'flip',
          );
          break;
        case 'wheelie':
          this.ui.popup('WHEELIE', 'wheelie');
          break;
        case 'crash':
          this.mode = 'crashed';
          this.world.combo = 0;
          this.audio.crash();
          this.renderer.camera.addShake(0.8);
          this.ui.showCrash();
          break;
        case 'checkpoint':
          this.ui.popup('CHECKPOINT');
          this.audio.checkpointDing();
          break;
        case 'finish':
          this.onFinish(ev.time);
          break;
      }
    }

    // Landing thump for non-clean landings with impact
    if (
      events.some((e) => e.type === 'cleanLanding') === false &&
      this.world.bike.lastImpactSpeed > 4 &&
      events.length === 0
    ) {
      // no-op — impact tracked inside bike only on air→ground transition in events
    }
  }

  private onFinish(time: number): void {
    this.mode = 'finished';
    this.audio.finishFanfare();
    this.audio.updateEngine(0, false);

    const frames = compressGhostFrames(this.ghostFrames);
    const ghost: GhostRecording = {
      trackId: this.world.track.id,
      duration: time,
      frames,
    };
    this.save = recordFinish(this.save, this.world.track.id, time, this.world.track.medals, ghost);
    writeSave(this.save);
    this.activeGhost = getTrackSave(this.save, this.world.track.id).ghost;

    const medal = medalForTime(time, this.world.track.medals);
    const best = getTrackSave(this.save, this.world.track.id).bestTime;
    this.ui.showFinish({
      time,
      medal,
      bestTime: best,
      trackName: this.world.track.name,
    });
  }

  /** Exposed for tests / debug */
  getRestartLatencyMs(): number {
    return performance.now() - this.restartAt;
  }

  /** Debug helpers used by screenshot / QA scripts */
  debugStartTrack(trackId: string): void {
    this.startTrack(trackId);
  }

  debugBoostForward(): void {
    this.world.bike.chassisVel.x = 16;
    this.world.bike.chassisPos.y -= 1.4;
    this.world.bike.chassisVel.y = -7;
    this.world.bike.chassisAngle = -0.4;
    this.world.bike.chassisAngVel = -1.5;
  }

  debugShowFinish(time = 42.5): void {
    this.world.finished = true;
    this.world.finishTime = time;
    this.onFinish(time);
  }

  getMode(): string {
    return this.mode;
  }
}
