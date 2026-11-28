// engine/scene.js
"use strict";

class Scene {
  constructor() {
    this.entities = [];
    this.renderUnderlay = null; // (ctx) => рисуем пол/тайлы
    this.renderOverlay  = null; // (ctx) => рисуем частицы поверх
  }

  add(entity) { this.entities.push(entity); return entity; }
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
}

module.exports = { Scene };
