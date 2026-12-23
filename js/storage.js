/* ==========================================================================
   PrepMaster Student — Browser-Only Storage (localStorage)
   No server, no login, no personal data collected.
   Everything stays on the student's own device.
   ========================================================================== */

const PM_STORAGE_KEYS = {
  activeSessionPrefix: "pm_session_",
  results: "pm_results_v1",
  bookmarks: "pm_bookmarks_v1",
};

const PMStorage = {
  /**
   * Safe JSON read from localStorage.
   */
  _read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      console.warn("Could not read localStorage key:", key, err);
      return fallback;
    }
  },

  /**
   * Safe JSON write to localStorage.
   */
  _write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn("Could not save to localStorage:", key, err);
      return false;
    }
  },

  /* ---------- Active In-Progress Exam Sessions ---------- */

  getActiveSession(testId) {
    return this._read(PM_STORAGE_KEYS.activeSessionPrefix + testId, null);
  },

  saveActiveSession(testId, session) {
    session.updatedAt = Date.now();
    return this._write(PM_STORAGE_KEYS.activeSessionPrefix + testId, session);
  },

  clearActiveSession(testId) {
    try {
      localStorage.removeItem(PM_STORAGE_KEYS.activeSessionPrefix + testId);
    } catch (err) {
      console.warn("Could not clear session:", err);
    }
  },

  listActiveSessions() {
    const sessions = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(PM_STORAGE_KEYS.activeSessionPrefix)) {
          const data = this._read(key, null);
          if (data && data.testId) sessions.push(data);
        }
      }
    } catch (err) {
      console.warn("Could not list sessions:", err);
    }
    return sessions;
  },

  /* ---------- Completed Past Results ---------- */

  getAllResults() {
    const list = this._read(PM_STORAGE_KEYS.results, []);
    return Array.isArray(list) ? list : [];
  },

  getResultById(attemptId) {
    return this.getAllResults().find((r) => r.attemptId === attemptId) || null;
  },

  saveResult(result) {
    const list = this.getAllResults();
    // Avoid duplicates if auto-submit runs twice
    const existingIdx = list.findIndex((r) => r.attemptId === result.attemptId);
    if (existingIdx >= 0) {
      list[existingIdx] = result;
    } else {
      list.unshift(result);
    }
    return this._write(PM_STORAGE_KEYS.results, list);
  },

  deleteResult(attemptId) {
    const filtered = this.getAllResults().filter((r) => r.attemptId !== attemptId);
    return this._write(PM_STORAGE_KEYS.results, filtered);
  },

  clearAllResults() {
    return this._write(PM_STORAGE_KEYS.results, []);
  },

  exportResultsJson() {
    return JSON.stringify(
      {
        app: "PrepMaster Student",
        version: 1,
        exportedAt: new Date().toISOString(),
        results: this.getAllResults(),
      },
      null,
      2
    );
  },

  importResultsJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    const incoming = Array.isArray(parsed) ? parsed : parsed.results;
    if (!Array.isArray(incoming)) {
      throw new Error("Invalid backup file format.");
    }
    const existing = this.getAllResults();
    const byId = new Map(existing.map((item) => [item.attemptId, item]));
    let added = 0;
    incoming.forEach((item) => {
      if (item && item.attemptId && item.testId && !byId.has(item.attemptId)) {
        byId.set(item.attemptId, item);
        added++;
      }
    });
    const merged = Array.from(byId.values()).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
    this._write(PM_STORAGE_KEYS.results, merged);
    return { added, total: merged.length };
  },

  /* ---------- Revision Bookmarks (Personal Mistake Notebook) ---------- */

  getBookmarks() {
    const list = this._read(PM_STORAGE_KEYS.bookmarks, []);
    return Array.isArray(list) ? list : [];
  },

  isBookmarked(testId, qId) {
    const key = `${testId}::${qId}`;
    return this.getBookmarks().some((b) => b.key === key);
  },

  toggleBookmark(entry) {
    const key = `${entry.testId}::${entry.id}`;
    const list = this.getBookmarks();
    const idx = list.findIndex((b) => b.key === key);
    let saved = false;
    if (idx >= 0) {
      list.splice(idx, 1);
      saved = false;
    } else {
      list.unshift({ ...entry, key, savedAt: new Date().toISOString() });
      saved = true;
    }
    this._write(PM_STORAGE_KEYS.bookmarks, list);
    return saved;
  },

  clearBookmarks() {
    return this._write(PM_STORAGE_KEYS.bookmarks, []);
  },
};
