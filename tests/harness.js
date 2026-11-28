// test/harness.js — standalone-прогон в Node
"use strict";
const { SpriteSheet, Animation, CharacterView, EffectSystem } = require("../engine");

// --- Фейковый "лист" на 32 кадра (8 направлений по 4 кадра) ---
const bodySheet = new SpriteSheet({ name: "body", imagePath: "body.png", cols: 8, rows: 4, frameW: 64, frameH: 64 });

// --- Анимации персонажа ---
const idle = new Animation("idle", { frameIndices: [0, 1, 2, 3], frameDuration: 0.2 });
const walk = new Animation("walk", {
  frameIndices: [8, 9, 10, 11], frameDuration: 0.15,
  events: [{ frame: 1, name: "footstep" }, { frame: 3, name: "footstep" }],
});
const attack = new Animation("attack", {
  frameIndices: [16, 17, 18, 19], frameDuration: 0.1, loops: false,
  events: [{ frame: 2, name: "hitFrame" }],
});

// --- Рендер-заглушка: пишет, что и когда нарисовано ---
let frameCount = 0;
const logger = {
  draw(char) {
    const snap = char.snapshot();
    const parts = snap.layers.map(l =>
      `${l.id}:кадр${l.rect.sx / l.sheet.frameW} α=${l.alpha.toFixed(2)}${snap.tint ? " [тинт]" : ""}`);
    if (frameCount % 4 === 0) console.log(`t=${frameCount * 0.05}s  ${parts.join(" | ")}`);
  },
};

// --- Сборка персонажа с двумя слоями ---
const hero = new CharacterView({ x: 100, y: 200 });
const ctrlDefaults = { defaultState: "idle" };
hero.addLayer("body", bodySheet, { idle, walk, attack }, ctrlDefaults);
hero.addLayer("weapon", bodySheet, { idle, walk, attack }, { offsetX: 0, offsetY: 0, zIndex: 1 });

const fx = new EffectSystem();
hero.onLayerEvent = (layer, ev) => {
  if (ev.name === "hitFrame") {
    console.log(">>> СОБЫТИЕ: hitFrame — сюда цепляем урон/звук/эффект");
    fx.flash(hero);       // вспышка белым
    fx.shake(hero, { amp: 2, dur: 0.15 });
  }
  if (ev.name === "footstep") console.log(">>> событие: footstep (звук шага)");
};

// --- Симуляция 2 секунд: idle -> attack (с возвратом) -> walk ---
const dt = 0.05;
for (let i = 0; i < 40; i++) {
  if (i === 10) hero.playOnce("attack", { backTo: "idle" });   // удар по команде
  if (i === 25) hero.play("walk");                             // побежали
  hero.update(dt);
  fx.update(dt);
  logger.draw(hero);
  frameCount++;
}
