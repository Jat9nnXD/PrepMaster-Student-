# How to Add New Mock Tests (Beginner's Guide)

Every test on **PrepMaster Student** is stored as a single plain `.json` file inside `data/tests/` and listed in `data/tests-index.json`. No coding, build tools, or database are required!

> **Content rule:** Only add **original questions** or questions you have explicit permission to publish. Never copy copyrighted coaching material or invent fake "previous-year" exam papers.

---

## Step 1: Create your test JSON file

Save a new file inside `data/tests/`, using lowercase letters, numbers, and hyphens. Examples:
- `data/tests/jee-mock-03.json`
- `data/tests/hsc-chemistry-01.json`

### Template A — JEE Main Test (`"exam": "JEE"`)

Use `"section": "A"` for single-correct MCQs and `"section": "B"` for numerical value questions.
The current JEE Main Paper 1 scheme is **+4** for correct, **−1** for incorrect, and **0** for unattempted in **both** sections.

```json
{
  "id": "jee-mock-03",
  "title": "JEE Main Mock 03 — Mechanics & Algebra",
  "exam": "JEE",
  "durationMinutes": 60,
  "totalMarks": 16,
  "originalContentNotice": "All questions are original practice questions.",
  "marking": {
    "correct": 4,
    "incorrect": -1,
    "unattempted": 0,
    "mcqCorrect": 4,
    "mcqIncorrect": -1,
    "numericalCorrect": 4,
    "numericalIncorrect": -1
  },
  "subjects": ["Physics", "Chemistry", "Mathematics"],
  "questions": [
    {
      "id": "P1",
      "subject": "Physics",
      "section": "A",
      "type": "mcq",
      "chapter": "Kinematics",
      "difficulty": "Easy",
      "question": "Write your question text here.",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 1,
      "solution": "Explain the solution step by step here."
    },
    {
      "id": "P2",
      "subject": "Physics",
      "section": "B",
      "type": "numerical",
      "chapter": "Work, Energy and Power",
      "difficulty": "Medium",
      "question": "Find the value in joules. (Enter the nearest integer.)",
      "correctAnswer": 25,
      "solution": "Show the derivation ending with 25 J."
    }
  ]
}
```

**Notes for JEE JSON:**
- `correctIndex` is **zero-based**: `0` = Option A, `1` = Option B, `2` = Option C, `3` = Option D.
- `correctAnswer` for numerical questions must be a number (not quotes). You can optionally add `"tolerance": 0.1` if decimal answers are allowed.
- Keep `totalMarks` equal to `number of questions × 4`.
- For a full JEE Main Paper 1 mock: 75 questions (20 MCQ + 5 Numerical per subject), `totalMarks: 300`, `durationMinutes: 180`.

---

### Template B — Maharashtra HSC Test (`"exam": "HSC"`)

Students write answers on paper and self-check against your `modelAnswer` and `rubric`.
The app automatically respects `"attemptRequired"` by counting the student's **best X answers** inside each section!

```json
{
  "id": "hsc-chemistry-01",
  "title": "HSC Class 12 Chemistry — Half-Board Mock 01",
  "exam": "HSC",
  "subject": "Chemistry",
  "durationMinutes": 90,
  "totalMarks": 12,
  "originalContentNotice": "Original board-pattern practice paper. Not an official MSBSHSE paper.",
  "sections": [
    {
      "id": "sec-a1",
      "name": "Section A — Q.1 (MCQs)",
      "description": "Select and write the correct answer. All compulsory (1 mark each).",
      "attemptRequired": 2,
      "marksPerQuestion": 1,
      "questions": [
        {
          "id": "A1-1",
          "label": "Q.1 (i)",
          "chapter": "Solid State",
          "marks": 1,
          "question": "Question text here.",
          "options": ["Choice A", "Choice B", "Choice C", "Choice D"],
          "modelAnswer": "(a) Choice A",
          "rubric": ["1 mark for correct option (a)."]
        }
      ]
    },
    {
      "id": "sec-b",
      "name": "Section B (Short Answer — I)",
      "description": "Attempt any TWO of the following (2 marks each).",
      "attemptRequired": 2,
      "marksPerQuestion": 2,
      "questions": [
        {
          "id": "B-1",
          "label": "Q.2",
          "chapter": "Solutions",
          "marks": 2,
          "question": "Short answer question here.",
          "modelAnswer": "Complete model answer here.",
          "rubric": ["1 mark for definition/formula.", "1 mark for final result."]
        }
      ]
    }
  ]
}
```

**Notes for HSC JSON:**
- Standard full Maharashtra HSC Physics/Chemistry/Biology paper: **70 marks**, 180 min (Section A: 10 MCQ + 8 VSA × 1m = 18m; Section B: attempt 8 of 12 × 2m = 16m; Section C: attempt 8 of 12 × 3m = 24m; Section D: attempt 3 of 5 × 4m = 12m).
- Standard full Maharashtra HSC Mathematics paper: **80 marks**, 180 min (Section A MCQs carry **2 marks each**).

---

## Step 2: Register it in `data/tests-index.json`

Add a new entry inside the `"tests"` array:

```json
{
  "id": "jee-mock-03",
  "title": "JEE Main Mock 03 — Mechanics & Algebra",
  "exam": "JEE",
  "patternLabel": "Paper 1 Pattern (+4 / −1 / 0)",
  "description": "Short summary shown on the Home page card.",
  "subjects": ["Physics", "Chemistry", "Mathematics"],
  "syllabus": "Kinematics, Work-Energy, Quadratics",
  "startTimeIST": "2027-01-05T18:00:00+05:30",
  "durationMinutes": 60,
  "questionCount": 2,
  "totalMarks": 16,
  "practiceOnly": false,
  "file": "data/tests/jee-mock-03.json"
}
```

### Scheduling tips (IST `+05:30`)
- Always end `startTimeIST` with **`+05:30`** so every student sees the exact Indian Standard Time schedule regardless of device timezone!
- **Future date:** Shows in **Upcoming Tests** with a live countdown.
- **Today's window:** Shows in **Today's Test** (`LIVE NOW`). Late students get only the remaining time.
- **Past date** (or `"practiceOnly": true`): Shows in **Practice Anytime** with the full duration timer.

---

## Step 3: Validate your JSON

Before pushing to GitHub Pages, make sure there are no trailing commas or missing quotes:

```bash
python3 -m json.tool data/tests/jee-mock-03.json > /dev/null && echo "Valid JSON!"
python3 -m json.tool data/tests-index.json > /dev/null && echo "Valid Index!"
```

---

## Step 4: Publish to GitHub Pages

Commit and push both files to your `main` branch. GitHub Pages updates automatically within ~1 minute!
