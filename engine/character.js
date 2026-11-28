// engine/character.js
"use strict";
const { AnimationController } = require("./controller");

class Layer {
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
      onEvent: emitsEvents
        ? (ev, ctrl) => this.owner && this.owner._onLayerEvent(this, ev)
        : null,
    });
  }
}

class CharacterView {
  constructor({ x = 0, y = 0, scaleX = 1, scaleY = 1, facing = 0, tint = null } = {}) {
    this.x = x; this.y = y;
    this.scaleX = scaleX; this.scaleY = scaleY;
    this.facing = facing;
    this.tint = tint;
    this.layers = [];
    this.onLayerEvent = null;
  }

  addLayer(id, sheet, animations, opts = {}) {
    // по умолчанию первый добавленный слой — источник событий
    if (opts.emitsEvents === undefined) opts.emitsEvents = this.layers.length === 0;
    const layer = new Layer(id, sheet, animations, opts);
    layer.owner = this;
    this.layers.push(layer);
    this.layers.sort((a, b) => a.zIndex - b.zIndex);
    return layer;
  }

  removeLayer(id) {
    this.layers = this.layers.filter(l => l.id !== id);
  }

  play(name, opts = {}) {
    for (const l of this.layers) l.ctrl.play(name, opts);
  }

  playOnce(name, opts = {}) {
    for (const l of this.layers) l.ctrl.playOnce(name, opts);
  }

  /** Все слои поворачиваются заодно. dir: 0..7 */
  setFacing(dir) {
    this.facing = ((dir % 8) + 8) % 8;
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
