// test/util.js — общие помощники для тестов
"use strict";
const fs = require("fs");
const path = require("path");
const { createCanvas } = require("canvas");
const { SpriteSheet } = require("../engine");

const SIZE = 64; // размер одного кадра в пикселях

// --- Генерация плейсхолдер-листа: строка = направление, столбец = кадр ---
function makeSheetImage(name, framesPerDir, dirs, hue) {
  const canvas = createCanvas(framesPerDir * SIZE, dirs * SIZE);
  const ctx = canvas.getContext("2d");
  for (let d = 0; d < dirs; d++) {
    for (let f = 0; f < framesPerDir; f++) {
      const x = f * SIZE, y = d * SIZE;
      ctx.fillStyle = `hsl(${(hue + d * 30) % 360}, 55%, ${42 + f * 5}%)`;
      ctx.fillRect(x + 1, y + 1, SIZE - 2, SIZE - 2);
      ctx.fillStyle = "#fff";
      ctx.font = "12px monospace";
      ctx.fillText(`D${d}`, x + 4, y + 18);
      ctx.fillText(`F${f}`, x + 4, y + 34);
      // «нос» — чёрная точка, показывающая, куда смотрит персонаж
      const cx = x + SIZE / 2, cy = y + SIZE / 2;
      const ang = (d / 8) * Math.PI * 2;
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 18, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const file = path.join(__dirname, `${name}.png`);
  fs.writeFileSync(file, canvas.toBuffer("image/png"));
  return {
    canvas,
    sheet: new SpriteSheet({ name, imagePath: file, cols: framesPerDir, rows: dirs, frameW: SIZE, frameH: SIZE }),
  };
}

// Экспортируем наружу — теперь это доступно любому файлу
module.exports = { SIZE, makeSheetImage };
