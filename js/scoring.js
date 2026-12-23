/* ==========================================================================
   PrepMaster Student — Pure Scoring & Analytics Engine
   Supports JEE Main (+4 / -1 / 0 for BOTH MCQ and Numerical) and HSC Self-Check.
   ========================================================================== */

const PMScoring = {
  /**
   * Check whether a student's numerical answer matches the official answer.
   * Uses exact integer rounding by default (or optional tolerance if specified in JSON).
   */
  isNumericalCorrect(rawResponse, correctValue, tolerance = 0) {
    if (rawResponse === null || rawResponse === undefined) return false;
    const trimmed = String(rawResponse).trim();
    if (trimmed === "" || trimmed === "-" || trimmed === ".") return false;
    const userNum = Number(trimmed);
    const targetNum = Number(correctValue);
    if (!Number.isFinite(userNum) || !Number.isFinite(targetNum)) return false;
    if (tolerance > 0) {
      return Math.abs(userNum - targetNum) <= tolerance;
    }
    return Math.abs(userNum - targetNum) < 1e-9;
  },

  /**
   * Grade a completed JEE session into a complete analysis object saved in localStorage.
   */
  evaluateJeeAttempt(test, meta, session, reason = "manual") {
    const defaultPos = test.marking?.correct ?? 4;
    const defaultNeg = test.marking?.incorrect ?? -1;
    const defaultUn = test.marking?.unattempted ?? 0;

    let totalScore = 0;
    let maxScore = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let totalTimeSpent = 0;

    const subjectMap = new Map();
    const chapterMap = new Map();
    const questionResults = [];

    test.questions.forEach((q, idx) => {
      const state = session.responses?.[q.id] || {};
      const userAnswer = state.answer ?? null;
      const hasAnswer =
        userAnswer !== null && userAnswer !== undefined && String(userAnswer).trim() !== "";
      const timeSec = Math.max(0, Math.round(session.timeSpent?.[q.id] || 0));
      const marked = Boolean(state.markedForReview);

      const posMarks = q.marks ?? (q.section === "B" ? test.marking?.numericalCorrect : test.marking?.mcqCorrect) ?? defaultPos;
      const negMarks = q.negativeMarks ?? (q.section === "B" ? test.marking?.numericalIncorrect : test.marking?.mcqIncorrect) ?? defaultNeg;
      const unMarks = defaultUn;

      maxScore += posMarks;
      totalTimeSpent += timeSec;

      let status = "unattempted";
      let marksAwarded = unMarks;

      if (hasAnswer) {
        let isRight = false;
        if (q.type === "mcq") {
          isRight = Number(userAnswer) === Number(q.correctIndex);
        } else if (q.type === "numerical") {
          isRight = this.isNumericalCorrect(userAnswer, q.correctAnswer, q.tolerance || 0);
        }
        if (isRight) {
          status = "correct";
          marksAwarded = posMarks;
          correctCount++;
        } else {
          status = "incorrect";
          marksAwarded = negMarks;
          incorrectCount++;
        }
      } else {
        unattemptedCount++;
      }

      totalScore += marksAwarded;

      // Subject aggregation
      if (!subjectMap.has(q.subject)) {
        subjectMap.set(q.subject, {
          subject: q.subject,
          total: 0,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          score: 0,
          maxScore: 0,
          timeSec: 0,
        });
      }
      const s = subjectMap.get(q.subject);
      s.total++;
      s[status]++;
      s.score += marksAwarded;
      s.maxScore += posMarks;
      s.timeSec += timeSec;

      // Chapter aggregation
      const chKey = `${q.subject}|||${q.chapter || "General"}`;
      if (!chapterMap.has(chKey)) {
        chapterMap.set(chKey, {
          subject: q.subject,
          chapter: q.chapter || "General",
          total: 0,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          score: 0,
          maxScore: 0,
          timeSec: 0,
        });
      }
      const c = chapterMap.get(chKey);
      c.total++;
      c[status]++;
      c.score += marksAwarded;
      c.maxScore += posMarks;
      c.timeSec += timeSec;

      questionResults.push({
        index: idx + 1,
        id: q.id,
        subject: q.subject,
        section: q.section || (q.type === "numerical" ? "B" : "A"),
        type: q.type,
        chapter: q.chapter || "General",
        difficulty: q.difficulty || "Medium",
        question: q.question,
        options: q.options || null,
        correctIndex: q.type === "mcq" ? q.correctIndex : null,
        correctAnswer: q.type === "numerical" ? q.correctAnswer : null,
        userAnswer: hasAnswer ? userAnswer : null,
        status,
        marksAwarded,
        maxMarks: posMarks,
        negativeMarks: negMarks,
        timeSec,
        markedForReview: marked,
        solution: q.solution || "Solution not provided yet.",
      });
    });

    const attemptedCount = correctCount + incorrectCount;
    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    const avgTimePerQ = test.questions.length > 0 ? Math.round(totalTimeSpent / test.questions.length) : 0;

    const subjectBreakdown = Array.from(subjectMap.values()).map((s) => {
      const att = s.correct + s.incorrect;
      return {
        ...s,
        accuracy: att > 0 ? Math.round((s.correct / att) * 100) : 0,
        avgTimeSec: s.total > 0 ? Math.round(s.timeSec / s.total) : 0,
      };
    });

    const chapterBreakdown = Array.from(chapterMap.values())
      .map((c) => {
        const att = c.correct + c.incorrect;
        return {
          ...c,
          accuracy: att > 0 ? Math.round((c.correct / att) * 100) : 0,
          scorePct: c.maxScore > 0 ? Math.round((c.score / c.maxScore) * 100) : 0,
        };
      })
      .sort((a, b) => a.scorePct - b.scorePct);

    // Weak topics: chapters with incorrect answers or < 60% score ratio
    const weakTopics = chapterBreakdown.filter(
      (c) => (c.incorrect > 0 && c.accuracy < 67) || (c.unattempted > 0 && c.scorePct < 50)
    );

    const attemptId = session.attemptId || `${meta.id}_${Date.now()}`;

    return {
      attemptId,
      testId: meta.id,
      title: test.title || meta.title,
      exam: "JEE",
      mode: session.mode || "practice",
      submitReason: reason,
      startedAt: new Date(session.startedAt).toISOString(),
      submittedAt: new Date().toISOString(),
      durationMinutes: test.durationMinutes || meta.durationMinutes,
      timeSpentSec: totalTimeSpent,
      totalQuestions: test.questions.length,
      attemptedCount,
      correctCount,
      incorrectCount,
      unattemptedCount,
      score: totalScore,
      maxScore,
      percentage: maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0,
      accuracy,
      avgTimePerQ,
      subjectBreakdown,
      chapterBreakdown,
      weakTopics,
      questionResults,
    };
  },
};
