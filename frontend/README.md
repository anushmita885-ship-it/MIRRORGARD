# MIRRORGARD — Frontend

**Your image. Your identity. Your control.**

A privacy-first, victim-controlled workspace for responding to image-based abuse: deepfakes, non-consensual sharing, sextortion and impersonation.

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · TanStack Query · React Flow

## Run it

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

It runs in **demo mode** by default, with no backend needed. Sign up with any details and keep "Start with a sample workspace" ticked to get three fictional cases with neutral illustrations.

Demo data lives only in that browser (localStorage + IndexedDB). **Settings → Reset demo workspace** restores it.

To use the FastAPI backend instead, copy `.env.example` to `.env.local` and set:

```
NEXT_PUBLIC_API_MODE=http
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

The backend contract (endpoints, shapes, hashing algorithms) is in **[API_CONTRACT.md](./API_CONTRACT.md)**.

| Script | |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |

## What's real in demo mode

These run **for real, on the device**, even without a backend:

- **Image DNA**: SHA-256, pHash (DCT) and dHash for images; keyframe hashes for videos.
- **Integrity lab**: EXIF/XMP metadata, AI-tool and editor signatures, C2PA presence, compression heuristics, error-level analysis, and a pixel difference map against your original.
- **Lineage map**: computed from the fingerprints.
- **Reupload check**: compares a new file against all documented images.
- **Consent ledger**: SHA-256 hash chain with verification.
- **Evidence export**: zip with originals, a hash manifest and the audit trail.

These are **simulated**: model-based detection signals (seed data only), exposure-discovery search results (fictional `.example` sites), and the response assistant (scripted replies).

## Screens

| Area | Route |
| --- | --- |
| Landing, public help (no account) | `/`, `/help` |
| Auth | `/sign-in`, `/sign-up`, `/forgot-password` |
| Overview | `/dashboard` |
| Incidents (wizard + workspace: overview, evidence, analysis, lineage, consent, takedowns) | `/incidents`, `/incidents/new`, `/incidents/[id]` |
| Printable evidence report | `/incidents/[id]/report` |
| Evidence vault | `/vault` |
| Takedown assistant | `/takedowns` |
| Integrity lab | `/lab` |
| Exposure discovery | `/discovery` |
| Reupload check | `/recurrence` |
| Protected media / consent ledger / prevention (StopNCII) | `/media`, `/ledger`, `/protect` |
| Response assistant, help & resources, settings | `/assistant`, `/resources`, `/settings` |

## Safety features

- **Quick exit**: always-visible button, or press **Esc twice**. It hides the page, replaces the history entry and opens a neutral site (configurable in Settings).
- **Blur by default** for sensitive media, with **content warnings** before viewing. Reveals are logged in the evidence audit trail.
- **Always-on support**: the "Get support" sheet loads from the bundle, so it works even if the API is down.
- **Consent before processing** the first upload on a device.
- **Fingerprint-only registration**: an intimate image can be protected without the file ever leaving the device.
- **Under-18 safeguarding**: those cases route to Take It Down / Childline and accept links only, never images.
- No search indexing (`robots: noindex`), no third-party scripts, no automatic sharing.

## Project structure

```
src/
  app/
    (marketing)/       landing + /help (public)
    (auth)/            sign-in, sign-up, forgot-password
    (app)/             signed-in workspace (client-rendered, behind AppGate)
  components/
    ui/                shadcn/ui primitives
    app-shell/         sidebar, header, auth gate
    safety/            quick exit, support sheet, safeguarding notices
    analysis/ evidence/ incidents/ lineage/ takedowns/ consent/ media/ marketing/
  lib/
    api/               types, contract, http client, mock backend, reference data
    imaging/           hashing, metadata, forensics, video keyframes
    queries.ts         TanStack Query hooks
    safety.ts          device-level safety preferences
```

## Before a demo

- **Verify helpline numbers and links** in `src/lib/api/reference.ts`. Services change their contact details.
- The StopNCII partner list is illustrative; confirm it at stopncii.org.
- Platform reporting steps describe the general flow; menus change often.
