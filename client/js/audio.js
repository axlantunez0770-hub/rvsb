/**
 * audio.js - Gestor de Audio Procedimental
 * Genera música medieval y efectos de sonido utilizando la API de Web Audio.
 * ¡No requiere archivos de audio externos!
 */

class AudioManager {
  constructor() {
    this.ctx = null;
    this.bgmInterval = null;
    this.muted = false;
    this.bgmVolume = 0.08;
    this.sfxVolume = 0.2;
    this.isPlayingBgm = false;
    
    // Configuración de sintetizador para la melodía medieval
    // Notas en Hz correspondientes a una escala menor medieval
    this.scale = [196.00, 220.00, 233.08, 261.63, 293.66, 311.13, 349.23, 392.00]; // G3, A3, Bb3, C4, D4, Eb4, F4, G4
    this.melodyPattern = [
      [0, 2, 4, 3, 2, 4, 3, 0],
      [4, 5, 7, 5, 4, 3, 2, 0],
      [3, 4, 5, 4, 3, 2, 1, 0],
      [7, 4, 5, 3, 4, 2, 0, 0]
    ];
    this.currentPatternIndex = 0;
    this.stepIndex = 0;
  }

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      this.ctx = new AudioContextClass();
    }
  }

  // Activa o desactiva el sonido
  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBGM();
    } else {
      this.startBGM();
    }
    return this.muted;
  }

  // --- REPRODUCTOR DE BGM (SINTETIZADOR MEDIEVAL) ---
  startBGM() {
    this.init();
    if (this.muted || this.isPlayingBgm || !this.ctx) return;
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    
    this.isPlayingBgm = true;
    this.stepIndex = 0;
    
    // Bucle para tocar la melodía simulando un laúd/arpa
    this.bgmInterval = setInterval(() => {
      if (this.muted) return;
      this.playBgmStep();
    }, 280); // Velocidad del tempo
  }

  stopBGM() {
    this.isPlayingBgm = false;
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }

  playBgmStep() {
    if (!this.ctx || this.ctx.state === 'suspended') return;
    
    const pattern = this.melodyPattern[this.currentPatternIndex];
    const noteScaleIndex = pattern[this.stepIndex];
    
    // Tocar nota si no es 0
    if (noteScaleIndex >= 0) {
      const freq = this.scale[noteScaleIndex];
      this.synthesizeLuteNote(freq);
    }
    
    // Melodía de acompañamiento en bajo (cada 4 pasos)
    if (this.stepIndex % 4 === 0) {
      const baseNote = this.scale[pattern[0]] / 2; // Octava abajo
      this.synthesizeLuteNote(baseNote, 0.4, 0.05);
    }

    this.stepIndex++;
    if (this.stepIndex >= pattern.length) {
      this.stepIndex = 0;
      this.currentPatternIndex = (this.currentPatternIndex + 1) % this.melodyPattern.length;
    }
  }

  synthesizeLuteNote(frequency, duration = 0.8, volumeScale = 1) {
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    // Usar onda triangular para un sonido más suave similar al laúd
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
    
    // Envolvente de volumen (ataque rápido, decaimiento lento)
    const now = this.ctx.currentTime;
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(this.bgmVolume * volumeScale, now + 0.04);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + duration);
  }

  // --- EFECTOS DE SONIDO (SFX PROCEDIMENTALES) ---

  // Sonido de Moneda (Iniciativa)
  playCoinSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    
    // Clink de moneda de dos frecuencias
    this.playTone(987.77, 0.08, 0.08, 'sine', now);     // B5
    this.playTone(1318.51, 0.15, 0.08, 'sine', now + 0.08); // E6
  }

  // Tirada de Dado (Rumble de dados)
  playDiceSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    // Simula ruido blanco de dados chocando
    for (let i = 0; i < 6; i++) {
      const freq = 150 + Math.random() * 200;
      this.playTone(freq, 0.06, 0.06, 'triangle', now + i * 0.05);
    }
  }

  // Pasos de las unidades (Walk steps)
  playWalkSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    // Dos pisadas suaves
    this.playTone(80, 0.1, 0.1, 'sine', now);
    this.playTone(75, 0.1, 0.1, 'sine', now + 0.25);
  }

  // Sonido de monedas al ingresar oro
  playGoldIncomeSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const delay = i * 0.1;
      const freq = 1200 + Math.random() * 400;
      this.playTone(freq, 0.1, 0.06, 'sine', now + delay);
    }
  }

  // Deslizar carta
  playCardSlideSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(400, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.25);
    
    gainNode.gain.setValueAtTime(0, this.ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(this.sfxVolume * 0.5, this.ctx.currentTime + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);
    
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.25);
  }

  // Impacto de Golpe (Hit)
  playHitSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    // Golpe metálico/grave
    this.playTone(180, 0.15, 0.2, 'sawtooth', now);
    this.playTone(90, 0.3, 0.25, 'triangle', now);
  }

  // Bloqueo exitoso (Chime metálico)
  playBlockSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    this.playTone(600, 0.2, 0.15, 'sine', now);
    this.playTone(1800, 0.1, 0.05, 'sine', now);
  }

  // Sonido de fallo/castigo (Descendente triste)
  playPenaltySFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(100, this.ctx.currentTime + 0.4);
    
    gainNode.gain.setValueAtTime(0, this.ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(this.sfxVolume, this.ctx.currentTime + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);
    
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.4);
  }

  // Alarma cuando una estatua pierde un corazón
  playAlarmSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    // Sonido de sirena doble
    this.playTone(520, 0.15, 0.25, 'sawtooth', now);
    this.playTone(650, 0.15, 0.25, 'sawtooth', now + 0.15);
    this.playTone(520, 0.15, 0.25, 'sawtooth', now + 0.3);
    this.playTone(650, 0.15, 0.25, 'sawtooth', now + 0.45);
  }

  // Sonido de minar oro (golpes de piqueta y roca)
  playMiningSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    // 3 golpes metálicos cortos
    this.playTone(2800, 0.05, 0.3, 'sine', now);
    this.playTone(2800, 0.05, 0.3, 'sine', now + 0.2);
    this.playTone(2800, 0.05, 0.3, 'sine', now + 0.4);
    
    // Sonido de roca rompiéndose (ruido de baja frecuencia)
    this.playTone(100, 0.2, 0.25, 'triangle', now + 0.5);
  }

  // Sonido de depositar oro en la base (monedas alegres)
  playDepositSFX() {
    this.init();
    if (this.muted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    this.playTone(523.25, 0.1, 0.2, 'sine', now); // C5
    this.playTone(659.25, 0.1, 0.2, 'sine', now + 0.08); // E5
    this.playTone(783.99, 0.15, 0.2, 'sine', now + 0.16); // G5
    this.playTone(1046.50, 0.25, 0.3, 'sine', now + 0.24); // C6
  }

  // Ayudante para reproducir tonos puros con envolvente
  playTone(frequency, duration, volume, type = 'sine', startTime = null) {
    if (!this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const triggerTime = startTime !== null ? startTime : this.ctx.currentTime;
    
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, triggerTime);
    
    gainNode.gain.setValueAtTime(0, triggerTime);
    gainNode.gain.linearRampToValueAtTime(this.sfxVolume * volume * 5, triggerTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, triggerTime + duration);
    
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    osc.start(triggerTime);
    osc.stop(triggerTime + duration);
  }
}

export const audio = new AudioManager();
export default audio;
