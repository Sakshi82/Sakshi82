#!/usr/bin/env node
/**
 * Self-contained daily profile SVG & README progress updater for Sakshi82/Sakshi82.
 * Midnight Observatory (Dark Teal/Cyan) & Glacier Lab (Light Teal/Blue) theme.
 *
 * Usage:
 *   node .github/scripts/update_profile_svgs.mjs --main-dir <path> --output-dir <path> [--skip-3d] [--skip-pacman]
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

function hasFlag(flag) {
  return process.argv.includes(flag);
}

const USERNAME = process.env.GITHUB_USERNAME || "Sakshi82";
const TOKEN = process.env.GITHUB_TOKEN || "";
const MAIN_DIR = path.resolve(getArg("--main-dir", "."));
const OUTPUT_DIR = path.resolve(getArg("--output-dir", path.join(MAIN_DIR, ".tmp-output")));
const SKIP_3D = hasFlag("--skip-3d");
const SKIP_PACMAN = hasFlag("--skip-pacman");
const DSA_REPO = "java-Leetcode-journey";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_MON_FIRST = [1, 2, 3, 4, 5, 6, 0];

fs.mkdirSync(path.join(MAIN_DIR, "assets"), { recursive: true });
if (!SKIP_3D) fs.mkdirSync(path.join(MAIN_DIR, "profile-3d-contrib"), { recursive: true });
if (!SKIP_PACMAN) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncate(s, maxLen) {
  const clean = String(s ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, Math.max(0, maxLen - 1)).trimEnd() + "…";
}

function getIstDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatShortDate(isoDate) {
  if (!isoDate || isoDate.length < 10) return "";
  const m = parseInt(isoDate.slice(5, 7), 10) - 1;
  const d = parseInt(isoDate.slice(8, 10), 10);
  if (Number.isNaN(m) || Number.isNaN(d) || m < 0 || m > 11) return isoDate.slice(5, 10);
  return `${MONTHS[m]} ${String(d).padStart(2, "0")}`;
}

function daysBetween(dateA, dateB) {
  const msA = Date.parse(`${dateA}T00:00:00Z`);
  const msB = Date.parse(`${dateB}T00:00:00Z`);
  return Math.round((msB - msA) / 86400000);
}

function shadeHex(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function apiHeaders() {
  const hdrs = {
    "User-Agent": `${USERNAME}-profile-updater`,
    Accept: "application/vnd.github+json",
  };
  if (TOKEN) hdrs.Authorization = `Bearer ${TOKEN}`;
  return hdrs;
}

function getTheme(theme) {
  const dark = theme === "dark";
  return {
    dark,
    bg: dark ? "#0b1120" : "#f8fafc",
    cardBg: dark ? "#0f172a" : "#ffffff",
    cardBorder: dark ? "#1e293b" : "#cbd5e1",
    border: dark ? "#2dd4bf" : "#0f766e",
    borderOp: dark ? "0.40" : "0.42",
    title: dark ? "#5eead4" : "#0f766e",
    accent: dark ? "#2dd4bf" : "#0f766e",
    accentAlt: dark ? "#38bdf8" : "#0369a1",
    accentBright: dark ? "#7dd3fc" : "#0284c7",
    fg: dark ? "#f1f5f9" : "#0f172a",
    fgSub: dark ? "#cbd5e1" : "#334155",
    muted: dark ? "#94a3b8" : "#475569",
    dim: dark ? "#64748b" : "#64748b",
    track: dark ? "#162033" : "#e2e8f0",
    divider: dark ? "#1e293b" : "#cbd5e1",
    levels: dark
      ? ["#162033", "#115e59", "#0d9488", "#2dd4bf", "#7dd3fc"]
      : ["#e2e8f0", "#99f6e4", "#2dd4bf", "#0d9488", "#0369a1"],
  };
}

function cornerBrackets(w, h, color) {
  return `<g stroke="${color}" stroke-width="1.4" fill="none" opacity="0.85">
    <path d="M 8 24 L 8 8 L 24 8"/><path d="M ${w - 24} 8 L ${w - 8} 8 L ${w - 8} 24"/>
    <path d="M ${w - 8} ${h - 24} L ${w - 8} ${h - 8} L ${w - 24} ${h - 8}"/><path d="M 24 ${h - 8} L 8 ${h - 8} L 8 ${h - 24}"/>
  </g>`;
}

function shortRepoLabel(repoName) {
  const map = {
    "java-Leetcode-journey": "java-Leetcode",
    "Secure-Authentication-Module-for-Operating-System-": "Secure-Auth-OS",
    "SCMS-Secure-City-Management-System-": "SCMS-Route",
    "Global-Space-Exploration-Dashboard-": "Space-BI",
    "-AQI-Air-Quality-Index-Analysis": "AQI-Analysis",
    "Machine-Failure-Prediction-Using-Five-Machine-Learning-Algorithms": "ML-Failure",
    "Air-Quality-Index": "AQI-Legacy",
    "Sakshi.Cse326-project": "CSE326-Web",
  };
  return map[repoName] || truncate(repoName.replace(/^-+|-+$/g, ""), 15);
}

function repoAccentColor(repoName, t) {
  if (/leetcode|java/i.test(repoName)) return t.accent;
  if (/aqi|machine-failure|ml/i.test(repoName)) return t.accentAlt;
  if (/space|dashboard|bi/i.test(repoName)) return t.dark ? "#facc15" : "#ca8a04";
  if (/auth|secure|scms/i.test(repoName)) return t.dark ? "#a78bfa" : "#7c3aed";
  return t.accentBright;
}

function isBotOrAutoCommit(commit) {
  const msg = commit?.commit?.message?.split("\n")[0] || "";
  const author = commit?.author?.login || commit?.commit?.author?.name || "";
  if (/github-actions\[bot\]/i.test(author)) return true;
  if (/^chore:\s*(daily profile|refresh profile|update self-hosted|update 3d|update snake)/i.test(msg)) return true;
  return false;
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

  let longestStreak = 0;
  let run = 0;
  for (const d of days) {
    if (d.count > 0) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 0;
    }
  }
  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) currentStreak++;
    else if (i < days.length - 1) break;
  }

  const last30 = days.slice(-30);
  const last7 = days.slice(-7);
  const prev7 = days.slice(-14, -7);
  const sum7 = last7.reduce((s, d) => s + d.count, 0);
  const prevSum7 = prev7.reduce((s, d) => s + d.count, 0);
  const active7 = last7.filter((d) => d.count > 0).length;
  const sum30 = last30.reduce((s, d) => s + d.count, 0);
  const active30 = last30.filter((d) => d.count > 0).length;
  const max30 = Math.max(1, ...last30.map((d) => d.count));

  const weekdayTotals = Array(7).fill(0);
  for (const d of days) {
    const dow = new Date(`${d.date}T00:00:00Z`).getUTCDay();
    weekdayTotals[dow] += d.count;
  }

  const firstDow = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const weeks = [];
  let col = Array(firstDow).fill(null);
  for (const d of days) {
    col.push(d);
    if (col.length === 7) {
      weeks.push(col);
      col = [];
    }
  }
  if (col.length > 0) {
    while (col.length < 7) col.push(null);
    weeks.push(col);
  }

  const monthTicks = [];
  let lastMonth = -1;
  for (let c = 0; c < weeks.length; c++) {
    const first = weeks[c].find(Boolean);
    if (!first) continue;
    const m = parseInt(first.date.slice(5, 7), 10) - 1;
    if (m !== lastMonth) {
      monthTicks.push({ col: c, label: MONTHS[m] });
      lastMonth = m;
    }
  }
  if (monthTicks.length > 1 && monthTicks[1].col - monthTicks[0].col <= 2) monthTicks.shift();

  return {
    days,
    weeks,
    monthTicks,
    totalContribs,
    activeDays,
    maxCount,
    longestStreak,
    currentStreak,
    last30,
    last7,
    sum7,
    prevSum7,
    active7,
    sum30,
    active30,
    max30,
    weekdayTotals,
  };
}

async function fetchDsaProgress(todayIst) {
  try {
    const [solRes, rawRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${USERNAME}/${DSA_REPO}/contents/solutions`, { headers: apiHeaders() }),
      fetch(`https://raw.githubusercontent.com/${USERNAME}/${DSA_REPO}/main/PROGRESS.md`),
    ]);

    let solvedCount = null;
    if (solRes.ok) {
      const entries = await solRes.json();
      if (Array.isArray(entries)) {
        solvedCount = entries.filter((e) => e.type === "dir").length;
      }
    }

    const parsed = [];
    if (rawRes.ok) {
      const md = await rawRes.text();
      const lines = md.split(/\r?\n/);
      lines.forEach((line, idx) => {
        const m = line.match(/^\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*\[(\d+)\s*[—–-]\s*([^\]]+)\]\(([^)]+)\)\s*\|\s*([^|]+)\|\s*[^|]+\|\s*([^|]+)\|/);
        if (!m) return;
        const rawNote = m[5].trim();
        const concept = rawNote
          .replace(/^(solved with guided practice|solved with guidance|completed with provided solution|solved)\s*;\s*/i, "")
          .trim();
        parsed.push({
          date: m[1],
          id: m[2],
          title: m[3].trim(),
          path: m[4].trim(),
          concept: concept || rawNote,
          status: m[6].trim(),
          url: `https://github.com/${USERNAME}/${DSA_REPO}/blob/main/${m[4].trim()}`,
          idx,
        });
      });
    }

    if (solvedCount === null && parsed.length === 0) {
      console.log("Skipping DSA tracker refresh (could not fetch solutions or PROGRESS.md)");
      return null;
    }

    parsed.sort((a, b) => b.date.localeCompare(a.date) || b.idx - a.idx);
    const total = solvedCount ?? parsed.length;
    const nextMilestone = Math.ceil((total + 1) / 25) * 25;
    const solvedLast30 = parsed.filter((p) => {
      const diff = daysBetween(p.date, todayIst);
      return diff >= 0 && diff < 30;
    }).length;
    const latestDate = parsed[0]?.date || "";

    return {
      total,
      nextMilestone,
      solvedLast30,
      latestDate,
      recent: parsed.slice(0, 6),
    };
  } catch (err) {
    console.log(`Skipping DSA tracker refresh: ${err.message}`);
    return null;
  }
}

async function fetchRecentProjectCommits(repos) {
  const skipNames = new Set([USERNAME.toLowerCase(), "your_username", "profile"]);
  const targets = repos
    .filter((r) => !r.fork && !skipNames.has(r.name.toLowerCase()))
    .sort((a, b) => String(b.pushed_at || "").localeCompare(String(a.pushed_at || "")))
    .slice(0, 6);

  const commits = [];
  for (const repo of targets) {
    try {
      const cRes = await fetch(
        `https://api.github.com/repos/${USERNAME}/${repo.name}/commits?per_page=3`,
        { headers: apiHeaders() }
      );
      if (!cRes.ok) continue;
      const list = await cRes.json();
      if (!Array.isArray(list)) continue;
      let addedForRepo = 0;
      for (const c of list) {
        if (addedForRepo >= 2) break;
        if (isBotOrAutoCommit(c)) continue;
        const rawDate = c?.commit?.author?.date || "";
        const date = rawDate.slice(0, 10);
        const message = (c?.commit?.message || "").split("\n")[0].trim();
        if (!date || !message) continue;
        commits.push({
          repo: repo.name,
          shortRepo: shortRepoLabel(repo.name),
          date,
          iso: rawDate,
          message,
          url: c.html_url || `https://github.com/${USERNAME}/${repo.name}`,
        });
        addedForRepo++;
      }
    } catch {
      // ignore single repo fetch failure
    }
  }

  commits.sort((a, b) => b.iso.localeCompare(a.iso));
  return commits.slice(0, 8);
}

function renderDailyProgressSvg(cal, dsa, todayIst, theme) {
  const t = getTheme(theme);
  const w = 960;
  const h = 412;

  const delta7 = cal.sum7 - cal.prevSum7;
  const deltaStr = delta7 === 0 ? "same as prev 7d" : delta7 > 0 ? `+${delta7} vs prev 7d` : `${delta7} vs prev 7d`;
  const kpis = [
    {
      label: "LAST 7 DAYS",
      value: String(cal.sum7),
      sub: `${cal.active7} active · ${deltaStr}`,
      color: t.accent,
    },
    {
      label: "LAST 30 DAYS",
      value: String(cal.sum30),
      sub: `${cal.active30} / 30 active days`,
      color: t.accentAlt,
    },
    {
      label: "CURRENT STREAK",
      value: `${cal.currentStreak}d`,
      sub: `longest streak: ${cal.longestStreak}d`,
      color: t.accentBright,
    },
    dsa
      ? {
          label: "JAVA DSA SOLVED",
          value: String(dsa.total),
          sub: `goal: ${dsa.nextMilestone} · LeetCode`,
          color: t.title,
        }
      : {
          label: "ACTIVE DAYS (365D)",
          value: String(cal.activeDays),
          sub: `of ${cal.days.length} tracked days`,
          color: t.title,
        },
  ];

  const tileW = 211;
  const tileGap = 16;
  const kpiSvg = kpis
    .map((k, idx) => {
      const tx = 34 + idx * (tileW + tileGap);
      return `<g>
        <rect x="${tx}" y="74" width="${tileW}" height="76" rx="8" fill="${t.cardBg}" stroke="${t.cardBorder}" stroke-width="0.9"/>
        <rect x="${tx}" y="74" width="38" height="2.4" rx="1.2" fill="${k.color}" opacity="0.9"/>
        <text x="${tx + 14}" y="97" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" letter-spacing="1.6" fill="${t.muted}">${esc(k.label)}</text>
        <text x="${tx + 14}" y="125" font-family="Georgia, 'Times New Roman', serif" font-size="27" font-weight="600" fill="${t.fg}">${esc(k.value)}</text>
        <text x="${tx + 14}" y="141" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${t.dim}">${esc(truncate(k.sub, 28))}</text>
      </g>`;
    })
    .join("");

  // Left panel: 30-day rolling daily contribution bar chart
  const plotX = 54;
  const plotY = 218;
  const plotW = 536;
  const plotH = 102;
  const baseLineY = plotY + plotH;
  const avg30 = cal.sum30 / 30;
  const scaleMax = Math.max(2, cal.max30);
  const avgY = baseLineY - Math.min(plotH, (avg30 / scaleMax) * plotH);
  const peakIdx = cal.last30.reduce((best, d, i, arr) => (d.count >= arr[best].count ? i : best), 0);

  const slotW = plotW / cal.last30.length;
  const barW = 11.5;
  const barOffset = (slotW - barW) / 2;

  const gridLines = [0.5, 1]
    .map((f) => {
      const gy = baseLineY - plotH * f;
      return `<line x1="${plotX}" y1="${gy.toFixed(1)}" x2="${plotX + plotW}" y2="${gy.toFixed(1)}" stroke="${t.divider}" stroke-width="0.7" stroke-opacity="0.75"/>`;
    })
    .join("");

  const barsSvg = cal.last30
    .map((d, idx) => {
      const bx = plotX + idx * slotW + barOffset;
      if (d.count === 0) {
        return `<rect x="${bx.toFixed(1)}" y="${(baseLineY - 3).toFixed(1)}" width="${barW}" height="3" rx="1.5" fill="${t.track}"><title>${esc(d.date)}: 0 contributions</title></rect>`;
      }
      const bh = Math.max(8, (d.count / scaleMax) * plotH);
      const by = baseLineY - bh;
      const fill = t.dark
        ? d.level >= 4 ? t.accentBright : d.level === 3 ? t.accent : d.level === 2 ? t.levels[2] : t.levels[1]
        : d.level >= 4 ? "#0369a1" : d.level === 3 ? "#0f766e" : d.level === 2 ? "#0d9488" : "#2dd4bf";
      const peakBadge =
        idx === peakIdx && d.count > 0
          ? `<circle cx="${(bx + barW / 2).toFixed(1)}" cy="${(by - 5).toFixed(1)}" r="2.6" fill="${t.accentBright}"/><text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 11).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9" font-weight="600" fill="${t.fg}">${d.count}</text>`
          : "";
      return `<g><rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW}" height="${bh.toFixed(1)}" rx="2.8" fill="${fill}"><title>${esc(d.date)}: ${d.count} ${d.count === 1 ? "contribution" : "contributions"}</title></rect>${peakBadge}</g>`;
    })
    .join("");

  const avgLineSvg =
    avg30 > 0
      ? `<line x1="${plotX}" y1="${avgY.toFixed(1)}" x2="${plotX + plotW}" y2="${avgY.toFixed(1)}" stroke="${t.accentAlt}" stroke-width="0.9" stroke-dasharray="4 4" stroke-opacity="0.72"/>`
      : "";

  const xTickIndices = [0, 7, 14, 21, 29];
  const xTicksSvg = xTickIndices
    .map((idx) => {
      const d = cal.last30[idx];
      if (!d) return "";
      const tx = plotX + idx * slotW + slotW / 2;
      const lbl = idx === 29 ? "Latest" : formatShortDate(d.date);
      return `<text x="${tx.toFixed(1)}" y="${baseLineY + 18}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9" fill="${t.muted}">${esc(lbl)}</text>`;
    })
    .join("");

  // Right panel: weekly cadence (Mon..Sun)
  const maxDow = Math.max(1, ...cal.weekdayTotals);
  const peakDow = cal.weekdayTotals.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
  const dowRows = WEEKDAYS_MON_FIRST.map((dowIdx, rowIdx) => {
    const val = cal.weekdayTotals[dowIdx];
    const ry = 216 + rowIdx * 20;
    const fillW = val === 0 ? 0 : Math.max(6, (val / maxDow) * 184);
    const isPeak = dowIdx === peakDow && val > 0;
    return `<g>
      <text x="644" y="${ry + 8}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="${isPeak ? "700" : "400"}" fill="${isPeak ? t.fg : t.muted}">${WEEKDAYS[dowIdx]}</text>
      <rect x="678" y="${ry}" width="184" height="9" rx="4.5" fill="${t.track}"/>
      ${fillW > 0 ? `<rect x="678" y="${ry}" width="${fillW.toFixed(1)}" height="9" rx="4.5" fill="${isPeak ? t.accent : t.accentAlt}" opacity="${isPeak ? "1" : "0.62"}"/>` : ""}
      <text x="908" y="${ry + 8}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="${isPeak ? "700" : "400"}" fill="${isPeak ? t.title : t.muted}">${val}</text>
    </g>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Daily Progress Tracker for ${USERNAME}">
  <defs>
    <linearGradient id="dp-rule-${theme}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${t.border}" stop-opacity="0.9"/><stop offset="1" stop-color="${t.accentAlt}" stop-opacity="0.22"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" rx="12" fill="${t.bg}"/>
  <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="8" fill="none" stroke="${t.border}" stroke-width="0.9" stroke-opacity="${t.borderOp}"/>
  ${cornerBrackets(w, h, t.title)}
  <text x="36" y="44" font-family="Georgia, 'Times New Roman', serif" font-size="20" font-style="italic" fill="${t.title}">Daily Progress · Live Pulse</text>
  <text x="924" y="43" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" letter-spacing="1.9" fill="${t.muted}">@${USERNAME.toUpperCase()} · IST · UPDATED ${esc(todayIst)}</text>
  <line x1="34" y1="58" x2="926" y2="58" stroke="url(#dp-rule-${theme})" stroke-width="0.9"/>
  ${kpiSvg}
  <rect x="34" y="168" width="576" height="190" rx="8" fill="${t.cardBg}" stroke="${t.cardBorder}" stroke-width="0.9"/>
  <text x="54" y="191" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" letter-spacing="1.8" fill="${t.muted}">30-DAY DAILY CONTRIBUTIONS</text>
  <text x="590" y="191" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${t.dim}">MAX ${cal.max30} · AVG ${avg30.toFixed(1)}/d</text>
  ${gridLines}
  <line x1="${plotX}" y1="${baseLineY}" x2="${plotX + plotW}" y2="${baseLineY}" stroke="${t.divider}" stroke-width="1"/>
  ${avgLineSvg}
  ${barsSvg}
  ${xTicksSvg}
  <rect x="626" y="168" width="300" height="190" rx="8" fill="${t.cardBg}" stroke="${t.cardBorder}" stroke-width="0.9"/>
  <text x="644" y="191" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" letter-spacing="1.8" fill="${t.muted}">WEEKLY RHYTHM</text>
  <text x="908" y="191" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${t.title}">PEAK ${WEEKDAYS[peakDow].toUpperCase()}</text>
  ${dowRows}
  <line x1="34" y1="373" x2="926" y2="373" stroke="${t.divider}" stroke-width="0.7"/>
  <circle cx="41" cy="389" r="3" fill="${t.accent}"/>
  <text x="51" y="392" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${t.muted}">365D WINDOW: ${cal.totalContribs.toLocaleString("en-US")} contributions · ${cal.activeDays} / ${cal.days.length} active days · Peak day: ${cal.maxCount}</text>
  <text x="924" y="392" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${t.dim}">${t.dark ? "Midnight Observatory" : "Glacier Lab"} · auto-synced daily</text>
</svg>
`;
}

function renderDsaTrackerSvg(dsa, todayIst, theme) {
  const t = getTheme(theme);
  const w = 960;
  const h = 278;
  const pct = Math.min(100, Math.round((dsa.total / dsa.nextMilestone) * 100));
  const barW = 264;
  const fillW = Math.max(8, (barW * dsa.total) / dsa.nextMilestone);

  const rows = dsa.recent.slice(0, 5).map((item, idx) => {
    const ry = 110 + idx * 31;
    const rule =
      idx < 4
        ? `<line x1="348" y1="${ry + 11}" x2="926" y2="${ry + 11}" stroke="${t.divider}" stroke-width="0.7" stroke-opacity="0.75"/>`
        : "";
    return `<g>
      <text x="348" y="${ry}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.8" fill="${t.dim}">${esc(formatShortDate(item.date))}</text>
      <text x="404" y="${ry}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.2" font-weight="700" fill="${t.accent}">#${esc(item.id)}</text>
      <text x="450" y="${ry}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.1" fill="${t.fg}">${esc(truncate(item.title, 44))}</text>
      <text x="926" y="${ry}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9" fill="${t.muted}">${esc(truncate(item.concept, 28))}</text>
      ${rule}
    </g>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="DSA and LeetCode Progress Tracker for ${USERNAME}">
  <defs>
    <linearGradient id="dsa-rule-${theme}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${t.border}" stop-opacity="0.9"/><stop offset="1" stop-color="${t.accentAlt}" stop-opacity="0.22"/>
    </linearGradient>
    <linearGradient id="dsa-bar-${theme}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${t.accent}"/><stop offset="1" stop-color="${t.accentBright}"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" rx="12" fill="${t.bg}"/>
  <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="8" fill="none" stroke="${t.border}" stroke-width="0.9" stroke-opacity="${t.borderOp}"/>
  ${cornerBrackets(w, h, t.title)}
  <text x="36" y="42" font-family="Georgia, 'Times New Roman', serif" font-size="19" font-style="italic" fill="${t.title}">DSA &amp; LeetCode Tracker</text>
  <text x="924" y="41" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" letter-spacing="1.8" fill="${t.muted}">@${USERNAME.toUpperCase()}/${DSA_REPO.toUpperCase()}</text>
  <line x1="34" y1="56" x2="926" y2="56" stroke="url(#dsa-rule-${theme})" stroke-width="0.9"/>
  <text x="36" y="84" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" letter-spacing="1.7" fill="${t.muted}">JAVA SOLUTIONS</text>
  <text x="36" y="140" font-family="Georgia, 'Times New Roman', serif" font-size="56" font-weight="600" fill="${t.fg}">${dsa.total}</text>
  <text x="114" y="138" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" fill="${t.muted}">solved</text>
  <rect x="36" y="158" width="${barW}" height="10" rx="5" fill="${t.track}"/>
  <rect x="36" y="158" width="${fillW.toFixed(1)}" height="10" rx="5" fill="url(#dsa-bar-${theme})"/>
  <text x="36" y="182" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.8" fill="${t.fgSub}">${dsa.total} / ${dsa.nextMilestone} toward next milestone (${pct}%)</text>
  <rect x="36" y="198" width="126" height="44" rx="7" fill="${t.cardBg}" stroke="${t.cardBorder}" stroke-width="0.8"/>
  <text x="48" y="216" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="8.5" letter-spacing="1.4" fill="${t.dim}">LAST 30 DAYS</text>
  <text x="48" y="234" font-family="Georgia, 'Times New Roman', serif" font-size="16" font-weight="600" fill="${t.fg}">${dsa.solvedLast30} logged</text>
  <rect x="174" y="198" width="126" height="44" rx="7" fill="${t.cardBg}" stroke="${t.cardBorder}" stroke-width="0.8"/>
  <text x="186" y="216" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="8.5" letter-spacing="1.4" fill="${t.dim}">LATEST ENTRY</text>
  <text x="186" y="234" font-family="Georgia, 'Times New Roman', serif" font-size="16" font-weight="600" fill="${t.fg}">${esc(formatShortDate(dsa.latestDate) || "N/A")}</text>
  <line x1="324" y1="74" x2="324" y2="244" stroke="${t.divider}" stroke-width="0.9"/>
  <text x="348" y="84" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" letter-spacing="1.7" fill="${t.muted}">RECENTLY SOLVED PROBLEMS</text>
  <text x="926" y="84" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${t.accent}">ACCEPTED · JAVA</text>
  ${rows}
  <text x="924" y="261" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9" fill="${t.dim}">Synced from PROGRESS.md &amp; solutions/ · ${esc(todayIst)}</text>
</svg>
`;
}

function renderActivityPulseSvg(commits, todayIst, theme) {
  const t = getTheme(theme);
  const items = commits.slice(0, 6);
  const w = 960;
  const h = 318;
  const spineBottom = items.length > 0 ? 96 + (items.length - 1) * 34 : 200;

  const pillW = 118;
  const msgX = 140 + pillW + 16;
  const maxMsgChars = Math.max(36, Math.floor((922 - msgX) / 6.5));
  const rows = items
    .map((c, idx) => {
      const ry = 98 + idx * 34;
      const dotColor = repoAccentColor(c.repo, t);
      return `<g>
        <text x="104" y="${ry}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10" fill="${idx === 0 ? t.accent : t.muted}">${esc(formatShortDate(c.date))}</text>
        <circle cx="122" cy="${ry - 4}" r="4.5" fill="${dotColor}" stroke="${t.bg}" stroke-width="1.4"/>
        <rect x="140" y="${ry - 14}" width="${pillW}" height="19" rx="5" fill="${t.cardBg}" stroke="${dotColor}" stroke-opacity="0.55" stroke-width="0.8"/>
        <text x="${(140 + pillW / 2).toFixed(1)}" y="${ry - 1}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="600" fill="${dotColor}">${esc(c.shortRepo)}</text>
        <text x="${msgX}" y="${ry}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.8" fill="${idx === 0 ? t.fg : t.fgSub}">${esc(truncate(c.message, maxMsgChars))}</text>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Activity Pulse Live Feed for ${USERNAME}">
  <defs>
    <linearGradient id="ap-rule-${theme}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${t.border}" stop-opacity="0.9"/><stop offset="1" stop-color="${t.accentAlt}" stop-opacity="0.22"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" rx="12" fill="${t.bg}"/>
  <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="8" fill="none" stroke="${t.border}" stroke-width="0.9" stroke-opacity="${t.borderOp}"/>
  ${cornerBrackets(w, h, t.title)}
  <text x="36" y="42" font-family="Georgia, 'Times New Roman', serif" font-size="19" font-style="italic" fill="${t.title}">Activity Pulse · Live Feed</text>
  <text x="924" y="41" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" letter-spacing="1.8" fill="${t.muted}">@${USERNAME.toUpperCase()} · IST · UPDATED ${esc(todayIst)}</text>
  <line x1="34" y1="56" x2="926" y2="56" stroke="url(#ap-rule-${theme})" stroke-width="0.9"/>
  <line x1="122" y1="88" x2="122" y2="${spineBottom}" stroke="${t.divider}" stroke-width="1.3"/>
  ${rows}
  <line x1="34" y1="283" x2="926" y2="283" stroke="${t.divider}" stroke-width="0.7"/>
  <text x="480" y="300" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.2" letter-spacing="0.9" fill="${t.dim}">Live feed across public project &amp; DSA repositories · automated bot SVG refreshes filtered out</text>
</svg>
`;
}

function renderSnakeSvg(cal, theme) {
  const { weeks, monthTicks, totalContribs, activeDays } = cal;
  const COLS = weeks.length;
  const ROWS = 7;
  const dark = theme === "dark";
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

  const cellSize = 14;
  const gap = 3;
  const step = cellSize + gap;
  const padX = 28;
  const padTop = 52;
  const width = padX * 2 + COLS * step - gap;
  const gridH = ROWS * step - gap;
  const height = padTop + gridH + 34;

  const snakePath = [];
  for (let c = 0; c < COLS; c++) {
    if (c % 2 === 0) for (let r = 0; r < ROWS; r++) snakePath.push([c, r]);
    else for (let r = ROWS - 1; r >= 0; r--) snakePath.push([c, r]);
  }
  const totalSteps = snakePath.length;
  const dur = 18;
  const visitAt = new Map();
  snakePath.forEach(([c, r], idx) => visitAt.set(`${c},${r}`, idx));

  const cellsSvg = [];
  const eatenDots = [];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const d = weeks[c]?.[r];
      const x = padX + c * step;
      const y = padTop + r * step;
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
  const barX = padX;
  const barY = padTop + gridH + 16;
  const barW = COLS * step - gap;
  const barH = 4;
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
  const COLS = weeks.length;
  const ROWS = 7;
  const dark = theme === "dark";
  const bg = dark ? "#0b1120" : "#f8fafc";
  const fg = dark ? "#f1f5f9" : "#0f172a";
  const strong = dark ? "#2dd4bf" : "#0f766e";
  const weak = dark ? "#94a3b8" : "#475569";
  const colors = dark
    ? ["#162033", "#115e59", "#0d9488", "#2dd4bf", "#7dd3fc"]
    : ["#e2e8f0", "#99f6e4", "#2dd4bf", "#0d9488", "#0369a1"];
  const borderOp = dark ? "0.38" : "0.42";
  const width = 1280;
  const height = 660;
  const gapScale = 0.86;
  const maxBarH = 115;
  const px = (c, r, z = 0) => [248 + c * 15.8 - r * 14.5, 228 + c * 5.0 + r * 9.8 - z];

  const p00 = px(-0.35, -0.35, -4);
  const p10 = px(COLS - 0.65, -0.35, -4);
  const p11 = px(COLS - 0.65, ROWS - 0.65, -4);
  const p01 = px(-0.35, ROWS - 0.65, -4);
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
      const tA = px(c - s, r - s, h);
      const tB = px(c + s, r - s, h);
      const tC = px(c + s, r + s, h);
      const tD = px(c - s, r + s, h);
      const bB = px(c + s, r - s, 0);
      const bC = px(c + s, r + s, 0);
      const bD = px(c - s, r + s, 0);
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

  const barX = 416;
  const barY = 92;
  const barW = 340;
  const barH = 12;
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
  ${cornerBrackets(800, 286, title)}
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

function updateReadmeMarkers(cal, dsa, recentCommits, todayIst) {
  const readmePath = path.join(MAIN_DIR, "README.md");
  if (!fs.existsSync(readmePath)) return;
  let content = fs.readFileSync(readmePath, "utf8");
  let changed = false;

  const progressStart = "<!-- DAILY_PROGRESS:START -->";
  const progressEnd = "<!-- DAILY_PROGRESS:END -->";
  const sIdx = content.indexOf(progressStart);
  const eIdx = content.indexOf(progressEnd);
  if (sIdx !== -1 && eIdx !== -1 && eIdx > sIdx) {
    const max7 = Math.max(1, ...cal.last7.map((d) => d.count));
    const sevenDayRows = cal.last7
      .slice()
      .reverse()
      .map((d) => {
        const dow = WEEKDAYS[new Date(`${d.date}T00:00:00Z`).getUTCDay()];
        const filled = d.count === 0 ? 0 : Math.max(1, Math.round((d.count / max7) * 10));
        const meter = `${"█".repeat(filled)}${"░".repeat(10 - filled)}`;
        const countLabel = d.count === 0 ? "Rest / Study" : `**${d.count}** ${d.count === 1 ? "contrib" : "contribs"}`;
        return `| \`${d.date}\` | ${dow} | \`${meter}\` | ${countLabel} |`;
      })
      .join("\n");

    const logRows = recentCommits
      .slice(0, 6)
      .map((c) => {
        const safeMsg = truncate(c.message, 68).replace(/\|/g, "\\|");
        return `| \`${c.date}\` | [\`${c.shortRepo}\`](https://github.com/${USERNAME}/${c.repo}) | [${safeMsg}](${c.url}) |`;
      })
      .join("\n");

    const dsaSummary = dsa
      ? ` · **${dsa.total}** Java LeetCode solutions (${dsa.total}/${dsa.nextMilestone} to next goal)`
      : "";

    const blockLines = [
      progressStart,
      "",
      `> **Live Snapshot (${todayIst} IST):** **${cal.sum7}** contribs in last 7d · **${cal.sum30}** in last 30d · **${cal.currentStreak}d** current streak *(best: ${cal.longestStreak}d)*${dsaSummary}`,
      "",
      "<details open>",
      "<summary><strong>View 7-Day Daily Pulse &amp; Recent Engineering Log</strong></summary>",
      "",
      "| Date | Day | Intensity | Output |",
      "| :--- | :--- | :--- | :--- |",
      sevenDayRows,
      "",
    ];

    if (logRows) {
      blockLines.push(
        "| Date | Repository | Latest Real Commit |",
        "| :--- | :--- | :--- |",
        logRows,
        ""
      );
    }

    blockLines.push(
      `<sub><em>Auto-updated daily via GitHub Actions (<code>profile-stats.yml</code>) · bot SVG commits excluded from the engineering log.</em></sub>`,
      "</details>",
      "",
      progressEnd
    );

    const newBlock = blockLines.join("\n");
    const updated = content.slice(0, sIdx) + newBlock + content.slice(eIdx + progressEnd.length);
    if (updated !== content) {
      content = updated;
      changed = true;
    }
  }

  if (dsa) {
    const dsaStart = "<!-- DSA_COUNT:START -->";
    const dsaEnd = "<!-- DSA_COUNT:END -->";
    const dsIdx = content.indexOf(dsaStart);
    const deIdx = content.indexOf(dsaEnd);
    if (dsIdx !== -1 && deIdx !== -1 && deIdx > dsIdx) {
      const replacement = `${dsaStart}**${dsa.total} Java solutions**${dsaEnd}`;
      const updated = content.slice(0, dsIdx) + replacement + content.slice(deIdx + dsaEnd.length);
      if (updated !== content) {
        content = updated;
        changed = true;
      }
    }
  }

  if (changed) {
    fs.writeFileSync(readmePath, content, "utf8");
    console.log("Updated README.md daily progress markers");
  }
}

async function fetchUserAndRepos() {
  const hdrs = apiHeaders();
  try {
    const uRes = await fetch(`https://api.github.com/users/${USERNAME}`, { headers: hdrs });
    const rRes = await fetch(`https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner&sort=pushed`, { headers: hdrs });
    if (!uRes.ok || !rRes.ok) {
      console.log(`Skipping GitHub REST refresh (HTTP ${uRes.status}/${rRes.status})`);
      return null;
    }
    const user = await uRes.json();
    const repos = await rRes.json();
    return { user, repos: Array.isArray(repos) ? repos : [] };
  } catch (err) {
    console.log(`Skipping GitHub REST refresh: ${err.message}`);
    return null;
  }
}

function updateStatsSvgs(user, repos, totalContribs, todayIst) {
  const ownRepos = repos.filter((r) => !r.fork);
  const stars = ownRepos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const forks = ownRepos.reduce((s, r) => s + (r.forks_count || 0), 0);
  const counts = new Map();
  for (const r of ownRepos) if (r.language) counts.set(r.language, (counts.get(r.language) || 0) + 1);
  const totalLang = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
  const topLangs = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count, pct: (count * 100) / totalLang }));
  const stats = {
    publicRepos: user.public_repos ?? ownRepos.length,
    stars,
    forks,
    followers: user.followers ?? 0,
    totalContribs,
    topLangs,
    updatedUtc: todayIst,
  };
  fs.writeFileSync(path.join(MAIN_DIR, "assets", "github-stats.svg"), renderStatsSvg(stats, "dark"), "utf8");
  fs.writeFileSync(path.join(MAIN_DIR, "assets", "github-stats-light.svg"), renderStatsSvg(stats, "light"), "utf8");
  console.log(`Updated stats SVGs (${stats.publicRepos} repos, ${stats.stars} stars, ${stats.totalContribs} contribs)`);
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
  const todayIst = getIstDate();
  const cal = await fetchContributions();
  console.log(
    `Contributions (${USERNAME}): ${cal.totalContribs} total, ${cal.activeDays} active days, 7d=${cal.sum7}, 30d=${cal.sum30}, max=${cal.maxCount}, streak=${cal.currentStreak}/${cal.longestStreak}`
  );

  if (!SKIP_PACMAN) {
    fs.writeFileSync(path.join(OUTPUT_DIR, "snake-dark.svg"), renderSnakeSvg(cal, "dark"), "utf8");
    fs.writeFileSync(path.join(OUTPUT_DIR, "snake.svg"), renderSnakeSvg(cal, "light"), "utf8");
    tryUpdatePacman();
  }

  if (!SKIP_3D) {
    fs.writeFileSync(path.join(MAIN_DIR, "profile-3d-contrib", "profile-dark-teal.svg"), render3dSvg(cal, "dark"), "utf8");
    fs.writeFileSync(path.join(MAIN_DIR, "profile-3d-contrib", "profile-light-teal.svg"), render3dSvg(cal, "light"), "utf8");
    console.log("Updated 3D contribution tower SVGs");
  }

  const dsa = await fetchDsaProgress(todayIst);
  fs.writeFileSync(path.join(MAIN_DIR, "assets", "daily-progress-dark.svg"), renderDailyProgressSvg(cal, dsa, todayIst, "dark"), "utf8");
  fs.writeFileSync(path.join(MAIN_DIR, "assets", "daily-progress-light.svg"), renderDailyProgressSvg(cal, dsa, todayIst, "light"), "utf8");
  console.log("Updated daily progress SVGs");

  if (dsa) {
    fs.writeFileSync(path.join(MAIN_DIR, "assets", "dsa-tracker-dark.svg"), renderDsaTrackerSvg(dsa, todayIst, "dark"), "utf8");
    fs.writeFileSync(path.join(MAIN_DIR, "assets", "dsa-tracker-light.svg"), renderDsaTrackerSvg(dsa, todayIst, "light"), "utf8");
    console.log(`Updated DSA tracker SVGs (${dsa.total} solved, latest=${dsa.latestDate})`);
  }

  const ghData = await fetchUserAndRepos();
  let recentCommits = [];
  if (ghData) {
    updateStatsSvgs(ghData.user, ghData.repos, cal.totalContribs, todayIst);
    recentCommits = await fetchRecentProjectCommits(ghData.repos);
    if (recentCommits.length > 0) {
      const darkFeed = renderActivityPulseSvg(recentCommits, todayIst, "dark");
      const lightFeed = renderActivityPulseSvg(recentCommits, todayIst, "light");
      fs.writeFileSync(path.join(MAIN_DIR, "assets", "activity-pulse-dark.svg"), darkFeed, "utf8");
      fs.writeFileSync(path.join(MAIN_DIR, "assets", "activity-pulse-light.svg"), lightFeed, "utf8");
      fs.writeFileSync(path.join(MAIN_DIR, "metrics.activity.svg"), darkFeed, "utf8");
      console.log(`Updated activity pulse SVGs (${recentCommits.length} real commits)`);
    }
  }

  updateReadmeMarkers(cal, dsa, recentCommits, todayIst);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
