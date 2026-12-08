# Career Compass – Launch video (v2)

Remotion project that produces `submission/Career-Compass-Demo.mp4` (1920×1080, 30fps, 87.8s).

```powershell
npm install
npm run dev                                   # Remotion Studio
node scripts/make-music.mjs cues/full.json public/music/full.wav   # rebuild the score
npx remotion render CareerCompassLaunch out/Career-Compass-Demo.mp4 --codec=h264 --crf=17
```

- `src/Full.tsx` – the full film (scene order and durations).
- `src/Teaser.tsx` – the approved 15-second test cut.
- `src/scenes/*` – one file per scene. `src/components/*` – compass, stage, UI pieces.
- `public/captures` – real dashboard recordings, with write requests blocked (from `demo-video`).
- `public/shots` – real dashboard and n8n screenshots (from `submission/screenshots`).
- `backup-previous/` – the previous submission video and narration, kept unchanged.

The score is synthesized in code; no third-party music. Sound effects come from Remotion's library.
Narration script: `submission/Career-Compass-Demo-narration.md`.
