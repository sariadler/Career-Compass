# Career Compass

Career Compass is a personal career navigator for a computer-science graduate looking for a first software role in Israel. It collects real job posts, extracts their requirements, compares them with an approved profile, and turns the gaps into a weekly learning plan.

The match score measures how the approved profile lines up with requirements found in a job description. It is not a probability of being hired.

This folder is the submission package for the Place-IL challenge **The Skill Analyzer**. It contains the demo video, its narration script, the Hebrew submission PDF, a shorter Hebrew explanation, the automation exports, and the screenshots. It does not contain the application source or secrets.

## Architecture

```text
Dashboard (local) --> n8n Cloud --> Supabase
                         |
                         +--> JSearch   (one search per day)
                         +--> Gemini    (structured extraction)
                         +--> Gmail     (one weekly report)
```

The browser talks only to a local server. That server calls n8n. n8n holds the database credential and the model credential. Filtering, deduplication, and scoring are deterministic. Gemini extracts facts into a fixed schema and does not calculate the score.

Five published workflows do the work:

| Export | Workflow | Role |
| --- | --- | --- |
| `workflows/01-job-discovery.json` | Job Discovery v5 | Daily collection, screening, analysis, scoring, and storage |
| `workflows/02-weekly-learning.json` | Weekly Learning | Sunday plan and one weekly email |
| `workflows/03-profile.json` | Profile | Extraction, approved save, and rescore |
| `workflows/04-dashboard-read.json` | Dashboard Read | Read-only query for the interface |
| `workflows/05-learning-preferences.json` | Learning Preferences | Hours, progress, and a grounded resume line |

A short description of each file is in `workflows/README.md`. The Hebrew system explanation is `הסבר-Career-Compass.md`.

## Technologies

- n8n Cloud for schedules, credentials, and workflow control
- JSearch as the authorized job source
- Google Gemini 3.5 Flash Lite at temperature 0.1 for structured extraction
- Supabase Postgres for jobs, analyses, scores, profile versions, plans, and learning history
- React 19, Vite, React Router, and Tailwind 4 for a local four-screen dashboard
- Gmail as the system sender for the weekly report

## What it does

- Runs one Israel job search each morning and keeps a record of what was received, rejected, and saved.
- Drops posts without an application link and posts with a senior title before analysis.
- Updates a job that appears again instead of storing a second copy. Two posts with the same title stay separate when the source id, location, and link differ.
- Rejects a personal score when a quoted requirement is not present in the description.
- Scores skills, experience, and education with a fixed formula. A component that does not apply leaves both sides of the formula.
- Builds a weekly plan of up to three skills inside an hour budget, plus one practical challenge.
- Sends one weekly report and will not send that week again.
- Keeps one approved profile version. A new approval creates the next version and rescores; older scores stay in the database.
- Tracks learning status separately from the practical challenge. Completing either one does not change match scores.
- Drafts one English resume line from the learner's own notes, then rejects numbers and claims that were not in those notes.

## Results on 7 December 2026

The database held 18 jobs, 19 description versions, and 26 analyses. Twelve jobs had a verified score for the approved profile. The saved plan still pointed at five relevant jobs, with React and then TypeScript inside an eight-hour budget. One weekly report had been sent, for the week of 29 November–6 December. The four jobs collected on 7 December were scored and shown as potential, because the weekly plan had not been rebuilt after that run.

The full table, and the line between end-to-end tests and partial tests, is in the Hebrew explanation.

## Demo video

`Career-Compass-Demo.mp4` (1920×1080, 87.8 s) is rendered from `demo-video-v2/` in the project root. The timed Hebrew narration is `Career-Compass-Demo-narration.md`.

## Submission document

`הגשת-Career-Compass.pdf` is the designed Hebrew document, right to left, with the meaningful screenshots and short captions. The markdown file `הסבר-Career-Compass.md` is the same factual account in plain text. The PDF and the profile screenshot (`09-profile-management.png`) are kept out of the Git repository because they show the personal profile.

## Screenshots

`screenshots/dashboard/` has the ten dashboard captures. `screenshots/n8n/` has the original workflow captures and copies with descriptive names. The index is `screenshots/n8n-shots.md`.

The learning-preferences capture shows the action group closed. The twenty-eight nodes inside it are in `workflows/05-learning-preferences.json`. The profile screenshot shows the approved profile summary. The weekly-report address field stays closed.

## Run the dashboard locally

From a checkout of the project, not from this folder:

```bash
cd dashboard
npm install
npm run dev
```

The app opens at `http://127.0.0.1:5173/`. The local server needs environment variables for the n8n read header and the webhook addresses. Those values are not in this package. Without them the interface can start, and the live data will not load.

The published workflows already run on their schedules. Importing the JSON files from this folder into n8n would replace the live workflows with redacted copies and should not be done on the working instance.

## Limits

One person, no accounts. One job query per day. Greenhouse is not connected. LinkedIn is stored as a link and is not analyzed. There is no lock against two collection runs at the same time. A completed lesson does not change a match score until the profile is explicitly approved and rescored.
