# Branchet product film

Anika Rao edits a transit internship bullet, keeps separate backend and ML resumes, restores a draft, and turns a research note into a new variant. The 90-second tour works with sound off. The 40-second social cut and 15-second teaser have their own edits and scores.

## What the film shows

| Time | Scene |
| --- | --- |
| 0–12 s | File clutter, homepage and dashboard |
| 12–20 s | Update a figure in CodeMirror, compile the PDF and save |
| 20–33 s | Switch variants and compare the first experience bullet |
| 33–45 s | Compare two versions and restore one |
| 45–53 s | Animated explanation of applying a change through the API |
| 53–61 s | Find evidence in the Career Library |
| 61–73 s | Ask for a search role variant, review the proposal and confirm |
| 73–79 s | ATS readiness and job description coverage |
| 79–85 s | Create a read-only link, open the PDF and check views |
| 85–90 s | Wordmark and site address |

The recording uses the Angular production build, a fresh Chromium profile and a local fixture server. Names, contact information, history, AI responses, analysis results, link and view counts are fictional. The UI receives scripted responses for each action. No real account, API key, external model call or public link is required. The PDFs are compiled from the starter template in disposable TeX containers. The camera, pointer, highlights, comparison overlay and diagram are drawn frame by frame.

## Rebuild

Use Node 24, the frontend's existing dependencies, Chromium, FFmpeg with libx264 and libwebp_anim, Poppler's pdftoppm, Python 3 with NumPy, and Docker with runsc and the existing resume-texlive-sandbox:local image. The reference Linux render uses Liberation Sans. Run from the repository root.

```sh
(cd frontend && npm run build:vercel)
cd demo
node capture.mjs
pdftoppm -singlefile -scale-to 1900 -png out/role2.pdf out/sheet
node render.mjs
node produce.mjs --proof
node produce.mjs
python3 score.py
bash export.sh
bash preview.sh
```

Review stills in `out/shots/` before rendering. Recheck the highlights if the layout or fonts change. To rebuild just the history scene after a camera edit, run `node produce.mjs --only 33`, then `node produce.mjs --join` and rerun the export scripts. Use `node capture.mjs --reuse-pdfs` only when the source and template have stayed the same.

## Files

- `resumes.mjs`, `story.mjs`, `browser.mjs` and `capture.mjs` prepare the local data, drive the browser and record each screen.
- `film.js` and `render.mjs` define the original variant animation and shared drawing helpers. `hills.png` is the generated paper landscape.
- `tour.js` sets camera keyframes, annotations and the cover. `produce.mjs` renders chapters at 1080p60.
- `score.py` synthesizes an original 120 BPM instrumental and timed UI sounds. Keep the social edit points in sync with `export.sh`.
- `export.sh` produces `Branchet-tour.mp4`, `Branchet-social.mp4`, `Branchet-teaser.mp4` and eight silent feature clips in `out/clips/`.
- `preview.sh` creates `Branchet-web.mp4` and updates the animated README asset. For the README alone, run `node render.mjs --readme` from `demo/` after capture. `readme.js` renders a 1088×612 loop at 30 fps directly from the screenshots. The camera pauses on the bullets and returns to the opening diagram.

Only the small animated preview goes into the main README. The rendered videos and cover are under `out/`, which Git ignores. After publishing a video, wrap the README picture in a link to its hosted URL.
