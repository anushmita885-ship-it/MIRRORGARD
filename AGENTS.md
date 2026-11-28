This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Repository layout

- `/` — the MIRRORGARD mobile app (Expo SDK 58, routes in `src/app/`).
- `frontend/` — the original Next.js website, a separate project with its own `package.json`. Metro and TypeScript ignore it (see `metro.config.js`, `tsconfig.json`). The app has its own app-first design, "soft pastel glass": a lavender canvas with pastel light (`Backdrop`), white rounded cards, round icon bubbles, a lilac gradient accent (`GradientFill`), the Outfit font and a glassy `Orb`. Tokens live in `src/theme/tokens.ts`. It intentionally does not mirror the website's monochrome look.
- Domain types, reference data and the on-device store under `src/lib/api/` (`types.ts`, `contract.ts`, `mock/`) were ported from `frontend/src/lib/api/`.
- The FastAPI backend is a separate repo, `../MIRRORGARD_BACKEND` (a teammate's; don't commit there). Its contract is `docs/API_CONTRACT.md` there, copied to the root `API_CONTRACT.md` (`/api/v1`, snake_case, FastAPI `{ detail }` errors, unknown request fields rejected with 422, naive-UTC timestamps). The typed client is `src/lib/api/backend/` (`types.ts` mirrors the backend's Pydantic schemas); `src/lib/api/hybrid.ts` switches each feature to the server when its endpoint appears in the server's OpenAPI schema, and runs the two-way case sync. How the app uses each endpoint, and the shapes it proposes for planned ones, are in `API_INTEGRATION.md` — keep it in sync with `src/lib/api/backend/types.ts`.
- The Deepfake Shield (the main USP) is server-only: the backend's `app/services/shield/` cloaks faces against ArcFace (PyTorch on CPU, ~1–3 min per photo; models via `scripts/fetch_shield_models.py`). The app side is `src/lib/shield.ts` and `src/app/shield/`; it talks to `backend.shield` directly rather than through `hybrid.ts`, because there is no on-device fallback.
- My AI consent (Identity Lock) is server-only too: the backend's `app/services/identity_consent/` (versioned AI-use policies, links to finished shield jobs, the platform-key `POST /consent-verification/verify`, and a demo gateway that calls that API over HTTP). The app side is `src/lib/identity-consent.ts`, `src/app/ai-consent/` and `src/components/domain/ai-consent.tsx`, talking to `backend.identityConsent` / `backend.demoGateway` directly. Every category is denied until allowed; `sexual_content` can never be allowed.
- Check on Image (AI-generated / deepfake / edit detection) is server-only too: the backend's `app/services/image_check/` runs Smaug (AI-generated), Effort on YuNet face crops (face swaps) and TruFor plus the existing ELA/noise heuristics (edits), reads metadata (EXIF/XMP/IPTC/C2PA), and combines them by documented rules (`report.py`, never averaged, never "authentic"). Models via `scripts/fetch_check_models.py` (~2.3 GB; Effort and TruFor are non-commercial), eval via `scripts/build_check_eval_set.py` + `scripts/eval_image_check.py`. The app side is `src/lib/image-check.ts`, `src/app/image-check/` and `src/components/domain/image-check.tsx`, talking to `backend.imageCheck` directly, with a per-check upload consent sheet. `/analysis` and the on-device check are unchanged.
- The server JWT lives in `expo-secure-store` (`src/lib/secure-storage.ts`; `.web.ts` falls back to browser storage).
- `_archive/` holds a zip of the previous, website-derived app UI for reference. Don't build on it.

## React Compiler gotcha

`experiments.reactCompiler` is on. The compiler evaluates property paths used inside callbacks during render, so `x!.y` inside a closure crashes while `x` is still loading. Pass values in as arguments, or guard (`if (!x) return`) inside the callback. Also render conditions as booleans (`{!!text && …}`): a bare empty string inside a `<View>` crashes on native.

The on-device store (`src/lib/api/mock`) edits one in-memory state object in place, so `createMockApi` wraps every method to return detached copies. Keep it that way: handing out live references makes React Query and the React Compiler think nothing changed, and screens stop updating after edits.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
