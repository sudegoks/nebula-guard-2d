(() => {
  "use strict";

  const STORAGE_KEY = "spaceDefenderHighScore";
  const POWERUP_INTERVAL = 100;
  const POWERUP_DURATION = 5.0;
  const MAX_LIVES = 3;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const ui = {
    scoreValue: document.getElementById("scoreValue"),
    highScoreValue: document.getElementById("highScoreValue"),
    levelValue: document.getElementById("levelValue"),
    livesDisplay: document.getElementById("livesDisplay"),
    powerUpHud: document.getElementById("powerUpHud"),
    powerUpTime: document.getElementById("powerUpTime"),
    powerUpFill: document.getElementById("powerUpFill"),
    muteBtn: document.getElementById("muteBtn"),
    muteIcon: document.getElementById("muteIcon"),
    startScreen: document.getElementById("startScreen"),
    startHighScore: document.getElementById("startHighScore"),
    startBtn: document.getElementById("startBtn"),
    gameOverScreen: document.getElementById("gameOverScreen"),
    newRecordBadge: document.getElementById("newRecordBadge"),
    finalScore: document.getElementById("finalScore"),
    finalHighScore: document.getElementById("finalHighScore"),
    finalLevel: document.getElementById("finalLevel"),
    restartBtn: document.getElementById("restartBtn"),
  };

  /**
   * Harici dosya gerektirmeyen Web Audio API ses sentezleyicisi.
   */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
    }

    init() {
      if (this.muted) return;
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          this.ctx = new AudioCtx();
          this.noiseBuffer = this.createNoiseBuffer();
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume();
        }
      } catch {
        // Tarayıcı ses politikası engellerse sessiz devam et
      }
    }

    createNoiseBuffer() {
      if (!this.ctx) return null;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.35);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    toggleMute() {
      this.muted = !this.muted;
      ui.muteIcon.textContent = this.muted ? "🔇" : "🔊";
      if (!this.muted) {
        this.init();
      }
    }

    playShoot(boosted = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = boosted ? "triangle" : "square";
      osc.frequency.setValueAtTime(boosted ? 980 : 760, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    }

    playHit() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.06);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    playExplosion(large = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const duration = large ? 0.32 : 0.18;

      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(large ? 900 : 1200, now);
        filter.frequency.exponentialRampToValueAtTime(120, now + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(large ? 0.22 : 0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start(now);
        noise.stop(now + duration);
      }

      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(large ? 130 : 160, now);
      sub.frequency.exponentialRampToValueAtTime(38, now + duration);
      subGain.gain.setValueAtTime(0.16, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      sub.connect(subGain);
      subGain.connect(this.ctx.destination);
      sub.start(now);
      sub.stop(now + duration);
    }

    playDamage() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(65, now + 0.28);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.29);
    }

    playShieldDeflect() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.12);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playPowerUp() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.055;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.19);
      });
    }

    playGameOver() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [330, 277.18, 220, 146.83];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.12;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.27);
      });
    }
  }

  const sound = new SoundEngine();

  const keys = Object.create(null);
  const GAME_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
  ]);

  function loadHighScore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  function saveHighScore(value) {
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // Depolama erişilemezse sessiz geç
    }
  }

  // Çok katmanlı hareketli yıldızlar ve bulutsu noktaları
  const stars = Array.from({ length: 110 }, (_, i) => {
    const layer = (i % 3) + 1;
    return {
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      layer,
      size: layer * 0.85,
      speed: layer * 28 + Math.random() * 14,
      alpha: 0.3 + layer * 0.22,
    };
  });

  const nebulae = [
    { x: 180, y: 150, r: 170, color: "rgba(56, 189, 248, 0.08)", speed: 10 },
    { x: 620, y: 390, r: 210, color: "rgba(129, 140, 248, 0.07)", speed: 14 },
    { x: 410, y: 520, r: 150, color: "rgba(52, 211, 153, 0.05)", speed: 8 },
  ];

  const state = {
    mode: "START", // START | PLAYING | GAME_OVER
    score: 0,
    highScore: loadHighScore(),
    lives: MAX_LIVES,
    level: 1,
    elapsed: 0,
    nextPowerUpScore: POWERUP_INTERVAL,
    powerUpTimer: 0,
    spawnTimer: 0.7,
    shakeTime: 0,
    shakeIntensity: 0,
    gameOverLockout: 0,
    newRecordReached: false,
    player: {
      x: canvas.width / 2,
      y: canvas.height - 68,
      width: 38,
      height: 44,
      baseSpeed: 310,
      fireCooldown: 0,
      invulnTimer: 0,
      tilt: 0,
    },
    bullets: [],
    enemyBullets: [],
    enemies: [],
    particles: [],
    floatingTexts: [],
  };

  // Can ikonlarını bir kez oluşturup sınıf güncellemesi yap
  const lifePips = Array.from({ length: MAX_LIVES }, () => {
    const pip = document.createElement("span");
    pip.className = "life-pip";
    ui.livesDisplay.appendChild(pip);
    return pip;
  });

  function syncHud() {
    ui.scoreValue.textContent = String(state.score);
    ui.highScoreValue.textContent = String(state.highScore);
    ui.startHighScore.textContent = String(state.highScore);
    ui.levelValue.textContent = `Lv.${state.level}`;

    for (let i = 0; i < MAX_LIVES; i++) {
      lifePips[i].classList.toggle("lost", i >= state.lives);
    }

    // Power-up sayacı
    const hasPowerUp = state.powerUpTimer > 0;
    ui.powerUpHud.classList.toggle("active", hasPowerUp);
    if (hasPowerUp) {
      const pct = Math.max(0, Math.min(100, (state.powerUpTimer / POWERUP_DURATION) * 100));
      ui.powerUpFill.style.width = `${pct.toFixed(1)}%`;
      ui.powerUpTime.textContent = `${state.powerUpTimer.toFixed(1)}s`;
    } else {
      ui.powerUpFill.style.width = "0%";
      ui.powerUpTime.textContent = "0.0s";
    }
  }

  function triggerShake(intensity, duration) {
    state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function spawnParticles(x, y, count, colors, speedRange = [50, 220], sizeRange = [2, 5], lifeRange = [0.25, 0.65]) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = speedRange[0] + Math.random() * (speedRange[1] - speedRange[0]);
      const life = lifeRange[0] + Math.random() * (lifeRange[1] - lifeRange[0]);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]),
        color: colors[i % colors.length],
        life,
        maxLife: life,
      });
    }
  }

  function addFloatingText(x, y, text, color = "#fde68a") {
    state.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.0,
      maxLife: 1.0,
    });
  }

  function startGame() {
    sound.init();
    state.mode = "PLAYING";
    state.score = 0;
    state.lives = MAX_LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.nextPowerUpScore = POWERUP_INTERVAL;
    state.powerUpTimer = 0;
    state.spawnTimer = 0.65;
    state.shakeTime = 0;
    state.shakeIntensity = 0;
    state.newRecordReached = false;

    state.player.x = canvas.width / 2;
    state.player.y = canvas.height - 68;
    state.player.fireCooldown = 0;
    state.player.invulnTimer = 0;
    state.player.tilt = 0;

    state.bullets.length = 0;
    state.enemyBullets.length = 0;
    state.enemies.length = 0;
    state.particles.length = 0;
    state.floatingTexts.length = 0;

    ui.startScreen.classList.remove("active");
    ui.gameOverScreen.classList.remove("active");
    syncHud();
  }

  function endGame() {
    state.mode = "GAME_OVER";
    state.gameOverLockout = 0.45;
    sound.playGameOver();

    ui.finalScore.textContent = String(state.score);
    ui.finalHighScore.textContent = String(state.highScore);
    ui.finalLevel.textContent = `Lv.${state.level}`;
    ui.newRecordBadge.classList.toggle("hidden", !state.newRecordReached);
    ui.gameOverScreen.classList.add("active");
    syncHud();
  }

  function addScore(points) {
    state.score += points;
    if (state.score > state.highScore) {
      state.highScore = state.score;
      state.newRecordReached = true;
      saveHighScore(state.highScore);
    }

    // Zorluk artışı: her 80 puanda seviye yükselir
    state.level = 1 + Math.floor(state.score / 80);

    // Her 100 puanda 5 saniyelik Kalkan + Hız power-up tetikle
    if (state.score >= state.nextPowerUpScore) {
      while (state.score >= state.nextPowerUpScore) {
        state.nextPowerUpScore += POWERUP_INTERVAL;
      }
      state.powerUpTimer = POWERUP_DURATION;
      sound.playPowerUp();
      triggerShake(4, 0.16);
      spawnParticles(
        state.player.x,
        state.player.y,
        24,
        ["#34d399", "#38bdf8", "#fbbf24"],
        [80, 260],
        [2.5, 5],
        [0.35, 0.75]
      );
      addFloatingText(state.player.x, state.player.y - 34, "KALKAN & HIZ! (5s)", "#34d399");
    }
  }

  function spawnEnemy() {
    const levelBoost = (state.level - 1) * 16;
    const roll = Math.random();

    let type = "scout";
    if (state.level >= 2 && roll > 0.56 && roll <= 0.84) {
      type = "striker";
    } else if (state.level >= 3 && roll > 0.84) {
      type = "tank";
    }

    const presets = {
      scout: {
        width: 32,
        height: 30,
        hp: 1,
        speed: 120 + levelBoost + Math.random() * 40,
        points: 10,
        color: "#fb7185",
        accent: "#fda4af",
        shootInterval: null,
      },
      striker: {
        width: 34,
        height: 32,
        hp: 1,
        speed: 145 + levelBoost + Math.random() * 35,
        points: 20,
        color: "#c084fc",
        accent: "#e9d5ff",
        shootInterval: 2.3,
      },
      tank: {
        width: 46,
        height: 44,
        hp: 3,
        speed: 78 + levelBoost * 0.65,
        points: 30,
        color: "#f59e0b",
        accent: "#fde68a",
        shootInterval: 1.9,
      },
    };

    const cfg = presets[type];
    const margin = cfg.width / 2 + 18;
    const x = margin + Math.random() * (canvas.width - margin * 2);

    state.enemies.push({
      type,
      x,
      baseX: x,
      y: -cfg.height,
      width: cfg.width,
      height: cfg.height,
      hp: cfg.hp,
      maxHp: cfg.hp,
      speed: cfg.speed,
      points: cfg.points,
      color: cfg.color,
      accent: cfg.accent,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      shootTimer: cfg.shootInterval ? 0.9 + Math.random() * 0.8 : null,
      shootInterval: cfg.shootInterval,
      hitFlash: 0,
    });
  }

  function firePlayerBullets() {
    const p = state.player;
    const powered = state.powerUpTimer > 0;
    const cooldown = powered ? 0.11 : 0.17;
    p.fireCooldown = cooldown;

    sound.playShoot(powered);

    if (powered) {
      state.bullets.push(
        { x: p.x - 10, y: p.y - 18, vx: -18, vy: -610, r: 4, color: "#34d399" },
        { x: p.x + 10, y: p.y - 18, vx: 18, vy: -610, r: 4, color: "#34d399" }
      );
    } else {
      state.bullets.push({
        x: p.x,
        y: p.y - 22,
        vx: 0,
        vy: -560,
        r: 4,
        color: "#38bdf8",
      });
    }
  }

  function damagePlayer() {
    const p = state.player;
    if (state.powerUpTimer > 0) {
      sound.playShieldDeflect();
      triggerShake(4, 0.12);
      spawnParticles(p.x, p.y, 12, ["#34d399", "#38bdf8"], [70, 200], [2, 4]);
      return;
    }

    if (p.invulnTimer > 0) return;

    state.lives -= 1;
    p.invulnTimer = 1.35;
    sound.playDamage();
    triggerShake(10, 0.3);
    spawnParticles(p.x, p.y, 22, ["#fb7185", "#fbbf24", "#ffffff"], [60, 260], [2, 5]);
    addFloatingText(p.x, p.y - 24, "-1 CAN", "#fb7185");

    if (state.lives <= 0) {
      state.lives = 0;
      endGame();
    }
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return (
      Math.abs(ax - bx) * 2 < aw + bw &&
      Math.abs(ay - by) * 2 < ah + bh
    );
  }

  function updateBackground(dt) {
    const speedFactor = state.mode === "PLAYING" && state.powerUpTimer > 0 ? 2.15 : 1.0;

    for (const star of stars) {
      star.y += star.speed * speedFactor * dt;
      if (star.y > canvas.height + 4) {
        star.y = -4;
        star.x = Math.random() * canvas.width;
      }
    }

    for (const neb of nebulae) {
      neb.y += neb.speed * speedFactor * dt;
      if (neb.y - neb.r > canvas.height) {
        neb.y = -neb.r;
        neb.x = Math.random() * canvas.width;
      }
    }
  }

  function updateGameplay(dt) {
    state.elapsed += dt;

    if (state.powerUpTimer > 0) {
      state.powerUpTimer = Math.max(0, state.powerUpTimer - dt);
    }

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeIntensity = 0;
    }

    const p = state.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);

    // Hareket girdisi (WASD + Ok Tuşları)
    let moveX = 0;
    let moveY = 0;
    if (keys.ArrowLeft || keys.KeyA) moveX -= 1;
    if (keys.ArrowRight || keys.KeyD) moveX += 1;
    if (keys.ArrowUp || keys.KeyW) moveY -= 1;
    if (keys.ArrowDown || keys.KeyS) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const speedMultiplier = state.powerUpTimer > 0 ? 1.45 : 1.0;
    p.x += moveX * p.baseSpeed * speedMultiplier * dt;
    p.y += moveY * p.baseSpeed * speedMultiplier * dt;

    const halfW = p.width / 2 + 6;
    const halfH = p.height / 2 + 6;
    p.x = Math.max(halfW, Math.min(canvas.width - halfW, p.x));
    p.y = Math.max(halfH + 12, Math.min(canvas.height - halfH, p.y));
    p.tilt += (moveX * 0.22 - p.tilt) * Math.min(1, dt * 12);

    // Motor egzoz parçacığı
    if (Math.random() < (state.powerUpTimer > 0 ? 0.95 : 0.65)) {
      state.particles.push({
        x: p.x + (Math.random() - 0.5) * 8,
        y: p.y + p.height / 2,
        vx: (Math.random() - 0.5) * 26,
        vy: 90 + Math.random() * 80,
        size: state.powerUpTimer > 0 ? 3.5 : 2.3,
        color: state.powerUpTimer > 0 ? "#34d399" : "#38bdf8",
        life: 0.22,
        maxLife: 0.22,
      });
    }

    // Space ile ateş
    if (keys.Space && p.fireCooldown <= 0) {
      firePlayerBullets();
    }

    // Düşman üretim zamanlayıcısı (zorlukla kısalır)
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      const baseInterval = Math.max(0.28, 1.05 - (state.level - 1) * 0.085);
      state.spawnTimer = baseInterval * (0.8 + Math.random() * 0.4);
    }

    // Oyuncu mermileri
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > canvas.width + 20) {
        state.bullets.splice(i, 1);
      }
    }

    // Düşman mermileri
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const eb = state.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;

      if (rectsOverlap(eb.x, eb.y, 10, 10, p.x, p.y, p.width * 0.72, p.height * 0.72)) {
        state.enemyBullets.splice(i, 1);
        damagePlayer();
        continue;
      }

      if (eb.y > canvas.height + 20) {
        state.enemyBullets.splice(i, 1);
      }
    }

    // Düşmanlar ve çarpışmalar
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      e.age += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      e.y += e.speed * dt;
      if (e.type === "striker") {
        e.x = e.baseX + Math.sin(e.age * 3.8 + e.phase) * 58;
        e.x = Math.max(e.width / 2 + 8, Math.min(canvas.width - e.width / 2 - 8, e.x));
      }

      if (e.shootTimer !== null && e.y > 20 && e.y < canvas.height * 0.65) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = Math.max(1.1, e.shootInterval - (state.level - 1) * 0.08);
          state.enemyBullets.push({
            x: e.x,
            y: e.y + e.height / 2,
            vx: 0,
            vy: 230 + state.level * 14,
            color: e.color,
          });
        }
      }

      // Mermi vs Düşman
      let destroyed = false;
      for (let j = state.bullets.length - 1; j >= 0; j--) {
        const b = state.bullets[j];
        if (rectsOverlap(b.x, b.y, b.r * 2.2, 14, e.x, e.y, e.width, e.height)) {
          state.bullets.splice(j, 1);
          e.hp -= 1;
          e.hitFlash = 0.08;

          if (e.hp <= 0) {
            destroyed = true;
            sound.playExplosion(e.type === "tank");
            triggerShake(e.type === "tank" ? 7 : 3.5, 0.14);
            spawnParticles(
              e.x,
              e.y,
              e.type === "tank" ? 26 : 16,
              [e.color, e.accent, "#ffffff"],
              [55, 240],
              [2, 5]
            );
            addScore(e.points);
            addFloatingText(e.x, e.y - 10, `+${e.points}`, e.accent);
            break;
          } else {
            sound.playHit();
            spawnParticles(b.x, b.y, 6, ["#ffffff", e.accent], [40, 140], [1.5, 3], [0.15, 0.3]);
          }
        }
      }

      if (destroyed) {
        state.enemies.splice(i, 1);
        continue;
      }

      // Oyuncu ile çarpışma
      const hitRadiusBoost = state.powerUpTimer > 0 ? 14 : 0;
      if (
        rectsOverlap(
          p.x,
          p.y,
          p.width * 0.78 + hitRadiusBoost,
          p.height * 0.78 + hitRadiusBoost,
          e.x,
          e.y,
          e.width,
          e.height
        )
      ) {
        if (state.powerUpTimer > 0) {
          // Kalkan aktifken çarpılan düşman yok olur ve puan kazandırır
          sound.playShieldDeflect();
          sound.playExplosion(false);
          triggerShake(5, 0.15);
          spawnParticles(e.x, e.y, 18, ["#34d399", "#38bdf8", e.color], [60, 220], [2, 4.5]);
          addScore(e.points);
          addFloatingText(e.x, e.y, `+${e.points}`, "#34d399");
          state.enemies.splice(i, 1);
          continue;
        } else {
          spawnParticles(e.x, e.y, 16, [e.color, "#ffffff"], [50, 200], [2, 4]);
          state.enemies.splice(i, 1);
          damagePlayer();
          if (state.mode !== "PLAYING") return;
          continue;
        }
      }

      if (e.y > canvas.height + e.height) {
        state.enemies.splice(i, 1);
      }
    }

    syncHud();
  }

  function updateParticlesAndTexts(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
      }
    }
  }

  function drawBackground() {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, "#030712");
    bgGrad.addColorStop(0.55, "#070f24");
    bgGrad.addColorStop(1, "#040816");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Bulutsu parıltıları
    for (const neb of nebulae) {
      const grad = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
      grad.addColorStop(0, neb.color);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Paralaks yıldızlar
    const boost = state.mode === "PLAYING" && state.powerUpTimer > 0;
    for (const star of stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${star.alpha})`;
      if (boost) {
        ctx.fillRect(star.x, star.y, star.size, star.size * 3.8);
      } else {
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }
    }
  }

  function drawPlayer() {
    const p = state.player;
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);

    // Motor alevi
    const flameLen = (state.powerUpTimer > 0 ? 22 : 14) + Math.random() * 7;
    const flameGrad = ctx.createLinearGradient(0, 14, 0, 14 + flameLen);
    flameGrad.addColorStop(0, "#ffffff");
    flameGrad.addColorStop(0.45, state.powerUpTimer > 0 ? "#34d399" : "#38bdf8");
    flameGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-6, 15);
    ctx.lineTo(0, 15 + flameLen);
    ctx.lineTo(6, 15);
    ctx.closePath();
    ctx.fill();

    // Gövde
    ctx.fillStyle = state.powerUpTimer > 0 ? "#a7f3d0" : "#e0f2fe";
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(18, 14);
    ctx.lineTo(7, 10);
    ctx.lineTo(0, 18);
    ctx.lineTo(-7, 10);
    ctx.lineTo(-18, 14);
    ctx.closePath();
    ctx.fill();

    // Kanat vurgusu
    ctx.fillStyle = state.powerUpTimer > 0 ? "#10b981" : "#0284c7";
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(12, 10);
    ctx.lineTo(0, 4);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();

    // Kokpit
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.ellipse(0, -4, 3.8, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 5 saniyelik Kalkan Halkası
    if (state.powerUpTimer > 0) {
      const pulse = 32 + Math.sin(state.elapsed * 14) * 2.5;
      ctx.save();
      ctx.strokeStyle = state.powerUpTimer < 1.2 && Math.floor(state.powerUpTimer * 10) % 2 === 0
        ? "rgba(251, 191, 36, 0.85)"
        : "rgba(52, 211, 153, 0.9)";
      ctx.lineWidth = 2.5;
      ctx.fillStyle = "rgba(52, 211, 153, 0.12)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnemies() {
    for (const e of state.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);

      const fillColor = e.hitFlash > 0 ? "#ffffff" : e.color;
      ctx.fillStyle = fillColor;

      if (e.type === "scout") {
        ctx.beginPath();
        ctx.moveTo(0, e.height / 2);
        ctx.lineTo(e.width / 2, -e.height / 2);
        ctx.lineTo(0, -e.height / 4);
        ctx.lineTo(-e.width / 2, -e.height / 2);
        ctx.closePath();
        ctx.fill();
      } else if (e.type === "striker") {
        ctx.beginPath();
        ctx.moveTo(0, e.height / 2);
        ctx.lineTo(e.width / 2, 0);
        ctx.lineTo(e.width / 3, -e.height / 2);
        ctx.lineTo(-e.width / 3, -e.height / 2);
        ctx.lineTo(-e.width / 2, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = e.accent;
        ctx.fillRect(-4, -5, 8, 8);
      } else {
        // Tank
        ctx.beginPath();
        ctx.roundRect(-e.width / 2, -e.height / 2, e.width, e.height, 8);
        ctx.fill();

        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-e.width / 3, -e.height / 4, (e.width * 2) / 3, e.height / 2);

        ctx.fillStyle = e.accent;
        ctx.fillRect(-6, -4, 12, 8);

        // Tank can barı
        if (e.hp < e.maxHp) {
          ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
          ctx.fillRect(-20, -e.height / 2 - 10, 40, 5);
          ctx.fillStyle = "#fbbf24";
          ctx.fillRect(-20, -e.height / 2 - 10, (40 * e.hp) / e.maxHp, 5);
        }
      }

      ctx.restore();
    }
  }

  function drawBullets() {
    for (const b of state.bullets) {
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(b.x - 2.5, b.y - 10, 5, 16, 3);
      ctx.fill();
      ctx.restore();
    }

    for (const eb of state.enemyBullets) {
      ctx.save();
      ctx.fillStyle = "#fb7185";
      ctx.shadowColor = "#fb7185";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticlesAndTexts() {
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.font = "bold 14px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    for (const ft of state.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  function render() {
    ctx.save();

    if (state.shakeTime > 0 && state.shakeIntensity > 0) {
      const dx = (Math.random() - 0.5) * state.shakeIntensity * 2;
      const dy = (Math.random() - 0.5) * state.shakeIntensity * 2;
      ctx.translate(dx, dy);
    }

    drawBackground();

    if (state.mode === "PLAYING") {
      drawBullets();
      drawEnemies();
      drawPlayer();
    }

    drawParticlesAndTexts();
    ctx.restore();
  }

  let lastTime = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (state.gameOverLockout > 0) {
      state.gameOverLockout = Math.max(0, state.gameOverLockout - dt);
    }

    updateBackground(dt);
    if (state.mode === "PLAYING") {
      updateGameplay(dt);
    }
    updateParticlesAndTexts(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  // Olay Dinleyicileri
  window.addEventListener("keydown", (e) => {
    if (GAME_KEYS.has(e.code)) {
      e.preventDefault();
    }
    keys[e.code] = true;

    if (state.mode === "START" && (e.code === "Space" || e.code === "Enter")) {
      startGame();
    } else if (
      state.mode === "GAME_OVER" &&
      state.gameOverLockout <= 0 &&
      (e.code === "Space" || e.code === "Enter")
    ) {
      startGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  window.addEventListener("blur", () => {
    for (const k of Object.keys(keys)) {
      keys[k] = false;
    }
  });

  ui.startBtn.addEventListener("click", startGame);
  ui.restartBtn.addEventListener("click", startGame);
  ui.muteBtn.addEventListener("click", () => sound.toggleMute());

  // İlk HUD senkronizasyonu ve döngü başlangıcı
  syncHud();
  requestAnimationFrame(gameLoop);
})();
