# MIRRORGARD (mobile app)

**Your image. Your identity. Your control.**

A privacy-first, victim-controlled app for responding to image-based abuse (deepfakes, non-consensual
sharing, sextortion and impersonation), built with Expo for Android and iOS.

Expo SDK 58 · Expo Router · TypeScript · TanStack Query · Reanimated · react-native-svg · expo-linear-gradient · lucide icons

**Design:** "soft pastel glass": a lavender canvas washed with pastel light, white rounded cards, round icon
bubbles, a lilac gradient accent, the Outfit typeface and a glassy orb, in light and dark.

## Repository layout

| Path | What it is |
| --- | --- |
| `/` | **The mobile app.** Start here. |
| `frontend/` | The original Next.js website (separate project). |
| `API_CONTRACT.md` | The FastAPI backend contract (`/api/v1`), copied from the backend repo's `docs/API_CONTRACT.md`. |
| `API_INTEGRATION.md` | How the app uses each endpoint, and the request/response shapes it proposes. |
| `ARCHITECTURE.md` | Backend architecture. |
| `_archive/` | Zip of the previous, website-derived app UI (reference only). |

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go**, or press `a` / `i` for an emulator or simulator. Everything the app uses is
bundled in Expo Go. Sign up with any details and keep **Start with a sample workspace** on to explore three
fictional cases with neutral illustrations.

`npx expo start --web` also works for quick previews (storage falls back to `localStorage`). Phones are the
real target, so pickers, sharing, PDF export and haptics only behave fully there.

| Script | |
| --- | --- |
| `npm start` | Expo dev server |
| `npm run android` / `npm run ios` | Open on a device or emulator |
| `npm run lint` | ESLint (expo config) |
| `npm run typecheck` | TypeScript |

## Connecting the FastAPI backend

The app works fully on the phone. To plug in the backend, set `EXPO_PUBLIC_API_BASE_URL` in `.env`
(see `.env.example`), or open **You → MIRRORGARD server** and enter the address. On a physical phone,
use your computer's LAN IP (e.g. `http://192.168.1.42:8000`), not `localhost`.

The app calls `GET /api/v1/health`, then reads the server's OpenAPI schema. **Each feature switches to the
server as soon as its endpoint exists.** With today's backend that means: server accounts (sign-up,
sign-in, name), two-way case sync with `/incidents` (works offline, sends changes later), the server's
AI-generation / face-manipulation / forensic checks (opt-in, *Server analysis*), and reverse image search
for exposure scans (when the server has a search provider configured, with consent per scan). The server
screen shows the server account, the last sync, and every contract endpoint as *Live* or *Planned*.
Details are in [`API_INTEGRATION.md`](API_INTEGRATION.md).

To run the backend locally (in the `MIRRORGARD_BACKEND` folder, with its `.venv` and `.env` set up):

```bash
.venv/Scripts/alembic upgrade head                                   # create / update the database
.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## The app

**Navigation:** bottom tabs **Home · Cases · (+) · Protect · You**. The centre **+** opens quick actions:
report what happened, check an image, add evidence, check a reupload, protect a photo, ask for guidance.

| Tab | What's there |
| --- | --- |
| **Home** | Status at a glance, the case to continue, follow-ups and matches that need attention, tools, recent activity, helplines |
| **Cases** | Cases · Takedowns (with follow-up reminders) · Evidence vault (export a package) |
| **Protect** | Protected photos (Image DNA), exposure scan, reupload check, consent ledger, StopNCII / Take It Down |
| **You** | Profile, safety settings, appearance, helplines, server connection, export / delete data |

**Case workspace:** a guided *Next steps* checklist (save what you found → add your original → check the
image → record consent → report to the platform → export a report), evidence, lineage map, consent record,
takedowns, timeline and notes, and a PDF evidence report.

**Flows:** a 4-step "Report what happened" wizard; add evidence (file or link); evidence detail with
fingerprints, side-by-side comparison, integrity report and handling history; platform-specific takedown
steps with a drafted complaint; takedown status updates; photo registration (fingerprint only, or with a
private copy); and a guidance assistant.

## What's real on the device

- **Image DNA:** SHA-256, pHash (DCT) and dHash for images, and keyframe hashes for videos.
- **Image check:** EXIF/GPS metadata, AI-tool and editor signatures, C2PA presence, compression
  heuristics, error-level analysis, and a difference map against your original.
- **Lineage map, reupload check, consent-ledger hash chain** (with verification), **evidence zip export**
  and the **PDF report**.

**Simulated until the backend provides them:** exposure-scan results when the server has no reverse image
search provider (fictional `.example` sites, clearly labelled), and the guidance assistant (scripted replies).
AI-model signals come from the server's checks when *Server analysis* is on (seed data otherwise).

## Safety by design

- **Quick exit** on every screen, plus **shake twice** to leave. It covers the screen, opens a neutral
  website (configurable) and returns to a neutral screen afterwards.
- **Hidden in the app switcher**, **blur by default** with content warnings, and every reveal is logged in
  the evidence audit trail.
- **Consent before processing** the first file. **Fingerprint-only** registration for intimate images.
- **Under-18 safeguards:** those cases store links only and point to Take It Down / Childline 1098.
- Helplines are bundled, so they work offline and before sign-in. No analytics and no automatic sharing.

## Project structure

```
src/
  app/                    Expo Router screens
    (auth)/               welcome (onboarding), sign-in, sign-up, forgot-password
    (tabs)/               index (Home), cases, protect, you  + custom tab bar
    case/                 new (wizard), [id]/ index, evidence, lineage, takedowns, timeline, consent, report
    evidence/             add, [id]
    takedown/             new, [id]
    photo/                register, [id]
    check, reupload, discovery, prevention, ledger, assistant, support, server, safety, about
  components/
    ui/                   design system: Text, Button, Card, ListRow, inputs, chips, Sheet, toasts…
    layout/               TabScreen, StackScreen, headers, footer bar
    shell/                tab bar with the centre (+), quick-actions sheet
    domain/               case card, next steps, evidence tiles, timeline, lineage graph, analysis…
    media/ safety/ auth/ brand/
  lib/
    api/                  types, contract, on-device store (mock/), backend client (backend/), hybrid.ts
    imaging/              hashing, decoding, metadata, forensics, video keyframes
    files, storage(.web), safety, queries, format, report-html, complaint, haptics
  theme/                  "soft pastel glass" tokens, light/dark
```

## Before a demo

- **Check the helpline numbers and links** in `src/lib/api/reference.ts`. Services change their details.
- The StopNCII partner list is illustrative; confirm it at stopncii.org.
- Platform reporting steps describe the general flow. Platform menus change often.
