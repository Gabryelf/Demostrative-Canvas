// engine/character.js
"use strict";
const { AnimationController } = require("./controller");

/**
 * Слой персонажа: свой лист спрайтов, но общий тайминг с остальными.
 * sheet — SpriteSheet, animations — { имя: Animation } этого слоя.
 */
class Layer {
  constructor(id, sheet, animations, { offsetX = 0, offsetY = 0, zIndex = 0 } = {}) {
    this.id = id;
    this.sheet = sheet;
    this.animations = animations;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
    this.zIndex = zIndex;
    this.ctrl = new AnimationController(animations, {
      defaultState: Object.keys(animations)[0],
      onEvent: (ev, ctrl) => this.owner && this.owner.onEvent && this.owner.onEvent(this, ev),
    });
  }
}

class CharacterView {
  constructor({ x = 0, y = 0, scaleX = 1, scaleY = 1, facing = 0, tint = null }) {
    this.x = x; this.y = y;
    this.scaleX = scaleX; this.scaleY = scaleY;
    this.facing = facing;   // 0..7, как в D2 — 8 направлений
    this.tint = tint;       // {r,g,b} для подсветки (попадание, аура)
    this.layers = [];
    this.onLayerEvent = null;
  }

  addLayer(id, sheet, animations, opts = {}) {
    const layer = new Layer(id, sheet, animations, opts);
    layer.owner = this;
    this.layers.push(layer);
    this.layers.sort((a, b) => a.zIndex - b.zIndex);
    return layer;
  }

  removeLayer(id) {
    this.layers = this.layers.filter(l => l.id !== id);
  }

  /** Все слои играют одно состояние. */
  play(name, opts = {}) {
    for (const l of this.layers) l.ctrl.play(name, opts);
  }

  playOnce(name, opts = {}) {
    for (const l of this.layers) l.ctrl.playOnce(name, opts);
  }

  update(dt) {
    for (const l of this.layers) l.ctrl.update(dt);
  }

  onEvent(layer, ev) {
    if (this.onLayerEvent) this.onLayerEvent(layer, ev);
  }

  /** Снимок состояния для рендера: что рисовать и в каком порядке. */
  snapshot() {
    return {
      x: this.x, y: this.y,
      scaleX: this.scaleX, scaleY: this.scaleY,
      tint: this.tint,
      layers: this.layers
        .filter(l => l.ctrl.alpha > 0)
        .map(l => {
          const f = l.ctrl.frame;
          const r = l.sheet.frameRect(f.index);
          return {
            id: l.id,
            sheet: l.sheet,
            rect: r,
            dx: l.offsetX + f.dx,
            dy: l.offsetY + f.dy,
            alpha: l.ctrl.alpha,
          };
        }),
    };
  }
}

module.exports = { CharacterView, Layer };
