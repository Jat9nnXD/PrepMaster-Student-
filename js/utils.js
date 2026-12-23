/* ==========================================================================
   PrepMaster Student — Shared Helper Utilities
   Beginner-friendly plain JS helpers used across all pages.
   ========================================================================== */

const REPO_ISSUES_URL = "https://github.com/Jat9nnXD/PrepMaster-Student-/issues/new";

/**
 * Safely escape HTML special characters so JSON text never breaks markup.
 */
function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Read a query string parameter from the current URL, e.g. ?id=jee-mock-01
 */
function getQueryParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

/**
 * Format seconds as MM:SS or HH:MM:SS.
 */
function formatTimer(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Format milliseconds countdown for Upcoming tests, e.g. "2d 04h 12m 30s" or "01:45:12".
 */
function formatCountdown(ms) {
  if (ms <= 0) return "00:00:00";
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Format seconds spent on a question as readable text, e.g. "1m 18s" or "42s".
 */
function formatDurationShort(totalSeconds) {
  const sec = Math.max(0, Math.round(totalSeconds || 0));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  if (mins < 60) return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

/**
 * Show a brief non-blocking toast message at the bottom of the screen.
 */
let toastTimer = null;
function showToast(message) {
  let toast = document.getElementById("pm-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "pm-toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

/**
 * Build a pre-filled GitHub Issue link to report a mistake in a test or question.
 * No personal data is added — only the test ID and question label.
 */
function buildReportMistakeUrl(testId, questionLabel, extraContext = "") {
  const title = questionLabel
    ? `[Mistake] ${testId} — ${questionLabel}`
    : `[Mistake] ${testId || "General website issue"}`;
  const lines = [
    `Test ID: ${testId || "N/A"}`,
    questionLabel ? `Question: ${questionLabel}` : "",
    extraContext ? `Details: ${extraContext}` : "",
    "",
    "What seems wrong?",
    "- (Please describe the typo, answer key issue, or calculation error)",
  ].filter(Boolean);
  const params = new URLSearchParams({
    title,
    body: lines.join("\n"),
  });
  return `${REPO_ISSUES_URL}?${params.toString()}`;
}

/**
 * Wire up the responsive mobile navigation menu on standard pages.
 */
function initMobileNav() {
  const toggle = document.getElementById("nav-toggle");
  const menu = document.getElementById("mobile-nav");
  if (!toggle || !menu) return;
  toggle.addEventListener("click", () => {
    const isOpen = menu.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });
}

document.addEventListener("DOMContentLoaded", initMobileNav);
