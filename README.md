# PrepMaster Student

A free, public, ad-free mock exam website for **JEE Main** and **Maharashtra HSC (Class 12)** students.

- **Zero login, ads, payments, or trackers**
- **Pure HTML, CSS, and JavaScript** — beginner-friendly, no build step, free on GitHub Pages
- **Mobile-first, distraction-free UI** with light/dark modes, keyboard shortcuts, and accessible contrast
- **Browser-only privacy** — active sessions and past results stay solely in `localStorage`
- **Refresh-safe** — reload anytime during an exam without losing answers, review flags, or timer

> **Disclaimer:** PrepMaster Student is an independent practice tool and is **not affiliated with, endorsed by, or connected to the National Testing Agency (NTA) or the Maharashtra State Board of Secondary & Higher Secondary Education (MSBSHSE)**. Official logos are not used.

## Features

- **Pages:** Home (`index.html`), Instructions (`instructions.html`), Exam (`exam.html`), Analysis (`analysis.html`), Past Results (`results.html`), and About (`about.html`).
- **IST Scheduling (`+05:30`):** Tests open at their IST start time and auto-submit when the duration ends. Late joiners receive only the remaining time. Once closed, tests automatically remain available in Practice Mode.
- **JEE Main Mode:** Subject tabs (Physics, Chemistry, Mathematics), 5-state question palette, Mark for Review, single-correct MCQs, compulsory numerical value questions with on-screen keypad, keyboard support (`1–4`, `S`, `M`, `C`, `←`/`→`), and the current **+4 / −1 / 0** marking scheme.
- **Maharashtra HSC Mode:** Board-pattern Sections A–D with exact mark rules and *"attempt any X of Y"* scoring, timed written-on-paper mode (printable paper), model answers, step-by-step marking rubrics, and self-evaluation.
- **Analysis & PDF Export:** Score, accuracy, time per question chart, subject & chapter breakdown, weak topics, filterable solutions, **"Report a mistake"** links (pre-filled GitHub Issues), and **"Save as PDF"** via print styles.
- **Past Results Backup:** Export and import your browser-saved history as JSON anytime.

## Sample Original Tests Included

All questions are **100% original** practice questions (never invented previous-year papers):

| Test | Exam | Schedule (IST) | Marks |
| --- | --- | --- | --- |
| `jee-mock-01` | JEE Main (30 Q) | Dec 23, 2026, 6:00 PM IST (60 min) | 120 |
| `jee-upcoming-01` | JEE Main (15 Q) | Dec 26, 2026, 10:00 AM IST (30 min) | 60 |
| `hsc-maths-01` | HSC Maths (23 Q) | Dec 27, 2026, 10:00 AM IST (90 min) | 40 |
| `jee-practice-01` | JEE Main (15 Q) | Practice Anytime (30 min) | 60 |
| `hsc-physics-01` | HSC Physics (24 Q) | Practice Anytime (90 min) | 35 |

## Running Locally

Because browsers restrict `fetch()` on `file://` URLs, start any simple local HTTP server from this folder:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Deploying for Free on GitHub Pages

1. Push this repository to GitHub (branch: `main`).
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. Your site will be live at `https://<your-username>.github.io/<repo-name>/` within a minute.

## Adding New Tests

See [ADDING_TESTS.md](ADDING_TESTS.md) for copy-paste JSON templates for both JEE Main and Maharashtra HSC tests.

## Folder Structure

```text
├── index.html              # Home (Today, Upcoming countdowns, Practice anytime)
├── instructions.html       # Rules, marking scheme, syllabus, start screen
├── exam.html               # Distraction-free exam host (JEE & HSC engines)
├── analysis.html           # Performance breakdown, solutions, Save as PDF
├── results.html            # Browser-only history + JSON export/import
├── about.html              # Privacy pledge, disclaimer, IST guide
├── css/                    # styles.css, exam.css, analysis.css, print.css
├── js/                     # Modular plain JS (theme, storage, schedule, scoring, engines)
├── data/
│   ├── tests-index.json    # Catalog of all tests and IST schedules
│   └── tests/              # One JSON file per mock exam
└── ADDING_TESTS.md         # Guide for adding new JEE/HSC test JSON files
```
