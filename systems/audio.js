export class AudioSystem {
  constructor() { this.ctx = null; this.enabled = true; this.masterGain = null; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.78 : 0;
    this.masterGain.connect(this.ctx.destination);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const droneGain = this.ctx.createGain();
    osc1.type = 'sawtooth'; osc1.frequency.value = 42;
    osc2.type = 'sine'; osc2.frequency.value = 63.2;
    filter.type = 'lowpass'; filter.frequency.value = 130;
    droneGain.gain.value = 0.09;
    osc1.connect(filter); osc2.connect(filter);
    filter.connect(droneGain); droneGain.connect(this.masterGain);
    osc1.start(); osc2.start();
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.masterGain && this.ctx) this.masterGain.gain.setTargetAtTime(flag ? 0.78 : 0, this.ctx.currentTime, 0.08);
  }

  playStep(sprint = false) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((sprint ? 115 : 92) + Math.random() * 20, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.09);
    gain.gain.setValueAtTime(sprint ? 0.14 : 0.075, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain); gain.connect(this.masterGain);
    osc.start(t); osc.stop(t + 0.12);
  }

  playHeartbeat(volume = 0.25) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    [0, 0.16].forEach((offset, i) => {
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 58 : 48, t + offset);
      osc.frequency.exponentialRampToValueAtTime(26, t + offset + 0.12);
      gain.gain.setValueAtTime(volume * (i === 0 ? 1 : 0.72), t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.14);
      osc.connect(gain); gain.connect(this.masterGain);
      osc.start(t + offset); osc.stop(t + offset + 0.15);
    });
  }

  playClick() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
    osc.type = 'square'; osc.frequency.setValueAtTime(900, t); osc.frequency.exponentialRampToValueAtTime(220, t + 0.03);
    gain.gain.setValueAtTime(0.08, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(gain); gain.connect(this.masterGain);
    osc.start(t); osc.stop(t + 0.05);
  }

  playPickup() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(520, t); osc.frequency.setValueAtTime(740, t + 0.08);
    gain.gain.setValueAtTime(0.12, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain); gain.connect(this.masterGain);
    osc.start(t); osc.stop(t + 0.3);
  }

  playDoorOpen() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain(); const filter = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(120, t); osc.frequency.exponentialRampToValueAtTime(44, t + 0.52);
    filter.type = 'lowpass'; filter.frequency.value = 300;
    gain.gain.setValueAtTime(0.18, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    osc.start(t); osc.stop(t + 0.58);
  }

  playLocked() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'square'; osc.frequency.value = 140;
      gain.gain.setValueAtTime(0.09, t + i * 0.1); gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.06);
      osc.connect(gain); gain.connect(this.masterGain);
      osc.start(t + i * 0.1); osc.stop(t + i * 0.1 + 0.07);
    }
  }

  playDistantThud(panValue = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(72 + Math.random() * 18, t);
    osc.frequency.exponentialRampToValueAtTime(22, t + 0.48);
    gain.gain.setValueAtTime(0.26, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    let lastNode = gain;
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, panValue));
      gain.connect(panner); lastNode = panner;
    }
    osc.connect(gain); lastNode.connect(this.masterGain);
    osc.start(t); osc.stop(t + 0.52);
  }

  playHorrorSting() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    [185, 196, 311].forEach((f) => {
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain(); const filter = this.ctx.createBiquadFilter();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f, t); osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.65);
      filter.type = 'bandpass'; filter.frequency.value = 600;
      gain.gain.setValueAtTime(0.08, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      osc.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
      osc.start(t); osc.stop(t + 0.75);
    });
  }

  playJumpscare() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    [110, 233, 466, 622].forEach((f) => {
      const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.45);
      gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain); gain.connect(this.masterGain);
      osc.start(t); osc.stop(t + 0.58);
    });
  }
}
