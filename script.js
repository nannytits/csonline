const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const killsEl = document.getElementById('kills');
const missesEl = document.getElementById('misses');
const waveEl = document.getElementById('wave');

const state = {
  kills: 0,
  misses: 0,
  wave: 1,
  ammo: 5,
  magSize: 5,
  reloadMs: 1300,
  cooldownMs: 1250,
  nextShotAt: 0,
  reloadUntil: 0,
  scoped: false,
  mouse: { x: canvas.width / 2, y: canvas.height / 2 },
  hitFlash: 0,
  entities: [],
};

function spawnEnemy(speedBoost = 0) {
  const radius = rand(18, 26);
  const y = rand(110, canvas.height - 45);
  const fromLeft = Math.random() > 0.5;
  const x = fromLeft ? -radius : canvas.width + radius;
  const speed = rand(70, 130) + speedBoost;

  state.entities.push({
    x,
    y,
    radius,
    speed: fromLeft ? speed : -speed,
    wobble: rand(0.8, 1.6),
    t: Math.random() * 8,
  });
}

function buildWave() {
  const count = 4 + state.wave * 2;
  const speedBoost = state.wave * 10;
  for (let i = 0; i < count; i += 1) {
    setTimeout(() => spawnEnemy(speedBoost), i * 250);
  }
}

function updateHud() {
  killsEl.textContent = String(state.kills);
  missesEl.textContent = String(state.misses);
  waveEl.textContent = String(state.wave);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function startReload(now = performance.now()) {
  if (state.ammo === state.magSize || now < state.reloadUntil) return;
  state.reloadUntil = now + state.reloadMs;
}

function shoot(now = performance.now()) {
  if (now < state.nextShotAt || now < state.reloadUntil) return;

  if (state.ammo <= 0) {
    startReload(now);
    return;
  }

  state.ammo -= 1;
  state.nextShotAt = now + state.cooldownMs;

  let hit = false;
  for (let i = state.entities.length - 1; i >= 0; i -= 1) {
    const e = state.entities[i];
    const d = Math.hypot(state.mouse.x - e.x, state.mouse.y - e.y);
    if (d <= e.radius) {
      state.entities.splice(i, 1);
      state.kills += 1;
      state.hitFlash = 120;
      hit = true;
      break;
    }
  }

  if (!hit) state.misses += 1;

  if (state.ammo === 0) startReload(now);

  if (state.entities.length === 0) {
    state.wave += 1;
    buildWave();
  }

  updateHud();
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#2f3f58');
  sky.addColorStop(1, '#12161f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#27354a';
  ctx.fillRect(0, canvas.height - 150, canvas.width, 150);

  for (let i = 0; i < 7; i += 1) {
    const w = 120 + i * 35;
    const x = (i * 170 + 80) % canvas.width;
    const h = 140 + ((i * 47) % 90);
    ctx.fillStyle = '#1a2331';
    ctx.fillRect(x, canvas.height - 150 - h, w, h);
  }
}

function drawEnemies(dtSec) {
  for (let i = state.entities.length - 1; i >= 0; i -= 1) {
    const e = state.entities[i];
    e.t += dtSec;
    e.x += e.speed * dtSec;
    e.y += Math.sin(e.t * e.wobble) * 22 * dtSec;

    if (e.x < -80 || e.x > canvas.width + 80) {
      state.entities.splice(i, 1);
      continue;
    }

    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#db5353';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(e.x - 6, e.y - 3, 3, 0, Math.PI * 2);
    ctx.arc(e.x + 6, e.y - 3, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }

  if (state.entities.length === 0) {
    state.wave += 1;
    buildWave();
    updateHud();
  }
}

function drawCrosshair(now) {
  const { x, y } = state.mouse;
  const canFire = now >= state.nextShotAt && now >= state.reloadUntil && state.ammo > 0;
  ctx.strokeStyle = canFire ? '#c7ff5b' : '#ffa45c';
  ctx.lineWidth = 2;

  if (state.scoped) {
    const r = 120;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r);
    ctx.lineTo(x, y + r);
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, canvas.width, y - r);
    ctx.fillRect(0, y + r, canvas.width, canvas.height - y - r);
    ctx.fillRect(0, y - r, x - r, r * 2);
    ctx.fillRect(x + r, y - r, canvas.width - x - r, r * 2);
  } else {
    ctx.beginPath();
    ctx.moveTo(x - 14, y);
    ctx.lineTo(x - 4, y);
    ctx.moveTo(x + 4, y);
    ctx.lineTo(x + 14, y);
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x, y - 4);
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, y + 14);
    ctx.stroke();
  }
}

function drawWeaponInfo(now) {
  const reloading = now < state.reloadUntil;
  if (reloading && now >= state.reloadUntil) state.ammo = state.magSize;

  if (!reloading && state.ammo === 0) {
    state.ammo = state.magSize;
  }

  ctx.fillStyle = 'rgba(7, 10, 16, 0.7)';
  ctx.fillRect(20, canvas.height - 88, 280, 64);

  ctx.fillStyle = '#e6f2ff';
  ctx.font = '20px Inter, sans-serif';
  ctx.fillText(`AWP | Ammo: ${state.ammo}/${state.magSize}`, 30, canvas.height - 50);

  if (reloading) {
    const left = Math.max(0, state.reloadUntil - now);
    ctx.fillStyle = '#ffcd6e';
    ctx.font = '14px Inter, sans-serif';
    ctx.fillText(`Reloading: ${(left / 1000).toFixed(1)}s`, 30, canvas.height - 28);
  } else {
    ctx.fillStyle = '#9db4d8';
    ctx.font = '14px Inter, sans-serif';
    ctx.fillText('One-shot kill AWP.', 30, canvas.height - 28);
  }
}

let last = performance.now();
function frame(now) {
  const dtSec = clamp((now - last) / 1000, 0, 0.05);
  last = now;

  if (now >= state.reloadUntil && state.reloadUntil !== 0) {
    state.ammo = state.magSize;
    state.reloadUntil = 0;
  }

  drawBackground();
  drawEnemies(dtSec);
  drawCrosshair(now);
  drawWeaponInfo(now);

  if (state.hitFlash > 0) {
    state.hitFlash -= now - (now - dtSec * 1000);
    ctx.fillStyle = 'rgba(220, 255, 120, 0.13)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  requestAnimationFrame(frame);
}

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  state.mouse.x = clamp((event.clientX - rect.left) * scaleX, 0, canvas.width);
  state.mouse.y = clamp((event.clientY - rect.top) * scaleY, 0, canvas.height);
});

canvas.addEventListener('mousedown', () => shoot());

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    state.scoped = true;
  }
  if (event.key.toLowerCase() === 'r') {
    startReload();
  }
});

window.addEventListener('keyup', (event) => {
  if (event.code === 'Space') state.scoped = false;
});

buildWave();
updateHud();
requestAnimationFrame(frame);
