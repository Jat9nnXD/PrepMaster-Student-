/* ==========================================================================
   PrepMaster Student — Past Results Page Logic
   Reads completed attempts from localStorage, supports filter, view analysis,
   delete individual attempt, clear all, and JSON backup export/import.
   ========================================================================== */

(function () {
  let activeFilter = "ALL";

  function render() {
    const root = document.getElementById("results-root");
    const all = PMStorage.getAllResults();
    const list = activeFilter === "ALL" ? all : all.filter((r) => r.exam === activeFilter);

    const clearBtn = document.getElementById("clear-all-btn");
    const exportBtn = document.getElementById("export-results-btn");
    if (clearBtn) clearBtn.disabled = all.length === 0;
    if (exportBtn) exportBtn.disabled = all.length === 0;

    if (list.length === 0) {
      root.innerHTML = `
        <div class="empty-state">
          <h3>No completed attempts yet</h3>
          <p>Start a mock test from the Home page. Once you submit, your full analysis will automatically appear here.</p>
          <a href="index.html" class="btn btn-primary mt-2">Browse Mock Tests</a>
        </div>
      `;
      return;
    }

    const rows = list
      .map((r) => {
        const badgeClass = r.exam === "HSC" ? "badge-hsc" : "badge-jee";
        const modeBadge = r.mode === "live"
          ? `<span class="badge badge-live">Live</span>`
          : `<span class="badge badge-practice">Practice</span>`;
        const accuracyText = r.exam === "HSC" ? "Self-checked" : `${r.accuracy}%`;
        const dateStr = PMSchedule.formatDateTimeIST(r.submittedAt);

        return `
          <tr>
            <td>
              <strong>${escapeHtml(r.title)}</strong>
              <div class="mt-1 flex-row" style="gap:6px;">
                <span class="badge ${badgeClass}">${escapeHtml(r.exam)}</span>
                ${modeBadge}
              </div>
            </td>
            <td class="mono"><strong>${r.score}</strong> / ${r.maxScore} <span class="muted">(${r.percentage}%)</span></td>
            <td class="mono">${accuracyText}</td>
            <td class="mono">${formatDurationShort(r.timeSpentSec)}</td>
            <td style="font-size:0.84rem; color:var(--text-muted);">${escapeHtml(dateStr)}</td>
            <td>
              <div class="flex-row" style="gap:6px; flex-wrap:nowrap;">
                <a href="analysis.html?attempt=${encodeURIComponent(r.attemptId)}" class="btn btn-primary btn-sm">Analysis</a>
                <button type="button" class="btn btn-ghost btn-sm" data-delete-id="${escapeHtml(r.attemptId)}" style="color:var(--danger);" aria-label="Delete attempt">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    root.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Test</th>
              <th>Score</th>
              <th>Accuracy</th>
              <th>Time Used</th>
              <th>Submitted (IST)</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    root.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete-id");
        if (confirm("Delete this attempt from your browser history?")) {
          PMStorage.deleteResult(id);
          render();
          showToast("Attempt deleted.");
        }
      });
    });
  }

  function wireControls() {
    document.querySelectorAll("[data-res-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.getAttribute("data-res-filter");
        document.querySelectorAll("[data-res-filter]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        render();
      });
    });

    const clearBtn = document.getElementById("clear-all-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (confirm("Clear ALL saved results from this browser? This cannot be undone unless you exported a backup.")) {
          PMStorage.clearAllResults();
          render();
          showToast("All saved results cleared.");
        }
      });
    }

    const exportBtn = document.getElementById("export-results-btn");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        const json = PMStorage.exportResultsJson();
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `prepmaster-results-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Backup JSON downloaded.");
      });
    }

    const importInput = document.getElementById("import-results-input");
    if (importInput) {
      importInput.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const { added, total } = PMStorage.importResultsJson(text);
          render();
          showToast(`Imported ${added} new result(s). Total: ${total}.`);
        } catch (err) {
          alert(`Could not import backup: ${err.message}`);
        } finally {
          importInput.value = "";
        }
      });
    }
  }

  function renderBookmarks() {
    const root = document.getElementById("bookmarks-root");
    const clearBtn = document.getElementById("clear-bookmarks-btn");
    if (!root) return;
    const list = PMStorage.getBookmarks();
    if (clearBtn) clearBtn.disabled = list.length === 0;

    if (list.length === 0) {
      root.innerHTML = `<div class="empty-state"><h3>No bookmarked questions yet</h3><p>Click <strong>☆ Save for Revision</strong> on any question in your test Analysis to collect tricky problems here.</p></div>`;
      return;
    }

    root.innerHTML = `
      <div class="solutions-list">
        ${list
          .map(
            (b) => `
              <article class="card">
                <div class="flex-row" style="justify-content:space-between; margin-bottom:8px;">
                  <div class="flex-row" style="gap:6px;">
                    <span class="badge badge-jee">${escapeHtml(b.subject || b.exam)}</span>
                    <span class="badge badge-practice">${escapeHtml(b.chapter || "General")}</span>
                    <span class="muted" style="font-size:0.8rem;">${escapeHtml(b.testTitle || b.testId)}</span>
                  </div>
                  <button type="button" class="btn btn-ghost btn-sm" data-unbm-test="${escapeHtml(b.testId)}" data-unbm-id="${escapeHtml(b.id)}" style="color:var(--danger);">Remove</button>
                </div>
                <div style="font-size:0.97rem; margin-bottom:8px; white-space:pre-wrap;">${escapeHtml(b.question)}</div>
                <div class="callout callout-success" style="font-size:0.88rem; white-space:pre-wrap;"><strong>Answer:</strong> ${escapeHtml(b.correctAnswer)}\n\n<strong>Solution:</strong> ${escapeHtml(b.solution || "")}</div>
              </article>
            `
          )
          .join("")}
      </div>
    `;

    root.querySelectorAll("[data-unbm-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        PMStorage.toggleBookmark({
          testId: btn.getAttribute("data-unbm-test"),
          id: btn.getAttribute("data-unbm-id"),
        });
        renderBookmarks();
        showToast("Bookmark removed.");
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    wireControls();
    render();
    renderBookmarks();
    document.getElementById("clear-bookmarks-btn")?.addEventListener("click", () => {
      if (confirm("Remove all bookmarked questions from this browser?")) {
        PMStorage.clearBookmarks();
        renderBookmarks();
        showToast("Bookmarks cleared.");
      }
    });
  });
})();
