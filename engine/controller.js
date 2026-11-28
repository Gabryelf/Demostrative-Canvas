// engine/controller.js
"use strict";

class AnimationController {
  /**
   * @param animations  { имя: Animation }
   * @param defaultState что играть по умолчанию
   * @param onEvent (name, controller) — событие кадра (шаг, удар, звук)
   */
   constructor(animations, { defaultState = "idle", onEvent = null } = {}) {
    this.animations = animations;
    this.defaultState = defaultState;
    this.onEvent = onEvent;

    this.state = defaultState;
    this.time = 0;          // время внутри текущей анимации
    this.speed = 1;         // множитель скорости
    this.alpha = 1;         // прозрачность (для появления/смерти)
    this.firedEvents = new Set(); // события, сработавшие в текущем цикле
    this.queued = null;     // анимация, которую играем после текущей
    this.onEnd = null;      // колбэк конца одноразовой анимации
    this._transition = { type: "none" }; // {"none"|"cut"|"fade", t, dur}

    this.facing = 0;
  }

  get anim() { return this.animations[this.state]; }
  get done() { return !this.anim.loops && this.time >= this.anim.duration; }

  setFacing(dir) {
    this.facing = ((dir % 8) + 8) % 8;
  }

  /** Расчётный кадр с учётом направления. */
  get frame() {
    const a = this.anim;
    let i = Math.floor(this.time / a.frameDuration);
    i = Math.min(i, a.frames.length - 1);
    const f = a.frames[i];
    const index = a.directional
      ? this.facing * a.framesPerDir + f.index
      : f.index;
    return { index, dx: f.dx, dy: f.dy };
  }

  /**
   * Запустить состояние.
   * mode: "cut" — мгновенно, "fade" — ввести с плавной прозрачностью (dur сек)
   */
  play(name, { speed = 1, mode = "cut", fadeDur = 0.15, queue = false } = {}) {
    if (queue) { this.queued = { name, speed }; return; }
    if (this.state === name && this.anim.loops) return; // не дёргаем idle зря

    this.state = name;
    this.time = 0;
    this.speed = speed;
    this.firedEvents.clear();
    this.onEnd = null;
    this.queued = null;
    this._transition = mode === "fade" ? { type: "fade", t: 0, dur: fadeDur } : { type: "none" };
  }

  /** Одноразовая анимация с возвратом: attack -> back к idle (или что скажете). */
  playOnce(name, { speed = 1, backTo = this.defaultState } = {}) {
    this.play(name, { speed });
    this.onEnd = () => this.play(backTo);
  }

  update(dt) {
    if (this.done && !this.queued) return; // замерли на последнем кадре

    // затухание/проявление перехода
    const tr = this._transition;
    if (tr.type === "fade") {
      tr.t = Math.min(tr.t + dt, tr.dur);
      this.alpha = tr.t / tr.dur;
    }

    const prevTime = this.time;
    this.time += dt * this.speed;

    // события: от prevTime до this.time
    this._fireEvents(prevTime, this.time);

    // конец анимации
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
