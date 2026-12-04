# Fit 2 Compete Track

Team app for the Fit 2 Compete track group (Coach Nicholas and Coach Deidra Ruffin, sponsored by The Ruffin Group).
Live page: https://setgrowtrain-stack.github.io/f2c-track/

No athlete data lives in this repo. Everything is in the Google Sheet owned by nruffin@theruffingroup.com.

## Parts
- `index.html` the whole app (screens, styles, logic). `API_URL` near the top points at the Apps Script web app.
- `backend/Code.gs` the Apps Script backend, bound to the team Sheet.
- `sw.js`, `manifest.webmanifest`, `icons/` home-screen app pieces.

## Roles
Coach (everything), athlete (own workouts, warmups, times, daily check), parent (their own kids, view only).
Only people a coach adds in Team > Add someone can sign in. Sign-in is a 6-digit code emailed to them.

## Backend setup (once)
1. Signed in as nruffin@theruffingroup.com, create a Google Sheet named "Fit 2 Compete Track Data".
2. Extensions > Apps Script. Replace Code.gs with `backend/Code.gs`. Save.
3. Run `setup` once and allow access. It makes the tabs and loads the warmup list.
4. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Deploy and copy the /exec URL.
5. Put that URL in `API_URL` in index.html and push.

After any change to Code.gs: Deploy > Manage deployments > pencil > New version > Deploy (the URL stays the same).

## Sheet tabs
Users, Sessions, Consents, Updates, Seen, Workouts, Results, Warmups, WarmupLog, Times, Attendance, Readiness, Log.
Coaches can edit the Warmups tab directly or use Warmups > Edit the warmup list in the app.
