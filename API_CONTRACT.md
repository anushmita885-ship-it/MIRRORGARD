# API Contract for MIRRORGARD Backend

---

## 1. Project overview

MIRRORGARD is a **privacy-first platform** that helps women protect their personal photographs and videos from unauthorized use, manipulation, deepfakes, and digital abuse. The mobile frontend (Expo + React Native + TypeScript) communicates with this FastAPI backend over HTTP/HTTPS.

Currently implemented endpoints:
- `GET /api/v1/health`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/users/me`
- `PATCH /api/v1/users/me`
- `GET /api/v1/integrity`
- `POST /api/v1/integrity/upload`
- `GET /api/v1/integrity/{image_id}`
- `GET /api/v1/integrity/{image_id}/preview`
- `POST /api/v1/incidents`
- `GET /api/v1/incidents`
- `GET /api/v1/incidents/{incident_id}`
- `PATCH /api/v1/incidents/{incident_id}`
- `POST /api/v1/analysis`
- `GET /api/v1/analysis`
- `GET /api/v1/analysis/{analysis_id}`

All other modules listed below are **planned** for future phases.

---

## 2. Base URL

### Development
- **Local URL** (when running on your Mac):
  ```text
  http://127.0.0.1:8000
  ```
- All endpoints are prefixed with `/api/v1`.

### Production (placeholder)
- Replace the host with the deployed API domain:
  ```text
  https://api.mirrorgard.example.com
  ```

> **Important for mobile testing** – `localhost` on a physical iOS/Android device points to the device itself, **not** your Mac. To call the backend from a phone, use your Mac’s local-network IP address (e.g. `192.168.1.42`):
> ```text
> http://192.168.1.42:8000/api/v1/...
> ```
> Ensure your Mac firewall allows inbound connections on port `8000` and start Uvicorn with `--host 0.0.0.0 --port 8000`.

---

## 3. API conventions

| Item | Convention |
|------|------------|
| **HTTP method** | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` as appropriate. |
| **Base path** | `/api/v1` – version 1 of the public API. |
| **Request body** | JSON (`application/json`). Field names use `snake_case`. |
| **Response body** | JSON (`application/json`). |
| **Authentication header** | `Authorization: Bearer <access_token>` for protected endpoints. |
| **Success status codes** | `200 OK` (read/login), `201 Created` (registration/resource creation), `202 Accepted` (forensic analysis), `204 No Content` (delete without body). |
| **Error status codes** | `401 Unauthorized` (invalid credentials or missing/invalid/expired JWT), `403 Forbidden`, `404 Not Found`, `409 Conflict` (duplicate resource such as email), `422 Unprocessable Entity` (validation failure or unexpected fields), `429 Too Many Requests` (login rate limit exceeded), `500 Internal Server Error`. |
| **Error response format** | Standard FastAPI format: `{ "detail": "Human-readable error message" }` (or `{ "detail": [ ... ] }` for `422` field validation errors). |
| **Date-time** | ISO-8601 timestamps (e.g. `2026-11-26T12:34:56.123456`). |

---

## 4. Implemented endpoints

### 4.1 Health Check — `GET /api/v1/health`
- **Auth required**: No
- **Purpose**: Confirms the backend service is running.
- **Response (`200 OK`)**:
  ```json
  {
    "status": "ok",
    "message": "MIRRORGARD backend is healthy"
  }
  ```

---

### 4.2 Register User — `POST /api/v1/auth/register`
- **Auth required**: No
- **Purpose**: Creates a new user account with a securely hashed password (Argon2). Password hashes are never returned.
- **Request Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "StrongPassword123!",
    "display_name": "Asha"
  }
  ```
  - `email` (string, required): Valid email address (normalized to lowercase).
  - `password` (string, required): Minimum 8 characters, maximum 128 characters, non-blank.
  - `display_name` (string | null, optional): Up to 255 characters.
- **Response (`201 Created`)**:
  ```json
  {
    "id": "b6d1b63e-3b0d-42b0-9f57-68489c3b8e9a",
    "email": "user@example.com",
    "display_name": "Asha",
    "created_at": "2026-11-26T17:15:00.123456",
    "updated_at": "2026-11-26T17:15:00.123456"
  }
  ```
- **Error Responses**:
  - `409 Conflict`: Email already registered:
    ```json
    {
      "detail": "An account with this email already exists."
    }
    ```
  - `422 Unprocessable Entity`: Invalid email format, password fails validation rules, or unexpected request fields:
    ```json
    {
      "detail": [
        {
          "loc": ["body", "password"],
          "msg": "String should have at least 8 characters",
          "type": "string_too_short"
        }
      ]
    }
    ```

---

### 4.3 Login — `POST /api/v1/auth/login`
- **Auth required**: No
- **Purpose**: Authenticates an existing user and returns a signed JWT Bearer access token plus safe user profile data.
- **Request Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "StrongPassword123!"
  }
  ```
- **Response (`200 OK`)**:
  ```json
  {
    "access_token": "<jwt-token>",
    "token_type": "bearer",
    "expires_in": 1800,
    "user": {
      "id": "b6d1b63e-3b0d-42b0-9f57-68489c3b8e9a",
      "email": "user@example.com",
      "display_name": "Asha",
      "created_at": "2026-11-26T17:15:00.123456",
      "updated_at": "2026-11-26T17:15:00.123456"
    }
  }
  ```
  - `expires_in`: Token lifetime in seconds (default `1800` = 30 minutes).
- **Rate Limiting**: Repeated failed login attempts are rate-limited per client IP and email digest (default: `5` failed attempts within `300` seconds, configurable via `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` and `LOGIN_RATE_LIMIT_WINDOW_SECONDS`). Plaintext passwords and raw credentials are never stored in rate-limit state. A successful login resets the failure counter.
- **Error Responses**:
  - `401 Unauthorized`: Incorrect email or password:
    ```json
    {
      "detail": "Invalid email or password."
    }
    ```
  - `422 Unprocessable Entity`: Malformed JSON, invalid email format, or unexpected request fields.
  - `429 Too Many Requests`: Failed login attempt limit exceeded (includes `Retry-After` header in seconds):
    ```json
    {
      "detail": "Too many failed login attempts. Please try again later."
    }
    ```

---

### 4.4 Current User Profile — `GET /api/v1/users/me`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Validates the JWT access token and returns the authenticated user's safe profile. Password hashes and internal auth fields are never returned.
- **Request Headers**:
  ```http
  Authorization: Bearer <jwt-token>
  ```
- **Response (`200 OK`)**:
  ```json
  {
    "id": "b6d1b63e-3b0d-42b0-9f57-68489c3b8e9a",
    "email": "user@example.com",
    "display_name": "Asha",
    "created_at": "2026-11-26T17:15:00.123456",
    "updated_at": "2026-11-26T17:15:00.123456"
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: Missing, malformed, or expired token:
    ```json
    {
      "detail": "Could not validate credentials."
    }
    ```

---

### 4.5 Update Current User Profile — `PATCH /api/v1/users/me`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Partially updates permitted profile fields for the currently authenticated user. Only explicitly provided permitted fields are updated; omitted fields remain unchanged.
- **Permitted Fields**:
  - `display_name` (string | null, optional): 1–255 characters after trimming whitespace. Passing `null` clears `display_name`; passing `""` or whitespace-only is rejected (`422`).
- **Protected / Non-Permitted Fields**:
  - `id`, `email`, `hashed_password`, `created_at`, `updated_at`, and any unknown fields are **rejected with `422 Unprocessable Entity`** and can never be changed via this endpoint.
- **Request Headers**:
  ```http
  Authorization: Bearer <jwt-token>
  Content-Type: application/json
  ```
- **Request Body Example**:
  ```json
  {
    "display_name": "Updated Asha"
  }
  ```
- **Response (`200 OK`)**:
  ```json
  {
    "id": "b6d1b63e-3b0d-42b0-9f57-68489c3b8e9a",
    "email": "user@example.com",
    "display_name": "Updated Asha",
    "created_at": "2026-11-26T17:15:00.123456",
    "updated_at": "2026-11-26T18:10:12.654321"
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: Missing, malformed, or expired token.
  - `422 Unprocessable Entity`: Empty body (`{}`), blank/oversized `display_name`, wrong type, or attempting to send protected/unknown fields (e.g. `email`, `id`, `hashed_password`).

---

### 4.6 Upload Image for Integrity Analysis — `POST /api/v1/integrity/upload`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Content-Type**: `multipart/form-data` (form field name: `file`)
- **Purpose**: Securely uploads a JPEG, PNG, or WebP image into private server-side storage (never served publicly), validates real file content, computes its SHA-256 cryptographic fingerprint, and extracts dimensions and available EXIF metadata.
- **Note**: SHA-256 identifies the exact uploaded file bytes; it does not prove authenticity or detect AI-generated manipulation.
- **Limits**: Maximum upload size `10 MB` (`10485760` bytes by default).
- **Response (`201 Created`)**:
  ```json
  {
    "id": "c7a6c2e2-9f4e-4d5a-8a0f-0f2d7e5c3a11",
    "user_id": "b6d1b63e-3b0d-42b0-9f57-68489c3b8e9a",
    "original_filename": "photo.jpg",
    "sha256_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "image_format": "JPEG",
    "mime_type": "image/jpeg",
    "file_size_bytes": 245120,
    "width": 1200,
    "height": 900,
    "has_exif": true,
    "exif_metadata": {
      "Make": "Apple"
    },
    "uploaded_at": "2026-11-27T00:15:00.123456",
    "integrity_note": "SHA-256 identifies the exact uploaded file bytes and extracted metadata; it does not verify authenticity or detect AI-generated manipulation."
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Empty, invalid, or corrupted image file.
  - `401 Unauthorized`: Missing, malformed, or expired token.
  - `413 Content Too Large`: File exceeds maximum allowed upload size.
  - `415 Unsupported Media Type`: Valid image in an unsupported format (only JPEG, PNG, and WebP are accepted).

---

### 4.7 Retrieve Image Analysis — `GET /api/v1/integrity/{image_id}`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Returns saved integrity metadata and SHA-256 fingerprint for an image uploaded by the authenticated user. Private server storage paths are never exposed.
- **Response (`200 OK`)**: Same JSON shape as `POST /api/v1/integrity/upload`.
- **Error Responses**:
  - `401 Unauthorized`: Missing, malformed, or expired token.
  - `403 Forbidden`: Image record belongs to another user.
  - `404 Not Found`: No image record found for `image_id`.
  - `422 Unprocessable Entity`: `image_id` is not a valid UUID.

---

### 4.7a List User Images — `GET /api/v1/integrity`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Lists uploaded images belonging to the authenticated user, ordered newest uploads first. Never exposes private storage paths or internal filenames.
- **Query Parameters**:
  - `limit` (integer, optional, default `10`, range `1..100`)
  - `offset` (integer, optional, default `0`, `>= 0`)
- **Response (`200 OK`)**:
  ```json
  {
    "items": [
      {
        "id": "c7a6c2e2-9f4e-4d5a-8a0f-0f2d7e5c3a11",
        "user_id": "b6d1b63e-3b0d-42b0-9f57-68489c3b8e9a",
        "original_filename": "photo.jpg",
        "sha256_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "image_format": "JPEG",
        "mime_type": "image/jpeg",
        "file_size_bytes": 245120,
        "width": 1200,
        "height": 900,
        "has_exif": true,
        "uploaded_at": "2026-11-27T00:15:00.123456"
      }
    ],
    "total": 1,
    "limit": 10,
    "offset": 0
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: Missing, malformed, or expired token.
  - `422 Unprocessable Entity`: Invalid `limit` or `offset`.

---

### 4.7b Secure Image Preview — `GET /api/v1/integrity/{image_id}/preview`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Securely streams the original uploaded image bytes for a record owned by the authenticated user. Validates the file path against the user's private storage directory and prevents path traversal. Uploaded files remain private and are never served statically.
- **Response (`200 OK`)**:
  - **Body**: Binary image stream (`image/jpeg`, `image/png`, or `image/webp` matching the validated MIME type stored at upload).
  - **Response Headers**:
    - `Content-Type`: Validated MIME type (`image/jpeg`, `image/png`, or `image/webp`)
    - `X-Content-Type-Options: nosniff`
    - `Cache-Control: private, no-store`
    - `Content-Disposition: inline; filename="<sanitized_original_filename>"`
    - `X-Frame-Options: DENY`
- **Error Responses**:
  - `400 Bad Request`: Invalid or unsafe storage path.
  - `401 Unauthorized`: Missing, malformed, or expired token.
  - `403 Forbidden`: Image record belongs to another user.
  - `404 Not Found`: Image record or stored physical file not found.
  - `415 Unsupported Media Type`: Stored MIME type is not a supported image type.
  - `422 Unprocessable Entity`: `image_id` is not a valid UUID.

---

### 4.8 Create Incident — `POST /api/v1/incidents`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Creates a user-owned incident record and optionally links existing image records owned by the same user as evidence references.
- **Allowed `incident_type` values**: `image_misuse`, `deepfake_suspected`, `blackmail`, `impersonation`, `harassment`, `other`.
- **Initial `status`**: Automatically set to `open`.
- **Request Body**:
  ```json
  {
    "title": "Unauthorized image repost",
    "description": "Found edited image shared without consent.",
    "incident_type": "image_misuse",
    "evidence_image_ids": [
      "c7a6c2e2-9f4e-4d5a-8a0f-0f2d7e5c3a11"
    ]
  }
  ```
- **Response (`201 Created`)**:
  ```json
  {
    "id": "d21d4f6a-81e5-4f08-9e2e-2e5d2c28d9d2",
    "user_id": "b6d1b63e-3b0d-42b0-9f57-68489c3b8e9a",
    "title": "Unauthorized image repost",
    "description": "Found edited image shared without consent.",
    "incident_type": "image_misuse",
    "status": "open",
    "evidence_count": 1,
    "created_at": "2026-11-27T07:50:00.123456",
    "updated_at": "2026-11-27T07:50:00.123456",
    "evidence": [
      {
        "id": "c7a6c2e2-9f4e-4d5a-8a0f-0f2d7e5c3a11",
        "original_filename": "photo.jpg",
        "sha256_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "image_format": "JPEG",
        "mime_type": "image/jpeg",
        "file_size_bytes": 245120,
        "width": 1200,
        "height": 900,
        "has_exif": true,
        "uploaded_at": "2026-11-27T00:15:00.123456"
      }
    ]
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: Missing, malformed, or expired token.
  - `403 Forbidden`: One or more `evidence_image_ids` belong to another user.
  - `404 Not Found`: One or more `evidence_image_ids` do not exist.
  - `422 Unprocessable Entity`: Invalid `incident_type`, blank/oversized `title`, or unknown fields.

---

### 4.9 List Incidents — `GET /api/v1/incidents`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Lists incidents belonging to the authenticated user, ordered newest first.
- **Query Parameters**:
  - `limit` (integer, optional, default `20`, range `1..100`)
  - `offset` (integer, optional, default `0`, `>= 0`)
- **Response (`200 OK`)**:
  ```json
  {
    "items": [
      {
        "id": "d21d4f6a-81e5-4f08-9e2e-2e5d2c28d9d2",
        "user_id": "b6d1b63e-3b0d-42b0-9f57-68489c3b8e9a",
        "title": "Unauthorized image repost",
        "description": "Found edited image shared without consent.",
        "incident_type": "image_misuse",
        "status": "open",
        "evidence_count": 1,
        "created_at": "2026-11-27T07:50:00.123456",
        "updated_at": "2026-11-27T07:50:00.123456"
      }
    ],
    "total": 1,
    "limit": 20,
    "offset": 0
  }
  ```

---

### 4.10 Get Incident Details — `GET /api/v1/incidents/{incident_id}`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Returns a user-owned incident and safe metadata for attached image evidence (no private storage paths).
- **Response (`200 OK`)**: Same JSON shape as `POST /api/v1/incidents`.
- **Error Responses**: `401 Unauthorized`, `403 Forbidden` (owned by another user), `404 Not Found`, `422 Unprocessable Entity`.

---

### 4.11 Update Incident — `PATCH /api/v1/incidents/{incident_id}`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Partially updates permitted fields (`title`, `description`, `status`) on an incident owned by the user.
- **Allowed `status` values**: `open`, `reviewing`, `resolved`, `closed`.
- **Protected / Non-Permitted Fields**: `id`, `user_id`, `created_at`, `incident_type`, and unknown fields are rejected with `422 Unprocessable Entity`.
- **Request Body Example**:
  ```json
  {
    "status": "reviewing"
  }
  ```
- **Response (`200 OK`)**: Same JSON shape as `POST /api/v1/incidents`.
- **Error Responses**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `422 Unprocessable Entity` (empty body, blank title, invalid status, or disallowed fields).

---

### 4.12 Run Forensic Image Analysis — `POST /api/v1/analysis`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Runs multi-engine forensic analysis on a privately stored image owned by the authenticated user and saves the unified report in PostgreSQL:
  1. **AI-generated image detection** (`abacusai/Smaug-AI-Image-Detector`, Apache-2.0, local Safetensors inference)
  2. **Deepfake / face-manipulation detection** (`Arko007/deepfake-image-detector`, Apache-2.0, local `timm` EfficientNetV2-S inference)
  3. **Traditional forensic checks** (`forensic_heuristics`: ELA, high-pass block noise consistency, EXIF dimension checks)
- **Important Limitations**:
  - Model outputs are **uncalibrated raw scores** (`raw_score` in `[0.0, 1.0]`), not calibrated probabilities. Outputs are never combined into a single overall percentage.
  - Traditional ELA, noise, and EXIF checks are lightweight heuristics and do not prove manipulation; missing EXIF alone is never penalized.
  - `confidence_score` remains `null` because neither the heuristic rules nor the uncalibrated model outputs represent calibrated confidence.
  - If an ML model's weights are unavailable locally or disabled, its section returns `status: "unavailable"` without fabricating a score.
- **Request Body**:
  ```json
  {
    "image_id": "c7a6c2e2-9f4e-4d5a-8a0f-0f2d7e5c3a11"
  }
  ```
- **Response (`202 Accepted`)**:
  ```json
  {
    "analysis_id": "e1a2b3c4-d5e6-4789-9012-abcdef123456",
    "image_id": "c7a6c2e2-9f4e-4d5a-8a0f-0f2d7e5c3a11",
    "model_name": "mirrorgard_forensics_suite",
    "model_version": "2.0.0",
    "status": "completed",
    "risk_classification": "low",
    "confidence_score": null,
    "detected_indicators": [],
    "limitations_explanation": "This unified forensic report combines uncalibrated machine-learning detector scores (AI-generated and deepfake classifiers) with traditional Pillow-based heuristics (ELA, noise consistency, EXIF checks). Outputs are not combined into a single percentage, are not calibrated probabilities, and are not conclusive proof of authenticity or manipulation. Further human review is recommended.",
    "ai_detection": {
      "status": "completed",
      "model_id": "abacusai/Smaug-AI-Image-Detector",
      "model_version": "c7c95951e04a",
      "label": "likely_human_created",
      "raw_score": 0.1421,
      "score_type": "model_score",
      "explanation": "Detector classified the image as likely human-created (raw model score 0.14). Low scores do not prove an image is unedited or authentic.",
      "limitations": "Uses abacusai/Smaug-AI-Image-Detector (Apache-2.0) producing an uncalibrated raw model score [0, 1] (not a calibrated probability). ..."
    },
    "deepfake_detection": {
      "status": "not_applicable",
      "model_id": "Arko007/deepfake-image-detector",
      "model_version": "epoch-6",
      "label": "no_face_detected",
      "raw_score": null,
      "score_type": null,
      "face_manipulation_indicators": [
        "No detectable frontal face found; face-manipulation detector is not applicable."
      ],
      "explanation": "No detectable face was found in this image. Because this detector is trained on face crops, face-manipulation detection is marked not applicable.",
      "limitations": "Uses Arko007/deepfake-image-detector (EfficientNetV2-S, Apache-2.0) specifically as a face-manipulation detector on the largest detected face crop..."
    },
    "traditional_forensics": {
      "status": "completed",
      "model_name": "forensic_heuristics",
      "model_version": "1.0.0",
      "risk_classification": "low",
      "ela": {
        "mean_difference": 1.25,
        "max_difference": 14.0,
        "image_format": "JPEG",
        "observation": "ELA measures pixel differences after quality-90 JPEG re-saving; ..."
      },
      "noise": {
        "variance_ratio": 1.12,
        "observation": "High-pass block noise variance ratio compares local detail across 64x64 blocks; ..."
      },
      "exif": {
        "dimension_mismatch": false,
        "image_dimensions": [1200, 900],
        "observation": "No EXIF dimensional conflict detected (missing EXIF alone is normal and not treated as manipulation)."
      },
      "indicators": [],
      "explanation": "Traditional ELA, local noise consistency, and EXIF dimensional checks found no flagged heuristic anomalies.",
      "limitations": "This heuristic forensic analysis is not a trained deepfake detector..."
    },
    "overall_assessment": {
      "label": "no_strong_indicators",
      "explanation": "Completed checks did not find strong manipulation or AI-generation signals. This does not prove the image is authentic or unedited."
    },
    "created_at": "2026-11-27T09:50:00.123456",
    "completed_at": "2026-11-27T09:50:01.456789"
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Stored image file is empty, corrupted, or exceeds image-dimension safety limits.
  - `401 Unauthorized`: Missing, malformed, or expired token.
  - `403 Forbidden`: Image belongs to another user.
  - `404 Not Found`: Image record or stored file does not exist.
  - `413 Content Too Large`: Stored file exceeds `MAX_UPLOAD_SIZE_BYTES`.
  - `415 Unsupported Media Type`: Stored file is not JPEG, PNG, or WebP.
  - `422 Unprocessable Entity`: Invalid UUID, unknown request fields, or forensic processor could not process the image.
  - `500 Internal Server Error`: Analysis engine failure or database persistence error.

---

### 4.13 List Forensic Analyses — `GET /api/v1/analysis`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Lists forensic analyses owned by the authenticated user, ordered newest first.
- **Query Parameters**:
  - `limit` (integer, optional, default `20`, range `1..100`)
  - `offset` (integer, optional, default `0`, `>= 0`)
- **Response (`200 OK`)**:
  ```json
  {
    "items": [],
    "total": 0,
    "limit": 20,
    "offset": 0
  }
  ```

---

### 4.14 Get Forensic Analysis Result — `GET /api/v1/analysis/{analysis_id}`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Retrieves a previously saved analysis record owned by the authenticated user (never exposes private storage paths).
- **Response (`200 OK`)**: Same JSON shape as `POST /api/v1/analysis`.
- **Error Responses**: `401 Unauthorized`, `403 Forbidden` (owned by another user), `404 Not Found`, `422 Unprocessable Entity`.

---

### 4.15 Image Trace Provider Status — `GET /api/v1/image-trace/provider`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Returns configured reverse-image search provider availability, public display metadata, and privacy disclosure without exposing server API credentials.
- **Response (`200 OK`)**:
  ```json
  {
    "available": false,
    "provider_name": "unconfigured",
    "display_name": "Reverse Image Search (Not Configured)",
    "privacy_disclosure": "With your explicit consent, MIRRORGARD sends your selected image over HTTPS to a configured reverse-image search partner to check indexed web sources supported by that provider...",
    "supported_match_types": [],
    "unavailable_reason": "Reverse image search is currently unavailable because no search provider is configured."
  }
  ```

---

### 4.16 Run Image Trace Search — `POST /api/v1/image-trace/searches`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Sends a user-owned image to the configured external reverse-image search provider **only** when `consent_given` is explicitly `true`, and persists discovered matches.
- **Request Body (`application/json`)**:
  ```json
  {
    "image_id": "2c8d3540-5868-4f6a-9870-e57463689525",
    "consent_given": true
  }
  ```
- **Responses**:
  - `201 Created`: Returns `ImageTraceSearchDetailResponse` (`id`, `image_id`, `image_original_filename`, `provider_name`, `provider_display_name`, `consent_given`, `consent_timestamp`, `status` [`completed` | `failed`], `match_count`, `error_message`, `created_at`, `completed_at`, `matches`).
  - `400 Bad Request`: `consent_given` was `false`.
  - `403 Forbidden` / `404 Not Found`: Referenced image does not exist or belongs to another user.
  - `503 Service Unavailable`: No reverse-image search provider/key is configured on the backend server.

---

### 4.17 List Image Trace Searches — `GET /api/v1/image-trace/searches`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Query Parameters**: `limit` (`1..100`, default `20`), `offset` (`>= 0`, default `0`).
- **Response (`200 OK`)**: Paginated `{ "items": [...], "total": 0, "limit": 20, "offset": 0 }`.

---

### 4.18 Get / Delete Image Trace Search — `GET` & `DELETE /api/v1/image-trace/searches/{search_id}`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- `GET`: Returns full `ImageTraceSearchDetailResponse` including `matches` (`200 OK`).
- `DELETE`: Deletes the user-owned search history entry and its matches (`204 No Content`).

---

### 4.19 Review Image Trace Match — `PATCH /api/v1/image-trace/matches/{match_id}/review`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Request Body (`application/json`)**:
  ```json
  {
    "review_status": "suspicious",
    "user_notes": "Unauthorized repost account"
  }
  ```
- Allowed `review_status` values: `"unreviewed"`, `"safe"`, `"suspicious"`, `"confirmed_misuse"`.

---

### 4.20 Save Match to Incident — `POST /api/v1/image-trace/matches/{match_id}/save-to-incident`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Attaches the traced source image and preserved match URL/notes to an existing incident (`incident_id`) or creates a new incident (`new_incident_title`, `new_incident_type`).
- **Response (`200 OK`)**: `{ "match": { ... }, "incident": { ... } }`.

---

### 4.21 Deepfake Shield Engine Status — `GET /api/v1/shield/engine`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Reports whether the identity-cloak engine (PyTorch + model files) is set up, without loading the models.
- **Response (`200 OK`)**:
  ```json
  {
    "available": true,
    "detail": "Ready.",
    "target_model": "InsightFace ArcFace w600k_r50",
    "validator_model": "OpenCV SFace 2021dec",
    "detector_model": "OpenCV YuNet 2023mar",
    "strengths": ["low", "medium", "high"],
    "notice": "The shield adds a small, nearly invisible change to the faces in your photo..."
  }
  ```
- **Setup**: `pip install -r requirements.txt` (adds `onnx`, `onnx2torch`; `torch` was already listed), then `python scripts/fetch_shield_models.py` (~215 MB into `storage/models/shield`, SHA-256 pinned). The ArcFace weights are InsightFace's, licensed for **non-commercial research only**.

---

### 4.22 Start Deepfake Shield — `POST /api/v1/shield`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Purpose**: Queues an identity cloak for an image uploaded with `POST /integrity/upload`. Every face (largest first, up to `SHIELD_MAX_FACES`, default 4) gets a bounded perturbation optimised so that ArcFace — the identity encoder used by common face-swap tools (roop, FaceFusion, Deep-Live-Cam, inswapper) and identity-driven generators (InstantID, IP-Adapter-FaceID, PuLID) — reads a different person, including after resizing and JPEG recompression.
- **Request Body (`application/json`, unknown fields → 422)**:
  ```json
  { "image_id": "2c8d3540-5868-4f6a-9870-e57463689525", "strength": "medium" }
  ```
  `strength`: `"low"` (≤ 6/255 per pixel), `"medium"` (≤ 8/255, default), `"high"` (≤ 12/255).
- **Responses**:
  - `202 Accepted`: a `ShieldJobResponse` with `status: "pending"`. Poll `GET /shield/{shield_id}`; a CPU takes roughly 1–3 minutes per photo.
  - `403 Forbidden` / `404 Not Found`: the image belongs to another user / doesn't exist.
  - `409 Conflict`: the user already has a job pending or processing (one at a time).
  - `503 Service Unavailable`: the engine isn't set up (see 4.21).

---

### 4.23 Get Deepfake Shield Job — `GET /api/v1/shield/{shield_id}`
- **Auth required**: Yes (`Authorization: Bearer <access_token>`)
- **Response (`200 OK`)** — `ShieldJobResponse`:
  ```json
  {
    "shield_id": "729e47db-6d69-4124-8e6f-d72d87d34ad1",
    "image_id": "82cd07d6-c409-4b91-bfb9-24b1f4168501",
    "strength": "medium",
    "status": "completed",
    "progress": 1.0,
    "error_message": null,
    "output": { "mime_type": "image/jpeg", "width": 2400, "height": 3000, "file_size_bytes": 1830000, "sha256": "…" },
    "report": {
      "engine_version": "shield-1",
      "protection_level": "strong",
      "summary": "Face-swap tools that read faces through ArcFace now see a different person…",
      "faces_detected": 1,
      "faces_protected": 1,
      "strength": "medium",
      "epsilon_255": 8,
      "target_model": "InsightFace ArcFace w600k_r50",
      "validator_model": "OpenCV SFace 2021dec",
      "detector_model": "OpenCV YuNet 2023mar",
      "target_different_below": 0.2,
      "target_same_from": 0.28,
      "validator_same_from": 0.363,
      "variants": [
        { "name": "as_saved", "label": "As saved", "description": "…", "faces_found": 1,
          "target_similarity": 0.05, "target_similarity_unprotected": 0.999,
          "validator_similarity": 0.61, "validator_similarity_unprotected": 0.999 },
        { "name": "jpeg_75", "…": "…" },
        { "name": "social_1080", "…": "…" }
      ],
      "quality": { "psnr_db": 44.6, "ssim": 0.996, "face_ssim": 0.963, "max_pixel_change": 8 },
      "metadata_removed": true,
      "duration_seconds": 123.0,
      "limitations": "The shield changes how face-identity models read this photo…"
    },
    "created_at": "2026-11-28T10:00:00",
    "completed_at": "2026-11-28T10:02:03"
  }
  ```
- `status`: `pending` → `processing` → `completed` | `failed` (`error_message` says why, e.g. no face found; a job orphaned by a server restart is reported as failed).
- **How the report is measured**: the saved JPEG, a quality-75 re-save, and a 1080 px + quality-80 "social repost" are each re-detected and re-aligned (as a face-swap tool would) and compared with the original face by cosine similarity, on the targeted model (`target_*`) and on an unrelated model never optimised against (`validator_*`); `*_unprotected` is the same pipeline applied to the untouched photo. `protection_level` is `strong` when both the saved copy and the social repost are under `target_different_below`, `partial` when one is (or the repost is under `target_same_from`), else `weak`. `quality` compares the cloaked pixels with the original before JPEG encoding.

---

### 4.24 List Deepfake Shield Jobs — `GET /api/v1/shield`
- **Auth required**: Yes. **Query**: `limit` (`1..100`, default `20`), `offset` (`>= 0`).
- **Response (`200 OK`)**: `{ "items": [ShieldJobResponse…], "total": 0, "limit": 20, "offset": 0 }`, newest first.

---

### 4.25 Download Shielded Photo — `GET /api/v1/shield/{shield_id}/image`
- **Auth required**: Yes. Streams the shielded JPEG (`Content-Disposition: attachment; filename="<name>-shielded.jpg"`, `Cache-Control: private, no-store`). EXIF/GPS metadata is not carried over.
- `409 Conflict` until the job has completed.

---

### 4.26 Delete Deepfake Shield Job — `DELETE /api/v1/shield/{shield_id}`
- **Auth required**: Yes. Deletes the job and its shielded file (`204 No Content`). The source upload stays in the user's integrity library. `409 Conflict` while the job is still running.

---

### 4.27 Identity Consent — AI-use consent policy (owner)

An owner's policy says, per AI-use category, whether integrated AI platforms may use the owner's protected photos. Every category is decided separately and **anything not explicitly allowed is denied**. `sexual_content` can never be allowed. A policy is a statement of the owner's wishes for platforms that integrate with MIRRORGARD; it does not make a photo technically impossible to manipulate and is not a legal consent record.

Categories (`GET /api/v1/consent-verification/categories`, public): `sexual_content` (locked: always denied), `face_swap`, `impersonation`, `identity_generation`, `commercial_use`, `sensitive_transformation`, `enhancement`, `artistic_style`, `background_edit`.

| Call | Auth | Body | Response |
|------|------|------|----------|
| `GET /api/v1/identity-consent/policy` | JWT | — | `200` policy, `404` if none yet |
| `PUT /api/v1/identity-consent/policy` | JWT | `{ "rules": { "<category>": "allowed" \| "denied" } }` (full set; omitted → denied) | `201` created (v1) / `200` updated |
| `POST /api/v1/identity-consent/policy/revoke` | JWT | — | `200` policy with `status: "revoked"`, all denied |
| `GET /api/v1/identity-consent/policy/versions?limit&offset` | JWT | — | `200` `{ items: [{ version, status, change, rules, created_at }], total, limit, offset }` |

Policy response:

```json
{
  "policy_id": "uuid", "owner_id": "uuid", "version": 3, "status": "active",
  "rules": { "sexual_content": "denied", "face_swap": "denied", "enhancement": "allowed", "...": "denied" },
  "allowed_categories": ["enhancement"],
  "revoked_at": null, "created_at": "2026-11-28T10:00:00", "updated_at": "2026-11-28T10:05:00",
  "linked_photos": 2
}
```

- Each change adds a version (`change`: `created | updated | revoked | restored`); an unchanged save doesn't. History rows are append-only.
- Revoking sets every category to denied. Saving new rules afterwards re-activates the policy (`restored`).
- `422` for an unknown category, `"allowed"` on `sexual_content`, an invalid value, or unknown fields. `409` if two saves race.

---

### 4.28 Identity Consent — linked photos and activity (owner)

Only finished **Deepfake Shield** photos can be linked; linking is explicit (the user picks each photo). Linking reuses the shield job and its `output.sha256`; the shield is not run again and the job is not changed.

| Call | Auth | Body | Response |
|------|------|------|----------|
| `POST /api/v1/identity-consent/photos` | JWT | `{ "shield_id": "uuid" }` | `201` link / `200` if already linked. `403` not yours, `404` unknown, `409` not completed |
| `GET /api/v1/identity-consent/photos?limit&offset` | JWT | — | `200` `{ items, total, limit, offset }` |
| `DELETE /api/v1/identity-consent/photos/{link_id}` | JWT | — | `204`; the consent reference stops working |
| `GET /api/v1/identity-consent/activity?limit&offset` | JWT | — | `200` checks platforms made on your photos |

Linked photo:

```json
{
  "link_id": "uuid", "shield_id": "uuid",
  "consent_reference": "mgc_3qJk…",
  "image_sha256": "64 hex chars (the shielded JPEG)",
  "protection_level": "strong", "strength": "medium", "shielded_at": "…",
  "linked_at": "…", "policy_version_at_link": 1, "policy_version": 2,
  "consent_status": "updated"
}
```

`consent_status`: `active` · `updated` (policy changed since linking; the latest version applies) · `revoked` · `no_policy`.
Activity item: `{ verification_id, platform_name, category, category_label, decision, reason, policy_version, link_id, shield_id, created_at }`. Kept for `CONSENT_ACTIVITY_RETENTION_DAYS` (90). Deleting a shield job (`DELETE /shield/{id}`) also removes its link.

---

### 4.29 Consent Verification API — `POST /api/v1/consent-verification/verify` (AI platforms)

- **Auth**: platform credentials, not a user JWT. Header `X-MirrorGard-Platform-Key: <key>` plus `platform_id` in the body. Keys are issued by the server operator (`python scripts/consent_platforms.py create <platform_id> "<name>"`, printed once, stored as SHA-256).
- **Request**:

```json
{
  "platform_id": "acme-ai",
  "category": "face_swap",
  "consent_reference": "mgc_3qJk…",
  "image_sha256": "optional: SHA-256 of the exact image bytes received"
}
```

Send `consent_reference`, `image_sha256`, or both (both must belong to the same photo).

- **Response** (no owner, photo or rule data beyond the decision):

```json
{
  "decision": "denied",
  "reason": "policy_denies",
  "category": "face_swap",
  "policy_version": 3,
  "verification_id": "uuid",
  "checked_at": "2026-11-28T10:06:00",
  "message": "The owner's consent policy doesn't allow this use. Don't process this photo for it."
}
```

| HTTP | `decision` | `reason` |
|------|-----------|----------|
| 200 | `allowed` | `policy_allows` |
| 200 | `denied` | `policy_denies`, `consent_revoked`, `never_allowed` |
| 200 | `consent_unavailable` | `no_policy` (photo protected, owner set no policy) |
| 200 | `record_not_found` | `unknown_reference`, `unknown_fingerprint`, `fingerprint_mismatch` |
| 400 | `invalid_request` | `unknown_category`, `missing_reference`, `malformed_reference`, `malformed_fingerprint`, `https_required` |
| 503 | `verification_unavailable` | `server_error` |

- Other errors use the FastAPI `{ "detail" }` format: `401` unknown platform / wrong key, `403` platform disabled, `422` schema errors (unknown fields), `429` rate limited (`Retry-After`; `CONSENT_VERIFY_RATE_LIMIT_PER_MINUTE` per platform, `CONSENT_VERIFY_AUTH_FAILURES_PER_MINUTE` bad keys per IP).
- **Platforms must fail closed**: only a `200` with `decision: "allowed"` permits processing.
- Decisions are read from the stored policy on every request (no caching), so revocations apply to the next request. Checks that match a photo are logged for its owner (platform name, category, decision only); checks that match nothing are not stored.
- Set `CONSENT_REQUIRE_HTTPS=true` in production behind TLS.

---

### 4.30 Demonstration gateway — `/api/v1/demo-gateway` (signed-in users)

A **MIRRORGARD-integrated demonstration** AI platform built into the server. It is registered as platform `mirrorgard-demo-gateway` (key derived from `JWT_SECRET_KEY`, created on first use) and calls `POST /consent-verification/verify` over HTTP at `DEMO_GATEWAY_VERIFICATION_URL`. It never runs an AI model or creates an image, and stores nothing from the request. Other platforms are not connected unless they integrate separately.

- `GET /api/v1/demo-gateway/transformations` → `{ gateway, notice, items: [{ key, label, description, category, category_label }] }`. Keys: `face_swap_video`, `avatar_pack`, `fake_post`, `advert`, `age_body_change`, `explicit_edit`, `enhance`, `cartoon`, `new_background`.
- `POST /api/v1/demo-gateway/requests` `{ transformation, consent_reference?, image_sha256? }` →

```json
{
  "gateway": "MIRRORGARD-integrated demonstration gateway",
  "outcome": "blocked_by_consent",
  "headline": "Request blocked: consent prohibits this use.",
  "explanation": "…",
  "transformation": "face_swap_video", "transformation_label": "Swap this face into a video",
  "category": "face_swap", "category_label": "Face swapping",
  "verification": { "decision": "denied", "reason": "policy_denies", "http_status": 200, "policy_version": 3, "verification_id": "uuid", "message": "…" },
  "processed": false,
  "notice": "…"
}
```

`outcome`: `allowed` (only for a verified `allowed`) · `blocked_by_consent` (`denied`) · `blocked_unverified` (anything else, including an unreachable API, `401/403/429`, or `invalid_request`). `422` for an unknown transformation, `503` if `DEMO_GATEWAY_ENABLED=false`.

---

### 4.31 Check on Image Engine Status — `GET /api/v1/image-check/engine`
- **Auth required**: Yes. Reports which detectors are installed, without loading them.
- **Response (`200 OK`)**:
  ```json
  {
    "available": true,
    "detail": "Ready.",
    "models": [
      { "key": "smaug", "name": "Smaug AI Image Detector (Abacus.AI)", "version": "c7c95951", "licence": "Apache-2.0",
        "source": "https://huggingface.co/abacusai/Smaug-AI-Image-Detector", "purpose": "Is the whole image AI-generated?",
        "available": true, "loaded": false, "detail": "Installed (loads on first use)." },
      { "key": "effort", "…": "…" }, { "key": "trufor", "…": "…" }, { "key": "yunet", "…": "…" }
    ],
    "notice": "Your photo is uploaded to your MIRRORGARD server and kept privately in your account…",
    "limitations": ["No detector can prove an image is real or fake.", "…"]
  }
  ```
  `available` is true when at least one of the three detectors is installed (missing ones show as `unavailable` sections in reports).
- **Setup**: `pip install -r requirements.txt`, then `python scripts/fetch_check_models.py` (~2.3 GB into `storage/models/check`, git-ignored). Independent of `FORENSIC_ENABLE_ML_MODELS` (which only affects `/analysis`). Effort (CC BY-NC 4.0) and TruFor (non-profit licence) are **non-commercial**. Models, versions and licences: `docs/IMAGE_CHECK_MODELS.md`.

---

### 4.32 Start Check on Image — `POST /api/v1/image-check`
- **Auth required**: Yes. Queues a check of an image uploaded with `POST /integrity/upload` (the existing private upload; no separate upload path).
- **Request Body (`application/json`, unknown fields → 422)**:
  ```json
  { "image_id": "2c8d3540-5868-4f6a-9870-e57463689525", "converted_on_device": false }
  ```
  `converted_on_device`: set by the app when it re-encoded the photo before upload (HEIC → JPEG), so the report says the original metadata wasn't available.
- **Responses**: `202 Accepted` (`ImageCheckJobResponse`, `status: "pending"`; poll 4.33, typically 1–3 min on a laptop CPU, mostly the edit check) · `403`/`404` (another user's / unknown image) · `409 Conflict` (one check per user at a time) · `503` (no detector installed, or `IMAGE_CHECK_ENABLED=false`).

---

### 4.33 Get Check on Image Job — `GET /api/v1/image-check/{check_id}`
- **Auth required**: Yes (owner only, else `403`).
- **Response (`200 OK`)** — `ImageCheckJobResponse` (abridged):
  ```json
  {
    "check_id": "uuid", "image_id": "uuid",
    "status": "completed",
    "stage": "done",
    "progress": 1.0,
    "error_message": null,
    "report": {
      "engine_version": "image-check-1.0",
      "overall": {
        "verdict": "possible_deepfake",
        "confidence": "medium",
        "headline": "Possible deepfake",
        "summary": "The deepfake check found signs that a face in this image may have been swapped…",
        "reasons": ["The face model scored the face 91%, a sign it may have been swapped or digitally altered."],
        "rule": "face_manipulation"
      },
      "ai_generated": { "status": "completed", "verdict": "no_strong_signal", "title": "…", "summary": "…",
        "score": 0.04, "band": "low", "signals": [{ "code": "ai_model_score", "title": "…", "detail": "…", "strength": "info" }],
        "limitations": ["…"], "model": { "key": "smaug", "name": "…", "version": "c7c95951", "licence": "Apache-2.0", "source": "…" },
        "duration_seconds": 8.1, "crop_scores": [0.03, 0.05, 0.04] },
      "face_manipulation": { "…": "same fields", "faces_detected": 1,
        "faces": [{ "index": 1, "box": [412, 230, 380, 380], "size_px": 380, "position": "in the middle",
                    "score": 0.91, "band": "high", "quality": "ok", "note": null }] },
      "manipulation": { "…": "same fields", "flagged_area": 0.08, "analysed_size": [1600, 1200], "tiles": 4, "heatmap_available": true },
      "metadata": { "…": "same fields", "facts": { "format": "JPEG", "has_exif": true, "camera": "…", "software": null,
        "has_c2pa": false, "digital_source_type": null, "generator": null, "ai_declared": false, "ai_edit_declared": false,
        "gps_present": false, "jpeg_quality": 92, "…": "…" } },
      "image": { "width": 1600, "height": 1200, "format": "JPEG", "file_size_bytes": 412000, "converted_on_device": false },
      "models": [{ "key": "smaug", "…": "…" }],
      "thresholds": { "ai_generated": { "low": 0.3, "high": 0.8 }, "face_manipulation": { "low": 0.4, "high": 0.8 }, "manipulation": { "low": 0.35, "high": 0.75 } },
      "limitations": ["No detector can prove an image is real or fake…"],
      "duration_seconds": 31.4
    },
    "created_at": "2026-11-28T10:00:00", "started_at": "2026-11-28T10:00:00", "completed_at": "2026-11-28T10:00:31"
  }
  ```
- `status`: `pending` → `processing` → `completed` | `failed`. `stage` while processing: `queued`, `reading`, `metadata`, `ai_generated`, `faces`, `manipulation`, `report`, then `done`. A failed job has `report: null` and a readable `error_message` (unreadable/corrupt file, image too small, server restarted, took too long); a result is never returned when the engine failed.
- **Sections**: `status` is `completed` | `inconclusive` (score in the uncertain band) | `not_applicable` (e.g. no face: summary "Deepfake analysis unavailable: no suitable face was detected.") | `unavailable` (model not installed) | `failed` (model errored). `score` is the model's raw output (not a calibrated probability) and is `null` unless the model ran; `band` is `low` | `uncertain` | `high` per `thresholds`.
- **`overall.verdict`**: `likely_ai_generated` · `possible_deepfake` · `likely_manipulated` · `no_strong_signals` (never "authentic") · `inconclusive` · `analysis_unavailable`. Decided by ordered rules, not by averaging scores (see `app/services/image_check/report.py`); `rule` names the rule that applied.

---

### 4.34 List Check on Image Jobs — `GET /api/v1/image-check`
- **Auth required**: Yes. **Query**: `limit` (`1..100`, default `20`), `offset`. **Response**: `{ "items": [ImageCheckJobResponse…], "total", "limit", "offset" }`, newest first.

---

### 4.35 Download Edit Heatmap — `GET /api/v1/image-check/{check_id}/heatmap`
- **Auth required**: Yes. Streams a transparent PNG (≤ 512 px, same aspect as the checked image) whose opacity is TruFor's localisation map, for overlaying on the image. Produced only when the edit score is uncertain or high (`report.manipulation.heatmap_available`); `404` otherwise. `Cache-Control: private, no-store`.

---

### 4.36 Delete Check on Image Job — `DELETE /api/v1/image-check/{check_id}`
- **Auth required**: Yes. Deletes the report and heatmap (`204`). The source upload stays in the user's integrity library. `409` while the check is still running.

---

## 5. Planned API modules (future)

| Module | Planned endpoints | HTTP method | Description | Status |
|--------|-------------------|-------------|-------------|--------|
| **Authentication & User Profile** | `POST /api/v1/auth/register` | POST | Register a new user. | **Implemented** |
| | `POST /api/v1/auth/login` | POST | Obtain JWT access token. | **Implemented** |
| | `GET /api/v1/users/me` | GET | Retrieve current user profile. | **Implemented** |
| | `PATCH /api/v1/users/me` | PATCH | Partially update current user profile (`display_name`). | **Implemented** |
| **Image Integrity Lab** | `GET /api/v1/integrity` | GET | List uploaded images belonging to the current user with pagination. | **Implemented** |
| | `POST /api/v1/integrity/upload` | POST | Secure upload, SHA-256 fingerprint, dimensions, and safe EXIF extraction. | **Implemented** |
| | `GET /api/v1/integrity/{image_id}` | GET | Retrieve integrity analysis owned by the current user. | **Implemented** |
| | `GET /api/v1/integrity/{image_id}/preview` | GET | Securely stream an owned uploaded image for preview. | **Implemented** |
| **Incident Tracking** | `POST /api/v1/incidents` | POST | Create an incident with optional user-owned image evidence IDs. | **Implemented** |
| | `GET /api/v1/incidents` | GET | List the current user's incidents with pagination. | **Implemented** |
| | `GET /api/v1/incidents/{incident_id}` | GET | Retrieve incident details and attached evidence metadata. | **Implemented** |
| | `PATCH /api/v1/incidents/{incident_id}` | PATCH | Update incident `title`, `description`, or `status`. | **Implemented** |
| **Forensic Image Analysis** | `POST /api/v1/analysis` | POST | Run multi-engine forensic analysis (AI-generation, deepfake, and traditional ELA/noise/EXIF checks). | **Implemented** |
| | `GET /api/v1/analysis` | GET | List the current user's saved analysis results with pagination. | **Implemented** |
| | `GET /api/v1/analysis/{analysis_id}` | GET | Get a saved analysis result owned by the current user. | **Implemented** |
| **Image Trace** | `GET /api/v1/image-trace/provider` | GET | Check configured reverse-image search provider status and privacy notice. | **Implemented** |
| | `POST /api/v1/image-trace/searches` | POST | Perform opt-in reverse-image search and store normalized matches. | **Implemented** |
| | `GET /api/v1/image-trace/searches` | GET | List the current user's previous Image Trace searches. | **Implemented** |
| | `GET /api/v1/image-trace/searches/{search_id}` | GET | Retrieve full Image Trace search details and match list. | **Implemented** |
| | `DELETE /api/v1/image-trace/searches/{search_id}` | DELETE | Delete an Image Trace search record owned by the user. | **Implemented** |
| | `PATCH /api/v1/image-trace/matches/{match_id}/review` | PATCH | Mark a match as `safe`, `suspicious`, or `confirmed_misuse`. | **Implemented** |
| | `POST /api/v1/image-trace/matches/{match_id}/save-to-incident` | POST | Save match URL, notes, and source image into an incident. | **Implemented** |
| **Deepfake Shield** | `GET /api/v1/shield/engine` | GET | Is the identity-cloak engine set up? | **Implemented** |
| | `POST /api/v1/shield` | POST | Queue an identity cloak for an uploaded image (async, 202). | **Implemented** |
| | `GET /api/v1/shield` | GET | List the user's shield jobs. | **Implemented** |
| | `GET /api/v1/shield/{shield_id}` | GET | Job progress and measured protection report. | **Implemented** |
| | `GET /api/v1/shield/{shield_id}/image` | GET | Download the shielded JPEG. | **Implemented** |
| | `DELETE /api/v1/shield/{shield_id}` | DELETE | Delete a job and its shielded file. | **Implemented** |
| **Identity Consent** | `GET /api/v1/identity-consent/policy` | GET | Your AI-use consent policy. | **Implemented** |
| | `PUT /api/v1/identity-consent/policy` | PUT | Create or replace the rules (versioned). | **Implemented** |
| | `POST /api/v1/identity-consent/policy/revoke` | POST | Revoke every permission. | **Implemented** |
| | `GET /api/v1/identity-consent/policy/versions` | GET | Policy version history. | **Implemented** |
| | `GET /api/v1/identity-consent/photos` | GET | Shielded photos linked to the policy. | **Implemented** |
| | `POST /api/v1/identity-consent/photos` | POST | Link a finished shield photo. | **Implemented** |
| | `DELETE /api/v1/identity-consent/photos/{link_id}` | DELETE | Unlink a photo. | **Implemented** |
| | `GET /api/v1/identity-consent/activity` | GET | Consent checks made on your photos. | **Implemented** |
| **Consent Verification (platforms)** | `GET /api/v1/consent-verification/categories` | GET | Public list of AI-use categories. | **Implemented** |
| | `POST /api/v1/consent-verification/verify` | POST | Platform-key consent check before processing. | **Implemented** |
| **Demo Gateway** | `GET /api/v1/demo-gateway/transformations` | GET | Demo AI platform's request types. | **Implemented** |
| | `POST /api/v1/demo-gateway/requests` | POST | Demo AI platform enforcing consent via the API. | **Implemented** |
| **Media Registration** | `POST /api/v1/media` | POST | Register a new protected media item. | Planned |
| | `GET /api/v1/media/{media_id}` | GET | Fetch metadata of a specific media entry. | Planned |
| **Image Fingerprinting / Image DNA** | `POST /api/v1/fingerprint` | POST | Generate an Image DNA fingerprint record. | Planned |
| | `GET /api/v1/fingerprint/{fingerprint_id}` | GET | Retrieve fingerprint details. | Planned |
| **Consent Context Ledger** | `POST /api/v1/consent` | POST | Record consent context for a media item. | Planned |
| | `GET /api/v1/consent/{media_id}` | GET | Retrieve consent history for a media item. | Planned |
| **Secure Evidence Vault** | `GET /api/v1/vault/{media_id}` | GET | Download encrypted evidence package. | Planned |
| | `POST /api/v1/vault` | POST | Upload encrypted evidence for a media item. | Planned |
| **Takedown Assistance** | `POST /api/v1/takedown` | POST | Submit a takedown request. | Planned |
| | `GET /api/v1/takedown/{request_id}` | GET | Check status of a takedown request. | Planned |

---

## 6. Frontend integration notes (Expo / React Native / TypeScript)

### Storing and sending the JWT securely
- Store `access_token` in **`expo-secure-store`** (never plain `AsyncStorage` or console logs).
- Attach the token on every protected request via:
  ```http
  Authorization: Bearer <access_token>
  ```
- Clear the stored token on logout or whenever any protected endpoint returns `401 Unauthorized`.

### Uploading images with `multipart/form-data`
- Call `POST /api/v1/integrity/upload` with a `FormData` payload containing the `file` field (`uri`, `name`, `type`).
- **Do not manually set `Content-Type: multipart/form-data`** in `fetch` headers — let React Native / `fetch` generate the multipart boundary automatically, and include only `Authorization: Bearer <access_token>`.
- Only JPEG, PNG, and WebP images up to `10 MB` (`MAX_UPLOAD_SIZE_BYTES`) are accepted.

### Displaying private image previews
- Uploaded images are stored privately on the server and are never exposed at public URLs.
- Render previews from `GET /api/v1/integrity/{image_id}/preview` by passing the Bearer token header (for example, `<Image source={{ uri: `${API_BASE_URL}/integrity/${imageId}/preview`, headers: { Authorization: `Bearer ${accessToken}` } }} />` or an authenticated `fetch`).
- The backend streams bytes with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.

### Handling API errors consistently
- Parse FastAPI `{ "detail": ... }` JSON bodies and handle status codes cleanly:
  - `401 Unauthorized`: Token missing, invalid, or expired (or bad login credentials) — clear stored token and prompt re-authentication.
  - `403 Forbidden`: User attempted to access or attach another user's resource — show a permission error and refresh local state.
  - `404 Not Found`: Record or stored file does not exist — show an appropriate empty/not-found message.
  - `413 Content Too Large`: Image exceeds the `10 MB` upload limit — instruct the user to choose a smaller file.
  - `415 Unsupported Media Type`: File is not a valid JPEG, PNG, or WebP image.
  - `422 Unprocessable Entity`: Request validation failed (e.g., invalid UUID, invalid pagination, blank required field, or unexpected JSON keys) — surface field validation errors from `detail`.
  - `429 Too Many Requests`: Login rate limit exceeded — read the `Retry-After` response header (seconds) and temporarily disable retry/login submission.

### Example TypeScript API helpers
```ts
// src/services/api/config.ts
export const API_BASE_URL = "http://192.168.1.42:8000/api/v1";
```

```ts
// src/services/api/auth.ts
import { API_BASE_URL } from "./config";

export interface UserProfile {
  id: string;
  email: string;
  display_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: UserProfile;
}

async function parseError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail) && body.detail[0]?.msg) return body.detail[0].msg;
  } catch {
    // ignore JSON parse errors
  }
  return `Request failed with status ${response.status}`;
}

export async function registerUser(payload: {
  email: string;
  password: string;
  display_name?: string;
}): Promise<UserProfile> {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function getCurrentUser(accessToken: string): Promise<UserProfile> {
  const response = await fetch(`${API_BASE_URL}/users/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function updateCurrentUser(
  accessToken: string,
  payload: { display_name?: string | null },
): Promise<UserProfile> {
  const response = await fetch(`${API_BASE_URL}/users/me`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}
```

### Handling UI state & sensitive media
- **Loading**: Show a spinner and disable submit buttons while requests are in flight.
- **Success**: Save `access_token` in `expo-secure-store` and store `user` in app state.
- **Error**: Parse `detail` and display a clean user-facing alert or inline form error.
- **Sensitive data**: Never log passwords, JWT tokens, or personal media to console or insecure storage. Always use HTTPS in production.

---

## 7. Development workflow for the frontend developer

1. **Start the backend** on your Mac (`uvicorn app.main:app --host 0.0.0.0 --port 8000` for device testing, or `--host 127.0.0.1` for local simulator/browser).
2. **Test health**: `GET http://<host>:8000/api/v1/health`.
3. **Explore Swagger UI**: `http://<host>:8000/api/v1/docs` — includes an **Authorize** button where you can paste a `Bearer` token from `/auth/login` to test `/users/me`.

---

*Document version: 1.4 (2026-11-27)*
