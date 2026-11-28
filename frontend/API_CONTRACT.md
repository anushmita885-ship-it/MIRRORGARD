# MIRRORGARD — Frontend ↔ FastAPI contract

The frontend calls the backend through one typed client. Two implementations share the same interface:

| File | Purpose |
| --- | --- |
| `src/lib/api/types.ts` | **Source of truth for every request/response shape.** Mirror these as Pydantic models. |
| `src/lib/api/contract.ts` | The `MirrorgardApi` interface — every operation the UI uses. |
| `src/lib/api/http.ts` | The FastAPI client — the endpoint list below is taken from it. |
| `src/lib/api/mock/` | In-browser reference implementation. Read it to see exactly how each operation should behave (timeline events, audit entries, status side effects). |

Switch the frontend to the backend with `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000`.

## Conventions

- **JSON** everywhere, `camelCase` keys, timestamps as ISO-8601 strings (UTC).
- **Auth**: `Authorization: Bearer <token>` from the `Session` returned by sign-in/sign-up. A `401` signs the user out and sends them to `/sign-in`.
- **Errors**: any non-2xx with `{ "detail": "human readable message" }` (FastAPI's default). The message is shown to the user, so keep it calm and non-technical.
- **`204 No Content`** is fine for deletes and other operations that return nothing.
- **Uploads** are `multipart/form-data` with two parts: `data` (a JSON string with the non-file fields) and `file` (plus `original` for the lab).
- **Files** are never served by public URL. Responses carry *blob keys* (`blobKey`, `fileKey`, `elaBlobKey`, `diffBlobKey`), and the UI fetches them through `GET /files/{key}` with the bearer token.
- **CORS**: allow the frontend origin (e.g. `http://localhost:3000`) with the `Authorization` header.

## Endpoints

### Auth & account
| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/auth/sign-in` | `{ email, password }` | `Session` |
| POST | `/auth/sign-up` | `{ name, email, password, sampleData }` | `Session` (`sampleData` can be ignored) |
| POST | `/auth/password-reset` | `{ email }` | 204 — always succeed, don't reveal whether the account exists |
| POST | `/auth/sign-out` | — | 204 |
| PATCH | `/me` | `{ name?, email? }` | `User` |
| GET | `/account/export` | — | JSON file of all the user's records |
| DELETE | `/account` | — | 204 — permanently deletes everything, files included |

### Dashboard
| GET | `/dashboard/summary` | — | `DashboardSummary` |
| --- | --- | --- | --- |

`followUpsDue` = active takedowns (`submitted`/`pending`/`escalated`) whose `followUpAt` is within the next 24 h or overdue. `needsReview` = discovery results + recurrence checks with status `needs_review`.

### Incidents
| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/incidents` | — | `Incident[]` (sorted by `updatedAt` desc, `stats` computed) |
| POST | `/incidents` | `NewIncident` | `Incident` |
| GET | `/incidents/{id}` | — | `Incident` |
| PATCH | `/incidents/{id}` | `IncidentPatch` | `Incident` |
| DELETE | `/incidents/{id}` | — | 204 — deletes its evidence, files, takedowns, timeline |
| GET | `/incidents/{id}/timeline` | — | `TimelineEvent[]` (newest first) |
| POST | `/incidents/{id}/notes` | `{ text }` | `TimelineEvent` |
| GET | `/incidents/{id}/lineage` | — | `LineageGraph` (see `src/lib/api/lineage.ts`) |
| GET | `/incidents/{id}/report` | — | `IncidentReport` |
| POST | `/incidents/{id}/report/exported` | `{ evidenceIds }` | 204 — add a `report` timeline event + `included_in_report` audit entries |

### Evidence vault
| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/evidence?incidentId=&kind=` | — | `EvidenceItem[]` |
| GET | `/evidence/{id}` | — | `EvidenceItem` |
| POST | `/evidence` | multipart: `data` = `NewEvidence` minus `file`, `file`? | `EvidenceItem` — hash on arrival; auto-analyse `suspected` images |
| PATCH | `/evidence/{id}` | `{ label?, note?, sensitive? }` | `EvidenceItem` |
| DELETE | `/evidence/{id}` | — | 204 — record a `deleted` audit event |
| POST | `/evidence/{id}/analyse` | `{ original?: ItemRef }` | `IntegrityReport` (also stored on the item) |
| POST | `/compare` | `{ a: ItemRef, b: ItemRef }` | `ComparisonResult` (a = reference) |
| GET | `/audit?evidenceId=&incidentId=` | — | `AuditEvent[]` |
| POST | `/evidence/{id}/views` | — | 204 — the user revealed a sensitive preview |
| POST | `/evidence/export` | `{ ids }` | `application/zip`: originals + `manifest.json` (hashes) + `audit-trail.json` |

`ItemRef = { refType: "evidence" | "media", refId }`.

### Protected media & consent ledger
| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/media` | — | `ProtectedMedia[]` |
| GET | `/media/{id}` | — | `ProtectedMedia` |
| POST | `/media` | multipart: `data` = `{ title, consent, storeCopy: true }`, `file` | `ProtectedMedia` |
| POST | `/media/fingerprint-only` | `{ title, consent, storeCopy: false, kind, fingerprint, fileName, mimeType, size }` | `ProtectedMedia` — **the file is never uploaded** |
| PATCH | `/media/{id}` | `{ title?, consent? }` | `ProtectedMedia` — a consent change appends an `update` ledger entry |
| DELETE | `/media/{id}` | — | 204 |
| GET | `/consent?mediaId=&incidentId=` | — | `ConsentEntry[]` (newest first) |
| POST | `/consent` | `NewConsentEntry` | `ConsentEntry` |
| GET | `/consent/verify` | — | `{ valid, checked, brokenAt? }` |

Registering media appends a `declaration` ledger entry.

### Integrity lab (stateless)
| POST | `/lab/analyse` | multipart: `file`, `original`? | `LabResult` — **do not persist** the files beyond the request |
| --- | --- | --- | --- |

### Takedowns
| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/takedowns?incidentId=` | — | `TakedownRequest[]` |
| POST | `/takedowns` | `NewTakedown` | `TakedownRequest` — set `followUpAt` to +3 days unless it's a draft |
| PATCH | `/takedowns/{id}` | `TakedownUpdate` | `TakedownRequest` — a status change appends to `history` and the timeline |
| DELETE | `/takedowns/{id}` | — | 204 |
| GET | `/platforms` | — | `PlatformGuide[]` (seed from `src/lib/api/reference.ts`) |

### Exposure discovery
| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/discovery/scans` | — | `DiscoveryScan[]` (the UI polls this while one is `running`) |
| POST | `/discovery/scans` | `{ mediaIds }` | `DiscoveryScan` with `status: "running"` |
| GET | `/discovery/results?scanId=&mediaId=&status=` | — | `DiscoveryResult[]` |
| PATCH | `/discovery/results/{id}` | `{ status, incidentId? }` | `DiscoveryResult` — confirming adds a `url` evidence item to the incident |

Search only through authorised APIs over publicly indexed pages. No social-media scraping.

### Reupload & recurrence
| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/recurrence/checks` | — | `RecurrenceCheck[]` |
| POST | `/recurrence/checks` | multipart: `data` = `{ sourceUrl? }`, `file` | `RecurrenceCheck` — compare against all evidence + media |
| POST | `/recurrence/checks/{id}/resolve` | `{ type: "link", incidentId }` or `{ type: "dismiss" }` | `RecurrenceCheck` — linking adds a `suspected` evidence item |
| GET | `/recurrence/identifiers` | — | `TrackedIdentifier[]` |
| POST | `/recurrence/identifiers` | `{ type, value, platform?, incidentId }` | `TrackedIdentifier` |

### Protection, resources, assistant, files
| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/protection/partners` | — | `ProtectionPartner[]` |
| GET | `/protection/cases` | — | `ProtectionCase[]` |
| POST | `/protection/cases` | `{ service, mediaIds, caseNumber?, note? }` | `ProtectionCase` — never ask for or store the StopNCII PIN |
| DELETE | `/protection/cases/{id}` | — | 204 |
| GET | `/resources` | — | `SupportResource[]` (seed from `reference.ts`) |
| GET | `/assistant/messages` | — | `AssistantMessage[]` |
| POST | `/assistant/messages` | `{ text }` | `[userMessage, assistantReply]` |
| DELETE | `/assistant/messages` | — | 204 |
| GET | `/files/{key}` | — | the binary, with the right `Content-Type`. Check that the key belongs to the caller. |

## Algorithms both sides must agree on

Fingerprint-only media is hashed **in the browser** (`src/lib/imaging/hash.ts`), and everything else on the server. So the two must produce compatible hashes.

- **SHA-256** over the exact file bytes, lowercase hex.
- **dHash (64-bit)**: grayscale (`0.299R + 0.587G + 0.114B`), resize to **9×8**, bit = `pixel[x] > pixel[x+1]`, row-major, then 16 hex chars.
- **pHash (64-bit)**: grayscale, resize to **32×32**, 2-D DCT-II, take the top-left **8×8** block. Compute the median of the 63 coefficients excluding DC; bit = `coeff > median`, row-major, then 16 hex chars.
  Python's `imagehash.phash` includes DC in the median, so match the definition above. Small resampling differences flip a few bits, which the thresholds tolerate.
- **Video**: fingerprint ~6 evenly spaced keyframes (`keyframes[]`). The top-level `dHash`/`pHash` are the middle frame's. Comparisons use the best keyframe pair.
- **Similarity**: `weighted = 0.6·pHashDistance + 0.4·dHashDistance`, `similarity = clamp(1 − weighted/32)`. Relationship thresholds:
  - identical SHA-256 → `exact_copy`
  - `weighted ≤ 6` → `near_duplicate`
  - `weighted ≤ 16` → `modified_variant`
  - `weighted ≤ 22` → `possible_relation`
  - otherwise → `unrelated`

  If the images align and the pixel-difference map shows ≥ 2% changed area, upgrade `near_duplicate` to `modified_variant` (`refineRelationship`).
- **Consent ledger hash**: SHA-256 of the canonical JSON built in `src/lib/api/ledger.ts` (fixed key order, `prevHash` of the previous entry; genesis = 64 zeros).

## Product rules the backend must keep

- Integrity reports give **indicators with strengths**, never a "deepfake: yes/no" verdict. Model output goes in as `source: "model"` indicators and sets `modelAnalysis: true`.
- Never contact anyone, submit reports or share evidence on the user's behalf.
- No identification or tracking of suspected perpetrators. `TrackedIdentifier` is the user's own documentation.
- Encrypt files and sensitive fields at rest. Deletion is permanent and includes files.
- If `involvesMinor` is `yes` or `unsure`, reject image/video uploads for that incident (the UI already only offers links).
