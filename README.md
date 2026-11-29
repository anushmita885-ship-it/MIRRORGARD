# MIRRORGARD

**Your image. Your identity. Your control.**

MIRRORGARD is a privacy-first, victim-controlled mobile platform for preventing, detecting, and responding to non-consensual AI image misuse—deepfake face-swapping, unauthorized AI editing, impersonation, and non-consensual image sharing—built with **Expo (React Native)** for iOS and Android alongside a FastAPI + PyTorch backend.

> **Tech Stack:** Expo SDK 58 · React Native 0.88 · React 19 (React Compiler) · TypeScript · Expo Router · TanStack React Query · `expo-secure-store` · `expo-image-manipulator` · `expo-crypto` · `exifr` · FastAPI · PyTorch · InsightFace ArcFace · OpenCV YuNet & SFace · Smaug · Effort · TruFor

---

## Key Capabilities & Defense-in-Depth Architecture

MIRRORGARD protects images across four stages of their lifecycle:

### 1. Proactive Protection — **Deepfake Shield** (`/shield`)
- **Adversarial Face Cloaking:** Computes bounded $L_\infty$ facial perturbations ($\epsilon \in \{6, 8, 12\}/255$ for `low` / `medium` / `high` presets) targeting **InsightFace ArcFace** (`w600k_r50` via `onnx2torch`) with luminance-weighted & texture-masked constraints so photos stay natural-looking to human eyes.
- **Expectation Over Transformation (EOT):** Optimizes across straight-through JPEG compression, downscaling, Gaussian blur, and landmark alignment jitter so protections survive social media uploads.
- **Measured Post-Cloak Verification:** Tests `as_saved` (Q=95), `jpeg_75` (Q=75), and `social_1080` (1080px + Q=80) against both the targeted **ArcFace** encoder and an independent unseen validator (**OpenCV SFace**), reporting measured cosine similarity scores and visual quality metrics directly in-app.
- **Privacy & Location Scrubbing:** Output shielded JPEGs strip all EXIF metadata (GPS coordinates, camera serials).

### 2. Machine-Enforceable Rules — **My AI Consent / Identity Lock & Demo AI Platform** (`/ai-consent`, `/ai-consent/gateway`)
- **9 Granular Categories:** Sensitive uses (`sexual_content` permanently locked *Always Refused*, `face_swap`, `impersonation`, `identity_generation`, `commercial_use`, `sensitive_transformation`) and everyday edits (`enhancement`, `artistic_style`, `background_edit`).
- **Default-Deny & Immutable Audit History:** Any category not explicitly allowed is denied; enabling one category never grants another. Every policy change creates an immutable version snapshot, with a one-tap **Revoke All** switch.
- **Opaque Consent Linking (`mgc_...`):** Links shielded photos using a 144-bit random opaque token bound to the image's SHA-256 hash—zero user PII is exposed to external platforms.
- **Consent Verification API & Live Demo AI Platform:** Integrated platforms verify permissions via `POST /api/v1/consent-verification/verify`. The built-in **Demo AI Platform** screen simulates an external AI editor querying MIRRORGARD over HTTP, blocking disallowed edits live and writing an audit log event for the owner.

### 3. Forensic Detection — **Check on Image** (`/image-check` & `/check`)
- **Multi-Signal Server Forensics:** Runs **Smaug** (full-image AI generation), **Effort** on YuNet-aligned face crops (face swaps), **TruFor** + ELA/noise heuristics (localized splicing/edits), and EXIF/XMP/IPTC/C2PA metadata parsing. Signals are combined via documented rules without misleading averaged scores or false "100% authentic" claims, with explicit consent before upload.
- **On-Device Forensics (`/check`):** Instant local inspection for EXIF/GPS, AI signatures, compression heuristics, error-level analysis (ELA), and diff maps against originals.

### 4. Tracking, Takedowns & Victim Safety — **Image DNA, Cases & Evidence**
- **On-Device Image DNA (`/photo/register`):** Computes SHA-256, DCT pHash, and dHash on-device, with a **Fingerprint-Only** mode for intimate photos so raw images never leave the phone.
- **Exposure Watch & Reupload Check (`/discovery`, `/reupload`):** Compares candidate images against registered Image DNA hashes to detect cropped, resized, or recompressed reuploads.
- **Consent Ledger & Incident Cases (`/case/*`, `/evidence/*`, `/ledger`, `/prevention`):** Tamper-evident hash-chained consent ledger, structured incident timeline & evidence vault, printable PDF/ZIP case export, StopNCII & Take It Down guidance, and under-18 safeguards.
- **Safety by Design:** Quick-exit overlay + shake-twice emergency exit, switcher privacy blur, default blur on sensitive evidence with reveal audit logs, and offline bundled helplines.

---

## Repository Layout

| Path | What it is |
| --- | --- |
| `/` | **The MIRRORGARD mobile app** (Expo SDK 58, routes in `src/app/`). |
| `frontend/` | Original Next.js website (separate project with its own `package.json`). |
| `API_CONTRACT.md` | FastAPI backend contract (`/api/v1`). |
| `API_INTEGRATION.md` | App-to-backend integration mapping and OpenAPI switching behavior. |
| `ARCHITECTURE.md` | Backend system architecture overview. |

---

## Quickstart

### 1. Run the Mobile App

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** (iOS/Android), or press `a` / `i` / `w` for Android, iOS simulator, or web preview.

| Script | Purpose |
| --- | --- |
| `npm start` | Start Expo Metro dev server |
| `npm run android` / `npm run ios` | Launch on device or emulator |
| `npm run lint` | Run ESLint (`expo` config) |
| `npm run typecheck` | Run TypeScript (`tsc --noEmit`) |

### 2. Connect the FastAPI Backend (Optional / Full AI Features)

The app works offline/on-device out of the box and automatically switches features live when it detects endpoints in the backend's OpenAPI schema:

1. Set `EXPO_PUBLIC_API_BASE_URL` in `.env` (see `.env.example`), e.g.:
   ```env
   EXPO_PUBLIC_API_BASE_URL=http://<YOUR_LAN_IP>:8000
   ```
   *(Or configure it in-app under **You → MIRRORGARD server**; physical devices must use your machine's LAN IP rather than `localhost`.)*
2. Start the companion `MIRRORGARD_BACKEND` server:
   ```bash
   alembic upgrade head
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

---

## App Structure (`src/`)

```text
src/
  app/                    Expo Router screens
    (auth)/               welcome, sign-in, sign-up, forgot-password
    (tabs)/               Home, Cases, Protect, You + custom (+) tab bar
    shield/               Deepfake Shield job creation & measured report viewer
    ai-consent/           My AI consent rules, photo linking & Demo AI platform
    image-check/          Server multi-model deepfake & edit forensics
    case/                 Case wizard, evidence vault, lineage, takedowns, PDF report
    photo/                On-device Image DNA registration (including Fingerprint-Only)
    check, reupload, discovery, prevention, ledger, assistant, support, server, safety
  components/             UI primitives, layouts, domain components, safety overlays
  lib/                    Hybrid API client, on-device imaging/hashing, React Query hooks
  theme/                  Soft pastel glass tokens (light & dark)
```

---

## Known Boundaries & Transparency
- Deepfake Shield targets biometric identity models (**ArcFace** / **SFace**) and provides measurable resistance across social media compression; it does not prevent black-box cloud text-to-image editors from painting unrelated pixels, which is why MIRRORGARD pairs cloaking with **My AI Consent (Identity Lock)** at the platform layer.
- Always check bundled helpline numbers (`src/lib/api/reference.ts`) and StopNCII partner lists before live deployment.
