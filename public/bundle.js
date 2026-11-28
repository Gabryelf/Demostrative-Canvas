"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __commonJS = (cb, mod) => function __require2() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // engine/core.js
  var require_core = __commonJS({
    "engine/core.js"(exports, module) {
      "use strict";
      var SpriteSheet = class {
        constructor({ name, imagePath, cols, rows, frameW, frameH }) {
          this.name = name;
          this.imagePath = imagePath;
          this.cols = cols;
          this.rows = rows;
          this.frameW = frameW;
          this.frameH = frameH;
        }
        /** Индекс кадра -> координаты на листе. */
        frameRect(frameIndex) {
          return {
            sx: frameIndex % this.cols * this.frameW,
            sy: Math.floor(frameIndex / this.cols) * this.frameH,
            w: this.frameW,
            h: this.frameH
          };
        }
      };
      var Frame = class {
        constructor(index, { dx = 0, dy = 0 } = {}) {
          this.index = index;
          this.dx = dx;
          this.dy = dy;
        }
      };
      var Animation = class {
        constructor(name, {
          frameIndices = [],
          frameDuration = 0.2,
          loops = true,
          events = [],
          directional = false,
          framesPerDir = 1,
          sheet = null,
          rowMap = null
        } = {}) {
          this.name = name;
          this.frames = frameIndices.map((i) => i instanceof Frame ? i : new Frame(i));
          this.frameDuration = frameDuration;
          this.loops = loops;
          this.events = events;
          this.directional = directional;
          this.framesPerDir = framesPerDir;
          this.sheet = sheet;
          this.rowMap = rowMap;
        }
        get duration() {
          return this.frames.length * this.frameDuration;
        }
      };
      module.exports = { SpriteSheet, Frame, Animation };
    }
  });

  // engine/controller.js
  var require_controller = __commonJS({
    "engine/controller.js"(exports, module) {
      "use strict";
      var AnimationController = class {
        constructor(animations, { defaultState = "idle", onEvent = null } = {}) {
          this.animations = animations;
          this.defaultState = defaultState;
          this.onEvent = onEvent;
          this.state = defaultState;
          this.time = 0;
          this.speed = 1;
          this.alpha = 1;
          this.facing = 0;
          this.firedEvents = /* @__PURE__ */ new Set();
          this.queued = null;
          this.onEnd = null;
          this._transition = { type: "none" };
        }
        get anim() {
          return this.animations[this.state];
        }
        get done() {
          return !this.anim.loops && this.time >= this.anim.duration;
        }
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
          if (queue) {
            this.queued = { name, speed };
            return;
          }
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
          this.facing = (dir % 8 + 8) % 8;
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
      };
      module.exports = { AnimationController };
    }
  });

  // engine/character.js
  var require_character = __commonJS({
    "engine/character.js"(exports, module) {
      "use strict";
      var { AnimationController } = require_controller();
      var Layer = class {
        constructor(id, sheet, animations, { offsetX = 0, offsetY = 0, zIndex = 0, emitsEvents = false } = {}) {
          this.id = id;
          this.sheet = sheet;
          this.animations = animations;
          this.offsetX = offsetX;
          this.offsetY = offsetY;
          this.zIndex = zIndex;
          this.owner = null;
          this.ctrl = new AnimationController(animations, {
            defaultState: Object.keys(animations)[0],
            // события шлёт только слой-«источник», остальные — молчат
            onEvent: emitsEvents ? (ev, ctrl) => this.owner && this.owner._onLayerEvent(this, ev) : null
          });
        }
      };
      var CharacterView = class {
        constructor({ x = 0, y = 0, scaleX = 1, scaleY = 1, facing = 0, tint = null } = {}) {
          this.x = x;
          this.y = y;
          this.scaleX = scaleX;
          this.scaleY = scaleY;
          this.facing = facing;
          this.tint = tint;
          this.layers = [];
          this.onLayerEvent = null;
        }
        addLayer(id, sheet, animations, opts = {}) {
          if (opts.emitsEvents === void 0) opts.emitsEvents = this.layers.length === 0;
          const layer = new Layer(id, sheet, animations, opts);
          layer.owner = this;
          this.layers.push(layer);
          this.layers.sort((a, b) => a.zIndex - b.zIndex);
          return layer;
        }
        removeLayer(id) {
          this.layers = this.layers.filter((l) => l.id !== id);
        }
        play(name, opts = {}) {
          for (const l of this.layers) l.ctrl.play(name, opts);
        }
        playOnce(name, opts = {}) {
          for (const l of this.layers) l.ctrl.playOnce(name, opts);
        }
        /** Все слои поворачиваются заодно. dir: 0..7 */
        setFacing(dir) {
          this.facing = (dir % 8 + 8) % 8;
          for (const l of this.layers) l.ctrl.setFacing(this.facing);
        }
        update(dt) {
          for (const l of this.layers) l.ctrl.update(dt);
        }
        _onLayerEvent(layer, ev) {
          if (this.onLayerEvent) this.onLayerEvent(layer, ev);
        }
        snapshot() {
          return {
            x: this.x,
            y: this.y,
            scaleX: this.scaleX,
            scaleY: this.scaleY,
            tint: this.tint,
            layers: this.layers.filter((l) => l.ctrl.alpha > 0).map((l) => {
              const f = l.ctrl.frame;
              const sheet = l.ctrl.anim.sheet || l.sheet;
              const r = sheet.frameRect(f.index);
              return { id: l.id, sheet, rect: r, dx: l.offsetX + f.dx, dy: l.offsetY + f.dy, alpha: l.ctrl.alpha };
            })
          };
        }
      };
      module.exports = { CharacterView, Layer };
    }
  });

  // engine/effects.js
  var require_effects = __commonJS({
    "engine/effects.js"(exports, module) {
      "use strict";
      var Effect = class {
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
      };
      var EffectSystem = class {
        constructor() {
          this.effects = [];
          this.particles = new ParticleSystem();
        }
        spawn(effect) {
          this.effects.push(effect);
          return effect;
        }
        update(dt) {
          for (const e of this.effects) e.update(dt);
          this.effects = this.effects.filter((e) => !e.dead);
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
            onEnd: () => {
              character.tint = null;
            }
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
            onEnd: () => {
              target.x = baseX;
              target.y = baseY;
            }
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
            onEnd: () => characterView.layers.forEach((l) => l.ctrl.alpha = 0)
          }));
          return characterView;
        }
        /** Выброс частиц в точке (кровь, искры). dir — направление удара в радианах. */
        spark(x, y, opts = {}) {
          this.particles.burst(x, y, opts);
        }
      };
      var ParticleSystem = class {
        constructor() {
          this.parts = [];
        }
        burst(x, y, {
          count = 14,
          speed = 110,
          life = 0.45,
          colors = ["#ffffff"],
          size = 3,
          gravity = 220,
          spread = Math.PI * 2,
          dir = 0
        } = {}) {
          for (let i = 0; i < count; i++) {
            const a = dir + (Math.random() - 0.5) * spread;
            const v = speed * (0.5 + Math.random() * 0.7);
            this.parts.push({
              x,
              y,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v,
              life: life * (0.7 + Math.random() * 0.6),
              t: 0,
              color: colors[Math.random() * colors.length | 0],
              size: size * (0.6 + Math.random() * 0.8),
              gravity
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
          this.parts = this.parts.filter((p) => p.t < p.life);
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
      };
      module.exports = { Effect, EffectSystem, ParticleSystem };
    }
  });

  // engine/renderer.js
  var require_renderer = __commonJS({
    "engine/renderer.js"(exports, module) {
      "use strict";
      var Camera = class {
        constructor({ x = 0, y = 0, zoom = 1 } = {}) {
          this.x = x;
          this.y = y;
          this.zoom = zoom;
        }
        /** Плавное следование за целью (экспоненциальное сглаживание — без дёрганий). */
        follow(target, dt, stiffness = 8) {
          const k = 1 - Math.exp(-stiffness * dt);
          this.x += (target.x - this.x) * k;
          this.y += (target.y - this.y) * k;
        }
      };
      var CanvasRenderer = class {
        /**
         * @param canvas  холст (node-canvas или <canvas> — интерфейс одинаковый)
         * @param images  реестр картинок: { имя листа: canvas/Image }
         * @param background  цвет фона сцены
         */
        constructor({ canvas, images, background = "#101010" } = {}) {
          this.canvas = canvas;
          this.ctx = canvas.getContext("2d");
          this.images = images;
          this.background = background;
          this.camera = new Camera();
          this._tintCanvas = null;
        }
        /** Кадр отрисовки: фон -> подложка -> сущности -> частицы/оверлеи. */
        render(scene) {
          const { ctx, canvas } = this;
          ctx.save();
          ctx.fillStyle = this.background;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const cam = this.camera;
          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.scale(cam.zoom, cam.zoom);
          ctx.translate(-cam.x, -cam.y);
          if (scene.renderUnderlay) scene.renderUnderlay(ctx);
          for (const e of scene.entitiesSorted()) this.drawSnapshot(e.snapshot());
          if (scene.renderOverlay) scene.renderOverlay(ctx);
          ctx.restore();
        }
        /** Рисует снимок сущности: слои по zIndex, с масштабом и тинтом. */
        drawSnapshot(snap) {
          const { ctx } = this;
          ctx.save();
          ctx.translate(snap.x, snap.y);
          ctx.scale(snap.scaleX, snap.scaleY);
          for (const l of snap.layers) {
            if (l.alpha <= 0) continue;
            const { sx, sy, w, h } = l.rect;
            const img = this.images[l.sheet.name];
            if (!img) continue;
            ctx.globalAlpha = l.alpha;
            if (snap.tint) {
              this._drawTinted(img, sx, sy, w, h, snap.tint, l.dx, l.dy);
            } else {
              ctx.drawImage(img, sx, sy, w, h, l.dx, l.dy, w, h);
            }
          }
          ctx.restore();
          ctx.globalAlpha = 1;
        }
        /** Кадр + цветная заливка поверх непрозрачных пикселей (контур сохраняется). */
        _drawTinted(img, sx, sy, w, h, tint, dx, dy) {
          if (!this._tintCanvas || this._tintCanvas.width !== w || this._tintCanvas.height !== h) {
            this._tintCanvas = createCanvasCompat(w, h);
          }
          const t = this._tintCanvas.getContext("2d");
          t.clearRect(0, 0, w, h);
          t.globalCompositeOperation = "source-over";
          t.drawImage(img, sx, sy, w, h, 0, 0, w, h);
          t.globalCompositeOperation = "source-atop";
          t.fillStyle = `rgba(${tint.r},${tint.g},${tint.b},${tint.a})`;
          t.fillRect(0, 0, w, h);
          t.globalCompositeOperation = "source-over";
          this.ctx.drawImage(this._tintCanvas, 0, 0, w, h, dx, dy, w, h);
        }
      };
      function createCanvasCompat(w, h) {
        try {
          const { createCanvas } = __require("canvas");
          return createCanvas(w, h);
        } catch {
          const el = document.createElement("canvas");
          el.width = w;
          el.height = h;
          return el;
        }
      }
      module.exports = { CanvasRenderer, Camera };
    }
  });

  // engine/scene.js
  var require_scene = __commonJS({
    "engine/scene.js"(exports, module) {
      "use strict";
      var Scene = class {
        constructor() {
          this.entities = [];
          this.renderUnderlay = null;
          this.renderOverlay = null;
        }
        add(entity) {
          this.entities.push(entity);
          return entity;
        }
        remove(entity) {
          const i = this.entities.indexOf(entity);
          if (i !== -1) this.entities.splice(i, 1);
        }
        update(dt) {
          for (const e of this.entities) if (e.update) e.update(dt);
        }
        /**
         * Сортировка по глубине: кто «ниже» по миру (больше y) — рисуется позже,
         * значит ближе к зрителю. sortY нужен, если хотим точку опоры не в top-left.
         */
        entitiesSorted() {
          return [...this.entities].sort(
            (a, b) => (a.sortY ?? a.y) - (b.sortY ?? b.y)
          );
        }
      };
      module.exports = { Scene };
    }
  });

  // engine/index.js
  var require_engine = __commonJS({
    "engine/index.js"(exports, module) {
      "use strict";
      module.exports = {
        SpriteSheet: require_core().SpriteSheet,
        Animation: require_core().Animation,
        Frame: require_core().Frame,
        AnimationController: require_controller().AnimationController,
        CharacterView: require_character().CharacterView,
        EffectSystem: require_effects().EffectSystem,
        ParticleSystem: require_effects().ParticleSystem,
        CanvasRenderer: require_renderer().CanvasRenderer,
        Camera: require_renderer().Camera,
        Scene: require_scene().Scene
      };
    }
  });

  // web/main.js
  var require_main = __commonJS({
    "web/main.js"() {
      var {
        SpriteSheet,
        Animation,
        CharacterView,
        EffectSystem,
        CanvasRenderer,
        Scene
      } = require_engine();
      var IDLE_COLS = 4;
      var WALK_COLS = 8;
      var DIR_NAMES = ["\u0412", "\u042E\u0412", "\u042E", "\u042E\u0417", "\u0417", "\u0421\u0417", "\u0421", "\u0421\u0412"];
      var ROW_MAP = [4, 5, 6, 7, 0, 1, 2, 3];
      var SCALE = 1.5;
      function removeWhiteBackground(ctx, w, h) {
        const d = ctx.getImageData(0, 0, w, h), p = d.data;
        const seen = new Uint8Array(w * h), stack = [];
        const push = (x, y) => {
          const id = y * w + x;
          if (!seen[id]) {
            seen[id] = 1;
            stack.push(id);
          }
        };
        for (let x = 0; x < w; x++) {
          push(x, 0);
          push(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          push(0, y);
          push(w - 1, y);
        }
        while (stack.length) {
          const id = stack.pop(), i = id * 4;
          if (!(p[i] > 235 && p[i + 1] > 235 && p[i + 2] > 235)) continue;
          p[i + 3] = 0;
          const x = id % w, y = id / w | 0;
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
            c.width = img.width;
            c.height = img.height;
            const ctx = c.getContext("2d");
            ctx.drawImage(img, 0, 0);
            removeWhiteBackground(ctx, c.width, c.height);
            res(c);
          };
          img.onerror = () => rej(new Error("\u041D\u0435 \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u043B\u0441\u044F: " + url));
          img.src = url;
        });
      }
      Promise.all([loadAtlas("assets/idle.png"), loadAtlas("assets/walk.png")]).then(([idleImg, walkImg]) => start(idleImg, walkImg)).catch((err) => {
        document.getElementById("panel").textContent = "\u041E\u0428\u0418\u0411\u041A\u0410: " + err.message;
      });
      function start(idleImg, walkImg) {
        const idleFW = Math.round(idleImg.width / IDLE_COLS), idleFH = Math.round(idleImg.height / 8);
        const walkFW = Math.round(walkImg.width / WALK_COLS), walkFH = Math.round(walkImg.height / 8);
        const images = { idle: idleImg, walk: walkImg };
        const sheets = {
          idle: new SpriteSheet({
            name: "idle",
            imagePath: "assets/idle.png",
            cols: IDLE_COLS,
            rows: 8,
            frameW: idleFW,
            frameH: idleFH
          }),
          walk: new SpriteSheet({
            name: "walk",
            imagePath: "assets/walk.png",
            cols: WALK_COLS,
            rows: 8,
            frameW: walkFW,
            frameH: walkFH
          })
        };
        const anims = {
          idle: new Animation("idle", {
            frameIndices: [0, 1, 2, 3],
            frameDuration: 0.25,
            directional: true,
            framesPerDir: IDLE_COLS,
            sheet: sheets.idle,
            rowMap: ROW_MAP
          }),
          walk: new Animation("walk", {
            frameIndices: [0, 1, 2, 3, 4, 5, 6, 7],
            frameDuration: 0.09,
            directional: true,
            framesPerDir: WALK_COLS,
            sheet: sheets.walk,
            rowMap: ROW_MAP,
            events: [{ frame: 2, name: "footstep" }, { frame: 6, name: "footstep" }]
          })
        };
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
        const keys = /* @__PURE__ */ new Set();
        addEventListener("keydown", (e) => keys.add(e.code));
        addEventListener("keyup", (e) => keys.delete(e.code));
        const panel = document.getElementById("panel");
        let last = performance.now(), fps = 60;
        const SPEED = 110;
        function loop(now) {
          const dt = Math.min((now - last) / 1e3, 0.05);
          last = now;
          fps += (1 / dt - fps) * 0.05;
          if (keys.has("KeyR")) {
            hero.setFacing((hero.facing + 1) % 8);
            keys.delete("KeyR");
          }
          let vx = 0, vy = 0;
          if (keys.has("KeyW") || keys.has("ArrowUp")) vy -= 1;
          if (keys.has("KeyS") || keys.has("ArrowDown")) vy += 1;
          if (keys.has("KeyA") || keys.has("ArrowLeft")) vx -= 1;
          if (keys.has("KeyD") || keys.has("ArrowRight")) vx += 1;
          const len = Math.hypot(vx, vy);
          if (len) {
            vx /= len;
            vy /= len;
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
          const ctx = renderer.ctx;
          ctx.save();
          ctx.strokeStyle = "#00ff88";
          ctx.lineWidth = 2;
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
          panel.innerHTML = `\u0410\u0442\u043B\u0430\u0441 idle: \u0444\u0430\u0439\u043B ${idleImg.width}x${idleImg.height}, \u043A\u0430\u0434\u0440 ${idleFW}x${idleFH}
\u0410\u0442\u043B\u0430\u0441 walk: \u0444\u0430\u0439\u043B ${walkImg.width}x${walkImg.height}, \u043A\u0430\u0434\u0440 ${walkFW}x${walkFH}

\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435: <b>${c.state}</b>
\u041D\u0430\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435: <b>${DIR_NAMES[hero.facing]}</b> (facing=${hero.facing}, \u0441\u0442\u0440\u043E\u043A\u0430=${row})
\u041A\u0430\u0434\u0440: <b>${c.frame.index}</b>
\u041F\u043E\u0437\u0438\u0446\u0438\u044F \u0433\u0435\u0440\u043E\u044F: ${hero.x.toFixed(0)}, ${hero.y.toFixed(0)}
FPS: ${fps.toFixed(0)}

WASD \u2014 \u0445\u043E\u0434\u044C\u0431\u0430, R \u2014 \u043A\u0430\u043B\u0438\u0431\u0440\u043E\u0432\u043A\u0430`;
          requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
      }
    }
  });
  require_main();
})();
