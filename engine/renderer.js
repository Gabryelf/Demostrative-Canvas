// engine/renderer.js
"use strict";

class Camera {
  constructor({ x = 0, y = 0, zoom = 1 } = {}) {
    this.x = x; this.y = y; this.zoom = zoom;
  }
  /** Плавное следование за целью (экспоненциальное сглаживание — без дёрганий). */
  follow(target, dt, stiffness = 8) {
    const k = 1 - Math.exp(-stiffness * dt);
    this.x += (target.x - this.x) * k;
    this.y += (target.y - this.y) * k;
  }
}

class CanvasRenderer {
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
    this._tintCanvas = null; // буфер для тинта, создаётся лениво
  }

  /** Кадр отрисовки: фон -> подложка -> сущности -> частицы/оверлеи. */
  render(scene) {
    const { ctx, canvas } = this;
    ctx.save();
    ctx.fillStyle = this.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // мировая трансформация: центр экрана = позиция камеры
    const cam = this.camera;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    if (scene.renderUnderlay) scene.renderUnderlay(ctx); // пол, тайлы
    for (const e of scene.entitiesSorted()) this.drawSnapshot(e.snapshot());
    if (scene.renderOverlay) scene.renderOverlay(ctx);   // частицы, эффекты поверх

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
}

/** node-canvas и браузер создают холсты по-разному — обходим оба случая. */
function createCanvasCompat(w, h) {
  try {
    const { createCanvas } = require("canvas");
    return createCanvas(w, h);
  } catch {
    const el = document.createElement("canvas");
    el.width = w; el.height = h;
    return el;
  }
}

module.exports = { CanvasRenderer, Camera };
