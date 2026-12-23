/* ==========================================================================
   PrepMaster Student — Maharashtra HSC (Class 12) Written & Self-Check Engine
   Two-phase workflow:
   1. Writing Phase: timed board-pattern paper with "Done on paper" checklist
      and clean printable question paper view (hides model answers).
   2. Self-Check Phase: reveals model answers & marking rubrics, awards marks
      per question, automatically counts the BEST `attemptRequired` answers in
      each section, and saves a full breakdown to localStorage.
   ========================================================================== */

window.HscExamEngine = (function () {
  let meta = null;
  let test = null;
  let root = null;
  let session = null;
  let timerInterval = null;
  let isSubmitted = false;

  function persist() {
    if (!isSubmitted) {
      PMStorage.saveActiveSession(meta.id, session);
    }
  }

  /**
   * For a given section, determine which graded questions count toward total
   * (best `attemptRequired` scores — matching real board "attempt any X" rules).
   */
  function evaluateSection(sec) {
    const attemptReq = sec.attemptRequired ?? sec.questions.length;
    const perQ = sec.marksPerQuestion ?? 1;
    const maxScore = attemptReq * perQ;

    const entries = sec.questions.map((q) => {
      const raw = session.grades[q.id];
      const graded = raw !== undefined && raw !== null && raw !== "";
      return {
        q,
        graded,
        awarded: graded ? Number(raw) : null,
        maxMarks: q.marks ?? perQ,
      };
    });

    // Sort graded entries descending to pick best `attemptRequired`
    const countedIds = new Set(
      entries
        .filter((e) => e.graded)
        .sort((a, b) => b.awarded - a.awarded)
        .slice(0, attemptReq)
        .map((e) => e.q.id)
    );

    const score = entries
      .filter((e) => countedIds.has(e.q.id))
      .reduce((sum, e) => sum + e.awarded, 0);

    const gradedCount = entries.filter((e) => e.graded).length;
    const writtenCount = sec.questions.filter((q) => Boolean(session.written[q.id])).length;

    return {
      sectionId: sec.id,
      sectionName: sec.name,
      attemptRequired: attemptReq,
      totalQuestions: sec.questions.length,
      maxScore,
      score: Math.round(score * 100) / 100,
      gradedCount,
      countedCount: countedIds.size,
      writtenCount,
      countedIds,
      entries,
    };
  }

  function computeFullTotals() {
    const sectionResults = (test.sections || []).map((sec) => evaluateSection(sec));
    const totalScore = Math.round(sectionResults.reduce((s, x) => s + x.score, 0) * 100) / 100;
    const maxScore = sectionResults.reduce((s, x) => s + x.maxScore, 0);
    return { sectionResults, totalScore, maxScore };
  }

  function buildScoreButtons(maxMarks) {
    const steps = [];
    if (maxMarks <= 1) {
      steps.push(0, 1);
    } else if (maxMarks <= 2) {
      steps.push(0, 0.5, 1, 1.5, 2);
    } else if (maxMarks <= 3) {
      steps.push(0, 1, 1.5, 2, 2.5, 3);
    } else {
      for (let v = 0; v <= maxMarks; v += 0.5) {
        if (v === 0 || v === maxMarks || v % 1 === 0 || (maxMarks <= 4 && v === maxMarks - 0.5)) {
          steps.push(v);
        }
      }
      if (!steps.includes(maxMarks)) steps.push(maxMarks);
    }
    return Array.from(new Set(steps)).sort((a, b) => a - b);
  }

  function finishWritingAndOpenSelfCheck(reason = "manual") {
    clearInterval(timerInterval);
    session.phase = "selfcheck";
    session.writingEndedAt = Date.now();
    session.submitReason = reason;
    // Default ungraded questions to null (student grades them explicitly)
    persist();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (reason === "auto_time_up") {
      showToast("Writing time is up! Model answers are now open for self-check.");
    } else {
      showToast("Self-check mode opened. Compare your paper with model answers.");
    }
  }

  function submitSelfCheck() {
    if (isSubmitted) return;
    const { sectionResults, totalScore, maxScore } = computeFullTotals();
    const totalGraded = sectionResults.reduce((s, x) => s + x.gradedCount, 0);
    if (totalGraded === 0 && !confirm("You haven't awarded marks to any question yet. Submit with 0 marks?")) {
      return;
    }

    isSubmitted = true;
    clearInterval(timerInterval);

    const chapterMap = new Map();
    const questionResults = [];

    sectionResults.forEach((sr) => {
      sr.entries.forEach(({ q, awarded, maxMarks }) => {
        const countedInTotal = sr.countedIds.has(q.id);
        questionResults.push({
          id: q.id,
          label: q.label || q.id,
          sectionName: sr.sectionName,
          chapter: q.chapter || "General",
          question: q.question,
          modelAnswer: q.modelAnswer || "",
          rubric: q.rubric || [],
          awarded,
          maxMarks,
          countedInTotal,
        });

        if (countedInTotal) {
          const ch = q.chapter || "General";
          if (!chapterMap.has(ch)) {
            chapterMap.set(ch, { chapter: ch, score: 0, maxScore: 0 });
          }
          const c = chapterMap.get(ch);
          c.score = Math.round((c.score + awarded) * 100) / 100;
          c.maxScore += maxMarks;
        }
      });
    });

    const chapterBreakdown = Array.from(chapterMap.values()).map((c) => ({
      ...c,
      pct: c.maxScore > 0 ? Math.round((c.score / c.maxScore) * 100) : 0,
    }));

    const weakTopics = chapterBreakdown
      .filter((c) => c.pct < 60)
      .sort((a, b) => a.pct - b.pct);

    const result = {
      attemptId: session.attemptId || `${meta.id}_${Date.now()}`,
      testId: meta.id,
      title: test.title || meta.title,
      exam: "HSC",
      mode: session.mode || "practice",
      submitReason: session.submitReason || "manual",
      startedAt: new Date(session.startedAt).toISOString(),
      submittedAt: new Date().toISOString(),
      durationMinutes: test.durationMinutes || meta.durationMinutes,
      timeSpentSec: session.timeSpentSec || 0,
      score: totalScore,
      maxScore,
      percentage: maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0,
      sectionBreakdown: sectionResults.map((sr) => ({
        sectionName: sr.sectionName,
        attemptRequired: sr.attemptRequired,
        gradedCount: sr.gradedCount,
        countedCount: sr.countedCount,
        score: sr.score,
        maxScore: sr.maxScore,
      })),
      chapterBreakdown,
      weakTopics,
      questionResults,
    };

    PMStorage.saveResult(result);
    PMStorage.clearActiveSession(meta.id);
    window.location.href = `analysis.html?attempt=${encodeURIComponent(result.attemptId)}`;
  }

  function updateTimerDisplay() {
    if (session.phase !== "writing") return;
    const remSec = Math.max(0, Math.floor((session.endAtMs - Date.now()) / 1000));
    const timerEl = document.getElementById("hsc-timer");
    if (timerEl) {
      timerEl.textContent = formatTimer(remSec);
      timerEl.classList.toggle("warning", remSec <= 300 && remSec > 60);
      timerEl.classList.toggle("danger", remSec <= 60);
    }
    if (remSec <= 0) {
      finishWritingAndOpenSelfCheck("auto_time_up");
    }
  }

  function render() {
    const isSelfCheck = session.phase === "selfcheck";
    const { sectionResults, totalScore, maxScore } = computeFullTotals();
    const modeLabel = session.mode === "live"
      ? `<span class="badge badge-live"><span class="dot-live"></span> LIVE TEST</span>`
      : `<span class="badge badge-practice">PRACTICE MODE</span>`;

    const sectionsHtml = (test.sections || [])
      .map((sec, sIdx) => {
        const sr = sectionResults[sIdx];
        const statusText = isSelfCheck
          ? `Score: ${sr.score} / ${sr.maxScore} (best ${sr.countedCount} of ${sr.attemptRequired} counted)`
          : `Checked off: ${sr.writtenCount} / ${sr.attemptRequired} required (${sr.totalQuestions} given)`;

        const qHtml = sec.questions
          .map((q) => {
            const perQ = q.marks ?? sec.marksPerQuestion ?? 1;
            const isWritten = Boolean(session.written[q.id]);
            const rawGrade = session.grades[q.id];
            const isGraded = rawGrade !== undefined && rawGrade !== null && rawGrade !== "";
            const isCounted = sr.countedIds.has(q.id);
            const reportUrl = buildReportMistakeUrl(meta.id, q.label || q.id, `HSC ${sec.name}`);

            const optionsHtml = Array.isArray(q.options) && q.options.length
              ? `<div class="hsc-options">${q.options.map((o, i) => `<div><strong>(${String.fromCharCode(97 + i)})</strong> ${escapeHtml(o)}</div>`).join("")}</div>`
              : "";

            const writingControl = !isSelfCheck
              ? `
                <div class="flex-row no-print" style="justify-content:space-between; margin-top:8px;">
                  <label class="hsc-progress-check">
                    <input type="checkbox" data-written-id="${escapeHtml(q.id)}" ${isWritten ? "checked" : ""} />
                    <span>Written on paper</span>
                  </label>
                  <a href="${reportUrl}" target="_blank" rel="noopener noreferrer" class="report-link" style="font-size:0.82rem;">Report a mistake</a>
                </div>
              `
              : `
                <div class="hsc-model-answer">
                  <strong>Model Answer:</strong>
                  <div class="sol-explanation">${escapeHtml(q.modelAnswer || "")}</div>
                  ${(q.rubric || []).length ? `<div class="mt-2" style="font-size:0.86rem;"><strong>Marking Points:</strong><ul class="hsc-rubric-list">${q.rubric.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}</ul></div>` : ""}
                </div>
                <div class="hsc-grading-controls no-print">
                  <span style="font-size:0.86rem; font-weight:650; margin-right:4px;">Award marks:</span>
                  ${buildScoreButtons(perQ)
                    .map((val) => {
                      const active = isGraded && Number(rawGrade) === val ? "active" : "";
                      return `<button type="button" class="hsc-score-btn ${active}" data-grade-q="${escapeHtml(q.id)}" data-grade-val="${val}">${val}</button>`;
                    })
                    .join("")}
                  ${isGraded ? `<button type="button" class="btn btn-ghost btn-sm" data-grade-clear="${escapeHtml(q.id)}">Clear</button>` : ""}
                  ${isGraded && !isCounted ? `<span class="badge badge-practice">Extra choice (not counted)</span>` : ""}
                  <a href="${reportUrl}" target="_blank" rel="noopener noreferrer" class="report-link" style="font-size:0.8rem; margin-left:auto;">Report a mistake</a>
                </div>
              `;

            return `
              <div class="hsc-question-row">
                <div class="hsc-q-header">
                  <span class="hsc-q-label">${escapeHtml(q.label || q.id)}</span>
                  <div class="flex-row" style="gap:6px;">
                    <span class="badge badge-practice">${escapeHtml(q.chapter || "General")}</span>
                    <span class="hsc-q-marks">${perQ} mark${perQ > 1 ? "s" : ""}</span>
                  </div>
                </div>
                <div class="hsc-q-text">${escapeHtml(q.question)}</div>
                ${optionsHtml}
                ${writingControl}
              </div>
            `;
          })
          .join("");

        return `
          <section class="hsc-section-card">
            <div class="hsc-section-head">
              <div>
                <h2 style="margin:0;">${escapeHtml(sec.name)}</h2>
                <div class="muted" style="font-size:0.88rem; margin-top:2px;">${escapeHtml(sec.description || `Attempt any ${sec.attemptRequired} of ${sec.questions.length}`)}</div>
              </div>
              <span class="badge badge-hsc mono" data-section-badge="${escapeHtml(sec.id)}">${escapeHtml(statusText)}</span>
            </div>
            ${qHtml}
          </section>
        `;
      })
      .join("");

    const rightControls = isSelfCheck
      ? `<span class="badge badge-hsc mono" style="font-size:0.88rem;">${totalScore} / ${maxScore}</span>`
      : `<div id="hsc-timer" class="exam-timer" aria-label="Writing time remaining">--:--</div>`;

    root.innerHTML = `
      <header class="exam-topbar no-print">
        <div class="exam-topbar-inner">
          <div class="exam-title-group">
            <div class="exam-title-text">${escapeHtml(test.title)}</div>
            <div class="exam-mode-label">
              ${modeLabel}
              <span class="badge badge-hsc">${isSelfCheck ? "Self-Check Phase" : "Write on Paper"}</span>
            </div>
          </div>

          <div class="exam-topbar-right">
            ${rightControls}
            <button type="button" class="theme-toggle btn-sm" data-theme-toggle aria-label="Switch color theme" style="min-height:36px;">
              <span class="theme-icon" aria-hidden="true">☾</span>
            </button>
            <a href="index.html" class="btn btn-ghost btn-sm" id="hsc-exit-link">Exit</a>
          </div>
        </div>
      </header>

      <div class="hsc-container">
        <div class="print-only-header">
          <strong>${escapeHtml(test.title)}</strong>
          <div style="font-size:9pt; color:#4b5563;">Maharashtra HSC Pattern Practice Paper • ${maxScore} Marks • ${test.durationMinutes} min • Not affiliated with MSBSHSE</div>
        </div>

        <div class="callout ${isSelfCheck ? "callout-success" : "callout-info"} mb-3 no-print">
          ${isSelfCheck
            ? `<strong>Self-Check Mode:</strong> Compare your written paper honestly against each model answer and marking point below. Each section automatically counts your <strong>best required attempts</strong>.`
            : `<strong>Written Paper Mode:</strong> Write your answers on a sheet of paper while the timer runs. Check off each question as you complete it, then click <strong>Finish Writing &amp; Open Self-Check</strong> to reveal model answers.`}
        </div>

        <div class="flex-row mb-3 no-print" style="justify-content:space-between;">
          <button type="button" id="hsc-print-btn" class="btn btn-secondary btn-sm">Print Question Paper</button>
          ${!isSelfCheck ? `<button type="button" id="hsc-open-check-top" class="btn btn-primary btn-sm">Finish Writing &amp; Open Self-Check &rarr;</button>` : ""}
        </div>

        ${sectionsHtml}

        <div class="hsc-sticky-score no-print">
          <div>
            ${isSelfCheck
              ? `<div class="muted" style="font-size:0.8rem;">Live Board Total (respecting internal choice)</div><div class="mono" style="font-size:1.3rem; font-weight:800;">${totalScore} / ${maxScore} <span class="muted" style="font-size:0.9rem;">(${maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0}%)</span></div>`
              : `<div style="font-weight:650;">Done writing on paper?</div><div class="muted" style="font-size:0.82rem;">Timer and checkboxes are auto-saved in your browser.</div>`}
          </div>
          <div class="flex-row">
            ${isSelfCheck
              ? `<button type="button" id="hsc-submit-final" class="btn btn-success">Finish &amp; Save Analysis</button>`
              : `<button type="button" id="hsc-open-check-bottom" class="btn btn-primary">Finish Writing &amp; Open Self-Check &rarr;</button>`}
          </div>
        </div>
      </div>
    `;

    // Bind theme toggle
    const themeBtn = root.querySelector("[data-theme-toggle]");
    if (themeBtn) {
      const updateIcon = () => {
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        themeBtn.querySelector(".theme-icon").textContent = isDark ? "☀" : "☾";
        themeBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
      };
      updateIcon();
      themeBtn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        localStorage.setItem("pm_theme", next);
        document.documentElement.setAttribute("data-theme", next);
        updateIcon();
      });
    }

    document.getElementById("hsc-print-btn")?.addEventListener("click", () => window.print());
    document.getElementById("hsc-exit-link")?.addEventListener("click", () => {
      persist();
      showToast("Progress saved! Resume anytime.");
    });

    // Writing checkboxes (update badge in-place to preserve keyboard focus)
    root.querySelectorAll("[data-written-id]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const qId = cb.getAttribute("data-written-id");
        session.written[qId] = cb.checked;
        persist();
        (test.sections || []).forEach((sec) => {
          const badge = root.querySelector(`[data-section-badge="${CSS.escape(sec.id)}"]`);
          if (badge) {
            const sr = evaluateSection(sec);
            badge.textContent = `Checked off: ${sr.writtenCount} / ${sr.attemptRequired} required (${sr.totalQuestions} given)`;
          }
        });
      });
    });

    // Transition to Self-Check
    const openCheck = () => {
      if (confirm("Finished writing on paper? This will pause the writing timer and reveal the model answers for self-evaluation.")) {
        finishWritingAndOpenSelfCheck("manual");
      }
    };
    document.getElementById("hsc-open-check-top")?.addEventListener("click", openCheck);
    document.getElementById("hsc-open-check-bottom")?.addEventListener("click", openCheck);

    // Grading buttons
    root.querySelectorAll("[data-grade-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qId = btn.getAttribute("data-grade-q");
        const val = Number(btn.getAttribute("data-grade-val"));
        session.grades[qId] = val;
        persist();
        render();
      });
    });

    root.querySelectorAll("[data-grade-clear]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qId = btn.getAttribute("data-grade-clear");
        delete session.grades[qId];
        persist();
        render();
      });
    });

    document.getElementById("hsc-submit-final")?.addEventListener("click", submitSelfCheck);
    updateTimerDisplay();
  }

  function initSession() {
    const existing = PMStorage.getActiveSession(meta.id);
    if (existing && existing.exam === "HSC") {
      session = existing;
      session.written = session.written || {};
      session.grades = session.grades || {};
      session.responses = session.responses || {};
      if (session.phase === "writing" && session.mode === "live" && meta.startTimeIST) {
        const scheduledEnd = new Date(meta.startTimeIST).getTime() + meta.durationMinutes * 60000;
        if (session.endAtMs > scheduledEnd) session.endAtMs = scheduledEnd;
      }
      return true;
    }

    const sched = PMSchedule.getStatus(meta);
    if (sched.status === "upcoming") {
      window.location.href = `instructions.html?id=${encodeURIComponent(meta.id)}`;
      return false;
    }

    const now = Date.now();
    const endAtMs = sched.status === "live"
      ? sched.endMs
      : now + (test.durationMinutes || meta.durationMinutes) * 60 * 1000;

    session = {
      attemptId: `${meta.id}_${now}`,
      testId: meta.id,
      title: test.title,
      exam: "HSC",
      mode: sched.mode,
      phase: "writing",
      startedAt: now,
      endAtMs,
      timeSpentSec: 0,
      written: {},
      grades: {},
      responses: {},
      updatedAt: now,
    };
    persist();
    return true;
  }

  function start(testMeta, testData, containerEl) {
    meta = testMeta;
    test = testData;
    root = containerEl;
    isSubmitted = false;

    const ok = initSession();
    if (!ok) return;

    if (session.phase === "writing" && Date.now() >= session.endAtMs) {
      session.phase = "selfcheck";
      session.submitReason = "auto_time_up";
      persist();
    }

    render();

    let ticks = 0;
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (isSubmitted || session.phase !== "writing") return;
      session.timeSpentSec = (session.timeSpentSec || 0) + 1;
      ticks++;
      if (ticks % 3 === 0) persist();
      updateTimerDisplay();
    }, 1000);

    window.addEventListener("beforeunload", persist);
  }

  return { start };
})();
