/**
 * Deterministic date-based Daily Puzzle generator, history tracker,
 * and calendar helpers for Unspool: Dust Archives.
 */

export const DAILY_HISTORY_KEY = "unspool_daily_history_v1";
const EPOCH_UTC = Date.UTC(2026, 0, 1); // Challenge #1 = 2026-01-01

/**
 * Format a Date object as YYYY-MM-DD (local time).
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Compute sequential daily challenge number from a YYYY-MM-DD key.
 * @param {string} dateKey
 * @returns {number}
 */
export function getChallengeNumber(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const currentUtc = Date.UTC(y, m - 1, d);
  const diffDays = Math.floor((currentUtc - EPOCH_UTC) / 86400000);
  return Math.max(1, diffDays + 1);
}

/**
 * Simple deterministic PRNG (Mulberry32) seeded from a date string.
 * @param {string} seedStr
 * @returns {() => number}
 */
function createSeededRandom(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let seed = h >>> 0;
  return () => {
    seed += 0x6d2b79f5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate the deterministic daily puzzle configuration for a given date.
 * Always solvable and unaligned at start.
 * @param {string} [dateKey=formatDateKey()]
 * @returns {{ dateKey: string, number: number, label: string, spools: Array<{current:number,target:number,angle:number}> }}
 */
export function generateDailyPuzzle(dateKey = formatDateKey()) {
  const rand = createSeededRandom(`unspool-daily-${dateKey}`);
  const number = getChallengeNumber(dateKey);
  const spoolCount = rand() > 0.5 ? 4 : 3;

  const spools = Array.from({ length: spoolCount }, () => {
    const target = Math.floor(rand() * 4);
    const offset = 1 + Math.floor(rand() * 3); // 1..3 turns away from target
    const current = (target + offset) % 4;
    return {
      current,
      target,
      angle: current * 90,
    };
  });

  return {
    dateKey,
    number,
    label: `Daily #${number}`,
    spools,
  };
}

/**
 * Load daily history map from localStorage.
 * @returns {Record<string, { number: number, turns: number, solved: boolean }>}
 */
export function loadDailyHistory() {
  try {
    const raw = window.localStorage.getItem(DAILY_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Record a completed daily challenge in localStorage.
 * @param {string} dateKey
 * @param {number} turns
 * @returns {Record<string, { number: number, turns: number, solved: boolean }>}
 */
export function recordDailyCompletion(dateKey, turns) {
  const history = loadDailyHistory();
  const existing = history[dateKey];
  history[dateKey] = {
    number: getChallengeNumber(dateKey),
    turns: existing ? Math.min(existing.turns, turns) : turns,
    solved: true,
  };
  try {
    window.localStorage.setItem(DAILY_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage errors
  }
  return history;
}
