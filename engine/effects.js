// engine/effects.js
"use strict";

/** Простые параметры эффекта. p — прогресс 0..1, каждый кадр вызывается self(p, ctx). */
class Effect {
  constructor({ id, duration, onTick = null, onEnd = null }) {
    this.id = id;
    this.duration = duration;
    this.time = 0;
    this.onTick = onTick;
    this.onEnd = onEnd;
    this.dead = false;
  }
  update(dt) {
    if (this.dead) return;
    this.time += dt;
    const p = Math.min(this.time / this.duration, 1);
    if (this.onTick) this.onTick(p, this);
    if (p >= 1) {
      this.dead = true;
      if (this.onEnd) this.onEnd(this);
    }
  }
}

class EffectSystem {
  constructor() { this.effects = []; }

  spawn(effect) { this.effects.push(effect); return effect; }

  update(dt) {
    for (const e of this.effects) e.update(dt);
    this.effects = this.effects.filter(e => !e.dead);
  }

  /** Вспышка тинта (получили удар — подсветили белым и растворили). */
  flash(character, { color = { r: 255, g: 255, b: 255 }, max = 0.7, dur = 0.25 } = {}) {
    this.spawn(new Effect({
      id: "flash",
      duration: dur,
      onTick: (p) => {
        const a = max * (1 - p);
        character.tint = { ...color, a };
      },
      onEnd: () => { character.tint = null; },
    }));
  }

  /** Тряска экрана/персонажа при ударе. */
  shake(target, { amp = 3, dur = 0.3 } = {}) {
    const baseX = target.x, baseY = target.y;
    this.spawn(new Effect({
      id: "shake",
      duration: dur,
      onTick: (p, e) => {
        const decay = 1 - p;
        target.x = baseX + Math.sin(e.time * 60) * amp * decay;
        target.y = baseY + Math.cos(e.time * 47) * amp * decay;
      },
      onEnd: () => { target.x = baseX; target.y = baseY; },
    }));
  }

  /** Одноразовый визуал (искры, кровь): слепок персонажа-эффекта. */
  burst(characterView, { dur = 0.5, fade = true } = {}) {
    this.spawn(new Effect({
      id: "burst",
      duration: dur,
      onTick: (p) => {
        if (fade) for (const l of characterView.layers) l.ctrl.alpha = 1 - p;
      },
      onEnd: () => characterView.layers.forEach(l => l.ctrl.alpha = 0),
    }));
    return characterView;
  }
}

module.exports = { Effect, EffectSystem };
