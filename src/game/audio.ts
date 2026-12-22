import { getBundledRadioSongs } from './customRadio';
import { RADIO_STATIONS } from './data';
import { GameConfig } from './types';

export interface CustomSong {
  name: string;
  url: string;
}

const hz = (base: number, semi: number) => base * Math.pow(2, semi / 12);

export class GameAudio {
  private ctx: AudioContext | null = null;
  private cfg: GameConfig;
  private radioStation = 0; // 0 off, 1..RS.length built-in, RS.length+1 custom
  private radioTimer = 0;
  private radioBeat = 0;
  private customAudio: HTMLAudioElement | null = null;
  public customSongs: CustomSong[] = [];
  private customIndex = 0;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenTimer = 0;
  private sirenHigh = false;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private lastStepAt = 0;
  private lastHitAt = 0;
  private screechTimer = 0;

  constructor(cfg: GameConfig) {
    this.cfg = cfg;
    this.customSongs = getBundledRadioSongs();
  }

  public updateConfig(cfg: GameConfig) {
    this.cfg = cfg;
    if (this.customAudio) {
      this.customAudio.volume = Math.max(0, Math.min(1, cfg.rv));
      if (!cfg.music && !this.customAudio.paused) {
        this.customAudio.pause();
      } else if (cfg.music && this.isCustomStation() && this.customAudio.paused) {
        this.customAudio.play().catch(() => {});
      }
    }
    if (!cfg.sfx && this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Audio unavailable
    }
  }

  public tone(freq: number, dur = 0.08, type: OscillatorType = 'square', vol = 0.045) {
    if (!this.cfg.sfx || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(30, freq), now);
      const gain = Math.max(0.0005, vol * this.cfg.vol);
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(now);
      o.stop(now + dur + 0.01);
    } catch {
      // ignore
    }
  }

  public noise(dur = 0.09, vol = 0.06, cutoff = 1200) {
    if (!this.cfg.sfx || !this.ctx) return;
    try {
      const sampleRate = this.ctx.sampleRate;
      const frames = Math.max(1, Math.floor(sampleRate * dur));
      const buf = this.ctx.createBuffer(1, frames, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < frames; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const g = this.ctx.createGain();
      const gain = Math.max(0.0005, vol * this.cfg.vol);
      g.gain.setValueAtTime(gain, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0005, this.ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      src.start();
    } catch {
      // ignore
    }
  }

  public playWeapon(weaponId: number) {
    this.unlock();
    if (weaponId === 0) {
      this.noise(0.06, 0.05, 500);
      this.tone(110, 0.07, 'triangle', 0.04);
    } else if (weaponId === 1 || weaponId === 6 || weaponId === 7) {
      this.noise(0.07, 0.04, 1500);
      this.tone(weaponId === 6 ? 180 : 320, 0.08, 'triangle', 0.035);
    } else if (weaponId === 2) {
      this.noise(0.08, 0.07, 2200);
      this.tone(240, 0.06, 'sawtooth', 0.04);
    } else if (weaponId === 3) {
      this.noise(0.11, 0.09, 1800);
      this.tone(160, 0.08, 'sawtooth', 0.05);
    } else if (weaponId === 4) {
      this.noise(0.15, 0.11, 1600);
      this.tone(125, 0.14, 'sawtooth', 0.06);
    } else if (weaponId === 8) {
      this.noise(0.055, 0.055, 2500);
      this.tone(280, 0.045, 'square', 0.03);
    } else if (weaponId === 9) {
      this.noise(0.22, 0.13, 1200);
      this.tone(95, 0.18, 'sawtooth', 0.07);
    } else if (weaponId === 10) {
      this.noise(0.24, 0.12, 2000);
      this.tone(140, 0.2, 'sawtooth', 0.065);
    } else {
      this.tone(220, 0.1, 'sine', 0.04);
    }
  }

  public playExplosion() {
    this.unlock();
    this.noise(0.55, 0.16, 480);
    this.tone(72, 0.42, 'sawtooth', 0.08);
    this.tone(48, 0.5, 'triangle', 0.09);
  }

  public playStep(isRoad: boolean) {
    const now = performance.now();
    if (now - this.lastStepAt < 180) return;
    this.lastStepAt = now;
    this.tone(isRoad ? 95 + Math.random() * 20 : 65 + Math.random() * 18, 0.03, 'triangle', 0.014);
  }

  public playCoin() {
    this.unlock();
    this.tone(660, 0.07, 'sine', 0.045);
    setTimeout(() => this.tone(990, 0.11, 'sine', 0.045), 60);
  }

  public playDoor() {
    this.unlock();
    this.tone(180, 0.08, 'triangle', 0.03);
    setTimeout(() => this.tone(240, 0.09, 'triangle', 0.025), 55);
  }

  public playUi() {
    this.tone(520, 0.045, 'sine', 0.025);
  }

  public playCrash(intensity = 0.7) {
    this.unlock();
    const v = Math.min(0.14, 0.05 + intensity * 0.09);
    this.noise(0.18, v, 650);
    this.tone(88, 0.15, 'sawtooth', v * 0.6);
  }

  public playHorn() {
    this.unlock();
    this.tone(330, 0.22, 'sawtooth', 0.04);
    this.tone(415, 0.22, 'sawtooth', 0.035);
  }

  public playReload() {
    this.unlock();
    this.tone(310, 0.05, 'square', 0.025);
    setTimeout(() => this.tone(480, 0.07, 'square', 0.03), 140);
  }

  public playCuff() {
    this.unlock();
    this.tone(880, 0.06, 'triangle', 0.04);
    setTimeout(() => this.tone(1120, 0.08, 'triangle', 0.035), 70);
  }

  public playHit() {
    const now = performance.now();
    if (now - this.lastHitAt < 65) return;
    this.lastHitAt = now;
    this.tone(180, 0.06, 'sawtooth', 0.035);
  }

  public playAlert() {
    this.tone(520, 0.09, 'square', 0.035);
    setTimeout(() => this.tone(740, 0.12, 'square', 0.035), 95);
  }

  public updateScreech(active: boolean, dt: number) {
    if (!active || !this.cfg.sfx || !this.ctx) {
      this.screechTimer = 0;
      return;
    }
    this.screechTimer -= dt;
    if (this.screechTimer <= 0) {
      this.screechTimer = 0.09;
      this.noise(0.08, 0.022, 2600);
    }
  }

  public updateRain(active: boolean) {
    if (!this.ctx) return;
    if (!active || !this.cfg.sfx) {
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      return;
    }
    try {
      if (!this.rainSource || !this.rainGain) {
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1400;
        filter.Q.value = 0.6;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        src.connect(filter);
        filter.connect(g);
        g.connect(this.ctx.destination);
        src.start();
        this.rainSource = src;
        this.rainGain = g;
      }
      this.rainGain.gain.setTargetAtTime(0.022 * this.cfg.vol, this.ctx.currentTime, 0.25);
    } catch {
      // ignore
    }
  }

  public updateEngine(active: boolean, rpm: number, speedRatio: number) {
    if (!this.cfg.sfx || !this.ctx || !active) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    try {
      if (!this.engineOsc || !this.engineGain) {
        this.engineOsc = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();
        this.engineOsc.type = 'sawtooth';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 260;
        this.engineGain.gain.value = 0;
        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      }
      const targetFreq = 46 + (rpm / 7500) * 105 + speedRatio * 35;
      const targetGain = Math.min(0.035, (0.01 + speedRatio * 0.022) * this.cfg.vol);
      this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.06);
      this.engineGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.06);
    } catch {
      // ignore
    }
  }

  public updateSiren(active: boolean, dt: number) {
    if (!active || !this.cfg.sfx) {
      this.sirenTimer = 0;
      return;
    }
    this.sirenTimer -= dt;
    if (this.sirenTimer <= 0) {
      this.sirenTimer = 0.36;
      this.sirenHigh = !this.sirenHigh;
      this.tone(this.sirenHigh ? 780 : 590, 0.32, 'triangle', 0.025);
    }
  }

  public dispose() {
    try {
      this.customAudio?.pause();
      this.engineOsc?.stop();
      this.rainSource?.stop();
      this.ctx?.close().catch(() => {});
    } catch {
      // ignore
    }
    this.engineOsc = null;
    this.engineGain = null;
    this.rainSource = null;
    this.rainGain = null;
    this.ctx = null;
  }

  public isCustomStation() {
    return this.radioStation === RADIO_STATIONS.length + 1;
  }

  public getStationIndex() {
    return this.radioStation;
  }

  public getStationName(): string {
    if (this.radioStation === 0) return 'Apagada';
    if (this.radioStation <= RADIO_STATIONS.length) {
      return RADIO_STATIONS[this.radioStation - 1].n;
    }
    const song = this.customSongs[this.customIndex % Math.max(1, this.customSongs.length)];
    return song ? `Tu Radio · ${song.name.slice(0, 22)}` : 'Tu Radio';
  }

  public isPlaying() {
    return this.radioStation > 0 && this.cfg.music === 1;
  }

  public getCustomSongs(): CustomSong[] {
    return this.customSongs;
  }

  public getCurrentCustomIndex(): number {
    return this.customIndex;
  }

  public playCustomSongAt(index: number) {
    if (!this.customSongs.length) return;
    this.customIndex = ((index % this.customSongs.length) + this.customSongs.length) % this.customSongs.length;
    this.setStation(RADIO_STATIONS.length + 1);
  }

  public setStation(idx: number) {
    this.unlock();
    const maxIdx = this.customSongs.length > 0 ? RADIO_STATIONS.length + 1 : RADIO_STATIONS.length;
    this.radioStation = Math.max(0, Math.min(maxIdx, idx));
    this.radioBeat = 0;
    this.radioTimer = 0;
    if (this.customAudio) {
      this.customAudio.pause();
    }
    if (this.isCustomStation() && this.customSongs.length > 0 && this.cfg.music) {
      this.playCurrentCustom();
    }
  }

  public cycleStation() {
    const maxIdx = this.customSongs.length > 0 ? RADIO_STATIONS.length + 1 : RADIO_STATIONS.length;
    this.setStation((this.radioStation + 1) % (maxIdx + 1));
    return this.getStationName();
  }

  public addCustomSongs(files: FileList | File[]) {
    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file);
      this.customSongs.push({
        name: file.name.replace(/\.[^.]+$/, ''),
        url,
      });
    }
    if (this.customSongs.length > 0) {
      this.customIndex = this.customSongs.length - 1;
      this.setStation(RADIO_STATIONS.length + 1);
    }
  }

  public nextCustomSong() {
    if (!this.customSongs.length) return;
    this.customIndex = (this.customIndex + 1) % this.customSongs.length;
    this.setStation(RADIO_STATIONS.length + 1);
  }

  public prevCustomSong() {
    if (!this.customSongs.length) return;
    this.customIndex = (this.customIndex - 1 + this.customSongs.length) % this.customSongs.length;
    this.setStation(RADIO_STATIONS.length + 1);
  }

  private playCurrentCustom() {
    const song = this.customSongs[this.customIndex % this.customSongs.length];
    if (!song) return;
    if (!this.customAudio) {
      this.customAudio = new Audio();
      this.customAudio.addEventListener('ended', () => {
        this.nextCustomSong();
      });
    }
    this.customAudio.src = song.url;
    this.customAudio.volume = Math.max(0, Math.min(1, this.cfg.rv));
    this.customAudio.play().catch(() => {});
  }

  public updateRadio(dt: number) {
    if (this.radioStation === 0 || this.isCustomStation() || !this.cfg.music || !this.ctx) return;
    const st = RADIO_STATIONS[this.radioStation - 1];
    if (!st) return;
    this.radioTimer -= dt;
    if (this.radioTimer > 0) return;
    this.radioTimer = 60 / st.bpm / 2;
    const b = this.radioBeat++;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.001, 0.022 * this.cfg.rv);
    // Bass
    if (b % 2 === 0) {
      const semi = st.b[Math.floor(b / 2) % st.b.length];
      this.playMusicNote(hz(st.t / 2, semi), this.radioTimer * 1.6, 'triangle', vol * 1.2, now);
    }
    // Lead
    const lSemi = st.l[b % st.l.length];
    this.playMusicNote(hz(st.t, lSemi), this.radioTimer * 0.9, st.w, vol * 0.65, now);
  }

  private playMusicNote(freq: number, dur: number, type: OscillatorType, vol: number, start: number) {
    if (!this.ctx) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(vol, start);
      g.gain.exponentialRampToValueAtTime(0.0005, start + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(start);
      o.stop(start + dur + 0.02);
    } catch {
      // ignore
    }
  }
}
