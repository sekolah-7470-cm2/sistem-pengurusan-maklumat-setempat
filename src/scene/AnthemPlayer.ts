import {ANTHEM_DATA} from '../data/schoolData.ts';

export type AnthemStateListener = (state: {
  playing: boolean;
  mode: 'audio' | 'synth' | 'idle';
  activeStanza: number;
  statusText: string;
}) => void;

// Ceremonial march melody frequencies (Hz) across 4 stanzas (16 bars)
const MELODY_STANZAS: number[][] = [
  [392.0, 440.0, 493.88, 523.25, 587.33, 523.25, 493.88, 440.0],
  [392.0, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88, 392.0],
  [523.25, 659.25, 698.46, 783.99, 659.25, 587.33, 523.25, 587.33],
  [440.0, 493.88, 523.25, 587.33, 659.25, 587.33, 523.25, 523.25],
];

export class AnthemPlayer {
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private synthTimer: number | null = null;
  private audioSyncTimer: number | null = null;
  private isPlaying = false;
  private mode: 'audio' | 'synth' | 'idle' = 'idle';
  private activeStanza = -1;
  private noteIndex = 0;
  private stanzaIndex = 0;
  private listener: AnthemStateListener;

  constructor(listener: AnthemStateListener) {
    this.listener = listener;
  }

  public async toggleOfficialAudio(): Promise<void> {
    if (this.isPlaying && this.mode === 'audio') {
      this.stop();
      return;
    }

    this.stop();
    try {
      if (!this.audioEl) {
        this.audioEl = new Audio(ANTHEM_DATA.audioUrl);
        this.audioEl.crossOrigin = 'anonymous';
        this.audioEl.addEventListener('ended', () => this.stop());
        this.audioEl.addEventListener('error', () => {
          // Automatically fall back to built-in ceremonial synth melody if external link is blocked
          this.startSynthFallback(
            'Pautan audio luar disekat pelayar — memainkan Melodi Sintesis Sandaran.'
          );
        });
      }

      this.isPlaying = true;
      this.mode = 'audio';
      this.activeStanza = 0;
      this.emit('Memuatkan audio rasmi Lagu SK Bahang...');
      await this.audioEl.play();
      this.emit('Sedang dimainkan: Audio Rasmi Lagu SK Bahang');

      this.audioSyncTimer = window.setInterval(() => {
        if (!this.audioEl || !this.isPlaying) return;
        const dur = this.audioEl.duration || 60;
        const idx = Math.min(
          3,
          Math.floor((this.audioEl.currentTime / dur) * 4)
        );
        if (idx !== this.activeStanza) {
          this.activeStanza = idx;
          this.emit(`Sedang dimainkan: Rangkap ${idx + 1} / 4`);
        }
      }, 400);
    } catch {
      this.startSynthFallback(
        'Audio luar tidak dapat distrim terus — memainkan Melodi Sintesis Sandaran.'
      );
    }
  }

  public toggleSynthMelody(): void {
    if (this.isPlaying && this.mode === 'synth') {
      this.stop();
      return;
    }
    this.startSynthFallback('Sedang dimainkan: Melodi Sintesis Lagu SK Bahang');
  }

  private startSynthFallback(statusText: string): void {
    this.stopInternal(false);
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext: typeof AudioContext})
        .webkitAudioContext;
    if (!AudioContextCtor) {
      this.emit('Audio Web tidak disokong pada pelayar ini.');
      return;
    }
    if (!this.audioCtx) {
      this.audioCtx = new AudioContextCtor();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }

    this.isPlaying = true;
    this.mode = 'synth';
    this.stanzaIndex = 0;
    this.noteIndex = 0;
    this.activeStanza = 0;
    this.emit(statusText);

    const playStep = () => {
      if (!this.isPlaying || this.mode !== 'synth' || !this.audioCtx) return;

      const stanzaNotes = MELODY_STANZAS[this.stanzaIndex];
      const freq = stanzaNotes[this.noteIndex];
      this.playNote(freq, 0.42);

      if (this.activeStanza !== this.stanzaIndex) {
        this.activeStanza = this.stanzaIndex;
        this.emit(`Melodi Sandaran — Rangkap ${this.stanzaIndex + 1} / 4`);
      }

      this.noteIndex++;
      if (this.noteIndex >= stanzaNotes.length) {
        this.noteIndex = 0;
        this.stanzaIndex++;
        if (this.stanzaIndex >= MELODY_STANZAS.length) {
          this.stop();
          return;
        }
      }
    };

    playStep();
    this.synthTimer = window.setInterval(playStep, 520);
  }

  private playNote(freq: number, durationSec: number): void {
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public stop(): void {
    this.stopInternal(true);
  }

  private stopInternal(notify: boolean): void {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.audioSyncTimer !== null) {
      window.clearInterval(this.audioSyncTimer);
      this.audioSyncTimer = null;
    }
    this.isPlaying = false;
    this.mode = 'idle';
    this.activeStanza = -1;
    if (notify) {
      this.emit('Sedia dimainkan — Ciptaan Puan Muliyati Timbang');
    }
  }

  private emit(statusText: string): void {
    this.listener({
      playing: this.isPlaying,
      mode: this.mode,
      activeStanza: this.activeStanza,
      statusText,
    });
  }

  public dispose(): void {
    this.stopInternal(false);
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.audioEl = null;
  }
}
