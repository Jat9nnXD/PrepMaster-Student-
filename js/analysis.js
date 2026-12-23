/* ==========================================================================
   PrepMaster Student — Analysis Page Logic
   Score, accuracy, time per question, subject & chapter breakdown,
   weak topics, filterable solutions with Report a Mistake, and Save as PDF.
   Supports both JEE CBT attempts and HSC self-checked board papers.
   ========================================================================== */

(function () {
  let result = null;
  let solFilter = "ALL";

  function barClassForPct(pct) {
    if (pct >= 70) return "good";
    if (pct >= 40) return "mid";
    return "weak";
  }

  function renderJeeAnalysis(r) {
    const letters = ["A", "B", "C", "D", "E"];
    const maxTime = Math.max(30, ...r.questionResults.map((q) => q.timeSec || 0));

    const subjectBars = r.subjectBreakdown
      .map((s) => {
        const pct = s.maxScore > 0 ? Math.max(0, Math.round((s.score / s.maxScore) * 100)) : 0;
        return `
          <div class="bar-row">
            <div class="bar-head">
              <strong>${escapeHtml(s.subject)}</strong>
              <span class="mono">${s.score}/${s.maxScore} (${s.accuracy}% acc • ${formatDurationShort(s.timeSec)})</span>
            </div>
            <div class="bar-track"><div class="bar-fill ${barClassForPct(pct)}" style="width:${pct}%"></div></div>
            <div class="muted" style="font-size:0.78rem; margin-top:3px;">
              ${s.correct} correct • ${s.incorrect} incorrect • ${s.unattempted} unattempted • Avg ${s.avgTimeSec}s/Q
            </div>
          </div>
        `;
      })
      .join("");

    const chapterRows = r.chapterBreakdown
      .map((c) => {
        const pct = Math.max(0, Math.min(100, c.scorePct));
        return `
          <tr>
            <td><strong>${escapeHtml(c.chapter)}</strong><div class="muted" style="font-size:0.78rem;">${escapeHtml(c.subject)}</div></td>
            <td class="mono">${c.correct}/${c.total}</td>
            <td class="mono">${c.score}/${c.maxScore}</td>
            <td class="mono">${c.accuracy}%</td>
            <td class="mono">${formatDurationShort(c.timeSec)}</td>
            <td style="min-width:90px;">
              <div class="bar-track"><div class="bar-fill ${barClassForPct(pct)}" style="width:${pct}%"></div></div>
            </td>
          </tr>
        `;
      })
      .join("");

    const mistakenWeak = r.weakTopics.filter((w) => w.incorrect > 0);
    const skippedOnlyWeak = r.weakTopics.filter((w) => w.incorrect === 0 && w.unattempted > 0);

    let weakHtml = "";
    if (mistakenWeak.length > 0) {
      weakHtml += mistakenWeak
        .map(
          (w) => `
            <div class="weak-item">
              <div>
                <strong>${escapeHtml(w.chapter)}</strong>
                <span style="opacity:0.85;">(${escapeHtml(w.subject)})</span>
                <div style="font-size:0.82rem;">${w.correct} right, ${w.incorrect} wrong, ${w.unattempted} skipped</div>
              </div>
              <span class="mono" style="font-weight:700;">${w.score}/${w.maxScore}</span>
            </div>
          `
        )
        .join("");
    } else if (skippedOnlyWeak.length === 0) {
      weakHtml = `<div class="callout callout-success"><strong>Great job!</strong> No weak chapters detected in this attempt — keep practicing to build speed and consistency.</div>`;
    } else {
      weakHtml = `<div class="callout callout-success"><strong>No negative-marking mistakes!</strong> Focus next on practicing the unattempted chapters listed below.</div>`;
    }

    if (skippedOnlyWeak.length > 0) {
      const names = skippedOnlyWeak.slice(0, 6).map((w) => `${w.chapter}`).join(", ");
      const extra = skippedOnlyWeak.length > 6 ? ` + ${skippedOnlyWeak.length - 6} more` : "";
      weakHtml += `
        <div class="callout callout-info" style="font-size:0.84rem;">
          <strong>Skipped chapters (${skippedOnlyWeak.length}):</strong> ${escapeHtml(names + extra)}.
        </div>
      `;
    }

    const timeChartBars = r.questionResults
      .map((q) => {
        const h = Math.max(6, Math.round(((q.timeSec || 0) / maxTime) * 100));
        return `
          <div class="time-bar-col" title="Q${q.index} (${q.subject}): ${q.timeSec}s — ${q.status}">
            <div class="time-bar-stick ${q.status}" style="height:${h}%"></div>
            <span class="time-bar-lbl">${q.index}</span>
          </div>
        `;
      })
      .join("");

    const reasonBanner = r.submitReason === "auto_time_up"
      ? `<div class="callout callout-warning mb-3"><strong>Auto-submitted:</strong> Your scheduled or practice timer reached <code>00:00</code>, so your saved answers were submitted automatically.</div>`
      : "";

    // ExamGOAL / MathonGo-inspired Strategy Insights
    const avgTimeOf = (status) => {
      const qs = r.questionResults.filter((q) => q.status === status);
      if (!qs.length) return 0;
      return Math.round(qs.reduce((sum, q) => sum + (q.timeSec || 0), 0) / qs.length);
    };
    const avgRightSec = avgTimeOf("correct");
    const avgWrongSec = avgTimeOf("incorrect");
    const avgSkipSec = avgTimeOf("unattempted");
    const negMarksLost = r.questionResults
      .filter((q) => q.status === "incorrect")
      .reduce((sum, q) => sum + Math.abs(q.marksAwarded || 0), 0);
    const timeTrapThreshold = Math.max(60, Math.round((r.avgTimePerQ || 40) * 1.5));
    const timeTraps = r.questionResults.filter(
      (q) => q.status !== "correct" && (q.timeSec || 0) >= timeTrapThreshold
    );

    const timeTrapHtml = timeTraps.length
      ? timeTraps
          .map(
            (q) => `<span class="badge badge-danger">Q${q.index} (${escapeHtml(q.chapter)} — ${formatDurationShort(q.timeSec)})</span>`
          )
          .join(" ")
      : `<span class="muted" style="font-size:0.86rem;">None flagged — nice time discipline!</span>`;

    return `
      <div class="analysis-header">
        <div>
          <div class="test-card-badges mb-2">
            <span class="badge badge-jee">JEE Main</span>
            <span class="badge ${r.mode === "live" ? "badge-live" : "badge-practice"}">${r.mode === "live" ? "Live Test" : "Practice Mode"}</span>
          </div>
          <h1>${escapeHtml(r.title)}</h1>
          <p class="muted">Submitted ${escapeHtml(PMSchedule.formatDateTimeIST(r.submittedAt))} • Saved locally in this browser</p>
        </div>
        <div class="flex-row no-print">
          <button type="button" id="print-pdf-btn" class="btn btn-primary btn-sm">Save as PDF</button>
          <a href="instructions.html?id=${encodeURIComponent(r.testId)}" class="btn btn-secondary btn-sm">Retake Practice</a>
          <a href="results.html" class="btn btn-ghost btn-sm">Past Results</a>
        </div>
      </div>

      ${reasonBanner}

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Total Score</div>
          <div class="kpi-value">${r.score}<span class="muted" style="font-size:1rem;"> / ${r.maxScore}</span></div>
          <div class="kpi-sub">${r.percentage}% overall score</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Accuracy</div>
          <div class="kpi-value">${r.accuracy}%</div>
          <div class="kpi-sub">${r.correctCount} right of ${r.attemptedCount} attempted</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Time Used</div>
          <div class="kpi-value">${formatDurationShort(r.timeSpentSec)}</div>
          <div class="kpi-sub">Avg ${r.avgTimePerQ}s per question</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Negative Penalty</div>
          <div class="kpi-value" style="color:${negMarksLost > 0 ? "var(--danger)" : "var(--success)"};">${negMarksLost > 0 ? `−${negMarksLost}` : "0"}</div>
          <div class="kpi-sub">Marks lost on ${r.incorrectCount} wrong answer${r.incorrectCount === 1 ? "" : "s"}</div>
        </div>
      </div>

      <section class="card mb-3">
        <h2>Time &amp; Accuracy Strategy</h2>
        <div class="summary-stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); margin-top:12px;">
          <div class="summary-stat"><span>Avg on Correct</span><strong style="color:var(--success)">${formatDurationShort(avgRightSec)}</strong></div>
          <div class="summary-stat"><span>Avg on Incorrect</span><strong style="color:var(--danger)">${formatDurationShort(avgWrongSec)}</strong></div>
          <div class="summary-stat"><span>Avg on Skipped</span><strong>${formatDurationShort(avgSkipSec)}</strong></div>
        </div>
        <div class="mt-2" style="font-size:0.88rem;">
          <strong>Time traps (≥${timeTrapThreshold}s on wrong/skipped):</strong>
          <div class="flex-row mt-1" style="gap:6px;">${timeTrapHtml}</div>
        </div>
      </section>

      <div class="two-col-grid">
        <section class="card">
          <h2>Subject Breakdown</h2>
          <div class="mt-3">${subjectBars}</div>
        </section>

        <section class="card">
          <h2>Weak Topics to Revise</h2>
          <p class="muted" style="font-size:0.86rem;">Chapters where accuracy was below 67% or score ratio was under 50%.</p>
          <div class="weak-list mt-2">${weakHtml}</div>
        </section>
      </div>

      <section class="card mb-3">
        <h2>Time Spent per Question</h2>
        <p class="muted" style="font-size:0.86rem;">
          Green = Correct • Red = Incorrect • Gray = Unattempted. Hover or tap a bar for exact seconds.
        </p>
        <div class="time-bars">${timeChartBars}</div>
      </section>

      <section class="card mb-3">
        <h2>Chapter Breakdown</h2>
        <div class="table-wrap mt-2">
          <table>
            <thead>
              <tr>
                <th>Chapter</th>
                <th>Right / Total</th>
                <th>Marks</th>
                <th>Accuracy</th>
                <th>Time</th>
                <th>Strength</th>
              </tr>
            </thead>
            <tbody>${chapterRows}</tbody>
          </table>
        </div>
      </section>

      <section class="section" aria-labelledby="solutions-heading">
        <div class="section-header">
          <div>
            <h2 id="solutions-heading">All Answers &amp; Solutions</h2>
            <p>Review every question alongside your answer, official key, and step-by-step solution. Star tricky questions to save them in your Mistake Notebook.</p>
          </div>
        </div>

        <div class="filter-pills no-print" role="group" aria-label="Filter solutions">
          <button type="button" class="filter-pill active" data-sol-filter="ALL">All (${r.totalQuestions})</button>
          <button type="button" class="filter-pill" data-sol-filter="correct">Correct (${r.correctCount})</button>
          <button type="button" class="filter-pill" data-sol-filter="incorrect">Incorrect (${r.incorrectCount})</button>
          <button type="button" class="filter-pill" data-sol-filter="unattempted">Unattempted (${r.unattemptedCount})</button>
          <button type="button" class="filter-pill" data-sol-filter="marked">Marked for Review</button>
          <button type="button" class="filter-pill" data-sol-filter="bookmarked">★ Bookmarked</button>
        </div>

        <div id="solutions-container" class="solutions-list"></div>
      </section>
    `;
  }

  function renderHscAnalysis(r) {
    const sectionBars = (r.sectionBreakdown || [])
      .map((s) => {
        const pct = s.maxScore > 0 ? Math.round((s.score / s.maxScore) * 100) : 0;
        return `
          <div class="bar-row">
            <div class="bar-head">
              <strong>${escapeHtml(s.sectionName)}</strong>
              <span class="mono">${s.score}/${s.maxScore} (${pct}%)</span>
            </div>
            <div class="bar-track"><div class="bar-fill ${barClassForPct(pct)}" style="width:${pct}%"></div></div>
            <div class="muted" style="font-size:0.78rem; margin-top:3px;">
              Best ${s.countedCount} of ${s.attemptRequired} counted (attempted ${s.gradedCount})
            </div>
          </div>
        `;
      })
      .join("");

    const weakHtml = (r.weakTopics || []).length
      ? r.weakTopics
          .map(
            (w) => `
              <div class="weak-item">
                <div><strong>${escapeHtml(w.chapter)}</strong></div>
                <span class="mono" style="font-weight:700;">${w.score}/${w.maxScore} (${w.pct}%)</span>
              </div>
            `
          )
          .join("")
      : `<div class="callout callout-success"><strong>Strong board preparation!</strong> All evaluated chapters scored 60% or higher.</div>`;

    const solCards = (r.questionResults || [])
      .map(
        (q) => `
          <article class="solution-card ${q.countedInTotal ? (q.awarded >= q.maxMarks ? "status-correct" : q.awarded === 0 ? "status-incorrect" : "status-unattempted") : "status-unattempted"}">
            <div class="sol-head">
              <div class="flex-row" style="gap:8px;">
                <strong>${escapeHtml(q.label)}</strong>
                <span class="badge badge-hsc">${escapeHtml(q.sectionName)}</span>
                <span class="badge badge-practice">${escapeHtml(q.chapter || "General")}</span>
                ${!q.countedInTotal && q.awarded !== null ? `<span class="badge badge-practice">Extra choice (not counted)</span>` : ""}
              </div>
              <span class="mono" style="font-weight:700;">
                ${q.awarded !== null && q.awarded !== undefined ? `${q.awarded} / ${q.maxMarks}` : `Not attempted (/${q.maxMarks})`}
              </span>
            </div>
            <div class="sol-question">${escapeHtml(q.question)}</div>
            <div class="hsc-model-answer">
              <strong>Model Answer:</strong>
              <div class="sol-explanation">${escapeHtml(q.modelAnswer || "")}</div>
              ${(q.rubric || []).length ? `<ul class="hsc-rubric-list">${q.rubric.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}</ul>` : ""}
            </div>
            <div class="sol-footer">
              <span>Self-evaluated board answer</span>
              <a href="${buildReportMistakeUrl(r.testId, q.label, "HSC model answer")}" target="_blank" rel="noopener noreferrer" class="report-link">Report a mistake</a>
            </div>
          </article>
        `
      )
      .join("");

    return `
      <div class="analysis-header">
        <div>
          <div class="test-card-badges mb-2">
            <span class="badge badge-hsc">Maharashtra HSC</span>
            <span class="badge ${r.mode === "live" ? "badge-live" : "badge-practice"}">${r.mode === "live" ? "Live Test" : "Practice Mode"}</span>
          </div>
          <h1>${escapeHtml(r.title)}</h1>
          <p class="muted">Self-checked ${escapeHtml(PMSchedule.formatDateTimeIST(r.submittedAt))} • Saved locally in this browser</p>
        </div>
        <div class="flex-row no-print">
          <button type="button" id="print-pdf-btn" class="btn btn-primary btn-sm">Save as PDF</button>
          <a href="instructions.html?id=${encodeURIComponent(r.testId)}" class="btn btn-secondary btn-sm">Retake Practice</a>
          <a href="results.html" class="btn btn-ghost btn-sm">Past Results</a>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Self-Checked Score</div>
          <div class="kpi-value">${r.score}<span class="muted" style="font-size:1rem;"> / ${r.maxScore}</span></div>
          <div class="kpi-sub">${r.percentage}% overall</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Time Written</div>
          <div class="kpi-value">${formatDurationShort(r.timeSpentSec)}</div>
          <div class="kpi-sub">Of ${r.durationMinutes} min allowed</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Board Status</div>
          <div class="kpi-value" style="font-size:1.3rem;">${r.percentage >= 35 ? "Pass" : "Keep Trying"}</div>
          <div class="kpi-sub">35% theory benchmark</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Mode</div>
          <div class="kpi-value" style="font-size:1.25rem;">Paper</div>
          <div class="kpi-sub">Written &amp; self-graded</div>
        </div>
      </div>

      <div class="two-col-grid">
        <section class="card">
          <h2>Section Breakdown</h2>
          <div class="mt-3">${sectionBars}</div>
        </section>
        <section class="card">
          <h2>Weak Topics to Revise</h2>
          <div class="weak-list mt-2">${weakHtml}</div>
        </section>
      </div>

      <section class="section">
        <h2>Questions &amp; Model Answers</h2>
        <div class="solutions-list mt-2">${solCards}</div>
      </section>
    `;
  }

  function renderJeeSolutions() {
    const container = document.getElementById("solutions-container");
    if (!container || !result) return;
    const letters = ["A", "B", "C", "D", "E"];

    const list = result.questionResults.filter((q) => {
      if (solFilter === "ALL") return true;
      if (solFilter === "marked") return q.markedForReview;
      if (solFilter === "bookmarked") return PMStorage.isBookmarked(result.testId, q.id);
      return q.status === solFilter;
    });

    if (list.length === 0) {
      container.innerHTML = `<div class="empty-state">No questions match this filter.</div>`;
      return;
    }

    container.innerHTML = list
      .map((q) => {
        const isSaved = PMStorage.isBookmarked(result.testId, q.id);
        const statusLabel =
          q.status === "correct"
            ? `<span class="badge badge-live">Correct (+${q.marksAwarded})</span>`
            : q.status === "incorrect"
            ? `<span class="badge badge-danger">Incorrect (${q.marksAwarded})</span>`
            : `<span class="badge badge-practice">Unattempted (0)</span>`;

        let optionsHtml = "";
        if (q.type === "mcq" && Array.isArray(q.options)) {
          optionsHtml = `
            <div class="sol-options">
              ${q.options
                .map((opt, idx) => {
                  const isCorrect = idx === q.correctIndex;
                  const isWrongPick = q.status === "incorrect" && Number(q.userAnswer) === idx;
                  const cls = isCorrect ? "is-correct" : isWrongPick ? "is-wrong-pick" : "";
                  return `<div class="sol-opt ${cls}"><strong>${letters[idx]}.</strong> ${escapeHtml(opt)}${isCorrect ? " ✓" : isWrongPick ? " (Your pick)" : ""}</div>`;
                })
                .join("")}
            </div>
          `;
        }

        const yourAnsText =
          q.userAnswer === null || q.userAnswer === undefined
            ? "Skipped"
            : q.type === "mcq"
            ? `${letters[Number(q.userAnswer)]} (${q.options?.[Number(q.userAnswer)] ?? ""})`
            : String(q.userAnswer);

        const rightAnsText =
          q.type === "mcq"
            ? `${letters[q.correctIndex]} (${q.options?.[q.correctIndex] ?? ""})`
            : String(q.correctAnswer);

        const reportUrl = buildReportMistakeUrl(
          result.testId,
          `Q${q.index} (${q.id}, ${q.subject})`,
          `Analysis page • Chapter: ${q.chapter}`
        );

        return `
          <article class="solution-card status-${q.status}">
            <div class="sol-head">
              <div class="flex-row" style="gap:8px;">
                <strong>Q${q.index}.</strong>
                <span class="badge badge-jee">${escapeHtml(q.subject)}</span>
                <span class="badge badge-practice">${escapeHtml(q.chapter)}</span>
                <span class="badge badge-practice">${q.type === "numerical" ? "Numerical" : "MCQ"}</span>
                ${q.markedForReview ? `<span class="badge badge-info">Marked Review</span>` : ""}
              </div>
              <div class="flex-row" style="gap:8px;">
                <button type="button" class="bookmark-btn no-print ${isSaved ? "saved" : ""}" data-bookmark-qid="${escapeHtml(q.id)}" aria-pressed="${isSaved}">
                  ${isSaved ? "★ Saved" : "☆ Save for Revision"}
                </button>
                ${statusLabel}
              </div>
            </div>

            <div class="sol-question">${escapeHtml(q.question)}</div>
            ${optionsHtml}

            <div class="sol-answer-row">
              <span><strong>Your answer:</strong> ${escapeHtml(yourAnsText)}</span>
              <span><strong>Correct answer:</strong> ${escapeHtml(rightAnsText)}</span>
              <span class="mono"><strong>Time:</strong> ${formatDurationShort(q.timeSec)}</span>
            </div>

            <div class="sol-explanation"><strong>Solution:</strong>\n${escapeHtml(q.solution)}</div>

            <div class="sol-footer">
              <span>Difficulty: ${escapeHtml(q.difficulty || "Medium")}</span>
              <a href="${reportUrl}" target="_blank" rel="noopener noreferrer" class="report-link">Report a mistake</a>
            </div>
          </article>
        `;
      })
      .join("");

    container.querySelectorAll("[data-bookmark-qid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qId = btn.getAttribute("data-bookmark-qid");
        const q = result.questionResults.find((item) => item.id === qId);
        if (!q) return;
        const saved = PMStorage.toggleBookmark({
          testId: result.testId,
          testTitle: result.title,
          id: q.id,
          exam: result.exam,
          subject: q.subject,
          chapter: q.chapter,
          question: q.question,
          correctAnswer:
            q.type === "mcq"
              ? `${letters[q.correctIndex]}. ${q.options?.[q.correctIndex] ?? ""}`
              : String(q.correctAnswer),
          solution: q.solution,
        });
        showToast(saved ? "Saved to Mistake Notebook!" : "Removed from bookmarks.");
        renderJeeSolutions();
      });
    });
  }

  function init() {
    const attemptId = getQueryParam("attempt");
    const root = document.getElementById("analysis-root");

    if (attemptId) {
      result = PMStorage.getResultById(attemptId);
    } else {
      const all = PMStorage.getAllResults();
      result = all[0] || null;
    }

    if (!result) {
      root.innerHTML = `
        <div class="empty-state">
          <h3>No result found</h3>
          <p>This attempt may have been deleted or belongs to a different browser. Complete a test to view its analysis.</p>
          <a href="index.html" class="btn btn-primary mt-2">Go to Home</a>
        </div>
      `;
      return;
    }

    document.title = `${result.title} — Analysis | PrepMaster Student`;
    root.innerHTML = result.exam === "HSC" ? renderHscAnalysis(result) : renderJeeAnalysis(result);

    document.getElementById("print-pdf-btn")?.addEventListener("click", () => {
      window.print();
    });

    if (result.exam !== "HSC") {
      renderJeeSolutions();
      document.querySelectorAll("[data-sol-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          solFilter = btn.getAttribute("data-sol-filter");
          document.querySelectorAll("[data-sol-filter]").forEach((b) => {
            b.classList.toggle("active", b === btn);
          });
          renderJeeSolutions();
        });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
