# AcaFlow

**Evergreen Exam-Aware Academic Calendar, Adaptive Resolution Workflow & 2-Way Phone Reminder Platform** tailored for Indian college students (B.Tech / University / Competitive Exams).

Built with **Next.js (App Router, strict TypeScript)**, **Tailwind CSS**, **Framer Motion**, **Supabase (PostgreSQL + RLS)**, **Gemini API (`@google/genai`)**, and **2-Way Telegram Bot API** — with a complete zero-config local demo store (`lib/demo-store.ts`) so every workflow works out of the box on `http://localhost:3000`.

---

## Evergreen Auto-Annual Architecture (Zero Yearly Rewrites)

- **Automatic Year Sync (`lib/academic-year.ts`)**: Derives the active academic year dynamically from the `Asia/Kolkata` (IST) clock and includes a live Year Selector in the navbar so calendars, heatmaps, milestones, and `.ics` exports never go stale.
- **Automatic Jan–Mar "New {Year} Resolutions" Sprint**: During the first 3 months of every year (**January – March**), AcaFlow automatically activates the seasonal **"New {Year} Resolutions"** launch mode on `/workflow` and `/dashboard`, transitions smoothly into **Semester Continuity** (`Apr–Sep`) and **Year-End Rollover** (`Oct–Dec`), and renews automatically every January with zero code edits.

---

## Core Capabilities

- **Exam-Aware Engine (`lib/exam-engine.ts`)**: Scans the upcoming 5-day academic horizon. Whenever `maxStress >= 4` (Mid-Sem/End-Sem) or `totalStress >= 6` (clustered Vivas/Assignments), daily resolutions automatically drop from `normal_target_mins` (e.g., 60m DSA) to `maintenance_target_mins` (e.g., 15m floor) so streaks never break during exams.
- **Academic Calendar (`/calendar`)**: Month Grid, Agenda Table, and 12-Month Stress Heatmap (`Jan–Dec`), full CRUD with `0–5` stress weights, **Gemini AI College PDF/Image Parser** (`/api/calendars/parse-pdf`), RFC 5545 **`.ics` export** (`/api/calendar/export.ics`), and viral share links (`/c/[slug]`).
- **Adaptive Resolution Workflow (`/workflow`)**: Auto-renewing dual-target Resolutions with animated `+1 Check-in` streaks, 14-day consistency strip, and a 4-column drag-and-drop Study Kanban board with keyboard/accessible controls.
- **Viral Share & Atomic Clone (`/c/[slug]`)**: Public preview of any shared college calendar (pre-seeded at `/c/btech-sem2` and `/c/gate-cse`, plus year-specific slugs like `/c/btech-sem2-2028`) with 1-click atomic semester cloning (`/api/calendars/clone/[slug]`).
- **2-Way Phone Reminders Studio (`/reminders`)**: 10-minute Telegram deep-link pairing (`/api/telegram/link-token`), webhook handler (`/api/webhooks/telegram`) with inline buttons (`✅ Done`, `⏳ Shift`, `Skip`), Phase-2 WhatsApp Cloud API & Resend Email Digest adapters, and an idempotent IST cron dispatcher (`/api/cron/dispatch`).

---

## 1. Local Development Setup

```bash
cd "E:\END PROJECT OF YEAR"
npm install
cp .env.example .env.local   # Optional: app works immediately in demo mode without keys
npm run dev
```

Open `http://localhost:3000`.

### Quality Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

---

## 2. Supabase Database Migration

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to `.env.local`.

---

## 3. Telegram BotFather & Webhook Registration

```bash
curl -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://acaflow.clusterdigital.in/api/webhooks/telegram",
    "secret_token": "<TELEGRAM_WEBHOOK_SECRET>"
  }'
```

---

## 4. Scheduled IST Cron Setup (`cron-job.org` or Upstash QStash)

Create a recurring **every 15 minutes** (`*/15 * * * *`) HTTP `POST` job:
- **URL:** `https://acaflow.clusterdigital.in/api/cron/dispatch`
- **Header:** `Authorization: Bearer <CRON_SECRET>`

---

## 5. Google Labs Pomelli Brand Assets (`public/brand/`)

Drop exported Pomelli assets into `public/brand/` (`brand-dna.json`, `hero-visual.png`, `og-banner.png`, `brand-accent.png`) and AcaFlow automatically upgrades from the built-in editorial SVG plate.
