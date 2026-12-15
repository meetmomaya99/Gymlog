# Gym Log — Workout Tracker

A lightweight, offline-first Progressive Web App (PWA) for planning your gym weeks and logging every set. Pick your dates and a program, and it tells you what to do each day, suggests weights, and lets you know when to go up.

**Live app:** https://gymlog-2c0.pages.dev

---

## Features

- **Your own plan** — pick start and end dates, a program, and pounds or kilograms
- **Your week** — choose which day your training week starts and which day is your rest day
- **4 programs** — full body then upper/lower, full body 3 days, full body 2 days, upper/lower 4 days
- **Daily workout** — sets, rep targets, and tips for every exercise
- **Pick your exercises** — swap, remove, or add any of 50+ exercises; the workout remembers your changes next time
- **Custom workouts** — build a workout from scratch
- **Warm-up** — walk, mobility, and a light set worked out from today's weight
- **Smart weights** — shows last time's numbers and says "Go up" when you hit every rep
- **Log** — a calendar of done, missed, and skipped days, and a list of every saved session with Copy log
- **Mix your units** — lifting in lb or kg, distance in miles or km, body measurements in lb/in or kg/cm; saved entries convert when you switch
- **Tools tab: Convert units** — lb ⇄ kg, miles ⇄ km, treadmill speed, pace and inches ⇄ cm, plus a common-weights table
- **Tools tab: Fitness tests** — push-ups, squats, plank, walk test, and more, with progress since the start
- **Backup and restore** — download your data to a file and restore it on any device
- **Offline support** — works fully without an internet connection (service worker)
- **Installable** — install to your home screen on Android or iOS
- **Dark mode** — follows your system preference
- **No account needed** — all data stays on your device

---

## Tech stack

- Single HTML file — no build step, no dependencies, no framework
- Vanilla JS + CSS
- PWA (Web App Manifest + Service Worker)
- Data stored in `localStorage`

---

## Project structure

```
Gymlog/
├── index.html       # The entire app
├── sw.js            # Service worker (offline caching)
├── manifest.json    # PWA metadata (name, icons, shortcuts)
├── privacy.html     # Privacy policy page
├── _headers         # Cloudflare Pages HTTP headers config
├── robots.txt
├── sitemap.xml
├── icons/           # App icons (72px – 512px)
└── screenshots/     # Store / PWA install screenshots
```

---

## Deployment

The app is hosted on **Cloudflare Pages** and deploys automatically when changes are pushed to the `main` branch.

To make a change:
1. Edit the files locally (or directly on GitHub)
2. Bump `CACHE_VERSION` in `sw.js` so installed apps pick up the new version
3. Commit and push to `main`
4. Cloudflare Pages picks up the change and redeploys in ~30 seconds

---

## Running locally

No build step needed — serve the folder with any static server:

```bash
npx serve .
# or
python3 -m http.server 8080
```

---

## License

MIT
