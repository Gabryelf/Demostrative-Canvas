// test/visual.js
"use strict";
const fs = require("fs");
const path = require("path");
const { createCanvas } = require("canvas");
const { SpriteSheet, Animation, CharacterView, EffectSystem } = require("../engine");
const { makeSheetImage, SIZE } = require("./util");


const body   = makeSheetImage("body", 4, 8, 210);
const weapon = makeSheetImage("weapon", 4, 8, 0);
const images = { body: body.canvas, weapon: weapon.canvas };

const idle   = new Animation("idle",   { frameIndices: [0], frameDuration: 0.2, directional: true, framesPerDir: 4 });
const walk   = new Animation("walk",   { frameIndices: [0, 1, 2, 3], frameDuration: 0.12, directional: true, framesPerDir: 4 });
const attack = new Animation("attack", { frameIndices: [0, 1, 2, 3], frameDuration: 0.08, loops: false,
                                         directional: true, framesPerDir: 4,
                                         events: [{ frame: 2, name: "hitFrame" }] });

const hero = new CharacterView({ x: 0, y: 0 });
hero.addLayer("body", body.sheet, { idle, walk, attack });
hero.addLayer("weapon", weapon.sheet, { idle, walk, attack }, { zIndex: 1 });

const fx = new EffectSystem();
hero.onLayerEvent = (layer, ev) => { if (ev.name === "hitFrame") fx.flash(hero); };

// --- 2. Мини-рендер: ровно тот контракт, который переедет в клиент игры ---
const tintBuf = createCanvas(SIZE, SIZE);
const tintCtx = tintBuf.getContext("2d");

function drawSnapshot(ctx, snap) {
  for (const l of snap.layers) {
    const { sx, sy, w, h } = l.rect;
    if (l.alpha <= 0) continue;
    ctx.globalAlpha = l.alpha;
    if (snap.tint) {
      // рисуем кадр в буфер, заливаем тинт поверх непрозрачных пикселей
      tintCtx.clearRect(0, 0, SIZE, SIZE);
      tintCtx.drawImage(images[l.sheet.name], sx, sy, w, h, 0, 0, w, h);
      tintCtx.globalCompositeOperation = "source-atop";
      tintCtx.fillStyle = `rgba(${snap.tint.r},${snap.tint.g},${snap.tint.b},${snap.tint.a})`;
      tintCtx.fillRect(0, 0, w, h);
      tintCtx.globalCompositeOperation = "source-over";
      ctx.drawImage(tintBuf, 0, 0, w, h, snap.x + l.dx, snap.y + l.dy, w, h);
    } else {
      ctx.drawImage(images[l.sheet.name], sx, sy, w, h, snap.x + l.dx, snap.y + l.dy, w, h);
    }
  }
  ctx.globalAlpha = 1;
}

function makeStrip(label, setup, steps, dt) {
  const strip = createCanvas(steps * SIZE, SIZE);
  const sctx = strip.getContext("2d");
  sctx.fillStyle = "#151515";
  sctx.fillRect(0, 0, strip.width, strip.height);
  setup();
  for (let i = 0; i < steps; i++) {
    hero.update(dt);
    fx.update(dt);
    const cell = createCanvas(SIZE, SIZE);
    drawSnapshot(cell.getContext("2d"), hero.snapshot());
    sctx.drawImage(cell, i * SIZE, 0);
  }
  const file = path.join(__dirname, `filmstrip-${label}.png`);
  fs.writeFileSync(file, strip.toBuffer("image/png"));
  console.log(`Сохранено: ${file}`);
}

// Кинолента 1: walk во всех 8 направлениях, по одному кадру на направление
makeStrip("walk", () => hero.play("walk"), 8, walk.frameDuration);

// Кинолента 1б: кадр F1 walk в каждом из 8 направлений (чистая проверка поворота)
{
    const strip = createCanvas(8 * SIZE, SIZE);
    const sctx = strip.getContext("2d");
    sctx.fillStyle = "#151515";
    sctx.fillRect(0, 0, strip.width, strip.height);
    hero.play("walk");
    for (let d = 0; d < 8; d++) {
      hero.setFacing(d);
      const cell = createCanvas(SIZE, SIZE);
      drawSnapshot(cell.getContext("2d"), hero.snapshot());
      sctx.drawImage(cell, d * SIZE, 0);
    }
    const file = path.join(__dirname, "filmstrip-directions.png");
    fs.writeFileSync(file, strip.toBuffer("image/png"));
    console.log(`Сохранено: ${file}`);
  }
  
  // Кинолента 2: attack + вспышка тинта на кадре удара
  hero.setFacing(2);
  makeStrip("attack", () => hero.play("attack"), 6, attack.frameDuration);
  
