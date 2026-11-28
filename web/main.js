// web/main.js — диагностическая версия
"use strict";
const { SpriteSheet, Animation, CharacterView, EffectSystem,
        CanvasRenderer, Scene } = require("../engine");

const IDLE_COLS = 4, WALK_COLS = 8;
const DIR_NAMES = ["В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ", "С", "СВ"];
const ROW_MAP = [4, 5, 6, 7, 0, 1, 2, 3];
const SCALE = 1.5;

// --- Загрузка с вычисткой белого фона ---
function removeWhiteBackground(ctx, w, h) {
  const d = ctx.getImageData(0, 0, w, h), p = d.data;
  const seen = new Uint8Array(w * h), stack = [];
  const push = (x, y) => {
    const id = y * w + x;
    if (!seen[id]) { seen[id] = 1; stack.push(id); }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const id = stack.pop(), i = id * 4;
    if (!(p[i] > 235 && p[i + 1] > 235 && p[i + 2] > 235)) continue;
    p[i + 3] = 0;
    const x = id % w, y = (id / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  ctx.putImageData(d, 0, 0);
}

function loadAtlas(url) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      removeWhiteBackground(ctx, c.width, c.height);
      res(c);
    };
    img.onerror = () => rej(new Error("Не загрузился: " + url));
    img.src = url;
  });
}

Promise.all([loadAtlas("assets/idle.png"), loadAtlas("assets/walk.png")])
  .then(([idleImg, walkImg]) => start(idleImg, walkImg))
  .catch(err => {
    document.getElementById("panel").textContent = "ОШИБКА: " + err.message;
  });

function start(idleImg, walkImg) {
  // Размер кадра — из фактических размеров файлов
  const idleFW = Math.round(idleImg.width / IDLE_COLS), idleFH = Math.round(idleImg.height / 8);
  const walkFW = Math.round(walkImg.width / WALK_COLS), walkFH = Math.round(walkImg.height / 8);

  const images = { idle: idleImg, walk: walkImg };
  const sheets = {
    idle: new SpriteSheet({ name: "idle", imagePath: "assets/idle.png",
      cols: IDLE_COLS, rows: 8, frameW: idleFW, frameH: idleFH }),
    walk: new SpriteSheet({ name: "walk", imagePath: "assets/walk.png",
      cols: WALK_COLS, rows: 8, frameW: walkFW, frameH: walkFH }),
  };
  const anims = {
    idle: new Animation("idle", { frameIndices: [0, 1, 2, 3], frameDuration: 0.25,
      directional: true, framesPerDir: IDLE_COLS, sheet: sheets.idle, rowMap: ROW_MAP }),
    walk: new Animation("walk", { frameIndices: [0, 1, 2, 3, 4, 5, 6, 7], frameDuration: 0.09,
      directional: true, framesPerDir: WALK_COLS, sheet: sheets.walk, rowMap: ROW_MAP,
      events: [{ frame: 2, name: "footstep" }, { frame: 6, name: "footstep" }] }),
  };

  // Якорь в ступнях: кадр сдвигаем так, чтобы x,y героя были под ногами
  const hero = new CharacterView({ x: 0, y: 0, scaleX: SCALE, scaleY: SCALE });
  const layer = hero.addLayer("body", sheets.idle, anims);
  layer.offsetX = -idleFW * 0.5;
  layer.offsetY = -idleFH * 0.95;

  const fx = new EffectSystem();
  const scene = new Scene();
  scene.add(hero);
  scene.renderUnderlay = (ctx) => {
    for (let ty = -8; ty < 24; ty++)
      for (let tx = -12; tx < 36; tx++) {
        ctx.fillStyle = (tx + ty) % 2 ? "#3a3230" : "#2e2826";
        ctx.fillRect(tx * 64, ty * 64, 64, 64);
      }
  };
  scene.renderOverlay = (ctx) => fx.particles.draw(ctx);

  const canvas = document.getElementById("game");
  const renderer = new CanvasRenderer({ canvas, images });
  renderer.ctx.imageSmoothingEnabled = true;

  const keys = new Set();
  addEventListener("keydown", e => keys.add(e.code));
  addEventListener("keyup", e => keys.delete(e.code));

  const panel = document.getElementById("panel");
  let last = performance.now(), fps = 60;
  const SPEED = 110;

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    fps += ((1 / dt) - fps) * 0.05;

    if (keys.has("KeyR")) {
      hero.setFacing((hero.facing + 1) % 8);
      keys.delete("KeyR");
    }

    let vx = 0, vy = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp"))    vy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown"))  vy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft"))  vx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) vx += 1;

    const len = Math.hypot(vx, vy);
    if (len) {
      vx /= len; vy /= len;
      hero.x += vx * SPEED * dt;
      hero.y += vy * SPEED * dt;
      hero.setFacing(Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) & 7);
      hero.play("walk");
    } else {
      hero.play("idle");
    }

    hero.update(dt);
    fx.update(dt);
    fx.particles.update(dt);
    renderer.camera.follow(hero, dt);
    renderer.render(scene);

    // Дебаг-рамка: где движок считает героя, и какой кадр вырезает
    const ctx = renderer.ctx;
    ctx.save();
    ctx.strokeStyle = "#00ff88"; ctx.lineWidth = 2;
    const s = hero.snapshot();
    if (s.layers.length) {
      const l = s.layers[0];
      ctx.strokeRect(s.x + l.dx, s.y + l.dy, l.rect.w, l.rect.h);
    }
    ctx.fillStyle = "#ff4444";
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    ctx.restore();

    const c = hero.layers[0].ctrl;
    const row = anims[c.state].rowMap ? anims[c.state].rowMap[hero.facing] : hero.facing;
    panel.innerHTML =
      `Атлас idle: файл ${idleImg.width}x${idleImg.height}, кадр ${idleFW}x${idleFH}\n` +
      `Атлас walk: файл ${walkImg.width}x${walkImg.height}, кадр ${walkFW}x${walkFH}\n\n` +
      `Состояние: <b>${c.state}</b>\n` +
      `Направление: <b>${DIR_NAMES[hero.facing]}</b> (facing=${hero.facing}, строка=${row})\n` +
      `Кадр: <b>${c.frame.index}</b>\n` +
      `Позиция героя: ${hero.x.toFixed(0)}, ${hero.y.toFixed(0)}\n` +
      `FPS: ${fps.toFixed(0)}\n\n` +
      `WASD — ходьба, R — калибровка`;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
