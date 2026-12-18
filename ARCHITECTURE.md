# OzFamily — Architecture & Launch Guide

## 1. Overview & Tech Stack
- **Framework:** Next.js 15 (App Router, React 19, strict TypeScript)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`), mobile-first layout (`max-w-lg`, `100dvh`, `safe-area-inset-*`)
- **Database & Real-Time Sync:** Firebase Cloud Firestore with `persistentLocalCache` + `persistentMultipleTabManager` and real-time `onSnapshot` subscriptions
- **Authentication:** Firebase Google Sign-In restricted to 2 whitelisted Gmail accounts (enforced both in `AuthProvider` and server-side in `firestore.rules`)
- **Live FX & Gram Gold:** Next.js `/api/rates` Route Handler (`revalidate = 900`) with multi-source fallback + Firestore cache + manual override
- **PWA:** `src/app/manifest.ts` (`/manifest.webmanifest`), `public/sw.js`, opaque iOS/Android PNG icons, and `PwaManager` install prompt/guide
- **Hosting:** Vercel + Custom Domain

## 2. Core Modules
- `src/types/budget.ts` — Domain types (integer kuruş `amountKurus`, installments, recurring templates, wedding goal, multi-currency savings, market rates)
- `src/i18n/tr.ts` — Centralized Turkish UI dictionary (zero hardcoded Turkish strings in JSX)
- `src/lib/finance.ts` — Pure calculation engine (Turkish decimal normalization, exact kuruş installment splitting, cash-flow projection, category breakdown, active installments summary, multi-currency wedding summary & monthly contributions)
- `src/lib/export.ts` — UTF-8 BOM Excel-safe CSV exporter with formula-injection neutralization
- `src/lib/rates.ts` — Pure rate parsers for Trunçgil (`today.json`) and secondary fallback (`open.er-api.com` + `api.gold-api.com`)
- `src/lib/auth.ts` & `src/lib/auth-context.tsx` — Fail-closed email whitelist check, partner role resolution, standalone PWA redirect handling
- `src/lib/store.tsx` — Unified `BudgetProvider` wrapping real-time Firestore listeners and atomic `writeBatch` operations
- `src/app/api/rates/route.ts` — Cached server-side FX & Gram Gold rate proxy

## 3. Firestore Collections & Security
- `users/{uid}` — Authorized spouse profile metadata
- `transactions/{txId}` — Monthly income, fixed/variable expenses, and installment slices (`billingMonth: YYYY-MM`)
- `installments/{planId}` — Parent installment plan metadata (2–36 months)
- `recurring_templates/{templateId}` — Monthly salary/rent/bill templates applied idempotently via deterministic IDs (`rec_${templateId}_${billingMonth}`)
- `wedding_goal/current` — Target wedding budget (TRY, XAU_GRAM, USD, or EUR) and target date
- `savings/{savingId}` — Multi-currency deposits/withdrawals (`TRY`, `USD`, `EUR`, `XAU_GRAM`)
- `family_settings/current` — Shared spouse display names
- `market_rates/latest` — Latest fetched live rates or manual override

All reads and writes are gated by `firestore.rules` (`isAllowedSpouse()`), requiring `email_verified == true` and exact match against the 2 authorized Gmail addresses.

## 4. PWA & iOS Standalone Auth Proxy
- `next.config.ts` rewrites `/__/auth/:path*` to `NEXT_PUBLIC_FIREBASE_AUTH_PROXY_TARGET` so Google OAuth redirect flows stay same-origin when installed on iPhone Home Screen.
- `public/sw.js` explicitly bypasses `/__/auth/` and `/api/` paths.

## 5. Verification Commands
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — `next lint`
- `npm test` — Vitest unit suite (`finance.test.ts`, `auth.test.ts`, `rates.test.ts`)
- `npm run build` — Production Next.js build
- `npm run test:e2e` — Playwright mobile viewport (`390x844`) checks against production server
