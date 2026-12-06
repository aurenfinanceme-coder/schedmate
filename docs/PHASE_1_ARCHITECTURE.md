# SchedMate — Phase 1: Project Inspection, Architecture & Security

**Product:** SchedMate — Smart Academic & COR Schedule Assistant  
**Tagline:** Your Personal Academic Companion  
**Mascot:** Polar Bear (official mascot/logo, distinct from user profile animal avatars)  
**Phase:** 1 of 12  
**Status:** PASS  

---

## 1. Project Inspection & Workspace Inventory

- **Workspace Status:** Empty / Greenfield. No active workspace was set; created project root at `C:\Users\Vincent Paul Ecaldre\.gemini\antigravity\scratch\schedmate`.
- **Existing Files:** None prior to Phase 1 documentation.
- **Recommended Initial Structure:**
  ```text
  schedmate/
  ├── docs/                  # Phase reports, architecture, and schema docs
  ├── public/                # PWA manifest, icons, Polar Bear mascot, static assets
  ├── src/
  │   ├── app/               # Routing, layouts, providers
  │   ├── components/        # Reusable UI components (Minimalist & Dynamic themes)
  │   ├── features/          # Feature modules (auth, cor, schedule, calendar, tasks, archive, study, weather, classroom, documents)
  │   ├── lib/
  │   │   ├── supabase/      # Supabase client, auth helpers, RLS-safe queries
  │   │   ├── offline/       # IndexedDB wrapper, sync queue, conflict resolver
  │   │   └── ocr/           # Tesseract.js preprocessing & coordinate-aware parser
  │   └── sw/                # Service Worker for PWA asset caching
  ├── supabase/              # SQL migrations, RLS policies
  └── worker/                # Cloudflare Workers (API proxy, OAuth token exchange, temp cleanup)
  ```

---

## 2. Proposed Technical Architecture

- **Frontend & Hosting:** React + TypeScript + Vite (or Next.js static export) hosted on **Cloudflare Pages**, styled with Tailwind CSS supporting both **Minimalist Theme (default)** and **Dynamic Theme (optional)**.
- **Backend / Edge:** **Cloudflare Workers** for server-side operations that cannot run in the browser (e.g., Google Classroom/Drive OAuth token exchange, temporary file cleanup, CORS-safe external requests).
- **Primary Cloud Database & Auth:** **Supabase** (PostgreSQL + Supabase Auth with **Google OAuth** as the required/default sign-in).
- **Offline Storage & PWA:**
  - **Service Worker:** Caches static application assets (HTML, JS, CSS, icons) for offline app shell loading.
  - **IndexedDB:** Stores local academic records, drafts, cached Classroom/Weather data, and the pending synchronization queue.

---

## 3. Database Planning (Supabase PostgreSQL)

Core tables (all user-owned with `user_id uuid references auth.users(id) on delete cascade` and `updated_at` / `sync_version` for conflict detection):
1. `profiles` — academic level (`jhs`, `shs`, `college`), department (`BSCS`, `BSEduc`, `BSBA`, `BSHM`, `Other`), year level, animal avatar, theme/accent/language preferences.
2. `academic_terms` — term name, first class date, expected end date, actual completion date, status (`active`, `completed`, `archived`).
3. `cor_documents` — metadata, OCR status (`uploaded`, `pending`, `needs_correction`, `approved`, `replaced`, `archived`), extracted JSON.
4. `subjects` — subject code, description, room, instructor (optional), course color, term reference.
5. `schedule_rules` — class days (`MTH` = Mon/Thu, `TF` = Tue/Fri, etc.), start/end time, modality rotation config (online/F2F duration & sequence), exceptions.
6. `tasks` — title, topic, instructions, subject_id, deadline date, optional deadline time, reminder config, status, optional Classroom source link.
7. `study_materials` & `study_chunks` — local/uploaded study notes metadata and indexed text chunks for retrieval-based Study Assistant.
8. `sync_log` — idempotency keys and last-sync timestamps.

---

## 4. Security Plan

- **Authentication:** Google OAuth via Supabase Auth. No local username/password system.
- **Separate OAuth Flows:** Google Classroom and Google Drive use independent, user-initiated OAuth consent flows with minimal scopes.
- **Row Level Security (RLS):** Enabled on all tables. Policies strictly enforce `auth.uid() = user_id` for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
- **Secrets Management:** Service-role keys and OAuth client secrets are never exposed in frontend code; they live only in Cloudflare Worker environment secrets.
- **Privacy & Retention:** Uploaded documents are processed temporarily by default with server-side cleanup. No permanent retention or Drive upload without explicit user consent.

---

## 5. Offline Synchronization Plan

- **Local-First Writes:** Create/edit operations write immediately to IndexedDB and enqueue a mutation in `pending_sync_queue` with a unique client-generated UUID and `idempotency_key`.
- **Sync States:** `Synced`, `Pending`, `Syncing`, `Failed`.
- **Bidirectional Sync:** On connectivity restore, flush `pending_sync_queue` to Supabase, then pull remote changes since `last_synced_at`.
- **Conflict Resolution:** Compare `sync_version` / `updated_at`. Never silently discard unsynchronized local changes; surface conflicts or preserve local drafts for user resolution/retry.

---

## 6. Cost & Quota Assessment (Zero-Budget Policy)

- **Cloudflare Pages & Workers:** Free tier (unlimited static requests on Pages; 100,000 Worker requests/day).
- **Supabase:** Free tier (500 MB database, 1 GB file storage, 50,000 MAU, 2 GB bandwidth). Mitigate storage limits by keeping OCR/document processing local (Tesseract.js, client-side PDF/DOCX parsing) and cleaning up temporary files.
- **Open-Meteo (Weather):** Free for non-commercial use; implement client-side caching and controlled refresh to minimize API calls, with graceful offline/error fallback.

---

## 7. Risk Register

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| COR OCR misreads `MTH` / `TF` or rooms | High | Coordinate-aware extraction + mandatory user verification screen; never auto-activate |
| Supabase Free Tier storage/bandwidth limit | Medium | Local-first processing, temporary file cleanup, no mandatory cloud file retention |
| Offline-to-online sync conflicts | Medium | Idempotency keys, version checks, preserve local data on failure |
| Google Classroom/Drive OAuth scope rejection | Low | Keep integrations optional, minimal scopes, app remains 100% functional without them |

---

## 8. Recommended Implementation Order

Execute strictly in the 12 approved phases:
1. Phase 1: Project Inspection, Architecture & Security (Current)
2. Phase 2: Authentication, Profile & Onboarding
3. Phase 3: COR Upload, OCR & Verification
4. Phase 4: Academic Period & Schedule Generation
5. Phase 5: Academic Preview, Subjects, Schedule & Calendar
6. Phase 6: Tasks, Assignments & Reminders
7. Phase 7: Subject Workspace, Archive & Study Assistant
8. Phase 8: Appearance & Accessibility
9. Phase 9: Privacy, Backup, Restore & Data Management
10. Phase 10: Google Classroom Integration
11. Phase 11: DOCX Reviewer Builder & Answer Generator
12. Phase 12: Final Integration, Security Audit, Regression & Deployment
