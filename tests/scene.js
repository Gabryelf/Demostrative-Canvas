// test/scene.js
"use strict";
const fs = require("fs");
const path = require("path");
const { createCanvas } = require("canvas");
const { SpriteSheet, Animation, CharacterView, EffectSystem,
        CanvasRenderer, Camera, Scene } = require("../engine");
const { makeSheetImage, SIZE } = require("./util");

const W = 320, H = 240;

// --- Персонажи ---
const body   = makeSheetImage("body", 4, 8, 210);
const weapon = makeSheetImage("weapon", 4, 8, 0);
const orc    = makeSheetImage("orc", 4, 8, 100);
const images = { body: body.canvas, weapon: weapon.canvas, orc: orc.canvas };

const idle   = new Animation("idle",   { frameIndices: [0], frameDuration: 0.2, directional: true, framesPerDir: 4 });
const walk   = new Animation("walk",   { frameIndices: [0, 1, 2, 3], frameDuration: 0.12, directional: true, framesPerDir: 4 });
const attack = new Animation("attack", { frameIndices: [0, 1, 2, 3], frameDuration: 0.08, loops: false,
                                         directional: true, framesPerDir: 4,
                                         events: [{ frame: 2, name: "hitFrame" }] });

function makeHero() {
  const c = new CharacterView({ x: 80, y: 120 });
  c.addLayer("body", body.sheet, { idle, walk, attack });
  c.addLayer("weapon", weapon.sheet, { idle, walk, attack }, { zIndex: 1 });
  return c;
}
function makeOrc(x, y) {
  const c = new CharacterView({ x, y });
  c.addLayer("body", orc.sheet, { idle });
  return c;
}

const hero = makeHero();
const orc1 = makeOrc(200, 90);
const orc2 = makeOrc(150, 180);

const fx = new EffectSystem();
const scene = new Scene();
scene.add(hero); scene.add(orc1); scene.add(orc2);

scene.renderUnderlay = (ctx) => {
  // шахматный «пол» — по нему хорошо видно движение камеры
  for (let ty = 0; ty < 12; ty++) {
    for (let tx = 0; tx < 16; tx++) {
      ctx.fillStyle = (tx + ty) % 2 ? "#3a3230" : "#2e2826";
      ctx.fillRect(tx * 64, ty * 64, 64, 64);
    }
  }
};
scene.renderOverlay = (ctx) => fx.particles.draw(ctx);

const renderer = new CanvasRenderer({ canvas: createCanvas(W, H), images });
const canvas = renderer.canvas;
const ctx = canvas.getContext("2d");

hero.onLayerEvent = (layer, ev) => {
  if (ev.name === "hitFrame") {
    fx.flash(hero);
    fx.shake(hero, { amp: 2, dur: 0.15 });
    // «кровь» брызжает от героя
    fx.spark(hero.x + 32, hero.y + 32,
      { colors: ["#a01818", "#701010", "#c03030"], count: 22, speed: 140, size: 4 });
  }
};

// --- Симуляция: герой идёт вправо, подходит к оркам, бьёт ---
const dt = 1 / 30;
const film = createCanvas(4 * W, 2 * H);
const fctx = film.getContext("2d");

let hitDone = false;
for (let step = 0; step < 8 * 12; step++) {
  const t = step * dt;
  // движение героя: первые 2.5 сек — вправо-вниз
  if (t < 2.5) {
    hero.x += 26 * dt;
    hero.y += 18 * dt;
    hero.play("walk");
    hero.setFacing(2); // направление "юго-восток" по нашей круговой схеме
  } else if (!hitDone) {
    hitDone = true;
    hero.playOnce("attack", { backTo: "idle" });
  } else {
    hero.play("idle");
  }

  hero.update(dt);
  for (const e of [orc1, orc2]) e.update(dt);
  fx.update(dt);
  fx.particles.update(dt);
  renderer.camera.follow(hero, dt);

  // каждые 12 шагов (0.4 c) копируем кадр в киноленту
  if (step % 12 === 0) {
    renderer.render(scene);
    fctx.drawImage(canvas, (step / 12 % 4) * W, Math.floor(step / 12 / 4) * H);
  }
}

const file = path.join(__dirname, "filmstrip-scene.png");
fs.writeFileSync(file, film.toBuffer("image/png"));
console.log(`Сохранено: ${file}`);
