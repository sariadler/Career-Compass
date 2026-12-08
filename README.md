# Career Compass – AI Career Navigator

**A personal job-market navigator for a first software role in Israel.** Career Compass reads real job posts every morning, extracts what each one asks for, compares it with an approved professional profile, and turns the recurring gaps into a weekly learning plan with a practical challenge.

▶️ **Demo video (88 s):** https://youtu.be/aNZWwl6sLLE

Built for the Place-IL AI Playground challenge *The Skill Analyzer*. The interface is in Hebrew (right to left).

![Overview – the next learning step](submission/screenshots/dashboard/01-overview.png)

## The problem

A junior developer looking for a first role reads dozens of job posts, each with a different list of requirements. It is hard to tell which posts actually fit, which gaps keep coming back, and what is worth learning this week. Career Compass answers those three questions from real postings and from the candidate's own evidence, and it shows where every answer came from.

## What it does

- **Daily job discovery.** One scheduled search of Israeli job posts each morning through JSearch. Posts without an application link and posts with a senior title are dropped before analysis. A post that appears again updates the existing record instead of creating a duplicate.
- **Structured requirement extraction.** Gemini reads each description and returns a fixed JSON schema: skills (required / preferred / unspecified), years of experience, seniority, and education. Every requirement carries a quote from the posting.
- **Quote verification.** If a quoted requirement does not appear verbatim in the description, the job gets no score instead of a wrong one.
- **Deterministic match score (0–100).** Skills up to 70 points, experience up to 20, and education up to 10, computed in code. A component the job does not mention leaves both sides of the formula. The score is a fit measure, not a probability of being hired.
- **Skill map.** Market demand from saved jobs compared with evidence in the profile: strengths with evidence, recurring gaps in relevant jobs, and requirements too vague to count.
- **Weekly learning plan.** Up to three skills inside the learner's weekly hour budget, ordered by how often each gap appears in relevant jobs, plus one practical challenge.
- **Weekly email report.** Sent once per week on Sunday. A database lock prevents sending the same week twice.
- **Profile from real sources.** A CV (PDF or DOCX, parsed locally), public GitHub repositories, and a portfolio site are turned into a draft profile. Nothing is saved until the user approves it. Each approval creates a new profile version and rescores all jobs; older scores are kept.
- **Learning tracking.** Per-skill status (not started / in progress / done) with server-side dates, separate from the practical challenge. Completing a lesson does not change any match score by itself.
- **Grounded resume line.** Gemini drafts one English resume line from the learner's own notes. Drafts that introduce numbers or tools not written in the notes are rejected.

## Screenshots

| Matches and score breakdown | Skill map |
| --- | --- |
| ![Matches](submission/screenshots/dashboard/03-matches.png) | ![Skills](submission/screenshots/dashboard/04-skills.png) |

| Weekly learning plan | Daily discovery workflow in n8n |
| --- | --- |
| ![Plan](submission/screenshots/dashboard/06-learning-plan.png) | ![n8n](submission/screenshots/n8n/01-job-discovery-canvas.png) |

More captures are in [`submission/screenshots/`](submission/screenshots/).

## Architecture

```mermaid
flowchart LR
    UI["Dashboard<br/>React · Vite · Tailwind"] --> API["Local server<br/>Vite plugin"]
    API -->|webhooks + shared header| N8N["n8n Cloud<br/>5 workflows"]
    N8N --> DB[("Supabase<br/>Postgres")]
    N8N --> JS["JSearch<br/>job posts"]
    N8N --> GEM["Gemini<br/>structured extraction"]
    N8N --> GM["Gmail<br/>weekly report"]
```

The browser talks only to the local server. The local server holds no database or model keys; it calls n8n webhooks with a shared header. n8n holds every credential (Supabase, JSearch, Gemini, Gmail) and runs the schedules.

| Workflow | Trigger | Role |
| --- | --- | --- |
| Job Discovery v5 | Daily 08:00 | Search, screen, extract, verify quotes, score, store |
| Weekly Learning | Sunday 09:00 | Build the plan and send one weekly email |
| Profile | Webhook | Extract a draft profile, save an approved version, rescore |
| Dashboard Read | Webhook | Read-only query for the interface |
| Learning Preferences | Webhook | Hour budget, learning status, grounded resume line |

Redacted exports of all five are in [`submission/workflows/`](submission/workflows/). Webhook paths and secrets are replaced with placeholders.

## AI and deterministic logic

The model is used only where language understanding is needed. Everything that decides an outcome is code.

| Gemini (`gemini-3.5-flash-lite`, temperature 0.1) | Deterministic code |
| --- | --- |
| Extract requirements into a fixed schema, with quotes | Screening, deduplication and job identity |
| Extract facts from a CV, GitHub README or portfolio | Quote verification against the original description |
| Draft one resume line from the learner's notes | Match score formula and its components |
| | Gap ranking, the weekly plan and the hour budget |
| | Rejecting resume lines that add unstated numbers or tools |
| | One-email-per-week lock |

This split keeps scores reproducible: the same job and profile always produce the same number, and each point can be traced to a quoted requirement. The scoring rules are in [`docs/PERSONAL_MATCH.md`](docs/PERSONAL_MATCH.md), and the code in [`scoring/personal-match.js`](scoring/personal-match.js).

## Tech stack

- **Automation:** n8n Cloud (schedules, credentials, webhooks, Code nodes)
- **Job source:** JSearch API (Israel, one query per day)
- **AI:** Google Gemini 3.5 Flash Lite, structured JSON output
- **Database:** Supabase Postgres, with SQL functions for batch saves, plan reads and learning updates
- **Frontend:** React 19, Vite 6, React Router 7, Tailwind CSS 4, lucide-react
- **Local file parsing:** pdf.js (PDF) and mammoth (DOCX)
- **Email:** Gmail through n8n
- **Demo video:** Remotion 4 (React-based video), with music synthesized in code

## Repository layout

| Path | Content |
| --- | --- |
| [`dashboard/`](dashboard/) | Four-screen dashboard (Overview, Matches, Skills, Plan) and its local server in `dashboard/server/` |
| [`scoring/`](scoring/) | Scoring, screening, persistence, weekly plan and report logic, n8n node code, and tests |
| [`db/`](db/) | Supabase SQL: tables, `save_career_batch`, read and learning functions |
| [`workflows/`](workflows/) | Redacted local copies of the n8n workflows |
| [`docs/`](docs/) | Product spec, extraction schema and prompt, scoring rules, database notes, project status (Hebrew) |
| [`submission/`](submission/) | Challenge submission: video, narration script, workflow exports, screenshots |
| [`demo-video-v2/`](demo-video-v2/) | Remotion project that renders the demo video |
| [`demo-video/`](demo-video/) | Earlier version of the video, kept for reference |

## Running locally

The dashboard needs a running n8n backend. The scheduled workflows run in n8n Cloud; nothing needs to run locally for collection or the weekly email.

Requirements: Node.js 20 or newer.

1. Create `.env` in the repository root (it is git-ignored):

   ```dotenv
   N8N_DASHBOARD_WEBHOOK_URL=   # Dashboard Read webhook
   N8N_DASHBOARD_READ_SECRET=   # shared header value checked by every webhook
   N8N_PROFILE_WEBHOOK_URL=     # Profile workflow
   N8N_LEARNING_WEBHOOK_URL=    # Learning Preferences workflow and report preview
   ```

2. Start the dashboard and its local server:

   ```bash
   cd dashboard
   npm install
   npm run dev
   ```

3. Open http://127.0.0.1:5173/.

Without `.env` the interface still starts, and the data request returns `dashboard_not_configured`. Browsing only reads data. Approving a profile, saving learning progress and drafting a resume line write to Supabase through n8n.

**Setting up your own backend** is manual: run the SQL in `db/` on a Supabase project, import the workflow exports from `submission/workflows/` into n8n, attach your own credentials, and set new webhook paths and a header value. This path has not been packaged as a one-step install.

**Tests** run offline with Node and need no credentials:

```bash
node scoring/test-personal-match.js
node scoring/test-persistence.js
node scoring/test-weekly-plan.js
# ... and the other scoring/test-*.js files
```

**Demo video:** see [`demo-video-v2/README.md`](demo-video-v2/README.md). The raw dashboard recordings it uses are not in the repository.

## Current limitations

- One user, no accounts or authentication. The dashboard runs locally only and is not deployed.
- One job search per day, from one source (JSearch). The monthly API quota limits expansion.
- LinkedIn is stored as a link and is not analyzed.
- No lock against two collection runs at the same time.
- The dashboard shows the latest score only. Older score versions are stored but not compared on screen.
- Completed learning changes a match score only after the profile is explicitly re-approved.
- The weekly plan is rebuilt only by its Sunday run or an explicit request, so jobs collected mid-week appear as potential until then.

## Roadmap

- Before/after score comparison when a new profile version is approved
- Greenhouse job boards as a second source
- A lock against overlapping collection runs
- Multi-user support with accounts and data separation
- LinkedIn profile analysis

## Privacy

Personal data is kept out of the repository: `.env`, the approved profile (`docs/PROFILE.json`), CV files, the submission PDF, the profile screenshot and raw screen recordings are all git-ignored. Workflow exports contain placeholders instead of webhook paths and secrets, and credentials exist only inside n8n.
