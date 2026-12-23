/* ==========================================================================
   PrepMaster Student — IST (+05:30) Scheduling Engine
   Computes whether a test is Upcoming, Live Now, or Closed (Practice Anytime).
   Late joiners in a live test automatically get ONLY the remaining time.
   ========================================================================== */

const IST_TIMEZONE = "Asia/Kolkata";

const PMSchedule = {
  /**
   * Format the current wall-clock time in IST.
   */
  formatNowIST() {
    const now = new Date();
    const timeStr = new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(now);
    const dateStr = new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIMEZONE,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(now);
    return { timeStr: timeStr.toUpperCase() + " IST", dateStr };
  },

  /**
   * Format an ISO timestamp in IST for display, e.g. "23 Dec 2026, 6:00 PM IST".
   */
  formatDateTimeIST(isoString) {
    if (!isoString) return "Anytime (Practice)";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    const formatted = new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date);
    return formatted.replace(/\bam\b/gi, "AM").replace(/\bpm\b/gi, "PM") + " IST";
  },

  /**
   * Check whether an ISO timestamp falls on today's calendar date in IST.
   */
  isTodayIST(isoString, nowMs = Date.now()) {
    if (!isoString) return false;
    const fmt = (ms) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: IST_TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(ms));
    return fmt(new Date(isoString).getTime()) === fmt(nowMs);
  },

  /**
   * Calculate exact schedule status for a test metadata object.
   * Returns:
   * - status: "practice_only" | "upcoming" | "live" | "closed"
   * - mode: "live" | "practice"
   * - remainingMs: ms until end (when live) or until start (when upcoming)
   * - effectiveDurationSeconds: duration given to a student starting RIGHT NOW
   * - isLateJoin: true if student starts a live test after its IST start time
   */
  getStatus(testMeta, nowMs = Date.now()) {
    const fullDurationSec = (testMeta.durationMinutes || 60) * 60;

    if (testMeta.practiceOnly || !testMeta.startTimeIST) {
      return {
        status: "practice_only",
        mode: "practice",
        startMs: null,
        endMs: null,
        remainingMs: 0,
        effectiveDurationSeconds: fullDurationSec,
        isLateJoin: false,
        isToday: false,
      };
    }

    const startMs = new Date(testMeta.startTimeIST).getTime();
    const endMs = startMs + fullDurationSec * 1000;
    const isToday = this.isTodayIST(testMeta.startTimeIST, nowMs);

    if (nowMs < startMs) {
      return {
        status: "upcoming",
        mode: "live",
        startMs,
        endMs,
        remainingMs: startMs - nowMs,
        effectiveDurationSeconds: fullDurationSec,
        isLateJoin: false,
        isToday,
      };
    }

    if (nowMs >= startMs && nowMs < endMs) {
      const remainingMs = endMs - nowMs;
      return {
        status: "live",
        mode: "live",
        startMs,
        endMs,
        remainingMs,
        effectiveDurationSeconds: Math.max(1, Math.floor(remainingMs / 1000)),
        isLateJoin: nowMs - startMs > 60 * 1000, // more than 1 min late
        isToday: true,
      };
    }

    return {
      status: "closed",
      mode: "practice",
      startMs,
      endMs,
      remainingMs: 0,
      effectiveDurationSeconds: fullDurationSec,
      isLateJoin: false,
      isToday,
    };
  },
};
