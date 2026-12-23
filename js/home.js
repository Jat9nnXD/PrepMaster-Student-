/* ==========================================================================
   PrepMaster Student — Home Page Logic
   Renders Today's Test, Upcoming Tests (live countdown), Practice Anytime,
   active-session resume banner, and live IST wall clock.
   ========================================================================== */

(function () {
  let allTests = [];
  let activeFilter = "ALL";
  let tickTimer = null;

  function updateIstClock() {
    const { timeStr, dateStr } = PMSchedule.formatNowIST();
    const timeEl = document.getElementById("ist-clock-time");
    const dateEl = document.getElementById("ist-clock-date");
    if (timeEl) timeEl.textContent = timeStr;
    if (dateEl) dateEl.textContent = dateStr;
  }

  function renderResumeBanner() {
    const container = document.getElementById("resume-container");
    if (!container) return;
    const sessions = PMStorage.listActiveSessions();
    const parts = [];

    if (sessions.length > 0) {
      const latest = sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
      const isExpired = latest.endAtMs && Date.now() >= latest.endAtMs;
      const answeredCount = Object.values(latest.responses || {}).filter(
        (r) => r && r.answer !== null && r.answer !== undefined && String(r.answer).trim() !== ""
      ).length;

      const label = isExpired
        ? `Time ended — open to finalize &amp; view result:`
        : `Unfinished attempt saved in this browser:`;
      const actionLabel = isExpired ? "Finalize &amp; View" : "Resume Test";
      const bannerTone = isExpired ? "callout-warning" : "callout-info";

      parts.push(`
        <div class="callout ${bannerTone} resume-banner" role="region" aria-label="Resume active attempt">
          <div>
            <strong>${label}</strong>
            ${escapeHtml(latest.title || latest.testId)}
            <span class="muted">(${latest.mode === "live" ? "Live Test" : "Practice Mode"}${latest.exam === "HSC" ? "" : ` • ${answeredCount} answered`})</span>
          </div>
          <div class="flex-row">
            <a href="exam.html?id=${encodeURIComponent(latest.testId)}" class="btn btn-primary btn-sm">${actionLabel}</a>
            <button type="button" id="discard-session-btn" class="btn btn-secondary btn-sm">Discard</button>
          </div>
        </div>
      `);
    }

    const results = PMStorage.getAllResults();
    const bookmarks = PMStorage.getBookmarks ? PMStorage.getBookmarks() : [];
    if (results.length > 0 || bookmarks.length > 0) {
      const jeeResults = results.filter((r) => r.exam === "JEE" && Number.isFinite(r.accuracy));
      const avgAcc = jeeResults.length
        ? Math.round(jeeResults.reduce((s, r) => s + r.accuracy, 0) / jeeResults.length)
        : null;
      parts.push(`
        <div class="quick-stats-strip" role="region" aria-label="Your local progress summary">
          <div class="quick-stat-item">
            <span class="muted">Saved attempts</span>
            <strong class="mono">${results.length}</strong>
          </div>
          ${avgAcc !== null ? `<div class="quick-stat-item"><span class="muted">Avg JEE accuracy</span><strong class="mono">${avgAcc}%</strong></div>` : ""}
          <div class="quick-stat-item">
            <span class="muted">Bookmarked Qs</span>
            <strong class="mono">${bookmarks.length}</strong>
          </div>
          <a href="results.html" class="btn btn-ghost btn-sm" style="margin-left:auto;">Open History &rarr;</a>
        </div>
      `);
    }

    container.innerHTML = parts.join("");

    const discardBtn = document.getElementById("discard-session-btn");
    if (discardBtn && sessions.length > 0) {
      const latest = sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
      discardBtn.addEventListener("click", () => {
        if (confirm("Discard your unfinished attempt? Your saved answers for this session will be removed.")) {
          PMStorage.clearActiveSession(latest.testId);
          renderResumeBanner();
          showToast("Saved attempt discarded.");
        }
      });
    }
  }

  function buildTestCard(test, sched) {
    const examBadgeClass = test.exam === "HSC" ? "badge-hsc" : "badge-jee";
    const examLabel = test.exam === "HSC" ? "HSC Class 12" : "JEE Main";
    const hasSavedSession = Boolean(PMStorage.getActiveSession(test.id));

    let statusBadge = "";
    let scheduleBoxHtml = "";
    let ctaHtml = "";

    if (sched.status === "live") {
      statusBadge = `<span class="badge badge-live"><span class="dot-live" aria-hidden="true"></span> LIVE NOW</span>`;
      scheduleBoxHtml = `
        <div class="test-schedule-box live">
          <span>Closes ${escapeHtml(PMSchedule.formatDateTimeIST(new Date(sched.endMs).toISOString()))}</span>
          <span class="countdown" data-countdown-end="${sched.endMs}">${formatCountdown(sched.remainingMs)} left</span>
        </div>
      `;
      const btnText = hasSavedSession
        ? "Resume Live Test"
        : sched.isLateJoin
        ? "Join Now (Remaining Time)"
        : "Start Live Test";
      ctaHtml = `<a href="instructions.html?id=${encodeURIComponent(test.id)}" class="btn btn-success">${btnText}</a>`;
    } else if (sched.status === "upcoming") {
      statusBadge = `<span class="badge badge-upcoming">UPCOMING</span>`;
      scheduleBoxHtml = `
        <div class="test-schedule-box">
          <span>Opens ${escapeHtml(PMSchedule.formatDateTimeIST(test.startTimeIST))}</span>
          <span class="countdown" data-countdown-start="${sched.startMs}">Starts in ${formatCountdown(sched.remainingMs)}</span>
        </div>
      `;
      ctaHtml = `<a href="instructions.html?id=${encodeURIComponent(test.id)}" class="btn btn-secondary">View Instructions</a>`;
    } else {
      statusBadge = `<span class="badge badge-practice">PRACTICE MODE</span>`;
      const closedNote = test.startTimeIST && !test.practiceOnly
        ? `Window closed • Originally ${escapeHtml(PMSchedule.formatDateTimeIST(test.startTimeIST))}`
        : "Open anytime • Full duration timer";
      scheduleBoxHtml = `
        <div class="test-schedule-box">
          <span>${closedNote}</span>
        </div>
      `;
      ctaHtml = `<a href="instructions.html?id=${encodeURIComponent(test.id)}" class="btn btn-primary">${hasSavedSession ? "Resume Practice" : "Start Practice"}</a>`;
    }

    const reportUrl = buildReportMistakeUrl(test.id, "", "Card/Listing issue");

    return `
      <article class="test-card ${sched.status === "live" ? "is-live" : ""}">
        <div class="test-card-badges">
          <span class="badge ${examBadgeClass}">${examLabel}</span>
          ${statusBadge}
          <span class="badge badge-practice">${escapeHtml(test.patternLabel || "")}</span>
        </div>

        <h3 class="test-card-title">${escapeHtml(test.title)}</h3>
        <p class="test-card-desc">${escapeHtml(test.description || "")}</p>

        <div class="test-meta-list">
          <span class="test-meta-item"><strong>${test.questionCount}</strong> questions</span>
          <span class="test-meta-item"><strong>${test.totalMarks}</strong> marks</span>
          <span class="test-meta-item"><strong>${test.durationMinutes} min</strong></span>
          <span class="test-meta-item">${escapeHtml((test.subjects || []).join(" • "))}</span>
        </div>

        ${scheduleBoxHtml}

        <div class="test-card-footer">
          ${ctaHtml}
          <a href="${reportUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">Report a mistake</a>
        </div>
      </article>
    `;
  }

  function renderAllSections() {
    const nowMs = Date.now();
    const filtered = activeFilter === "ALL"
      ? allTests
      : allTests.filter((t) => t.exam === activeFilter);

    const todayList = [];
    const upcomingList = [];
    const practiceList = [];

    filtered.forEach((test) => {
      const sched = PMSchedule.getStatus(test, nowMs);
      if (sched.status === "live" || (sched.status === "upcoming" && sched.isToday)) {
        todayList.push({ test, sched });
      } else if (sched.status === "upcoming") {
        upcomingList.push({ test, sched });
      } else {
        practiceList.push({ test, sched });
      }
    });

    upcomingList.sort((a, b) => a.sched.startMs - b.sched.startMs);

    const todayEl = document.getElementById("today-tests-container");
    const upcomingEl = document.getElementById("upcoming-tests-container");
    const practiceEl = document.getElementById("practice-tests-container");

    if (todayEl) {
      todayEl.innerHTML = todayList.length
        ? todayList.map(({ test, sched }) => buildTestCard(test, sched)).join("")
        : `<div class="empty-state"><h3>No live test scheduled right now</h3><p>Check Upcoming Tests below or pick any test from Practice Anytime.</p></div>`;
    }

    if (upcomingEl) {
      upcomingEl.innerHTML = upcomingList.length
        ? upcomingList.map(({ test, sched }) => buildTestCard(test, sched)).join("")
        : `<div class="empty-state"><h3>No upcoming tests in this filter</h3><p>New original mocks are added as JSON files — check back soon or practice anytime below.</p></div>`;
    }

    if (practiceEl) {
      practiceEl.innerHTML = practiceList.length
        ? practiceList.map(({ test, sched }) => buildTestCard(test, sched)).join("")
        : `<div class="empty-state"><h3>No practice tests in this filter yet</h3><p>Completed scheduled tests automatically appear here for anytime practice.</p></div>`;
    }
  }

  function tickCountdowns() {
    updateIstClock();
    const nowMs = Date.now();
    let needsRerender = false;

    document.querySelectorAll("[data-countdown-start]").forEach((el) => {
      const startMs = Number(el.getAttribute("data-countdown-start"));
      const diff = startMs - nowMs;
      if (diff <= 0) {
        needsRerender = true;
      } else {
        el.textContent = `Starts in ${formatCountdown(diff)}`;
      }
    });

    document.querySelectorAll("[data-countdown-end]").forEach((el) => {
      const endMs = Number(el.getAttribute("data-countdown-end"));
      const diff = endMs - nowMs;
      if (diff <= 0) {
        needsRerender = true;
      } else {
        el.textContent = `${formatCountdown(diff)} left`;
      }
    });

    if (needsRerender) {
      renderAllSections();
    }
  }

  function wireFilters() {
    document.querySelectorAll("[data-exam-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.getAttribute("data-exam-filter");
        document.querySelectorAll("[data-exam-filter]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        renderAllSections();
      });
    });
  }

  async function init() {
    updateIstClock();
    wireFilters();
    renderResumeBanner();

    const footerReport = document.getElementById("footer-report-link");
    if (footerReport) footerReport.href = buildReportMistakeUrl("home", "", "Home page feedback");

    try {
      allTests = await PMData.loadIndex();
      renderAllSections();
      clearInterval(tickTimer);
      tickTimer = setInterval(tickCountdowns, 1000);
    } catch (err) {
      console.error(err);
      const msg = `<div class="callout callout-danger"><strong>Unable to load tests.</strong> ${escapeHtml(err.message)} If you opened this file directly with <code>file://</code>, please run a local HTTP server (for example <code>python3 -m http.server</code>) or open it on GitHub Pages.</div>`;
      ["today-tests-container", "upcoming-tests-container", "practice-tests-container"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = msg;
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
