export class HorrorSystem {
  constructor(flashlight, audio) {
    this.flashlight = flashlight; this.audio = audio;
    this.flickerTimer = 0; this.eventCooldown = 8;
    this.glitchEl = document.getElementById('glitch-overlay'); this.glitchTimer = 0;
  }
  triggerFace(duration = 0.52) {
    const face = document.getElementById('jumpscare-overlay');
    if (face) {
      face.classList.remove('hidden'); face.classList.add('event-face');
      clearTimeout(this.faceTimer);
      this.faceTimer = setTimeout(() => { face.classList.remove('event-face'); face.classList.add('hidden'); }, duration * 1000);
    }
    this.audio.playJumpscare();
  }
  triggerGlitch(duration = 0.24) {
    this.glitchTimer = duration; this.glitchEl.classList.add('active'); this.audio.playHorrorSting();
  }
  update(dt, activeLights = []) {
    activeLights.forEach((lightObj) => {
      if (!lightObj.light) return;
      if (Math.random() < dt * 2.8) {
        const drop = Math.random() < 0.28 ? 0.12 : 0.7 + Math.random() * 0.3;
        lightObj.light.intensity = lightObj.baseIntensity * drop;
      } else {
        lightObj.light.intensity += (lightObj.baseIntensity - lightObj.light.intensity) * Math.min(1, dt * 8);
      }
    });
    if (this.glitchTimer > 0) {
      this.glitchTimer -= dt; if (this.glitchTimer <= 0) this.glitchEl.classList.remove('active');
    }
    this.eventCooldown -= dt;
    if (this.eventCooldown <= 0) {
      this.eventCooldown = 8 + Math.random() * 11;
      const roll = Math.random();
      if (roll < 0.5) this.audio.playDistantThud(Math.random() * 2 - 1);
      else if (roll < 0.82) this.flickerTimer = 0.75;
      else this.triggerGlitch(0.2);
    }
    if (this.flickerTimer > 0) {
      this.flickerTimer -= dt;
      this.flashlight.setIntensityMultiplier(Math.random() < 0.45 ? 0.14 : 1.0);
      if (this.flickerTimer <= 0) this.flashlight.setIntensityMultiplier(1.0);
    }
  }
}
