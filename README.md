# Career Compass – AI Career Navigator

Career Compass is a personal career navigator for a computer-science graduate looking for a first software role in Israel. It collects real job posts, extracts their requirements, compares them with an approved profile, and turns the gaps into a weekly learning plan. Built for the Place-IL AI Playground challenge *The Skill Analyzer*.

The match score is how the approved profile lines up with the requirements in a job description. It is not a probability of being hired.

## Architecture

```text
Dashboard (local, React) --> local server (Vite plugin) --> n8n Cloud --> Supabase
                                                              |
                                                              +--> JSearch  (one search per day, 08:00)
                                                              +--> Gemini   (structured extraction)
                                                              +--> Gmail    (weekly report, Sunday 09:00)
```

The browser talks only to the local server. The local server calls n8n webhooks. n8n holds the Supabase, JSearch, Gemini and Gmail credentials. Filtering, deduplication and scoring are deterministic code. Gemini extracts facts and does not calculate the score.

## Repository layout

| Folder | Content |
| --- | --- |
| `dashboard/` | React 19 + Vite + Tailwind 4 dashboard and its local server (`dashboard/server/`) |
| `scoring/` | Deterministic scoring, persistence and plan logic, n8n node code, and tests |
| `db/` | Supabase SQL: tables, `save_career_batch`, read functions |
| `workflows/` | Redacted local copies of the n8n workflows (webhook paths and secrets removed) |
| `docs/` | PRD, project status (`docs/PROJECT_STATUS.md`), schemas, scoring rules |
| `submission/` | Submission package: video, narration, redacted workflow exports, screenshots |
| `demo-video-v2/` | **Current demo video** – Remotion project that renders `submission/Career-Compass-Demo.mp4` |
| `demo-video/` | Previous video (v1), kept for reference |

## Run the dashboard

Requirements: Node.js 20+.

1. Create `.env` in the project root (it is excluded from Git). The local server reads these names:

   | Variable | Used for |
   | --- | --- |
   | `N8N_DASHBOARD_WEBHOOK_URL` | Dashboard Read webhook (read-only data) |
   | `N8N_DASHBOARD_READ_SECRET` | Header value sent to every n8n webhook |
   | `N8N_PROFILE_WEBHOOK_URL` | Profile workflow (extraction, approved save) |
   | `N8N_LEARNING_WEBHOOK_URL` | Learning Preferences workflow and report preview |

2. Start it:

   ```powershell
   cd dashboard
   npm install
   npm run dev
   ```

3. Open `http://127.0.0.1:5173/`.

Without `.env` the interface starts and the data request returns `dashboard_not_configured`. Viewing the dashboard only reads data. Saving a profile, marking learning progress and asking for a resume line write to Supabase through n8n.

The scheduled workflows run in n8n Cloud on their own; nothing needs to be started locally for collection or the weekly email.

Tests (no network): `node scoring/test-personal-match.js`, `node scoring/test-persistence.js` and the other `scoring/test-*.js` files.

## Demo video

The submitted video is produced by `demo-video-v2/` (Remotion). See `demo-video-v2/README.md`:

```powershell
cd demo-video-v2
npm install
npm run dev        # Remotion Studio
npx remotion render CareerCompassLaunch out/Career-Compass-Demo.mp4 --codec=h264 --crf=17
```

The raw dashboard recordings (`demo-video-v2/public/captures/`) and the generated music are not in the repository. The recordings show the personal profile. Copy them from a local `demo-video` recording, and rebuild the music with `node scripts/make-music.mjs cues/full.json public/music/full.wav`.

## Not in the repository

`.env`, `docs/PROFILE.json`, the submission PDF, the profile screenshot, raw video captures, renders, backups and `node_modules`. See `.gitignore`.
