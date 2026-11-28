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
  constructor() {
    this.effects = [];
    this.particles = new ParticleSystem()
  }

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

  /** Выброс частиц в точке (кровь, искры). dir — направление удара в радианах. */
  spark(x, y, opts = {}) {
    this.particles.burst(x, y, opts);
  }


}

class ParticleSystem {
  constructor() { this.parts = []; }

  burst(x, y, { count = 14, speed = 110, life = 0.45, colors = ["#ffffff"],
    size = 3, gravity = 220, spread = Math.PI * 2, dir = 0 } = {}) {
    for (let i = 0; i < count; i++) {
      // веся частиц вокруг dir или во все стороны
      const a = dir + (Math.random() - 0.5) * spread;
      const v = speed * (0.5 + Math.random() * 0.7);
      this.parts.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.7 + Math.random() * 0.6), t: 0,
        color: colors[(Math.random() * colors.length) | 0],
        size: size * (0.6 + Math.random() * 0.8),
        gravity,
      });
    }
  }

  update(dt) {
    for (const p of this.parts) {
      p.t += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts = this.parts.filter(p => p.t < p.life);
  }

  draw(ctx) {
    for (const p of this.parts) {
      const k = 1 - p.t / p.life;
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}


module.exports = { Effect, EffectSystem, ParticleSystem };
