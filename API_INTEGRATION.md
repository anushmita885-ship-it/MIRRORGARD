# MIRRORGARD app ↔ FastAPI integration

How the mobile app uses the MIRRORGARD backend (the `MIRRORGARD_BACKEND` repo; its contract is
`docs/API_CONTRACT.md`, copied here as [`API_CONTRACT.md`](API_CONTRACT.md)), and the shapes the app
**proposes** for the modules that are still planned. The typed client is `src/lib/api/backend/`
(`types.ts` mirrors the backend's Pydantic schemas); `src/lib/api/hybrid.ts` decides what goes to the server.

## How the app connects

- Base URL: `EXPO_PUBLIC_API_BASE_URL` in `.env`, or **You → MIRRORGARD server** inside the app (on a
  phone, use your computer's LAN IP, e.g. `http://192.168.1.42:8000`). The app adds `/api/v1` itself.
- On launch, and whenever the address changes, the app calls `GET /api/v1/health`, then reads the OpenAPI
  schema at `/api/v1/openapi.json`. **A feature switches to the server as soon as its endpoint appears in
  that schema**, with no app update. Path parameter names don't matter.
- The server screen lists every endpoint of the backend's contract as **Live** or **Planned**, shows the
  server account, the last case sync, and lets the user sign in again or create a server account.

Requirements for the server:

| | |
| --- | --- |
| Reachable from a phone | `uvicorn app.main:app --host 0.0.0.0 --port 8000` |
| OpenAPI schema | at `/api/v1/openapi.json` (the backend's default) |
| Requests | JSON `snake_case`. The backend rejects unknown fields (422), so the app sends exactly the documented fields. |
| Errors | FastAPI's `{ "detail": "..." }`, or `{ "detail": [{ loc, msg }] }` for 422. String details are shown to the user as-is, so keep them calm and non-technical. `429` reads `Retry-After`. |
| Timestamps | The backend sends naive UTC (`2026-11-27T07:50:00.123456`); the app reads them as UTC. |
| CORS | Not needed for phones. For `expo start --web` previews the origin is `http://localhost:8081` (in the backend's default `CORS_ORIGINS`). |

## Account

| Call | Body | Used for |
| --- | --- | --- |
| `POST /auth/register` | `{ email, password, display_name }` | Sign-up, or **Create server account** for an account made before the server was connected |
| `POST /auth/login` | `{ email, password }` | Sign-in, and signing in to the server again |
| `PATCH /users/me` | `{ display_name }` | Changing your name (You → edit name) |

- When `/auth/login` is live, sign-in goes through the server; otherwise accounts stay on the phone.
- The JWT is stored in the keychain / keystore (`expo-secure-store`; browser storage in web previews)
  with its expiry (`expires_in`). There's no refresh token: when it expires, or any request returns `401`,
  the app forgets it, keeps working on the phone, and the server screen asks for the password again.
- Sync links are kept per server account, so records are never written to another account on a shared phone.

## Cases ↔ `/incidents` (two-way, when *Sync cases with the server* is on)

The phone stays the source of truth (it keeps timeline, evidence, lineage and takedowns the server
doesn't have). The server copy is a summary.

| App → server | |
| --- | --- |
| New case | `POST /incidents { title, description, incident_type, evidence_image_ids: [] }` |
| Status, title, account, abuse types, platforms edited | `PATCH /incidents/{id}` with the changed fields |
| Case deleted | `PATCH /incidents/{id} { status: "closed" }` (the backend can't delete), and it's never brought back |
| Offline / signed out at the time | Marked pending, sent at the next sync |

Mappings:

- `incident_type` takes the most specific abuse type: sextortion → `blackmail`, deepfake → `deepfake_suspected`,
  impersonation → `impersonation`, shared without consent / edited → `image_misuse`, harassment → `harassment`,
  else `other`.
- Status: open ↔ `open`, monitoring ↔ `reviewing`, resolved ↔ `resolved` (`closed` reads as resolved).
- `description` is the user's own account, then a block the app can read back on another device:

  ```text
  <the user's account of what happened>

  ---
  Recorded with the MIRRORGARD app
  Abuse types: nonconsensual_sharing, sextortion
  Platforms: Instagram
  Discovered: 2026-11-20T09:14:00.000Z
  Minor involved: no
  ```

| Server → app (`GET /incidents`, paged by 100) | |
| --- | --- |
| Incident the phone doesn't have | Brought in as a case (not if it's `closed` or was deleted on this phone). Without the block above, abuse type comes from `incident_type` and "minor involved" is *unsure*, so the under-18 safeguards stay on. |
| Linked incident changed elsewhere (its `updated_at` differs from the last one the app saw) | Status, title and account are applied, with a timeline entry. |

Sync runs at launch, after sign-in, on the Cases and Home screens (at most every 20 s), and from **Sync now**.

## Server analysis (when *Server analysis* is on; off by default)

For image checks and suspected-image evidence:

1. `POST /integrity/upload` (multipart `file`; JPEG, PNG or WebP up to 10 MB). The server keeps the image
   privately; the app remembers its id per evidence item, so re-checks don't upload again.
2. `POST /analysis { image_id }` → the unified report (polls `GET /analysis/{id}` if it's ever `pending`).

The report becomes indicators labelled **Server check**: the overall assessment, each
`detected_indicators` entry (`high`/`medium`/`low` → strong/moderate/weak), and a note for each ML
detector that didn't apply or didn't run (`unavailable`, `not_applicable`). Raw model scores are shown as
uncalibrated, never as a percentage. Other file types are skipped with a note; on-device checks always run.

## Deepfake shield ↔ `/shield` (server-only)

Protect tab hero card and the (+) sheet open `/shield`. It needs the server online, the `/shield` and
`/integrity/upload` endpoints in its OpenAPI schema, and a server sign-in (`useShieldAvailability` in
`src/lib/shield.ts`); otherwise the screen explains what's missing. `GET /shield/engine` tells it whether the
model files are installed.

1. `POST /integrity/upload` (the picked photo) → `POST /shield { image_id, strength }` → `202` with
   `status: "pending"`. `409` means a job is already running for this account.
2. `GET /shield/{id}` is polled every 1.5 s while `pending`/`processing` (`progress` 0..1; ~1–3 min on a CPU).
3. When `completed`, `GET /shield/{id}/image` is fetched with the bearer token into a temp file (a blob URL
   on web) for the before/after view and **Save shielded photo** (share sheet / download). If the picked
   file isn't in memory any more, the "before" image comes from `GET /integrity/{image_id}/preview`.
4. The report is shown as-is: `protection_level` + `summary`, an "identity match" bar per variant
   (`as_saved`, `jpeg_75`, `social_1080`; original vs shielded, cosine similarity clamped at 0%), the
   independent `validator_*` check (worded honestly when the unrelated model still matches), `quality`, and
   `limitations`. `DELETE /shield/{id}` removes the shielded copy from the server.

Recent jobs come from `GET /shield?limit=20`. Strength labels: `low` Subtle (6/255), `medium` Balanced
(8/255), `high` Maximum (12/255).

## Check on Image ↔ `/image-check` (server-only)

The (+) sheet's **Check on Image** tile and a row on the on-device **Image check** screen open `/image-check`
(the row hands over the image already picked there). Needs the server online, `POST /image-check` and
`POST /integrity/upload` in its OpenAPI schema, and a server sign-in (`useImageCheckAvailability` in
`src/lib/image-check.ts`). `GET /image-check/engine` says which detectors are installed; missing ones are
greyed out and the report marks them as not run.

1. **Each check asks first** (an in-screen sheet with the engine's `notice`), separately from the *Server
   analysis* switch, which still only controls `/analysis` for evidence and the on-device check.
2. `POST /integrity/upload` (the original file; HEIC or > 10 MB is converted to JPEG on the phone first, and
   then `converted_on_device: true` is sent) → `POST /image-check { image_id, converted_on_device }` → `202`.
   `409` = a check is already running for this account.
3. `GET /image-check/{id}` is polled every 1.5 s while `pending`/`processing`; `stage` drives the step list.
4. When `completed`: the `overall` card (headline, `confidence`, summary, `reasons`), the image (blurred until
   tapped, with face boxes and the `GET /image-check/{id}/heatmap` overlay when
   `manipulation.heatmap_available`), one card per section (`ai_generated`, `face_manipulation`,
   `manipulation`, `metadata`) with its score on a strip split by `thresholds`, its `signals`, faces / file
   facts, and its `limitations` and model. Then how the verdict was decided, the report's `limitations`, and
   the models with versions and licences. `failed` shows `error_message`; there is never a partial result.
5. `DELETE /image-check/{id}` removes the report and heatmap (the upload stays in the server library).

Recent checks come from `GET /image-check?limit=20`.

## My AI consent ↔ `/identity-consent`, `/consent-verification`, `/demo-gateway` (server-only)

Protect tab → **My AI consent** (`src/app/ai-consent/index.tsx`), and an **AI consent** card on every finished
shield result. Needs the server online, `GET /identity-consent/policy` and `POST /identity-consent/photos` in its
OpenAPI schema, and a server sign-in (`useConsentAvailability` in `src/lib/identity-consent.ts`); otherwise the
screens say what's missing.

| Call | Body | Used for |
| --- | --- | --- |
| `GET /consent-verification/categories` (no auth) | — | The category list and wording (cached for the session) |
| `GET /identity-consent/policy` | — | The policy; `404` = not set up yet (shown as "Not set up yet: AI platforms are told no") |
| `PUT /identity-consent/policy` | `{ rules: { <category>: "allowed" \| "denied" } }` (always the full set) | **Save my policy** / **Save changes** (`201` first time, then `200` with a new `version`) |
| `POST /identity-consent/policy/revoke` | — | **Revoke all permissions** (confirm sheet). Saving new rules afterwards restores it |
| `GET /identity-consent/policy/versions?limit=10` | — | Policy history (last 5 shown) |
| `GET /identity-consent/photos?limit=100` | — | Linked photos with `consent_status` |
| `POST /identity-consent/photos` | `{ shield_id }` | **Link** (dashboard, or the shield result card). Linking is opt-in per photo and never re-runs the shield |
| `DELETE /identity-consent/photos/{link_id}` | — | **Unlink this photo** (the consent reference stops working) |
| `GET /identity-consent/activity?limit=20` | — | Recent checks: platform name, category, decision |
| `GET /demo-gateway/transformations`, `POST /demo-gateway/requests` | `{ transformation, consent_reference?, image_sha256? }` | **Demo AI platform** (`src/app/ai-consent/gateway.tsx`) |

- Categories: `sexual_content` (locked, shown as "Always refused"), then sensitive (`face_swap`, `impersonation`,
  `identity_generation`, `commercial_use`, `sensitive_transformation`) and everyday edits (`enhancement`,
  `artistic_style`, `background_edit`). The switches edit a local draft; nothing changes on the server until saved.
- Photo status wording: `active` "Consent policy active", `updated` "Consent policy updated", `revoked` "Consent
  revoked", `no_policy` "No consent policy yet", not linked "Not linked", and "Verification unavailable" when the
  server can't be used.
- The demo gateway sends the linked photo's `consent_reference` and `image_sha256` (or a typed reference) and shows
  the gateway's `headline`, `explanation` and the verification `decision` / `reason` / `policy_version`. It is
  labelled a MIRRORGARD-integrated demonstration; it never runs AI.
- `POST /consent-verification/verify` is for AI platforms (platform key header), never called by the app.

## Exposure scans ↔ Image Trace

When `GET /image-trace/provider` says `available`, an exposure scan first asks the user's consent for that
scan (showing the server's `privacy_disclosure`), then for each selected photo with a stored copy:
`POST /integrity/upload` → `POST /image-trace/searches { image_id, consent_given: true }`. Matches are
saved as scan results for review; "This is misuse" / "Not misuse" are sent with
`PATCH /image-trace/matches/{id}/review` (`confirmed_misuse` / `safe`). Without a configured provider the
scan stays a clearly labelled demo.

## Planned modules (proposed shapes)

Used automatically once these appear in the server's schema. Please tell the app team if you choose
different shapes.

| Call | Body | Response | Used for |
| --- | --- | --- | --- |
| `POST /media` | `{ title, description?, media_type: "image" \| "video", file_name?, mime_type?, size_bytes?, sha256? }` | `{ id }` | Backs up protected-photo records (fingerprints, never the photo) |
| `POST /consent` | `{ media_id, entry_type, shared_where, audience, intended_context, permitted_use, note?, recorded_at, entry_hash, prev_hash }` | `{ id }` | Backs up consent-ledger entries, with the on-device hash chain |
| `POST /takedown` | `{ incident_id?, platform, url, reported_account?, complaint_text, status, reference_number? }` | `{ id }` | Backs up takedown requests |

`entry_type`: `declaration | update | misuse_reported | withdrawn`. `audience`: `private | friends | public | professional`.
Takedown `status`: `draft | submitted | pending | removed | rejected | escalated`.

Not used by the app yet: `GET /integrity`, `GET /integrity/{id}/preview`, `GET /incidents/{id}`,
`GET /analysis`, image-trace search history/deletion and save-to-incident, Image DNA (`/fingerprint`),
and the evidence vault (`/vault`).

## What would help next (backend)

- `DELETE /incidents/{id}` (the app closes instead), and a way to add evidence images to an existing incident.
- A refresh token, or longer sessions, so phones don't need the password every 30 minutes.
- Account deletion and password reset endpoints (the app's "Forgot password?" is still on-device only).
