/* ==========================================================================
   PrepMaster Student — Instructions Page Logic
   Shows exact marking scheme, live IST timing / late-join warning,
   keyboard shortcuts, and agreement checkbox before launching exam.html.
   ========================================================================== */

(function () {
  let currentMeta = null;
  let currentTest = null;
  let tickTimer = null;
  let lastRenderedStatus = null;

  function renderPaletteLegend() {
    return `
      <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:10px; margin-top:12px;">
        <div class="legend-item"><span class="legend-chip pal-not-visited">1</span><span>Not visited yet</span></div>
        <div class="legend-item"><span class="legend-chip pal-not-answered">2</span><span>Not answered</span></div>
        <div class="legend-item"><span class="legend-chip pal-answered">3</span><span>Answered</span></div>
        <div class="legend-item"><span class="legend-chip pal-review">4</span><span>Marked for review (unanswered)</span></div>
        <div class="legend-item"><span class="legend-chip pal-answered-review">5</span><span>Answered &amp; marked for review (will be evaluated)</span></div>
      </div>
    `;
  }

  function renderJeeInstructions(test, meta, sched, existingSession) {
    const pos = test.marking?.correct ?? 4;
    const neg = test.marking?.incorrect ?? -1;
    const un = test.marking?.unattempted ?? 0;

    return `
      <div class="instructions-grid">
        <div class="card">
          <div class="test-card-badges mb-2">
            <span class="badge badge-jee">JEE Main Pattern</span>
            <span class="badge badge-practice">${escapeHtml(meta.patternLabel || `Marking: +${pos} / ${neg} / ${un}`)}</span>
          </div>
          <h1>${escapeHtml(test.title)}</h1>
          <p class="muted">${escapeHtml(meta.description || "")}</p>

          ${test.originalContentNotice ? `<div class="callout callout-info mt-3">${escapeHtml(test.originalContentNotice)}</div>` : ""}

          <h2 class="mt-4">Marking Scheme</h2>
          <div class="table-wrap mt-2">
            <table>
              <thead>
                <tr>
                  <th>Section &amp; Type</th>
                  <th>Correct</th>
                  <th>Incorrect</th>
                  <th>Unattempted</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Section A</strong> — Single-correct MCQ</td>
                  <td><strong style="color:var(--success)">+${test.marking?.mcqCorrect ?? pos}</strong></td>
                  <td><strong style="color:var(--danger)">${test.marking?.mcqIncorrect ?? neg}</strong></td>
                  <td>${un}</td>
                </tr>
                <tr>
                  <td><strong>Section B</strong> — Numerical Value (Compulsory)</td>
                  <td><strong style="color:var(--success)">+${test.marking?.numericalCorrect ?? pos}</strong></td>
                  <td><strong style="color:var(--danger)">${test.marking?.numericalIncorrect ?? neg}</strong></td>
                  <td>${un}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="muted mt-2" style="font-size:0.86rem;">
            Follows the current JEE Main Paper 1 rule: both MCQs and compulsory numerical questions carry negative marking (${neg}).
            Questions marked <strong>Answered &amp; Marked for Review</strong> are evaluated just like answered questions.
          </p>

          <h2 class="mt-4">Question Palette Legend</h2>
          ${renderPaletteLegend()}

          <h2 class="mt-4">General Rules</h2>
          <ul class="rule-list mt-2">
            <li>Switch freely between subjects (Physics, Chemistry, Mathematics) using tabs or the question palette.</li>
            <li>For numerical questions, type your answer or use the on-screen keypad (round to the nearest integer when requested).</li>
            <li>Your answers, review marks, and timer are auto-saved in your browser on every action — refreshing the page will <strong>not</strong> lose your work.</li>
            <li>The exam automatically submits when the countdown hits <span class="mono">00:00</span>.</li>
            <li><strong>Not affiliated with NTA.</strong> No personal data is sent anywhere; everything stays on your device.</li>
          </ul>

          <h2 class="mt-4">Keyboard Shortcuts (Optional)</h2>
          <div class="flex-row mt-2" style="font-size:0.88rem; color:var(--text-muted);">
            <span><span class="kbd">1</span>–<span class="kbd">4</span> Select MCQ option</span>
            <span><span class="kbd">S</span> Save &amp; Next</span>
            <span><span class="kbd">M</span> Mark for Review &amp; Next</span>
            <span><span class="kbd">C</span> Clear Response</span>
            <span><span class="kbd">&larr;</span> / <span class="kbd">&rarr;</span> Previous / Next</span>
          </div>
        </div>

        <aside class="card" id="start-panel">
          <h2>Test Schedule &amp; Start</h2>
          <div id="live-status-area" class="mt-2"></div>

          <div class="table-wrap mt-3">
            <table>
              <tbody>
                <tr><th>Subjects</th><td>${escapeHtml((meta.subjects || []).join(", "))}</td></tr>
                <tr><th>Questions</th><td>${meta.questionCount}</td></tr>
                <tr><th>Total Marks</th><td>${meta.totalMarks}</td></tr>
                <tr><th>Full Duration</th><td>${meta.durationMinutes} minutes</td></tr>
                <tr><th>Syllabus</th><td>${escapeHtml(meta.syllabus || "See questions")}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="mt-3" id="action-area"></div>

          <div class="mt-3" style="font-size:0.85rem;">
            <a href="${buildReportMistakeUrl(meta.id, "", "Instructions page")}" target="_blank" rel="noopener noreferrer" class="report-link">Report a mistake in this test</a>
          </div>
        </aside>
      </div>
    `;
  }

  function renderHscInstructions(test, meta) {
    const sectionsRows = (test.sections || [])
      .map(
        (sec) => `
          <tr>
            <td><strong>${escapeHtml(sec.name)}</strong><br/><span class="muted" style="font-size:0.82rem;">${escapeHtml(sec.description || "")}</span></td>
            <td>${sec.attemptRequired} of ${sec.questions.length}</td>
            <td>${sec.marksPerQuestion} mark${sec.marksPerQuestion > 1 ? "s" : ""}</td>
            <td><strong>${sec.attemptRequired * sec.marksPerQuestion}</strong></td>
          </tr>
        `
      )
      .join("");

    return `
      <div class="instructions-grid">
        <div class="card">
          <div class="test-card-badges mb-2">
            <span class="badge badge-hsc">Maharashtra HSC Pattern</span>
            <span class="badge badge-practice">Written on Paper + Self-Check</span>
          </div>
          <h1>${escapeHtml(test.title)}</h1>
          <p class="muted">${escapeHtml(meta.description || "")}</p>

          ${test.originalContentNotice ? `<div class="callout callout-info mt-3">${escapeHtml(test.originalContentNotice)}</div>` : ""}

          <h2 class="mt-4">Board Pattern Sections &amp; Marks</h2>
          <div class="table-wrap mt-2">
            <table>
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Attempt</th>
                  <th>Each</th>
                  <th>Section Marks</th>
                </tr>
              </thead>
              <tbody>${sectionsRows}</tbody>
            </table>
          </div>

          <h2 class="mt-4">How HSC Self-Check Mode Works</h2>
          <ul class="rule-list mt-2">
            <li>Keep a blank notebook/answer sheet and pen ready before starting the timer.</li>
            <li>Write all your answers neatly on paper during the timed exam window.</li>
            <li>You can check off questions on screen as you finish writing them (progress is saved across refreshes).</li>
            <li>When you click <strong>Finish Writing &amp; Open Self-Check</strong> (or when the timer ends), model answers and step-by-step marking rubrics appear.</li>
            <li>Award yourself marks honestly per question. The app automatically respects each section's <em>"attempt any X"</em> limit by counting your best X answers in that section.</li>
            <li><strong>Not affiliated with MSBSHSE (Maharashtra State Board).</strong> All results stay in your browser.</li>
          </ul>
        </div>

        <aside class="card" id="start-panel">
          <h2>Test Schedule &amp; Start</h2>
          <div id="live-status-area" class="mt-2"></div>

          <div class="table-wrap mt-3">
            <table>
              <tbody>
                <tr><th>Subject</th><td>${escapeHtml((meta.subjects || []).join(", "))}</td></tr>
                <tr><th>Total Questions</th><td>${meta.questionCount} (with choices)</td></tr>
                <tr><th>Total Marks</th><td>${meta.totalMarks}</td></tr>
                <tr><th>Full Duration</th><td>${meta.durationMinutes} minutes</td></tr>
                <tr><th>Mode</th><td>Paper + Self-Evaluation</td></tr>
              </tbody>
            </table>
          </div>

          <div class="mt-3" id="action-area"></div>

          <div class="mt-3" style="font-size:0.85rem;">
            <a href="${buildReportMistakeUrl(meta.id, "", "Instructions page")}" target="_blank" rel="noopener noreferrer" class="report-link">Report a mistake in this test</a>
          </div>
        </aside>
      </div>
    `;
  }

  function updateStartPanel() {
    if (!currentMeta) return;
    const statusArea = document.getElementById("live-status-area");
    const actionArea = document.getElementById("action-area");
    if (!statusArea || !actionArea) return;

    const sched = PMSchedule.getStatus(currentMeta);
    const existingSession = PMStorage.getActiveSession(currentMeta.id);

    if (sched.status === "live") {
      const remStr = formatCountdown(sched.remainingMs);
      statusArea.innerHTML = `
        <div class="callout callout-success">
          <strong>Live Now!</strong> Closes at ${escapeHtml(PMSchedule.formatDateTimeIST(new Date(sched.endMs).toISOString()))}.
          <div class="mono mt-1" style="font-weight:700; font-size:1.1rem;">${remStr} remaining</div>
          ${sched.isLateJoin ? `<div class="mt-1" style="font-size:0.85rem;">You are joining after the start time, so you will receive only the remaining time.</div>` : ""}
        </div>
      `;
    } else if (sched.status === "upcoming") {
      statusArea.innerHTML = `
        <div class="callout callout-warning">
          <strong>Not open yet.</strong> Opens on ${escapeHtml(PMSchedule.formatDateTimeIST(currentMeta.startTimeIST))}.
          <div class="mono mt-1" style="font-weight:700; font-size:1.1rem;">Starts in ${formatCountdown(sched.remainingMs)}</div>
        </div>
      `;
    } else {
      statusArea.innerHTML = `
        <div class="callout callout-info">
          <strong>Practice Mode Available.</strong>
          ${currentMeta.startTimeIST && !currentMeta.practiceOnly
            ? `The scheduled window has closed, so you can attempt this test anytime with the full <strong>${currentMeta.durationMinutes} min</strong> timer.`
            : `Attempt anytime with the full <strong>${currentMeta.durationMinutes} min</strong> timer.`}
        </div>
      `;
    }

    if (existingSession) {
      if (!document.getElementById("resume-existing-btn")) {
        actionArea.innerHTML = `
          <div class="callout callout-warning mb-2">
            You already have an unfinished attempt saved in this browser.
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <a id="resume-existing-btn" href="exam.html?id=${encodeURIComponent(currentMeta.id)}" class="btn btn-primary btn-lg">Resume Saved Attempt</a>
            <button type="button" id="restart-fresh-btn" class="btn btn-secondary btn-sm">Discard &amp; Start Fresh</button>
          </div>
        `;
        document.getElementById("restart-fresh-btn").addEventListener("click", () => {
          if (confirm("Discard your saved answers and start a fresh attempt?")) {
            PMStorage.clearActiveSession(currentMeta.id);
            updateStartPanel();
          }
        });
      }
      return;
    }

    if (sched.status === "upcoming") {
      lastRenderedStatus = sched.status;
      actionArea.innerHTML = `
        <button type="button" class="btn btn-secondary btn-lg" style="width:100%;" disabled>
          Waiting for IST Start Time
        </button>
      `;
    } else {
      if (!document.getElementById("start-exam-btn") || lastRenderedStatus !== sched.status) {
        const prevChecked = Boolean(document.getElementById("agree-checkbox")?.checked);
        lastRenderedStatus = sched.status;
        const isLive = sched.status === "live";
        actionArea.innerHTML = `
          <label class="checkbox-row mb-2">
            <input type="checkbox" id="agree-checkbox" ${prevChecked ? "checked" : ""} />
            <span>I have read the instructions and understand this is an independent practice mock saved locally in my browser.</span>
          </label>
          <button type="button" id="start-exam-btn" class="btn ${isLive ? "btn-success" : "btn-primary"} btn-lg" style="width:100%;" ${prevChecked ? "" : "disabled"}>
            ${isLive ? "Start Live Test" : "Start Practice Test"}
          </button>
        `;
        const checkbox = document.getElementById("agree-checkbox");
        const startBtn = document.getElementById("start-exam-btn");
        checkbox.addEventListener("change", () => {
          startBtn.disabled = !checkbox.checked;
        });
        startBtn.addEventListener("click", () => {
          window.location.href = `exam.html?id=${encodeURIComponent(currentMeta.id)}`;
        });
      }
    }
  }

  async function init() {
    const testId = getQueryParam("id");
    const root = document.getElementById("instructions-root");
    const footerReport = document.getElementById("footer-report-link");
    if (footerReport) footerReport.href = buildReportMistakeUrl(testId || "instructions");

    if (!testId) {
      root.innerHTML = `<div class="callout callout-danger"><strong>No test selected.</strong> Please pick a mock exam from the <a href="index.html">Home page</a>.</div>`;
      return;
    }

    try {
      const { meta, test } = await PMData.loadTest(testId);
      currentMeta = meta;
      currentTest = test;
      document.title = `${test.title} — Instructions | PrepMaster Student`;

      const sched = PMSchedule.getStatus(meta);
      const existingSession = PMStorage.getActiveSession(meta.id);
      root.innerHTML = meta.exam === "HSC"
        ? renderHscInstructions(test, meta, sched, existingSession)
        : renderJeeInstructions(test, meta, sched, existingSession);

      updateStartPanel();
      clearInterval(tickTimer);
      tickTimer = setInterval(updateStartPanel, 1000);
    } catch (err) {
      root.innerHTML = `<div class="callout callout-danger"><strong>Could not load test.</strong> ${escapeHtml(err.message)}</div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
