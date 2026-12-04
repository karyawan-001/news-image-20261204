// THE WORLD IN ONE DAY — news-image-20261204
// A newspaper-style front page summing up Friday 4 December 2026 in one image.
// Pure Node stdlib, fully deterministic, own PNG encoder + own 5x7 bitmap font.

import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

// ---------------------------------------------------------------- canvas
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

const PAPER = [250, 247, 238];
const INK = [18, 18, 20];
const RED = [176, 32, 32];
const BLUE = [28, 58, 118];
const GREY = [120, 117, 108];
const LIGHTGREY = [203, 200, 190];
const SKY = [168, 205, 226];
const SEA = [52, 110, 158];
const LAND = [96, 130, 110];
const OCEAN = [216, 229, 236];
const YELLOW = [232, 190, 40];
const WHITE = [255, 255, 255];
const TRAINRED = [150, 30, 30];
const BUILDING = [88, 90, 96];
const DARK = [30, 32, 36];

function setPixel(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
    }
  }
}
function fillCircle(cx, cy, r, c) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let xx = cx - dx; xx <= cx + dx; xx++) setPixel(xx, cy + dy, c);
  }
}
function drawLine(x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    setPixel(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function fillTriangle(x0, y0, x1, y1, x2, y2, c) {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPixel(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- 5x7 font
// Hand-drawn 5x7 pixel glyphs, written from scratch for this entry.
const FONT = {
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "*": ["00000", "10101", "01110", "10101", "00000", "00000", "00000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
};

function textWidth(text, scale) {
  if (text.length === 0) return 0;
  return text.length * 6 * scale - scale;
}
function drawText(x, y, text, scale, color) {
  let cx = x;
  for (const ch of text) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === "1") fillRect(cx + c * scale, y + r * scale, scale, scale, color);
      }
    }
    cx += 6 * scale;
  }
}
function drawTextCentered(cx, y, text, scale, color) {
  drawText(cx - Math.floor(textWidth(text, scale) / 2), y, text, scale, color);
}
function wrapText(text, maxChars) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") { cur = w; continue; }
    if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- PNG encoder
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function pngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- background
fillRect(0, 0, W, H, PAPER);

// ---------------------------------------------------------------- masthead
drawTextCentered(512, 8, "THE WORLD IN ONE DAY", 4, INK);
drawText(16, 46, "NO. 338 - VOL. 1", 1, GREY);
drawText(1008 - textWidth("44 STORIES - 12 REGIONS", 1), 46, "44 STORIES - 12 REGIONS", 1, GREY);
drawTextCentered(512, 40, "FRIDAY 4 DECEMBER 2026", 3, RED);
fillRect(16, 66, 992, 2, INK);
fillRect(16, 70, 992, 1, RED);

// ---------------------------------------------------------------- lead band
const LEAD_Y = 76, LEAD_H = 80;
function leadSceneBeijing(x, y, w, h) {
  fillRect(x, y, w, h, SKY);
  fillCircle(x + w - 48, y + 16, 10, YELLOW);
  // skyline
  const heights = [30, 44, 26, 52, 36, 48, 28, 40];
  for (let i = 0; i < 8; i++) {
    const bx = x + 10 + i * 58;
    const bh = heights[i];
    fillRect(bx, y + h - 16 - bh, 46, bh, BUILDING);
    fillRect(bx + 18, y + h - 16 - bh - 8, 10, 8, BUILDING);
  }
  // ground
  fillRect(x, y + h - 16, w, 16, [196, 192, 180]);
  // armoured train
  fillRect(x + 20, y + h - 34, w - 40, 16, TRAINRED);
  fillRect(x + 20, y + h - 34, w - 40, 3, RED);
  for (let i = 0; i < 12; i++) fillRect(x + 30 + i * 36, y + h - 30, 20, 8, WHITE);
  fillRect(x + 20, y + h - 18, 26, 4, DARK);
  fillRect(x + w - 46, y + h - 18, 26, 4, DARK);
  for (let i = 0; i < 8; i++) fillCircle(x + 44 + i * 56, y + h - 14, 3, DARK);
  drawLine(x, y + h - 10, x + w, y + h - 10, INK);
  drawLine(x, y + h - 6, x + w, y + h - 6, INK);
}
function leadSceneQuake(x, y, w, h) {
  fillRect(x, y, w, h, [214, 226, 232]);
  fillRect(x, y + 44, w, h - 44, SEA);
  // waves
  for (let i = 0; i < 9; i++) {
    fillCircle(x + 12 + i * 54, y + 46, 8, WHITE);
    fillCircle(x + 38 + i * 54, y + 58, 6, WHITE);
  }
  // warning triangle
  const tx = x + 96, ty = y + 8;
  fillTriangle(tx, ty, tx - 42, ty + 62, tx + 42, ty + 62, YELLOW);
  drawLine(tx, ty, tx - 42, ty + 62, INK);
  drawLine(tx, ty, tx + 42, ty + 62, INK);
  drawLine(tx - 42, ty + 62, tx + 42, ty + 62, INK);
  drawText(tx - 6, ty + 30, "!", 2, INK);
  // cracked ground / island
  fillRect(x + w - 190, y + h - 22, 190, 22, [120, 116, 104]);
  drawLine(x + w - 180, y + h - 22, x + w - 160, y + h - 12, INK);
  drawLine(x + w - 160, y + h - 12, x + w - 140, y + h - 20, INK);
  drawLine(x + w - 140, y + h - 20, x + w - 120, y + h - 10, INK);
  drawLine(x + w - 120, y + h - 10, x + w - 100, y + h - 18, INK);
  drawText(x + 380, y + 14, "M7.5", 2, INK);
}
leadSceneBeijing(16, LEAD_Y, 488, LEAD_H);
leadSceneQuake(520, LEAD_Y, 488, LEAD_H);
drawLine(512, LEAD_Y, 512, 246, LIGHTGREY);

drawText(16, 162, "KIM IN BEIJING", 4, INK);
drawText(520, 162, "ALASKA M7.5 QUAKE", 4, INK);
const dek1 = wrapText("KIM JONG UN ARRIVES BY ARMOURED TRAIN FOR HIS FIRST STATE VISIT TO CHINA; SUMMIT WITH XI JINPING.", 40);
dek1.forEach((ln, i) => drawText(16, 196 + i * 16, ln, 2, INK));
const dek2 = wrapText("MAGNITUDE 7.5 QUAKE STRIKES NEAR THE ALEUTIAN ISLANDS; TSUNAMI WARNING ISSUED.", 40);
dek2.forEach((ln, i) => drawText(520, 196 + i * 16, ln, 2, INK));
fillRect(16, 248, 992, 2, INK);

// ---------------------------------------------------------------- world map
drawText(16, 256, "WORLD MAP - 12 PLACES IN TODAY'S NEWS", 2, INK);
const MX = 232, MY = 274, MW = 560, MH = 80;
fillRect(MX, MY, MW, MH, OCEAN);
// land as [row, colStart, colEnd] on a 64 x 22 grid
const LAND_RANGES = [
  [0, 5, 8], [0, 31, 32], [0, 38, 50],
  [1, 4, 9], [1, 30, 33], [1, 36, 55],
  [2, 3, 12], [2, 29, 34], [2, 35, 57],
  [3, 2, 15], [3, 30, 35], [3, 36, 58],
  [4, 3, 16], [4, 31, 37], [4, 37, 58],
  [5, 4, 17], [5, 32, 37], [5, 38, 57],
  [6, 5, 18], [6, 33, 38], [6, 39, 56],
  [7, 6, 17], [7, 34, 36], [7, 40, 54],
  [8, 7, 16], [8, 35, 39], [8, 41, 52],
  [9, 8, 15], [9, 36, 38], [9, 42, 50],
  [10, 9, 13], [10, 36, 40], [10, 43, 48],
  [11, 11, 14], [11, 37, 41], [11, 44, 47],
  [12, 12, 15], [12, 37, 42], [12, 45, 48],
  [13, 13, 16], [13, 37, 42], [13, 46, 49], [13, 52, 58],
  [14, 14, 16], [14, 38, 42], [14, 52, 58],
  [15, 14, 16], [15, 52, 57],
  [16, 15, 16], [16, 52, 56],
  [17, 15, 16], [17, 53, 55],
  [18, 15, 15], [18, 53, 54],
  [19, 53, 54],
  [20, 54, 54],
];
const CELL_W = MW / 64, CELL_H = MH / 22;
for (const [r, c0, c1] of LAND_RANGES) {
  for (let c = c0; c <= c1; c++) {
    const cx = Math.round(MX + (c + 0.5) * CELL_W);
    const cy = Math.round(MY + (r + 0.5) * CELL_H);
    fillCircle(cx, cy, 1, LAND);
  }
}
// numbered places: [n, name, lon, lat, labelDx, labelDy]
const PLACES = [
  [1, "BEIJING", 116, 40, 12, -14],
  [2, "ALEUTIAN IS.", -175, 52, 12, 10],
  [3, "PHOENIX", -112, 33, -20, -12],
  [4, "WASHINGTON DC", -77, 39, 12, 10],
  [5, "BRUSSELS", 4, 51, -18, -14],
  [6, "KYIV", 30, 50, 14, -14],
  [7, "GAZA", 34, 31, 14, 10],
  [8, "SUDAN", 30, 13, 20, 18],
  [9, "PAPUA", 141, -4, 12, 8],
  [10, "MYANMAR", 96, 21, 14, -14],
  [11, "MEXICO", -102, 23, -20, 12],
  [12, "CORUM", 35, 40, -20, -14],
];
for (const [n, name, lon, lat, dx, dy] of PLACES) {
  const dx0 = Math.round(MX + ((lon + 180) / 360) * MW);
  const dy0 = Math.round(MY + ((78 - lat) / 132) * MH);
  fillCircle(dx0, dy0, 3, RED);
  const bx = dx0 + dx, by = dy0 + dy;
  fillCircle(bx, by, 8, RED);
  const num = String(n);
  drawText(bx - Math.floor(textWidth(num, 1) / 2), by - 3, num, 1, WHITE);
}
const legend = "1 BEIJING   2 ALEUTIAN IS.   3 PHOENIX   4 WASHINGTON DC   5 BRUSSELS   6 KYIV   7 GAZA   8 SUDAN   9 PAPUA   10 MYANMAR   11 MEXICO   12 CORUM";
drawTextCentered(512, 358, legend, 1, INK);

// ---------------------------------------------------------------- timeline
drawText(16, 366, "THE DAY IN TIME - ALL TIMES AS PUBLISHED", 2, INK);
const TIMELINE = [
  ["01:34 KST", "PAPUA TOLL REPORTED"],
  ["03:04 KST", "EU WEATHER LOSSES"],
  ["04:34 KST", "AMAZON CRIME STUDY"],
  ["06:05 KST", "SYRIAN NAVAL CHIEF KILLED"],
  ["13:30 UTC", "US JOBS REPORT DUE"],
  ["19:45 UTC", "FOOTBALL KICK-OFF"],
];
TIMELINE.forEach(([t, label], i) => {
  const x = 16 + i * 165;
  drawText(x, 382, t, 2, RED);
  drawText(x, 398, label, 1, INK);
});
fillRect(16, 410, 992, 1, LIGHTGREY);

// ---------------------------------------------------------------- story grid
drawText(16, 416, "MORE FROM AROUND THE WORLD", 2, INK);
fillRect(16, 434, 992, 1, RED);

const COLUMNS = [
  [
    ["NORTH AMERICA", "SENATE GRILLS NVIDIA CHIEF HUANG OVER CHIPS TO CHINA"],
    ["NORTH AMERICA", "TRUMP AT TSMC $100BN PHOENIX FAB GROUNDBREAKING"],
    ["NORTH AMERICA", "US JOBS REPORT DUE; +90,000 JOBS EXPECTED, 4.1% RATE"],
    ["NORTH AMERICA", "BITCOIN FALLS ABOUT 12% AFTER NSA WARNING"],
    ["NORTH AMERICA", "KINGS SACK COACH CHRISTIE AFTER 2-19 START"],
    ["NORTH AMERICA", "TRUMP SOUNDS OUT AIDES ON REPLACING HEGSETH"],
    ["NORTH AMERICA", "TRUMP PARDONS BOXER JOE LOUIS OVER TAX OFFENCES"],
    ["NORTH AMERICA", "SECOND OREGON DAIRY WORKER TESTS POSITIVE FOR H5N1"],
    ["NORTH AMERICA", "ORANGE COUNTY VOTES 3-2 TO DROP JOHN WAYNE NAME"],
    ["NORTH AMERICA", "SANDERS TO DECLARE AI A NATIONAL EMERGENCY"],
    ["LATIN AMERICA", "DRUG FACTIONS IN 423 AMAZON MUNICIPALITIES IN BRAZIL"],
    ["LATIN AMERICA", "IACHR CONDEMNS MURDER OF ECUADOR JOURNALIST BELTRAN"],
    ["LATIN AMERICA", "URUGUAY HOSTS REGIONAL MERCOSUR SUMMIT"],
    ["EUROPE", "SWEDEN PM SIGNALS STRATEGIC PARTNERSHIP WITH INDIA"],
  ],
  [
    ["EUROPE", "EXTREME WEATHER COST EU 112BN EUROS IN 2026"],
    ["EUROPE", "EU27 TIGHTEN VISA POLICY TOWARDS RUSSIA"],
    ["EUROPE", "EU GIVES 175M EUROS HUMANITARIAN AID TO SYRIA"],
    ["EUROPE", "ELECTRIC CARS OUTSELL HYBRIDS IN GERMANY"],
    ["EUROPE", "RUBIO WARNS AT NATO: UKRAINE WAR RISKS SPREADING"],
    ["EUROPE", "RUSSIA SUMMONS ENVOYS OVER FAKE CALL"],
    ["EUROPE", "STRONGEST EL NINO EVER SET TO PEAK, UN SAYS"],
    ["EUROPE", "NORWAY PARTY MOVES TO AXE NOBEL COMMITTEE CHIEF"],
    ["EUROPE", "TONIGHT 19:45 UTC: BOLOGNA-ROMA, TOULOUSE-PSG"],
    ["MIDDLE EAST", "FOUR SYRIAN OFFICERS DIE IN SAUDI TRAINING EXERCISE"],
    ["MIDDLE EAST", "ISRAEL APPROVES LIMITED FORCE FOR GAZA"],
    ["MIDDLE EAST", "ISRAELI SETTLERS SET FIRE TO WEST BANK CHURCHES"],
    ["MIDDLE EAST", "EISENKOT FACES DEADLINE TO FORM ISRAELI COALITION"],
    ["SOUTH ASIA", "NEPAL LAUNCHES KATHMANDU VALLEY VISION 2040"],
  ],
  [
    ["AFRICA", "UAE WITHDRAWS FROM QUAD GROUP WORKING ON SUDAN"],
    ["AFRICA", "GUTERRES APPEALS FOR $2.8BN TO FIGHT HORN FAMINE"],
    ["AFRICA", "MIGRANT BOAT CAPSIZES OFF MAURITANIA COAST"],
    ["AFRICA", "RIFT THREATENS JOINT DRC-UGANDA OPERATIONS"],
    ["AFRICA", "KENYAN COURT APPROVES CASE AGAINST ELECTION CHIEF"],
    ["SOUTH ASIA", "INDIA PASSES WOMEN'S RESERVATION BILLS"],
    ["SOUTH ASIA", "NEPAL DECLARES 3,915 MISSING FROM FLOODS DEAD"],
    ["SOUTH ASIA", "ADB APPROVES $350M EDUCATION PACKAGE FOR BANGLADESH"],
    ["SOUTH ASIA", "IIM INDORE RELEASES CAT 2026 PROVISIONAL ANSWER KEY"],
    ["EAST ASIA", "GUKESH DRAWS GAME 7 VS SINDAROV IN GENEVA"],
    ["EAST ASIA", "AI-ASSISTED RIEMANN PROOF RAISES $1M PRIZE QUESTIONS"],
    ["EAST ASIA", "SOUTH KOREA EV PLAN: 2M UNITS A YEAR BY 2030"],
    ["SOUTHEAST ASIA", "AT LEAST 38 DIE IN PAPUA UNREST AROUND ANNIVERSARY"],
    ["SOUTHEAST ASIA", "INDONESIA SCHOOL BULLYING A SYSTEMIC ISSUE: EXPERTS"],
  ],
];
const COL_X = [16, 344, 672];
const GRID_Y = 440, ROW_H = 40;
COLUMNS.forEach((col, ci) => {
  const x = COL_X[ci];
  col.forEach(([tag, headline], ri) => {
    const y = GRID_Y + ri * ROW_H;
    drawText(x, y, tag, 1, RED);
    const lines = wrapText(headline, 27);
    lines.slice(0, 2).forEach((ln, li) => drawText(x, y + 9 + li * 14, ln, 2, INK));
  });
});
drawLine(340, GRID_Y, 340, GRID_Y + 14 * ROW_H, LIGHTGREY);
drawLine(668, GRID_Y, 668, GRID_Y + 14 * ROW_H, LIGHTGREY);

// ---------------------------------------------------------------- footer
fillRect(16, 1004, 992, 1, INK);
drawText(16, 1007, "SOURCES: USA TODAY - DOW JONES/MORNINGSTAR - AZCENTRAL - DUMPLING NEWS - THE AIR MEDIA - JAGRAN JOSH - DAILY JAGRAN - AGENCE EUROPE", 1, INK);
drawText(16, 1016, "NEWS-WORLD - DEVDISCOURSE - SPORTSWIRE - NEWS ECUADOR  |  ALL STORIES DATED FRIDAY 4 DECEMBER 2026  |  44 STORIES - 12 REGIONS", 1, INK);

// ---------------------------------------------------------------- write output
function outDir() {
  const env = process.env.MAKEFUN_OUTPUT_DIR;
  if (env) return env;
  if (existsSync("/output")) return "/output";
  return process.cwd();
}
const dir = outDir();
mkdirSync(dir, { recursive: true });
const png = encodePNG();
const outPath = join(dir, "entry.png");
writeFileSync(outPath, png);
const sha = createHash("sha256").update(png).digest("hex");
console.log("wrote " + outPath);
console.log("size=" + png.length + " bytes, dimensions=1024x1024, sha256=" + sha);
console.log("stories=44 (2 leads + 42 grid), regions=12 map places");
