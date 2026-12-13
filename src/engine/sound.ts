class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, volume = 0.06, type: OscillatorType = 'sine', delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPlace() {
    this.playTone(520, 0.075, 0.055, 'triangle');
  }

  public playRemove() {
    this.playTone(310, 0.065, 0.045, 'sine');
  }

  public playRotate() {
    this.playTone(440, 0.06, 0.045, 'triangle', 0);
    this.playTone(587.33, 0.07, 0.04, 'triangle', 0.03);
  }

  public playReceiverLock() {
    this.playTone(659.25, 0.14, 0.05, 'sine', 0);
    this.playTone(880, 0.18, 0.045, 'sine', 0.05);
  }

  public playStageClear() {
    this.playTone(523.25, 0.16, 0.055, 'triangle', 0);
    this.playTone(659.25, 0.16, 0.055, 'triangle', 0.07);
    this.playTone(783.99, 0.22, 0.06, 'triangle', 0.14);
    this.playTone(1046.5, 0.28, 0.055, 'sine', 0.21);
  }

  public playGauntletComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, 0.055, 'triangle', idx * 0.075);
    });
  }
}

export const soundEngine = new SoundEngine();
