/* ==========================================================================
   PrepMaster Student — JEE Main CBT Exam Engine
   NTA-style subject tabs, 5-state question palette, Mark for Review,
   MCQ + Numerical (with on-screen keypad), keyboard shortcuts,
   per-question time tracking, live IST auto-submit & refresh persistence.
   ========================================================================== */

window.JeeExamEngine = (function () {
  let meta = null;
  let test = null;
  let root = null;
  let session = null;
  let timerInterval = null;
  let isSubmitted = false;

  // Draft answer for the currently visible question (saved immediately on click/type too)
  let subjects = [];
  let questionsById = new Map();

  function hasAnswerValue(val) {
    return val !== null && val !== undefined && String(val).trim() !== "";
  }

  function getQuestionState(qId) {
    if (!session.responses[qId]) {
      session.responses[qId] = {
        visited: false,
        answer: null,
        markedForReview: false,
      };
    }
    return session.responses[qId];
  }

  /**
   * Returns one of the 5 classic CBT palette states.
   */
  function getPaletteStatus(qId) {
    const st = getQuestionState(qId);
    if (!st.visited) return "not-visited";
    const answered = hasAnswerValue(st.answer);
    if (answered && st.markedForReview) return "answered-review";
    if (st.markedForReview) return "review";
    if (answered) return "answered";
    return "not-answered";
  }

  function getSubjectQuestions(subject) {
    return test.questions.filter((q) => q.subject === subject);
  }

  function getCurrentQuestion() {
    return test.questions[session.currentIndex] || test.questions[0];
  }

  function persist() {
    if (!isSubmitted) {
      PMStorage.saveActiveSession(meta.id, session);
    }
  }

  function computeSummaryCounts(questionList = test.questions) {
    const counts = {
      total: questionList.length,
      answered: 0,
      notAnswered: 0,
      review: 0,
      answeredReview: 0,
      notVisited: 0,
    };
    questionList.forEach((q) => {
      const st = getPaletteStatus(q.id);
      if (st === "answered") counts.answered++;
      else if (st === "not-answered") counts.notAnswered++;
      else if (st === "review") counts.review++;
      else if (st === "answered-review") counts.answeredReview++;
      else counts.notVisited++;
    });
    return counts;
  }

  function submitExam(reason = "manual") {
    if (isSubmitted) return;
    isSubmitted = true;
    clearInterval(timerInterval);

    const result = PMScoring.evaluateJeeAttempt(test, meta, session, reason);
    PMStorage.saveResult(result);
    PMStorage.clearActiveSession(meta.id);

    // Redirect cleanly to Analysis
    window.location.href = `analysis.html?attempt=${encodeURIComponent(result.attemptId)}`;
  }

  function openSubmitModal() {
    closeDrawer();
    const modal = document.getElementById("submit-modal");
    const grid = document.getElementById("submit-summary-grid");
    const c = computeSummaryCounts();

    grid.innerHTML = `
      <div class="summary-stat"><span>Total Questions</span><strong>${c.total}</strong></div>
      <div class="summary-stat"><span>Answered</span><strong style="color:var(--success)">${c.answered}</strong></div>
      <div class="summary-stat"><span>Answered &amp; Review</span><strong style="color:var(--pal-review-bg)">${c.answeredReview}</strong></div>
      <div class="summary-stat"><span>Marked (Unanswered)</span><strong style="color:var(--pal-review-bg)">${c.review}</strong></div>
      <div class="summary-stat"><span>Not Answered</span><strong style="color:var(--danger)">${c.notAnswered}</strong></div>
      <div class="summary-stat"><span>Not Visited</span><strong>${c.notVisited}</strong></div>
    `;
    modal.classList.add("open");
    document.getElementById("confirm-submit-btn").focus();
  }

  function closeSubmitModal() {
    const modal = document.getElementById("submit-modal");
    if (modal) modal.classList.remove("open");
  }

  function navigateToIndex(idx) {
    if (idx < 0 || idx >= test.questions.length) return;
    session.currentIndex = idx;
    const q = getCurrentQuestion();
    session.currentSubject = q.subject;
    const st = getQuestionState(q.id);
    st.visited = true;
    persist();
    renderWorkspace();
    closeDrawer();
  }

  function switchSubject(subject) {
    const firstIdx = test.questions.findIndex((q) => q.subject === subject);
    if (firstIdx >= 0) {
      navigateToIndex(firstIdx);
    }
  }

  function setMcqAnswer(optionIdx) {
    const q = getCurrentQuestion();
    if (q.type !== "mcq") return;
    const st = getQuestionState(q.id);
    st.visited = true;
    st.answer = optionIdx;
    persist();
    renderQuestionPanelOnly();
    renderTabsAndPalette();
  }

  function setNumericalAnswer(rawVal) {
    const q = getCurrentQuestion();
    if (q.type !== "numerical") return;
    // Allow optional leading minus, digits, and single decimal point
    let cleaned = String(rawVal).replace(/[^0-9.\-]/g, "");
    if (cleaned.indexOf("-") > 0) {
      cleaned = cleaned.replace(/-/g, "");
    }
    const parts = cleaned.split(".");
    if (parts.length > 2) {
      cleaned = parts[0] + "." + parts.slice(1).join("");
    }
    const st = getQuestionState(q.id);
    st.visited = true;
    st.answer = cleaned;
    persist();
    renderTabsAndPalette();
    return cleaned;
  }

  function saveAndNext() {
    const q = getCurrentQuestion();
    const st = getQuestionState(q.id);
    st.visited = true;
    // Classic CBT behavior: Save & Next clears the "Marked for Review" flag
    if (hasAnswerValue(st.answer)) {
      st.markedForReview = false;
    }
    persist();
    if (session.currentIndex < test.questions.length - 1) {
      navigateToIndex(session.currentIndex + 1);
    } else {
      renderWorkspace();
      showToast("Saved. You are on the last question.");
    }
  }

  function markForReviewAndNext() {
    const q = getCurrentQuestion();
    const st = getQuestionState(q.id);
    st.visited = true;
    st.markedForReview = true;
    persist();
    if (session.currentIndex < test.questions.length - 1) {
      navigateToIndex(session.currentIndex + 1);
    } else {
      renderWorkspace();
      showToast("Marked for review.");
    }
  }

  function clearResponse() {
    const q = getCurrentQuestion();
    const st = getQuestionState(q.id);
    st.answer = null;
    st.markedForReview = false;
    st.visited = true;
    persist();
    renderQuestionPanelOnly();
    renderTabsAndPalette();
    showToast("Response cleared.");
  }

  function openDrawer() {
    document.getElementById("palette-sidebar")?.classList.add("drawer-open");
    document.getElementById("drawer-overlay")?.classList.add("open");
  }

  function closeDrawer() {
    document.getElementById("palette-sidebar")?.classList.remove("drawer-open");
    document.getElementById("drawer-overlay")?.classList.remove("open");
  }

  function updateTimerDisplay() {
    const remSec = Math.max(0, Math.floor((session.endAtMs - Date.now()) / 1000));
    const timerEl = document.getElementById("exam-timer");
    if (timerEl) {
      timerEl.textContent = formatTimer(remSec);
      timerEl.classList.toggle("warning", remSec <= 300 && remSec > 60);
      timerEl.classList.toggle("danger", remSec <= 60);
    }
    const mobileTimerEl = document.getElementById("mobile-timer");
    if (mobileTimerEl) mobileTimerEl.textContent = formatTimer(remSec);

    if (remSec <= 0) {
      showToast("Time is up! Submitting your exam...");
      submitExam("auto_time_up");
    }
  }

  function renderTabsAndPalette() {
    // Subject tabs
    const tabsEl = document.getElementById("subject-tabs");
    if (tabsEl) {
      tabsEl.innerHTML = subjects
        .map((sub) => {
          const qs = getSubjectQuestions(sub);
          const done = qs.filter((q) => hasAnswerValue(getQuestionState(q.id).answer)).length;
          const active = session.currentSubject === sub ? "active" : "";
          return `
            <button type="button" class="subject-tab ${active}" data-subject="${escapeHtml(sub)}" role="tab" aria-selected="${active === "active"}">
              ${escapeHtml(sub)}<span class="tab-count">${done}/${qs.length}</span>
            </button>
          `;
        })
        .join("");
      tabsEl.querySelectorAll("[data-subject]").forEach((btn) => {
        btn.addEventListener("click", () => switchSubject(btn.getAttribute("data-subject")));
      });
    }

    // Palette counts + grid grouped by Section A & Section B
    const subQuestions = getSubjectQuestions(session.currentSubject);
    const allCounts = computeSummaryCounts(test.questions);
    const legendEl = document.getElementById("palette-legend");
    if (legendEl) {
      legendEl.innerHTML = `
        <div class="legend-item"><span class="legend-chip pal-answered">${allCounts.answered}</span><span>Answered</span></div>
        <div class="legend-item"><span class="legend-chip pal-not-answered">${allCounts.notAnswered}</span><span>Not Answered</span></div>
        <div class="legend-item"><span class="legend-chip pal-not-visited">${allCounts.notVisited}</span><span>Not Visited</span></div>
        <div class="legend-item"><span class="legend-chip pal-review">${allCounts.review}</span><span>Marked Review</span></div>
        <div class="legend-item" style="grid-column: span 2;"><span class="legend-chip pal-answered-review">${allCounts.answeredReview}</span><span>Answered &amp; Marked (Evaluated)</span></div>
      `;
    }

    const bodyEl = document.getElementById("palette-sections");
    if (bodyEl) {
      const secA = subQuestions.filter((q) => (q.section || "A") === "A");
      const secB = subQuestions.filter((q) => q.section === "B");

      const renderGroup = (label, list) => {
        if (!list.length) return "";
        const buttons = list
          .map((q) => {
            const globalIdx = test.questions.indexOf(q);
            const status = getPaletteStatus(q.id);
            const isCurrent = globalIdx === session.currentIndex ? "current" : "";
            return `
              <button
                type="button"
                class="palette-btn pal-${status} ${isCurrent}"
                data-goto-idx="${globalIdx}"
                aria-label="Question ${globalIdx + 1}, ${status.replace("-", " ")}"
              >${globalIdx + 1}</button>
            `;
          })
          .join("");
        return `
          <div class="palette-section-title">${escapeHtml(label)}</div>
          <div class="palette-grid">${buttons}</div>
        `;
      };

      bodyEl.innerHTML =
        `<div style="font-weight:700; font-size:0.9rem; margin-bottom:4px;">${escapeHtml(session.currentSubject)} Palette</div>` +
        renderGroup("Section A — MCQ", secA) +
        renderGroup("Section B — Numerical", secB);

      bodyEl.querySelectorAll("[data-goto-idx]").forEach((btn) => {
        btn.addEventListener("click", () => navigateToIndex(Number(btn.getAttribute("data-goto-idx"))));
      });
    }

    const mobileCount = document.getElementById("mobile-answered-summary");
    const totalDone = allCounts.answered + allCounts.answeredReview;
    if (mobileCount) {
      mobileCount.textContent = `${totalDone}/${allCounts.total} answered`;
    }
    const progressFill = document.getElementById("exam-progress-fill");
    if (progressFill && allCounts.total > 0) {
      progressFill.style.width = `${Math.round((totalDone / allCounts.total) * 100)}%`;
    }
  }

  function renderQuestionPanelOnly() {
    const panel = document.getElementById("question-panel");
    if (!panel) return;
    const q = getCurrentQuestion();
    const st = getQuestionState(q.id);
    const qNum = session.currentIndex + 1;
    const isNum = q.type === "numerical";
    const pos = q.marks ?? (q.section === "B" ? test.marking?.numericalCorrect : test.marking?.mcqCorrect) ?? test.marking?.correct ?? 4;
    const neg = q.negativeMarks ?? (q.section === "B" ? test.marking?.numericalIncorrect : test.marking?.mcqIncorrect) ?? test.marking?.incorrect ?? -1;

    let inputHtml = "";
    if (!isNum) {
      const letters = ["A", "B", "C", "D", "E"];
      inputHtml = `
        <div class="options-list" role="radiogroup" aria-label="Answer options">
          ${(q.options || [])
            .map((opt, idx) => {
              const selected = hasAnswerValue(st.answer) && Number(st.answer) === idx;
              return `
                <button
                  type="button"
                  role="radio"
                  aria-checked="${selected}"
                  class="option-item ${selected ? "selected" : ""}"
                  data-option-idx="${idx}"
                >
                  <span class="option-key">${letters[idx] || idx + 1}</span>
                  <span>${escapeHtml(opt)}</span>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    } else {
      const currentVal = hasAnswerValue(st.answer) ? String(st.answer) : "";
      inputHtml = `
        <div class="numerical-box">
          <label for="numerical-input" class="numerical-label">Enter numerical value:</label>
          <input
            type="text"
            inputmode="decimal"
            id="numerical-input"
            class="numerical-input"
            value="${escapeHtml(currentVal)}"
            placeholder="e.g. 20"
            autocomplete="off"
          />
          <div class="numerical-hint">Use your keyboard or the on-screen keypad below. Negative marking applies (${neg}).</div>
          <div class="keypad" aria-label="Numeric keypad">
            ${["7","8","9","4","5","6","1","2","3","-","0","."].map(
              (k) => `<button type="button" class="keypad-btn" data-key="${k}">${k}</button>`
            ).join("")}
            <button type="button" class="keypad-btn wide" data-key="BACK">Backspace</button>
            <button type="button" class="keypad-btn clear" data-key="CLR">Clear</button>
          </div>
        </div>
      `;
    }

    const reportUrl = buildReportMistakeUrl(
      meta.id,
      `Q${qNum} (${q.id}, ${q.subject})`,
      `Chapter: ${q.chapter || "General"}`
    );

    panel.innerHTML = `
      <div class="question-meta-bar">
        <div class="q-number-label">Question ${qNum} of ${test.questions.length}</div>
        <div class="q-meta-tags">
          <span class="badge badge-jee">${escapeHtml(q.subject)}</span>
          <span class="badge badge-practice">Section ${escapeHtml(q.section || (isNum ? "B" : "A"))} • ${isNum ? "Numerical" : "MCQ"}</span>
          <span class="q-marking-pill"><span class="q-marking-plus">+${pos}</span> / <span class="q-marking-minus">${neg}</span></span>
        </div>
      </div>

      <div class="question-body">
        <div class="question-stem">${escapeHtml(q.question)}</div>
        ${inputHtml}
      </div>

      <div class="question-report-row">
        <span>${st.markedForReview ? "★ Marked for review" : "Auto-saved locally"}</span>
        <a href="${reportUrl}" target="_blank" rel="noopener noreferrer" class="report-link">Report a mistake</a>
      </div>

      <div class="question-actions">
        <div class="action-group">
          <button type="button" id="btn-prev" class="btn btn-secondary btn-sm" ${session.currentIndex === 0 ? "disabled" : ""}>&larr; Prev</button>
          <button type="button" id="btn-mark-review" class="btn btn-secondary btn-sm">Mark for Review &amp; Next</button>
          <button type="button" id="btn-clear" class="btn btn-ghost btn-sm">Clear Response</button>
        </div>
        <div class="action-group">
          <button type="button" id="btn-save-next" class="btn btn-primary btn-sm">Save &amp; Next &rarr;</button>
        </div>
      </div>
    `;

    // Wire MCQ options
    panel.querySelectorAll("[data-option-idx]").forEach((btn) => {
      btn.addEventListener("click", () => setMcqAnswer(Number(btn.getAttribute("data-option-idx"))));
    });

    // Wire Numerical input + keypad
    const numInput = document.getElementById("numerical-input");
    if (numInput) {
      numInput.addEventListener("input", () => {
        const cleaned = setNumericalAnswer(numInput.value);
        if (cleaned !== numInput.value) numInput.value = cleaned;
      });
      panel.querySelectorAll("[data-key]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const key = btn.getAttribute("data-key");
          let val = numInput.value || "";
          if (key === "CLR") val = "";
          else if (key === "BACK") val = val.slice(0, -1);
          else if (key === "-") val = val.startsWith("-") ? val.slice(1) : "-" + val;
          else if (key === ".") val = val.includes(".") ? val : val + ".";
          else val = val + key;
          const cleaned = setNumericalAnswer(val);
          numInput.value = cleaned;
          numInput.focus();
        });
      });
    }

    // Wire action buttons
    document.getElementById("btn-prev")?.addEventListener("click", () => navigateToIndex(session.currentIndex - 1));
    document.getElementById("btn-save-next")?.addEventListener("click", saveAndNext);
    document.getElementById("btn-mark-review")?.addEventListener("click", markForReviewAndNext);
    document.getElementById("btn-clear")?.addEventListener("click", clearResponse);
  }

  function renderWorkspace() {
    renderTabsAndPalette();
    renderQuestionPanelOnly();
  }

  function renderShell() {
    const modeLabel = session.mode === "live"
      ? `<span class="badge badge-live"><span class="dot-live"></span> LIVE TEST</span>`
      : `<span class="badge badge-practice">PRACTICE MODE</span>`;

    root.innerHTML = `
      <header class="exam-topbar">
        <div class="exam-topbar-inner">
          <div class="exam-title-group">
            <div class="exam-title-text">${escapeHtml(test.title)}</div>
            <div class="exam-mode-label">
              ${modeLabel}
              <span class="muted exam-autosave-note">Auto-saved in browser</span>
            </div>
          </div>

          <div class="exam-topbar-right">
            <div id="exam-timer" class="exam-timer" aria-label="Time remaining">--:--</div>
            <button type="button" class="theme-toggle btn-sm" data-theme-toggle aria-label="Switch color theme" style="min-height:36px;">
              <span class="theme-icon" aria-hidden="true">☾</span>
            </button>
            <button type="button" id="top-submit-btn" class="btn btn-success btn-sm">Submit</button>
          </div>
        </div>
      </header>

      <div class="subject-tabs-bar">
        <div class="subject-tabs-inner">
          <div id="subject-tabs" class="subject-tabs" role="tablist" aria-label="Subjects"></div>
          <div class="exam-tools-strip">
            <button type="button" class="exam-tool-btn" id="open-paper-btn" title="View full question paper">Question Paper</button>
            <button type="button" class="exam-tool-btn hide-on-mobile" id="open-info-btn" title="View marking scheme & shortcuts">Instructions</button>
            <button type="button" class="exam-tool-btn hide-on-mobile" id="font-dec-btn" aria-label="Decrease question text size" title="Smaller text">A−</button>
            <button type="button" class="exam-tool-btn hide-on-mobile" id="font-inc-btn" aria-label="Increase question text size" title="Larger text">A+</button>
            <button type="button" class="exam-tool-btn hide-on-mobile" id="fullscreen-btn" title="Toggle fullscreen mode">Fullscreen</button>
            <button type="button" class="exam-tool-btn hide-on-mobile" id="toggle-palette-btn" title="Hide or show question palette">Hide Palette</button>
            <a href="index.html" class="exam-tool-btn" id="exit-home-link">Save &amp; Exit</a>
          </div>
        </div>
        <div class="exam-progress-track" aria-hidden="true"><div id="exam-progress-fill" class="exam-progress-fill"></div></div>
      </div>

      <main id="exam-workspace" class="exam-workspace">
        <section id="question-panel" class="question-panel" aria-live="polite"></section>

        <aside id="palette-sidebar" class="palette-sidebar" aria-label="Question palette">
          <div class="palette-header">
            <h2 style="font-size:1rem; margin:0;">Question Palette</h2>
            <button type="button" id="palette-close-btn" class="btn btn-ghost btn-sm palette-close-btn" aria-label="Close palette">&times;</button>
          </div>
          <div id="palette-legend" class="palette-legend"></div>
          <div id="palette-sections"></div>
          <div class="palette-submit-box">
            <button type="button" id="side-submit-btn" class="btn btn-success" style="width:100%;">Submit Test</button>
          </div>
        </aside>
      </main>

      <!-- NTA-style Full Question Paper Modal -->
      <div id="paper-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="paper-modal-title">
        <div class="modal modal-wide">
          <div class="flex-row" style="justify-content:space-between; margin-bottom:10px;">
            <h2 id="paper-modal-title" style="margin:0;">Full Question Paper</h2>
            <button type="button" class="btn btn-ghost btn-sm" id="close-paper-btn" aria-label="Close question paper">&times; Close</button>
          </div>
          <p class="muted" style="font-size:0.86rem; margin-bottom:10px;">Scan the paper quickly and jump directly to any question (your saved progress stays intact).</p>
          <div id="paper-modal-body"></div>
        </div>
      </div>

      <!-- Quick Instructions Modal -->
      <div id="info-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="info-modal-title">
        <div class="modal">
          <div class="flex-row" style="justify-content:space-between; margin-bottom:10px;">
            <h2 id="info-modal-title" style="margin:0;">Quick Instructions &amp; Shortcuts</h2>
            <button type="button" class="btn btn-ghost btn-sm" id="close-info-btn" aria-label="Close instructions">&times; Close</button>
          </div>
          <div class="table-wrap mb-2">
            <table>
              <thead><tr><th>Section</th><th>Correct</th><th>Wrong</th><th>Skipped</th></tr></thead>
              <tbody>
                <tr><td>A — MCQ</td><td style="color:var(--success)"><strong>+${test.marking?.mcqCorrect ?? test.marking?.correct ?? 4}</strong></td><td style="color:var(--danger)"><strong>${test.marking?.mcqIncorrect ?? test.marking?.incorrect ?? -1}</strong></td><td>0</td></tr>
                <tr><td>B — Numerical</td><td style="color:var(--success)"><strong>+${test.marking?.numericalCorrect ?? test.marking?.correct ?? 4}</strong></td><td style="color:var(--danger)"><strong>${test.marking?.numericalIncorrect ?? test.marking?.incorrect ?? -1}</strong></td><td>0</td></tr>
              </tbody>
            </table>
          </div>
          <p style="font-size:0.88rem;" class="muted"><strong>Answered &amp; Marked for Review</strong> questions are evaluated in scoring. Refreshing this page never loses your answers.</p>
          <div class="flex-row mt-2" style="font-size:0.85rem;">
            <span><span class="kbd">1</span>–<span class="kbd">4</span> Option</span>
            <span><span class="kbd">S</span> Save &amp; Next</span>
            <span><span class="kbd">M</span> Mark Review</span>
            <span><span class="kbd">C</span> Clear</span>
            <span><span class="kbd">&larr;</span>/<span class="kbd">&rarr;</span> Move</span>
            <span><span class="kbd">Esc</span> Close modal</span>
          </div>
        </div>
      </div>

      <div id="drawer-overlay" class="drawer-overlay"></div>

      <div class="mobile-exam-bar">
        <div>
          <div id="mobile-answered-summary" style="font-size:0.84rem; font-weight:650;">0/0 answered</div>
          <div id="mobile-timer" class="mono muted" style="font-size:0.78rem;">--:--</div>
        </div>
        <div class="flex-row" style="gap:8px;">
          <button type="button" id="open-palette-btn" class="btn btn-secondary btn-sm">Palette</button>
          <button type="button" id="mobile-submit-btn" class="btn btn-success btn-sm">Submit</button>
        </div>
      </div>
    `;

    // Re-bind theme toggle inside dynamically created header
    const themeBtn = root.querySelector("[data-theme-toggle]");
    if (themeBtn) {
      const updateBtnIcon = () => {
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        themeBtn.querySelector(".theme-icon").textContent = isDark ? "☀" : "☾";
        themeBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
        themeBtn.setAttribute("title", isDark ? "Switch to light mode" : "Switch to dark mode");
      };
      updateBtnIcon();
      themeBtn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        localStorage.setItem("pm_theme", next);
        document.documentElement.setAttribute("data-theme", next);
        updateBtnIcon();
      });
    }

    // Apply saved question font size
    const workspaceEl = document.getElementById("exam-workspace");
    const applyFontSize = (sz) => {
      workspaceEl?.classList.remove("font-sm", "font-lg");
      if (sz === "sm") workspaceEl?.classList.add("font-sm");
      else if (sz === "lg") workspaceEl?.classList.add("font-lg");
      localStorage.setItem("pm_exam_font", sz);
    };
    applyFontSize(localStorage.getItem("pm_exam_font") || "md");
    document.getElementById("font-dec-btn")?.addEventListener("click", () => {
      const cur = localStorage.getItem("pm_exam_font") || "md";
      applyFontSize(cur === "lg" ? "md" : "sm");
    });
    document.getElementById("font-inc-btn")?.addEventListener("click", () => {
      const cur = localStorage.getItem("pm_exam_font") || "md";
      applyFontSize(cur === "sm" ? "md" : "lg");
    });

    // Fullscreen toggle
    document.getElementById("fullscreen-btn")?.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    // Desktop collapsible palette
    document.getElementById("toggle-palette-btn")?.addEventListener("click", (e) => {
      const collapsed = workspaceEl?.classList.toggle("palette-collapsed");
      e.currentTarget.textContent = collapsed ? "Show Palette" : "Hide Palette";
    });

    // Question Paper modal
    const paperModal = document.getElementById("paper-modal");
    const infoModal = document.getElementById("info-modal");
    document.getElementById("open-paper-btn")?.addEventListener("click", () => {
      const body = document.getElementById("paper-modal-body");
      body.innerHTML = subjects
        .map((sub) => {
          const qs = getSubjectQuestions(sub);
          return `
            <h3 class="mt-3" style="padding-bottom:6px; border-bottom:2px solid var(--border);">${escapeHtml(sub)} (${qs.length})</h3>
            ${qs
              .map((q) => {
                const idx = test.questions.indexOf(q);
                const status = getPaletteStatus(q.id);
                return `
                  <div class="paper-preview-item">
                    <div class="flex-row" style="justify-content:space-between; margin-bottom:4px;">
                      <div>
                        <strong>Q${idx + 1}.</strong>
                        <span class="badge badge-practice">Sec ${escapeHtml(q.section || "A")} • ${q.type === "numerical" ? "Numerical" : "MCQ"}</span>
                        <span class="badge badge-practice">${escapeHtml(status.replace("-", " "))}</span>
                      </div>
                      <button type="button" class="btn btn-secondary btn-sm" data-paper-jump="${idx}">Go to Q${idx + 1}</button>
                    </div>
                    <div style="font-size:0.93rem; color:var(--text);">${escapeHtml(q.question)}</div>
                  </div>
                `;
              })
              .join("")}
          `;
        })
        .join("");
      body.querySelectorAll("[data-paper-jump]").forEach((btn) => {
        btn.addEventListener("click", () => {
          paperModal.classList.remove("open");
          navigateToIndex(Number(btn.getAttribute("data-paper-jump")));
        });
      });
      paperModal.classList.add("open");
    });
    document.getElementById("close-paper-btn")?.addEventListener("click", () => paperModal.classList.remove("open"));
    paperModal?.addEventListener("click", (e) => { if (e.target === paperModal) paperModal.classList.remove("open"); });

    // Quick Instructions modal
    document.getElementById("open-info-btn")?.addEventListener("click", () => infoModal.classList.add("open"));
    document.getElementById("close-info-btn")?.addEventListener("click", () => infoModal.classList.remove("open"));
    infoModal?.addEventListener("click", (e) => { if (e.target === infoModal) infoModal.classList.remove("open"); });

    document.getElementById("top-submit-btn")?.addEventListener("click", openSubmitModal);
    document.getElementById("side-submit-btn")?.addEventListener("click", openSubmitModal);
    document.getElementById("mobile-submit-btn")?.addEventListener("click", openSubmitModal);
    document.getElementById("cancel-submit-btn")?.addEventListener("click", closeSubmitModal);
    document.getElementById("confirm-submit-btn")?.addEventListener("click", () => {
      closeSubmitModal();
      submitExam("manual");
    });

    document.getElementById("open-palette-btn")?.addEventListener("click", openDrawer);
    document.getElementById("palette-close-btn")?.addEventListener("click", closeDrawer);
    document.getElementById("drawer-overlay")?.addEventListener("click", closeDrawer);

    document.getElementById("exit-home-link")?.addEventListener("click", () => {
      persist();
      showToast("Progress saved! Resume anytime.");
    });
  }

  function bindKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
      if (isSubmitted) return;
      const anyModalOpen =
        document.getElementById("submit-modal")?.classList.contains("open") ||
        document.getElementById("paper-modal")?.classList.contains("open") ||
        document.getElementById("info-modal")?.classList.contains("open");
      if (e.key === "Escape") {
        closeSubmitModal();
        document.getElementById("paper-modal")?.classList.remove("open");
        document.getElementById("info-modal")?.classList.remove("open");
        closeDrawer();
        return;
      }
      if (anyModalOpen) return;

      const tag = document.activeElement?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (isTyping) {
        if (e.key === "Enter") {
          e.preventDefault();
          saveAndNext();
        }
        return;
      }

      const q = getCurrentQuestion();
      if (["1", "2", "3", "4"].includes(e.key) && q.type === "mcq") {
        e.preventDefault();
        setMcqAnswer(Number(e.key) - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (session.currentIndex < test.questions.length - 1) navigateToIndex(session.currentIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (session.currentIndex > 0) navigateToIndex(session.currentIndex - 1);
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveAndNext();
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        markForReviewAndNext();
      } else if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        clearResponse();
      }
    });
  }

  function initSession() {
    const existing = PMStorage.getActiveSession(meta.id);
    if (existing && existing.exam === "JEE" && existing.endAtMs) {
      session = existing;
      // Ensure live test doesn't get extended past scheduled window
      if (session.mode === "live" && meta.startTimeIST) {
        const scheduledEnd = new Date(meta.startTimeIST).getTime() + meta.durationMinutes * 60000;
        if (session.endAtMs > scheduledEnd) session.endAtMs = scheduledEnd;
      }
      return;
    }

    const sched = PMSchedule.getStatus(meta);
    if (sched.status === "upcoming") {
      // Prevent starting early before IST opening time
      window.location.href = `instructions.html?id=${encodeURIComponent(meta.id)}`;
      return false;
    }

    const now = Date.now();
    const endAtMs = sched.status === "live"
      ? sched.endMs // Late joiner strictly gets remaining live time!
      : now + (test.durationMinutes || meta.durationMinutes) * 60 * 1000;

    session = {
      attemptId: `${meta.id}_${now}`,
      testId: meta.id,
      title: test.title,
      exam: "JEE",
      mode: sched.mode, // "live" or "practice"
      startedAt: now,
      endAtMs,
      currentIndex: 0,
      currentSubject: subjects[0],
      responses: {},
      timeSpent: {},
      updatedAt: now,
    };

    // Mark first question visited
    const firstQ = test.questions[0];
    if (firstQ) {
      session.responses[firstQ.id] = { visited: true, answer: null, markedForReview: false };
    }
    persist();
    return true;
  }

  function start(testMeta, testData, containerEl) {
    meta = testMeta;
    test = testData;
    root = containerEl;
    isSubmitted = false;

    subjects = Array.isArray(test.subjects) && test.subjects.length
      ? test.subjects
      : Array.from(new Set(test.questions.map((q) => q.subject)));

    questionsById = new Map(test.questions.map((q) => [q.id, q]));

    const ok = initSession();
    if (ok === false) return;

    // If time already expired while page was closed/refreshed, auto-submit immediately
    if (Date.now() >= session.endAtMs) {
      submitExam("auto_time_up");
      return;
    }

    // Ensure current question marked visited
    const curr = getCurrentQuestion();
    if (curr) getQuestionState(curr.id).visited = true;

    renderShell();
    renderWorkspace();
    updateTimerDisplay();
    bindKeyboardShortcuts();

    // Tick every second: update countdown + track time spent on current question
    let ticks = 0;
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (isSubmitted) return;
      const q = getCurrentQuestion();
      if (q) {
        session.timeSpent[q.id] = (session.timeSpent[q.id] || 0) + 1;
      }
      ticks++;
      if (ticks % 3 === 0) persist();
      updateTimerDisplay();
    }, 1000);

    // Save latest timeSpent if tab closes or refreshes
    window.addEventListener("beforeunload", () => {
      persist();
    });
  }

  return { start };
})();
