// engine/core.js
"use strict";

/** Описание листа спрайтов: сетка кадров на картинке. */
class SpriteSheet {
  constructor({ name, imagePath, cols, rows, frameW, frameH }) {
    this.name = name;
    this.imagePath = imagePath;   // реальная картинка подгружается рендером
    this.cols = cols;
    this.rows = rows;
    this.frameW = frameW;
    this.frameH = frameH;
  }
  /** Индекс кадра -> координаты на листе. */
  frameRect(frameIndex) {
    return {
      sx: (frameIndex % this.cols) * this.frameW,
      sy: Math.floor(frameIndex / this.cols) * this.frameH,
      w: this.frameW,
      h: this.frameH,
    };
  }
}

/** Кадр анимации: индекс на листе + опциональные оффсеты (для прыжков/замахов). */
class Frame {
  constructor(index, { dx = 0, dy = 0 } = {}) {
    this.index = index;
    this.dx = dx; // смещение отрисовки в пикселях
    this.dy = dy;
  }
}

/** Анимация: последовательность кадров, длительность и события. */
class Animation {
  /**
   * @param name  "attack", "walk", "hit" ...
   * @param opts.frameIndices  [0,1,2,3] — номера кадров на листе (можно с повторами: [1,2,2,3])
   * @param opts.frameDuration сек на кадр
   * @param opts.loops  зацикливать ли
   * @param opts.events [{ frame: 2, name: "hitFrame" }] — событие срабатывает, когда кадр N впервые показан
   */
   constructor(name, { frameIndices, frameDuration, loops = true, events = [], directional = false, framesPerDir = 1 }) {
    this.name = name;
    this.frames = frameIndices.map(i => (i instanceof Frame ? i : new Frame(i)));
    this.frameDuration = frameDuration;
    this.loops = loops;
    this.events = events;
    this.directional = directional;   // анимация размножена на 8 направлений?
    this.framesPerDir = framesPerDir; // кадров в одной строке-направлении
  }

  get duration() {
    return this.frames.length * this.frameDuration;
  }
}

module.exports = { SpriteSheet, Frame, Animation };
