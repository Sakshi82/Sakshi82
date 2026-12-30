#!/usr/bin/env node
/**
 * Self-contained daily profile SVG generator for Sakshi82/Sakshi82.
 * Midnight Observatory (Dark Teal/Cyan) & Glacier Lab (Light Teal/Blue) theme.
 *
 * Usage:
 *   node .github/scripts/update_profile_svgs.mjs --main-dir <path> --output-dir <path>
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const USERNAME = process.env.GITHUB_USERNAME || "Sakshi82";
const TOKEN = process.env.GITHUB_TOKEN || "";
const MAIN_DIR = path.resolve(getArg("--main-dir", "."));
const OUTPUT_DIR = path.resolve(getArg("--output-dir", path.join(MAIN_DIR, ".tmp-output")));

fs.mkdirSync(path.join(MAIN_DIR, "assets"), { recursive: true });
fs.mkdirSync(path.join(MAIN_DIR, "profile-3d-contrib"), { recursive: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shadeHex(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

async function fetchContributions() {
  const res = await fetch(`https://github.com/users/${USERNAME}/contributions`, {
    headers: { "User-Agent": `${USERNAME}-profile-updater` },
  });
  if (!res.ok) throw new Error(`Contributions fetch failed: HTTP ${res.status}`);
  const html = await res.text();

  const tooltipCounts = new Map();
  const tipRe = /for="([^"]+)"[^>]*class="sr-only position-absolute">([^<]+)<\/tool-tip>/g;
  for (const m of html.matchAll(tipRe)) {
    const txt = m[2].trim();
    if (/^No contributions/i.test(txt)) {
      tooltipCounts.set(m[1], 0);
    } else {
      const numMatch = txt.match(/^(\d[\d,]*)/);
      tooltipCounts.set(m[1], numMatch ? parseInt(numMatch[1].replace(/,/g, ""), 10) : 1);
    }
  }

  const days = [];
  const cellRe = /<td[^>]*ContributionCalendar-day[^>]*>/g;
  for (const m of html.matchAll(cellRe)) {
    const tag = m[0];
    const idM = tag.match(/\bid="([^"]+)"/);
    const dateM = tag.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/);
    const levelM = tag.match(/\bdata-level="(\d)"/);
    if (!idM || !dateM || !levelM) continue;
    const level = parseInt(levelM[1], 10);
    const count = tooltipCounts.get(idM[1]) ?? (level > 0 ? level : 0);
    days.push({ date: dateM[1], level, count });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  if (days.length < 300) throw new Error(`Parsed only ${days.length} contribution days`);

  const totalContribs = days.reduce((s, d) => s + d.count, 0);
  const activeDays = days.filter((d) => d.count > 0).length;
  const maxCount = Math.max(1, ...days.map((d) => d.count));

  let longestStreak = 0, run = 0;
  for (const d of days) {
    if (d.count > 0) { run++; if (run > longestStreak) longestStreak = run; }
    else run = 0;
  }
  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) currentStreak++;
    else if (i < days.length - 1) break;
  }

  const firstDow = new Date(days[0].date + "T00:00:00Z").getUTCDay();
  const weeks = [];
  let col = Array(firstDow).fill(null);
  for (const d of days) {
    col.push(d);
    if (col.length === 7) { weeks.push(col); col = []; }
  }
  if (col.length > 0) { while (col.length < 7) col.push(null); weeks.push(col); }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthTicks = [];
  let lastMonth = -1;
  for (let c = 0; c < weeks.length; c++) {
    const first = weeks[c].find(Boolean);
    if (!first) continue;
    const m = parseInt(first.date.slice(5, 7), 10) - 1;
    if (m !== lastMonth) { monthTicks.push({ col: c, label: MONTHS[m] }); lastMonth = m; }
  }
  if (monthTicks.length > 1 && monthTicks[1].col - monthTicks[0].col <= 2) monthTicks.shift();

  return { days, weeks, monthTicks, totalContribs, activeDays, maxCount, longestStreak, currentStreak };
}

function renderSnakeSvg(cal, theme) {
  const { weeks, monthTicks, totalContribs, activeDays } = cal;
  const COLS = weeks.length, ROWS = 7, dark = theme === "dark";
  const bg = dark ? "#0b1120" : "#f8fafc";
  const border = dark ? "#2dd4bf" : "#0f766e";
  const textMuted = dark ? "#94a3b8" : "#475569";
  const emptyColor = dark ? "#162033" : "#e2e8f0";
  const dots = dark
    ? ["#162033", "#115e59", "#0d9488", "#2dd4bf", "#7dd3fc"]
    : ["#e2e8f0", "#99f6e4", "#2dd4bf", "#0d9488", "#0369a1"];
  const snakeHead = dark ? "#e0f2fe" : "#0c4a6e";
  const snakeBody = dark
    ? ["#7dd3fc", "#38bdf8", "#2dd4bf", "#0d9488"]
    : ["#0369a1", "#0284c7", "#0d9488", "#14b8a6"];

  const cellSize = 14, gap = 3, step = cellSize + gap, padX = 28, padTop = 52;
  const width = padX * 2 + COLS * step - gap;
  const gridH = ROWS * step - gap;
  const height = padTop + gridH + 34;

  const snakePath = [];
  for (let c = 0; c < COLS; c++) {
    if (c % 2 === 0) for (let r = 0; r < ROWS; r++) snakePath.push([c, r]);
    else for (let r = ROWS - 1; r >= 0; r--) snakePath.push([c, r]);
  }
  const totalSteps = snakePath.length, dur = 18;
  const visitAt = new Map();
  snakePath.forEach(([c, r], idx) => visitAt.set(`${c},${r}`, idx));

  const cellsSvg = [], eatenDots = [];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const d = weeks[c]?.[r];
      const x = padX + c * step, y = padTop + r * step;
      const level = d ? d.level : 0;
      const baseColor = dots[level] ?? dots[0];
      const tEat = (visitAt.get(`${c},${r}`) ?? 0) / totalSteps;
      const tHold = Math.min(0.999, tEat + 0.002);
      if (level > 0) {
        cellsSvg.push(
          `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3" fill="${baseColor}">` +
            `<animate attributeName="fill" values="${baseColor};${baseColor};${emptyColor};${emptyColor}" keyTimes="0;${tEat.toFixed(4)};${tHold.toFixed(4)};1" dur="${dur}s" repeatCount="indefinite"/>` +
          `</rect>`
        );
        eatenDots.push({ t: tEat, color: baseColor });
      } else {
        cellsSvg.push(`<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3" fill="${emptyColor}"/>`);
      }
    }
  }

  const pts = snakePath.map(([c, r]) => `${(padX + c * step + cellSize / 2).toFixed(1)},${(padTop + r * step + cellSize / 2).toFixed(1)}`);
  const motionD = `M ${pts[0]} L ${pts.slice(1).join(" L ")}`;
  const segSvg = [];
  for (let s = 4; s >= 0; s--) {
    const beginOffset = -(s * (dur / totalSteps));
    const fill = s === 0 ? snakeHead : snakeBody[Math.min(s - 1, snakeBody.length - 1)];
    const sz = s === 0 ? cellSize + 1 : Math.max(8, cellSize - s * 1.4);
    const half = sz / 2;
    segSvg.push(
      `<g><rect x="${-half.toFixed(1)}" y="${-half.toFixed(1)}" width="${sz.toFixed(1)}" height="${sz.toFixed(1)}" rx="${(sz * 0.28).toFixed(1)}" fill="${fill}" opacity="${(1 - s * 0.1).toFixed(2)}"/>` +
      `<animateMotion dur="${dur}s" begin="${beginOffset.toFixed(3)}s" repeatCount="indefinite" path="${motionD}" calcMode="linear"/></g>`
    );
  }

  eatenDots.sort((a, b) => a.t - b.t);
  const barX = padX, barY = padTop + gridH + 16, barW = COLS * step - gap, barH = 4;
  const progressRects = eatenDots.map((ed, idx) => {
    const segX = barX + (idx / Math.max(1, eatenDots.length)) * barW;
    const segW = Math.ceil(barW / Math.max(1, eatenDots.length)) + 0.5;
    const t1 = Math.min(0.999, ed.t + 0.002);
    return `<rect x="${segX.toFixed(2)}" y="${barY}" width="${segW.toFixed(2)}" height="${barH}" fill="${ed.color}" opacity="0"><animate attributeName="opacity" values="0;0;1;1" keyTimes="0;${ed.t.toFixed(4)};${t1.toFixed(4)};1" dur="${dur}s" repeatCount="indefinite"/></rect>`;
  });

  const monthsSvg = monthTicks.map(({ col: mc, label }) => `<text x="${padX + mc * step}" y="42" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" fill="${textMuted}">${label}</text>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Aurora Contribution Snake for ${USERNAME}">
  <rect width="${width}" height="${height}" rx="10" fill="${bg}"/>
  <rect x="4" y="4" width="${width - 8}" height="${height - 8}" rx="8" fill="none" stroke="${border}" stroke-width="0.7" stroke-opacity="0.32"/>
  <text x="${padX}" y="22" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" letter-spacing="1.6" fill="${textMuted}">AURORA CONTRIBUTION SNAKE · @${USERNAME.toUpperCase()}</text>
  <text x="${width - padX}" y="22" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" fill="${border}">${totalContribs} CONTRIBUTIONS · ${activeDays} ACTIVE DAYS</text>
  <line x1="${padX}" y1="28" x2="${width - padX}" y2="28" stroke="${border}" stroke-opacity="0.16" stroke-width="0.7"/>
  ${monthsSvg.join("")}
  ${cellsSvg.join("")}
  ${segSvg.join("")}
  <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="2" fill="${emptyColor}"/>
  ${progressRects.join("")}
</svg>
`;
}

function render3dSvg(cal, theme) {
  const { days, weeks, monthTicks, totalContribs, activeDays, maxCount, longestStreak, currentStreak } = cal;
  const COLS = weeks.length, ROWS = 7, dark = theme === "dark";
  const bg = dark ? "#0b1120" : "#f8fafc";
  const fg = dark ? "#f1f5f9" : "#0f172a";
  const strong = dark ? "#2dd4bf" : "#0f766e";
  const weak = dark ? "#94a3b8" : "#475569";
  const colors = dark
    ? ["#162033", "#115e59", "#0d9488", "#2dd4bf", "#7dd3fc"]
    : ["#e2e8f0", "#99f6e4", "#2dd4bf", "#0d9488", "#0369a1"];
  const borderOp = dark ? "0.38" : "0.42";
  const width = 1280, height = 660, gapScale = 0.86, maxBarH = 115;
  const px = (c, r, z = 0) => [248 + c * 15.8 - r * 14.5, 228 + c * 5.0 + r * 9.8 - z];

  const p00 = px(-0.35, -0.35, -4), p10 = px(COLS - 0.65, -0.35, -4), p11 = px(COLS - 0.65, ROWS - 0.65, -4), p01 = px(-0.35, ROWS - 0.65, -4);
  const basePlate = `<polygon points="${[p00, p10, p11, p01].map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}" fill="${dark ? "#0f172a" : "#f1f5f9"}" stroke="${strong}" stroke-opacity="0.24" stroke-width="1"/>`;

  const bars = [];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const d = weeks[c]?.[r];
      if (!d) continue;
      const baseColor = colors[d.level] ?? colors[0];
      const topColor = shadeHex(baseColor, dark ? 1.16 : 1.08);
      const leftColor = shadeHex(baseColor, 0.78);
      const rightColor = shadeHex(baseColor, 0.58);
      const h = d.count === 0 ? 4 : Math.max(10, Math.round(10 + Math.pow(d.count / maxCount, 0.68) * maxBarH));
      const s = gapScale * 0.5;
      const tA = px(c - s, r - s, h), tB = px(c + s, r - s, h), tC = px(c + s, r + s, h), tD = px(c - s, r + s, h);
      const bB = px(c + s, r - s, 0), bC = px(c + s, r + s, 0), bD = px(c - s, r + s, 0);
      const pts = (arr) => arr.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
      const anim = d.count > 0 ? `<animate attributeName="opacity" from="0.2" to="1" dur="0.5s" begin="${((c / COLS) * 1.4).toFixed(2)}s" fill="freeze"/>` : "";
      bars.push(
        `<g><polygon points="${pts([tD, tC, bC, bD])}" fill="${leftColor}"/>` +
        `<polygon points="${pts([tC, tB, bB, bC])}" fill="${rightColor}"/>` +
        `<polygon points="${pts([tA, tB, tC, tD])}" fill="${topColor}" stroke="${dark ? "#0b1120" : "#ffffff"}" stroke-opacity="0.18" stroke-width="0.4"/>${anim}</g>`
      );
    }
  }

  const monthLabels = monthTicks.map(({ col: mc, label }) => {
    const [lx, ly] = px(mc, 7.65, 0);
    return `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" fill="${weak}" text-anchor="middle">${label}</text>`;
  });
  const legendItems = colors.map((colHex, i) => `<rect x="${1056 + i * 24}" y="600" width="18" height="12" rx="2" fill="${colHex}" stroke="${strong}" stroke-opacity="0.25" stroke-width="0.6"/>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="3D Contribution Towers for ${USERNAME}">
  <defs>
    <radialGradient id="tower-glow-${theme}" cx="0.52" cy="0.5" r="0.48">
      <stop offset="0" stop-color="${strong}" stop-opacity="${dark ? "0.14" : "0.08"}"/>
      <stop offset="1" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="tower-rule-${theme}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${strong}" stop-opacity="0.85"/>
      <stop offset="1" stop-color="${dark ? "#38bdf8" : "#0369a1"}" stop-opacity="0.18"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" rx="14" fill="${bg}"/>
  <rect width="${width}" height="${height}" rx="14" fill="url(#tower-glow-${theme})"/>
  <rect x="10" y="10" width="${width - 20}" height="${height - 20}" rx="10" fill="none" stroke="${strong}" stroke-width="0.9" stroke-opacity="${borderOp}"/>
  <g stroke="${strong}" stroke-width="1.5" fill="none" opacity="0.85">
    <path d="M 10 30 L 10 10 L 30 10"/><path d="M 1250 10 L 1270 10 L 1270 30"/>
    <path d="M 1270 630 L 1270 650 L 1250 650"/><path d="M 30 650 L 10 650 L 10 630"/>
  </g>
  <text x="52" y="56" font-family="Georgia, 'Times New Roman', serif" font-size="26" font-style="italic" fill="${strong}">${USERNAME}</text>
  <text x="52" y="78" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" letter-spacing="2.4" fill="${weak}">3D CONTRIBUTION TOWERS · ${days[0].date} TO ${days[days.length - 1].date}</text>
  <line x1="52" y1="92" x2="1228" y2="92" stroke="url(#tower-rule-${theme})" stroke-width="0.9"/>
  <text x="1228" y="60" text-anchor="end" font-family="Georgia, 'Times New Roman', serif" font-size="38" font-weight="600" fill="${fg}">${totalContribs.toLocaleString("en-US")}</text>
  <text x="1228" y="78" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" letter-spacing="2" fill="${strong}">TOTAL CONTRIBUTIONS</text>
  ${basePlate}${monthLabels.join("")}${bars.join("")}
  <line x1="52" y1="572" x2="1228" y2="572" stroke="${strong}" stroke-opacity="0.2" stroke-width="0.8"/>
  <text x="52" y="602" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" letter-spacing="1.8" fill="${weak}">ACTIVE DAYS</text>
  <text x="52" y="626" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="600" fill="${fg}">${activeDays} / ${days.length}</text>
  <text x="230" y="602" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" letter-spacing="1.8" fill="${weak}">PEAK DAY</text>
  <text x="230" y="626" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="600" fill="${fg}">${maxCount} ${maxCount === 1 ? "commit" : "commits"}</text>
  <text x="430" y="602" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" letter-spacing="1.8" fill="${weak}">LONGEST STREAK</text>
  <text x="430" y="626" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="600" fill="${fg}">${longestStreak} ${longestStreak === 1 ? "day" : "days"}</text>
  <text x="640" y="602" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" letter-spacing="1.8" fill="${weak}">CURRENT STREAK</text>
  <text x="640" y="626" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="600" fill="${fg}">${currentStreak} ${currentStreak === 1 ? "day" : "days"}</text>
  <text x="1044" y="611" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" fill="${weak}">LESS</text>
  ${legendItems.join("")}
  <text x="1186" y="611" text-anchor="start" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" fill="${weak}">MORE</text>
  <text x="1228" y="632" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${weak}">${dark ? "Midnight Observatory" : "Glacier Lab"} · daily auto-update</text>
</svg>
`;
}

const LANG_COLORS_DARK = { Python: "#2dd4bf", Java: "#fb923c", HTML: "#f472b6", CSS: "#38bdf8", JavaScript: "#facc15", "C++": "#a78bfa", C: "#94a3b8" };
const LANG_COLORS_LIGHT = { Python: "#0f766e", Java: "#ea580c", HTML: "#db2777", CSS: "#0284c7", JavaScript: "#ca8a04", "C++": "#7c3aed", C: "#64748b" };

function renderStatsSvg(stats, theme) {
  const dark = theme === "dark";
  const bg = dark ? "#0b1120" : "#f8fafc";
  const border = dark ? "#2dd4bf" : "#0f766e";
  const title = dark ? "#5eead4" : "#0f766e";
  const text = dark ? "#f1f5f9" : "#0f172a";
  const muted = dark ? "#94a3b8" : "#475569";
  const track = dark ? "#162033" : "#e2e8f0";
  const divider = dark ? "#1e293b" : "#cbd5e1";
  const palette = dark ? LANG_COLORS_DARK : LANG_COLORS_LIGHT;

  const rows = [
    ["PUBLIC REPOSITORIES", String(stats.publicRepos)],
    ["STARS EARNED", String(stats.stars)],
    ["FOLLOWERS", String(stats.followers)],
    ["FORKS", String(stats.forks)],
    ["YEARLY CONTRIBUTIONS", stats.totalContribs.toLocaleString("en-US")],
  ];

  const leftItems = rows.map(([label, val], idx) => {
    const y = 104 + idx * 34;
    const rule = idx < rows.length - 1 ? `<line x1="44" y1="${y + 11}" x2="356" y2="${y + 11}" stroke="${divider}" stroke-width="0.7"/>` : "";
    return `<text x="44" y="${y}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" letter-spacing="1.6" fill="${muted}">${esc(label)}</text><text x="356" y="${y}" text-anchor="end" font-family="Georgia, 'Times New Roman', serif" font-size="18" font-weight="600" fill="${text}">${esc(val)}</text>${rule}`;
  }).join("");

  const barX = 416, barY = 92, barW = 340, barH = 12;
  const totalPct = stats.topLangs.reduce((s, l) => s + l.pct, 0) || 100;
  let curX = barX;
  const barSegs = stats.topLangs.map((l, idx) => {
    const segW = idx < stats.topLangs.length - 1 ? (barW * l.pct) / totalPct : barX + barW - curX;
    const seg = `<rect x="${curX.toFixed(2)}" y="${barY}" width="${Math.max(0, segW).toFixed(2)}" height="${barH}" fill="${palette[l.name] || border}"/>`;
    curX += segW;
    return seg;
  }).join("");

  const legend = stats.topLangs.map((l, idx) => {
    const lx = 416 + (idx % 2) * 176;
    const ly = 136 + Math.floor(idx / 2) * 38;
    const col = palette[l.name] || border;
    return `<circle cx="${lx + 5}" cy="${ly - 4}" r="4.5" fill="${col}"/><text x="${lx + 17}" y="${ly}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="600" fill="${text}">${esc(l.name)}</text><text x="${lx + 17}" y="${ly + 15}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${muted}">${l.pct.toFixed(1)}% · ${l.count} ${l.count === 1 ? "repo" : "repos"}</text>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 286" width="800" height="286" role="img" aria-label="GitHub Stats for ${USERNAME}">
  <defs>
    <clipPath id="lang-bar-clip-${theme}"><rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="6"/></clipPath>
    <linearGradient id="accent-line-${theme}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${border}" stop-opacity="0.9"/><stop offset="1" stop-color="${dark ? "#38bdf8" : "#0369a1"}" stop-opacity="0.25"/>
    </linearGradient>
  </defs>
  <rect width="800" height="286" rx="12" fill="${bg}"/>
  <rect x="8" y="8" width="784" height="270" rx="8" fill="none" stroke="${border}" stroke-width="0.9" stroke-opacity="${dark ? "0.42" : "0.45"}"/>
  <g stroke="${title}" stroke-width="1.4" fill="none" opacity="0.85">
    <path d="M 8 24 L 8 8 L 24 8"/><path d="M 776 8 L 792 8 L 792 24"/>
    <path d="M 792 262 L 792 278 L 776 278"/><path d="M 24 278 L 8 278 L 8 262"/>
  </g>
  <text x="44" y="46" font-family="Georgia, 'Times New Roman', serif" font-size="18" font-style="italic" fill="${title}">Analytics Telemetry</text>
  <text x="756" y="46" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" letter-spacing="2.2" fill="${muted}">@${USERNAME.toUpperCase()} · UPDATED ${stats.updatedUtc}</text>
  <line x1="44" y1="60" x2="756" y2="60" stroke="url(#accent-line-${theme})" stroke-width="0.9"/>
  ${leftItems}
  <line x1="386" y1="80" x2="386" y2="248" stroke="${divider}" stroke-width="0.9"/>
  <text x="416" y="80" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" letter-spacing="2" fill="${muted}">LANGUAGE SHARE (PUBLIC REPOS)</text>
  <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="6" fill="${track}"/>
  <g clip-path="url(#lang-bar-clip-${theme})">${barSegs}</g>
  ${legend}
</svg>
`;
}

async function tryUpdateStats(totalContribs) {
  const hdrs = { "User-Agent": `${USERNAME}-profile-updater`, Accept: "application/vnd.github+json" };
  if (TOKEN) hdrs.Authorization = `Bearer ${TOKEN}`;
  try {
    const uRes = await fetch(`https://api.github.com/users/${USERNAME}`, { headers: hdrs });
    const rRes = await fetch(`https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`, { headers: hdrs });
    if (!uRes.ok || !rRes.ok) {
      console.log(`Skipping stats refresh (GitHub REST HTTP ${uRes.status}/${rRes.status})`);
      return;
    }
    const user = await uRes.json();
    const repos = (await rRes.json()).filter((r) => !r.fork);
    const stars = repos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
    const forks = repos.reduce((s, r) => s + (r.forks_count || 0), 0);
    const counts = new Map();
    for (const r of repos) if (r.language) counts.set(r.language, (counts.get(r.language) || 0) + 1);
    const totalLang = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
    const topLangs = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => ({ name, count, pct: (count * 100) / totalLang }));
    const stats = {
      publicRepos: user.public_repos ?? repos.length,
      stars, forks, followers: user.followers ?? 0,
      totalContribs, topLangs, updatedUtc: new Date().toISOString().slice(0, 10),
    };
    fs.writeFileSync(path.join(MAIN_DIR, "assets", "github-stats.svg"), renderStatsSvg(stats, "dark"), "utf8");
    fs.writeFileSync(path.join(MAIN_DIR, "assets", "github-stats-light.svg"), renderStatsSvg(stats, "light"), "utf8");
    console.log(`Updated stats SVGs (${stats.publicRepos} repos, ${stats.stars} stars, ${stats.totalContribs} contribs)`);
  } catch (err) {
    console.log(`Skipping stats refresh: ${err.message}`);
  }
}

function tryUpdatePacman() {
  for (const [theme, fileName] of [["github", "pacman-contribution-graph.svg"], ["github-dark", "pacman-contribution-graph-dark.svg"]]) {
    const outPath = path.join(OUTPUT_DIR, fileName);
    const tmpPath = `${outPath}.tmp`;
    try {
      execSync(
        `npx --yes pacman-contribution-graph@latest --game pacman --username ${USERNAME} --platform github --gameTheme ${theme} --output "${tmpPath}"`,
        { stdio: "pipe", timeout: 90000 }
      );
      const content = fs.readFileSync(tmpPath, "utf8");
      if (content.includes("<svg") && content.length >= 20000) {
        fs.renameSync(tmpPath, outPath);
        console.log(`Generated ${fileName} (${content.length} bytes)`);
      } else {
        fs.unlinkSync(tmpPath);
        console.log(`Warning: ${fileName} looked empty (${content.length} bytes); skipping`);
      }
    } catch (err) {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      console.log(`Skipping ${fileName}: ${err.message}`);
    }
  }
}

async function main() {
  const cal = await fetchContributions();
  console.log(`Contributions (${USERNAME}): ${cal.totalContribs} total, ${cal.activeDays} active days, max=${cal.maxCount}, streak=${cal.currentStreak}/${cal.longestStreak}`);
  fs.writeFileSync(path.join(OUTPUT_DIR, "snake-dark.svg"), renderSnakeSvg(cal, "dark"), "utf8");
  fs.writeFileSync(path.join(OUTPUT_DIR, "snake.svg"), renderSnakeSvg(cal, "light"), "utf8");
  fs.writeFileSync(path.join(MAIN_DIR, "profile-3d-contrib", "profile-dark-teal.svg"), render3dSvg(cal, "dark"), "utf8");
  fs.writeFileSync(path.join(MAIN_DIR, "profile-3d-contrib", "profile-light-teal.svg"), render3dSvg(cal, "light"), "utf8");
  tryUpdatePacman();
  await tryUpdateStats(cal.totalContribs);
}

main().catch((err) => { console.error(err); process.exit(1); });
