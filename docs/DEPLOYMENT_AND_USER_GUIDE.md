# SchedMate — Deployment Guide & User Manual

**Product:** SchedMate — Smart Academic & COR Schedule Assistant  
**Tagline:** Your Personal Academic Companion  

---

## 1. Zero-Budget Deployment Guide (Cloudflare Pages + Supabase)

### Prerequisites
- Supabase project: `schedmate` (`fpgmvqycztsicbfwnznx`, region `ap-southeast-1`, Free Tier)
- GitHub repository: `https://github.com/aurenfinanceme-coder/schedmate`
- Cloudflare Pages account (`aurenfinanceme@gmail.com`, Free Tier)

### Step A: Build & Verify Locally
```powershell
node --test tests/*.test.ts
npm run build
```
Output is generated in `dist/`.

### Step B: Deploy to Cloudflare Pages (Only When Approved)
1. Go to **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select `aurenfinanceme-coder/schedmate` (`main` branch).
3. Build settings:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Environment variables (Production & Preview):
   - `VITE_SUPABASE_URL` = `https://fpgmvqycztsicbfwnznx.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_co7OAgT0yn-Ix8NGsJIiag_GJTOEHVx`
   - `VITE_GOOGLE_CLIENT_ID` = *(optional, for 1-click Google Classroom & Drive OAuth)*
5. **Never** add `SUPABASE_SERVICE_ROLE_KEY` or `GOOGLE_CLIENT_SECRET` to frontend environment variables.

### Step C: Update OAuth Redirect URLs After Deployment
1. **Supabase Dashboard** → **Authentication** → **URL Configuration**:
   - Set **Site URL** to `https://<your-pages-domain>.pages.dev`
   - Add `https://<your-pages-domain>.pages.dev/**` to **Redirect URLs**.
2. **Google Cloud Console** → **Credentials** → **SchedMate Web**:
   - Add `https://<your-pages-domain>.pages.dev` to **Authorized JavaScript origins**.

---

## 2. User Guide

1. **Sign In & Onboarding:** Sign in with Google, choose your academic level (`JHS`, `SHS`, or `College`), department/track, and preferences.
2. **COR Processing (College):** Upload a COR image/PDF (processed locally via Tesseract.js). Verify `MTH` (Mon/Thu) and `TF` (Tue/Fri) days and rooms (`TBA` or blank), then click **Approve Verified COR**.
3. **Period Setup & Activation:** Import your approved COR (or add High School subjects manually), set **First Class Date**, **Expected End Date**, and **Hybrid Rotation** (e.g., 1 week Online / 1 week F2F), preview, and click **Confirm & Activate Schedule**.
4. **Academic Preview, Subjects, Schedule & Calendar:** View today's classes, modality status, Weather Overview, weekly timetable, and synchronized monthly calendar (with per-date task/session deletion).
5. **Tasks & Study Tools:** Create offline-capable tasks, open any Subject Workspace to save notes, search notes with the retrieval-based **Study Assistant**, and export Times New Roman 12 pt DOCX/PDF reviewers in **Reviewer & Docs**.
6. **Privacy, Backup & Clean Start:** Download JSON/CSV backups, optionally back up to Google Drive, or use **Clean Working Schedule & Start Fresh** in **Settings → Privacy, Backup & Data**.
