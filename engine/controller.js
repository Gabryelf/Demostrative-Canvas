// engine/controller.js
"use strict";

class AnimationController {
  constructor(animations, { defaultState = "idle", onEvent = null } = {}) {
    this.animations = animations;
    this.defaultState = defaultState;
    this.onEvent = onEvent;

    this.state = defaultState;
    this.time = 0;          // время внутри текущей анимации
    this.speed = 1;         // множитель скорости
    this.alpha = 1;         // прозрачность (переходы)
    this.facing = 0;        // 0..7
    this.firedEvents = new Set();
    this.queued = null;
    this.onEnd = null;
    this._transition = { type: "none" };
  }

  get anim() { return this.animations[this.state]; }
  get done() { return !this.anim.loops && this.time >= this.anim.duration; }

  /** Расчётный кадр с учётом направления и карты строк. */
  get frame() {
    const a = this.anim;
    let i = Math.floor(this.time / a.frameDuration);
    i = Math.max(0, Math.min(i, a.frames.length - 1));
    const f = a.frames[i];
    if (!a.directional) return { index: f.index, dx: f.dx, dy: f.dy };
    const row = a.rowMap ? a.rowMap[this.facing] : this.facing;
    return { index: row * a.framesPerDir + f.index, dx: f.dx, dy: f.dy };
  }

  /**
   * Запустить состояние.
   * mode: "cut" — мгновенно, "fade" — с плавным проявлением.
   */
  play(name, { speed = 1, mode = "cut", fadeDur = 0.15, queue = false } = {}) {
    if (queue) { this.queued = { name, speed }; return; }
    if (this.state === name && this.anim.loops) return;

    this.state = name;
    this.time = 0;
    this.speed = speed;
    this.firedEvents.clear();
    this.onEnd = null;
    this.queued = null;
    this._transition = mode === "fade" ? { type: "fade", t: 0, dur: fadeDur } : { type: "none" };
  }

  /** Одноразовая анимация с возвратом к базовой. */
  playOnce(name, { speed = 1, backTo = this.defaultState } = {}) {
    this.play(name, { speed });
    this.onEnd = () => this.play(backTo);
  }

  setFacing(dir) {
    this.facing = ((dir % 8) + 8) % 8;
  }

  update(dt) {
    if (this.done && !this.queued) return;

    const tr = this._transition;
    if (tr.type === "fade") {
      tr.t = Math.min(tr.t + dt, tr.dur);
      this.alpha = tr.t / tr.dur;
    }

    const prevTime = this.time;
    this.time += dt * this.speed;

    this._fireEvents(prevTime, this.time);

    if (this.time >= this.anim.duration) {
      if (this.anim.loops) {
        this.time %= this.anim.duration;
        this.firedEvents.clear();
        this._fireEvents(0, this.time);
      } else {
        this.time = this.anim.duration;
        if (this.queued) {
          const q = this.queued;
          this.queued = null;
          this.play(q.name, { speed: q.speed });
        } else if (this.onEnd) {
          const cb = this.onEnd;
          this.onEnd = null;
          cb();
        }
      }
    }
  }

  _fireEvents(from, to) {
    if (!this.onEvent) return;
    const a = this.anim;
    for (const ev of a.events) {
      const tEv = ev.frame * a.frameDuration;
      if (tEv >= from && tEv < to && !this.firedEvents.has(ev.name)) {
        this.firedEvents.add(ev.name);
        this.onEvent(ev, this);
      }
    }
  }
}

module.exports = { AnimationController };
