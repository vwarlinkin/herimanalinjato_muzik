(() => {
  'use strict';

  const canvas = document.getElementById('cityCanvas');
  const ctx = canvas.getContext('2d');
  const triggerBtn = document.getElementById('triggerBtn');
  const resetBtn = document.getElementById('resetBtn');
  const statusEl = document.getElementById('simStatus');
  const powerButtons = Array.from(document.querySelectorAll('.power-btn'));

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const POWERS = {
    1: { label: 'faible', radius: 120, duration: 1600, particles: 24 },
    2: { label: 'moyenne', radius: 200, duration: 2200, particles: 40 },
    3: { label: 'forte', radius: 300, duration: 2800, particles: 60 }
  };

  let power = 2;
  let target = { x: WIDTH / 2, y: HEIGHT / 2 };
  let running = false;
  let startedAt = 0;
  let particles = [];
  let buildings = [];

  function mulberry32(seed) {
    return () => {
      let t = seed += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function createCity() {
    const random = mulberry32(42);
    const nextBuildings = [];

    for (let y = 20; y < HEIGHT - 70; y += 110) {
      for (let x = 20; x < WIDTH - 80; x += 130) {
        if (random() < 0.12) continue;
        const w = 60 + random() * 50;
        const h = 45 + random() * 40;
        const bx = x + random() * Math.max(0, 110 - w);
        const by = y + random() * Math.max(0, 90 - h);
        nextBuildings.push({
          x: bx,
          y: by,
          w,
          h,
          shade: 42 + Math.floor(random() * 24),
          damage: 0
        });
      }
    }

    return nextBuildings;
  }

  function drawCity() {
    ctx.fillStyle = '#1b2230';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = '#11161f';
    for (let y = 10; y < HEIGHT; y += 110) {
      for (let x = 10; x < WIDTH; x += 130) {
        ctx.fillRect(x, y, 110, 90);
      }
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 16]);
    for (let x = 140; x < WIDTH; x += 130) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = 120; y < HEIGHT; y += 110) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    buildings.forEach(drawBuilding);
  }

  function drawBuilding(building) {
    const base = building.shade;
    const damage = building.damage;
    const r = Math.round(base + 8 - damage * 20);
    const g = Math.round(base + 12 - damage * 24);
    const b = Math.round(base + 18 - damage * 26);

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(building.x, building.y, building.w, building.h);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(building.x, building.y, building.w, building.h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(building.x + 6, building.y + 6, Math.max(0, building.w - 12), 4);

    if (damage > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${damage * 0.45})`;
      ctx.fillRect(building.x, building.y, building.w, building.h);
    }
  }

  function drawTarget(now) {
    const pulse = 12 + Math.sin(now / 250) * 3;
    ctx.strokeStyle = 'rgba(255, 176, 32, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x, target.y, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(target.x - 18, target.y);
    ctx.lineTo(target.x + 18, target.y);
    ctx.moveTo(target.x, target.y - 18);
    ctx.lineTo(target.x, target.y + 18);
    ctx.stroke();
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function createParticles(config) {
    particles = Array.from({ length: config.particles }, () => ({
      angle: Math.random() * Math.PI * 2,
      speed: 0.25 + Math.random() * 0.75,
      size: 4 + Math.random() * 10,
      driftX: (Math.random() - 0.5) * 80,
      driftY: -20 - Math.random() * 60,
      color: Math.random() > 0.5 ? '#4b4b4b' : '#6b6b6b'
    }));
  }

  function applyDamage(config) {
    buildings.forEach(building => {
      const centerX = building.x + building.w / 2;
      const centerY = building.y + building.h / 2;
      const distance = Math.hypot(centerX - target.x, centerY - target.y);
      if (distance < config.radius) {
        building.damage = Math.max(building.damage, 1 - distance / config.radius);
      }
    });
  }

  function drawExplosion(now) {
    const config = POWERS[power];
    const t = Math.min(1, (now - startedAt) / config.duration);
    const waveRadius = config.radius * easeOutCubic(Math.min(1, t * 1.25));

    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 6 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(target.x, target.y, waveRadius, 0, Math.PI * 2);
    ctx.stroke();

    const fireRadius = config.radius * 0.42 * easeOutCubic(Math.min(1, t * 2.2));
    if (fireRadius > 0) {
      const gradient = ctx.createRadialGradient(target.x, target.y, 0, target.x, target.y, fireRadius);
      gradient.addColorStop(0, 'rgba(255, 255, 220, 0.95)');
      gradient.addColorStop(0.35, 'rgba(255, 176, 32, 0.85)');
      gradient.addColorStop(1, 'rgba(255, 70, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(target.x, target.y, fireRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    particles.forEach(particle => {
      const distance = particle.speed * easeOutCubic(t) * config.radius;
      const x = target.x + Math.cos(particle.angle) * distance + particle.driftX * t;
      const y = target.y + Math.sin(particle.angle) * distance + particle.driftY * t;
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.55);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(x, y, particle.size * (0.6 + t), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    if (t >= 1) {
      running = false;
      triggerBtn.disabled = false;
      statusEl.textContent = 'Simulation terminée. Réinitialise pour recommencer.';
    }
  }

  function frame(now) {
    drawCity();
    if (running) {
      drawExplosion(now);
    } else {
      drawTarget(now);
    }
    requestAnimationFrame(frame);
  }

  function startSimulation() {
    if (running) return;
    const config = POWERS[power];
    running = true;
    startedAt = performance.now();
    triggerBtn.disabled = true;
    statusEl.textContent = `Explosion ${config.label} en cours…`;
    createParticles(config);
    applyDamage(config);
  }

  function resetSimulation() {
    running = false;
    particles = [];
    buildings = createCity();
    target = { x: WIDTH / 2, y: HEIGHT / 2 };
    triggerBtn.disabled = false;
    statusEl.textContent = 'Prêt. Clique sur la ville pour choisir le point d’impact.';
  }

  canvas.addEventListener('pointerdown', event => {
    if (running) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (WIDTH / rect.width);
    const y = (event.clientY - rect.top) * (HEIGHT / rect.height);
    target = {
      x: Math.max(0, Math.min(WIDTH, x)),
      y: Math.max(0, Math.min(HEIGHT, y))
    };
    statusEl.textContent = 'Point d’impact défini. Clique sur « Déclencher l’explosion ».';
  });

  powerButtons.forEach(button => {
    button.addEventListener('click', () => {
      power = Number(button.dataset.power);
      powerButtons.forEach(item => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      statusEl.textContent = `Puissance ${POWERS[power].label} sélectionnée.`;
    });
  });

  triggerBtn.addEventListener('click', startSimulation);
  resetBtn.addEventListener('click', resetSimulation);

  buildings = createCity();
  requestAnimationFrame(frame);
})();
