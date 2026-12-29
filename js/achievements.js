/**
 * Achievement definitions and persistence helpers for
 * Unspool: Dust Archives.
 */

export const ACHIEVEMENTS_KEY = "unspool_achievements_v1";
export const DAILY_KEY = "unspool_daily_v1";

export const ACHIEVEMENTS = [
  {
    id: "first_solve",
    title: "First Unspooling",
    description: "Unspool your first archive seal.",
  },
  {
    id: "optimal_beginner",
    title: "Clockwork Precision",
    description: "Solve Beginner mode in 4 turns or fewer.",
  },
  {
    id: "solve_intermediate",
    title: "Fourth Weight",
    description: "Complete the Intermediate archive (4 spools).",
  },
  {
    id: "solve_expert",
    title: "Master of the Vault",
    description: "Complete the Expert archive (5 spools).",
  },
  {
    id: "used_hint",
    title: "Guided by Dust",
    description: "Consult an archive hint and complete the seal.",
  },
  {
    id: "no_hint_solve",
    title: "Unaided Keeper",
    description: "Solve any archive without using a single hint.",
  },
  {
    id: "daily_challenge",
    title: "Keeper's Vigil",
    description: "Complete today's daily archive challenge.",
  },
];

/**
 * Get today's date key (YYYY-MM-DD).
 * @returns {string}
 */
export function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Load unlocked achievement IDs from localStorage.
 * @returns {string[]}
 */
export function loadAchievements() {
  try {
    const raw = window.localStorage.getItem(ACHIEVEMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Save unlocked achievement IDs to localStorage.
 * @param {string[]} ids
 */
export function saveAchievements(ids) {
  try {
    window.localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Evaluate which new achievements should unlock after a solve.
 * @param {{ mode: string, turns: number, usedHint: boolean }} stats
 * @param {string[]} unlocked
 * @returns {string[]} Newly unlocked achievement IDs.
 */
export function evaluateSolveAchievements(stats, unlocked) {
  const candidates = ["first_solve"];

  if (stats.mode === "beginner" && stats.turns <= 4) {
    candidates.push("optimal_beginner");
  }
  if (stats.mode === "intermediate") {
    candidates.push("solve_intermediate");
  }
  if (stats.mode === "expert") {
    candidates.push("solve_expert");
  }
  if (stats.usedHint) {
    candidates.push("used_hint");
  } else {
    candidates.push("no_hint_solve");
  }

  // Daily challenge: unlock when solving today's archive
  const today = getTodayKey();
  try {
    const lastDaily = window.localStorage.getItem(DAILY_KEY);
    if (lastDaily !== today) {
      window.localStorage.setItem(DAILY_KEY, today);
      candidates.push("daily_challenge");
    }
  } catch {
    candidates.push("daily_challenge");
  }

  return candidates.filter((id) => !unlocked.includes(id));
}
