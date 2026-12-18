export interface InputState {
  gas: number;
  brake: number;
  lean: number;
}

type PadId = 'leanBack' | 'leanFwd' | 'brake' | 'gas';

/**
 * Unified keyboard + multi-touch input.
 */
export class Input {
  gas = 0;
  brake = 0;
  lean = 0;

  private keys = new Set<string>();
  private pads = new Map<PadId, Set<number>>();
  private padElements = new Map<PadId, HTMLElement>();
  private restartQueued = false;
  private checkpointQueued = false;
  private continueQueued = false;
  private bound = false;

  bind(padElements: Partial<Record<PadId, HTMLElement>>): void {
    if (this.bound) return;
    this.bound = true;

    for (const id of ['leanBack', 'leanFwd', 'brake', 'gas'] as PadId[]) {
      this.pads.set(id, new Set());
      const el = padElements[id];
      if (el) {
        this.padElements.set(id, el);
        el.addEventListener('pointerdown', (e) => this.onPadDown(id, e), { passive: false });
        el.addEventListener('pointerup', (e) => this.onPadUp(id, e), { passive: false });
        el.addEventListener('pointercancel', (e) => this.onPadUp(id, e), { passive: false });
        el.addEventListener('pointerleave', (e) => this.onPadUp(id, e), { passive: false });
      }
    }

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearAll);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearAll);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    this.keys.add(k);
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || k === ' ') {
      e.preventDefault();
    }
    if (k === 'r') this.restartQueued = true;
    if (k === 'b') this.checkpointQueued = true;
    if (k === ' ' || k === 'enter') this.continueQueued = true;
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private clearAll = (): void => {
    this.keys.clear();
    for (const set of this.pads.values()) set.clear();
    this.syncPadClasses();
  };

  private onPadDown(id: PadId, e: PointerEvent): void {
    e.preventDefault();
    const el = this.padElements.get(id);
    el?.setPointerCapture(e.pointerId);
    this.pads.get(id)?.add(e.pointerId);
    this.syncPadClasses();
  }

  private onPadUp(id: PadId, e: PointerEvent): void {
    e.preventDefault();
    this.pads.get(id)?.delete(e.pointerId);
    this.syncPadClasses();
  }

  private syncPadClasses(): void {
    for (const [id, el] of this.padElements) {
      const active = (this.pads.get(id)?.size ?? 0) > 0;
      el.classList.toggle('active', active);
    }
  }

  private padActive(id: PadId): boolean {
    return (this.pads.get(id)?.size ?? 0) > 0;
  }

  sample(): InputState {
    const keyGas = this.keys.has('w') || this.keys.has('arrowup');
    const keyBrake = this.keys.has('s') || this.keys.has('arrowdown');
    const keyLeanBack = this.keys.has('a') || this.keys.has('arrowleft');
    const keyLeanFwd = this.keys.has('d') || this.keys.has('arrowright');

    this.gas = keyGas || this.padActive('gas') ? 1 : 0;
    this.brake = keyBrake || this.padActive('brake') ? 1 : 0;
    let lean = 0;
    if (keyLeanBack || this.padActive('leanBack')) lean -= 1;
    if (keyLeanFwd || this.padActive('leanFwd')) lean += 1;
    this.lean = lean;

    return { gas: this.gas, brake: this.brake, lean: this.lean };
  }

  consumeRestart(): boolean {
    const v = this.restartQueued;
    this.restartQueued = false;
    return v;
  }

  consumeCheckpoint(): boolean {
    const v = this.checkpointQueued;
    this.checkpointQueued = false;
    return v;
  }

  consumeContinue(): boolean {
    const v = this.continueQueued;
    this.continueQueued = false;
    return v;
  }

  queueRestart(): void {
    this.restartQueued = true;
  }

  queueCheckpoint(): void {
    this.checkpointQueued = true;
  }

  queueContinue(): void {
    this.continueQueued = true;
  }
}
