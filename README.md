# Mini PEV Check

Crew-only app for running a PEV (personal electric vehicle) race event.
Built with **Expo (SDK 58) + Expo Router**, so one codebase runs:

- on phones in **Expo Go** (for testing now),
- as a **website** for phones and computers (for the crew-only link on your site).

## What it does

Every person is registered as a **Racer, Volunteer, Staff or Spectator**, then moved through:

| Step | Everyone | Racers only |
|---|---|---|
| Waiver signed (finger signature on the device, or "paper waiver on file") | ✓ | |
| Checked in (blocked until the waiver is done) | ✓ | |
| Device inspection (brakes, battery, wheels…) | | ✓ |
| Gear inspection (helmet, pads, gloves…) | | ✓ |

When every step is green the person shows **CLEARED** (racers: **CLEARED TO RACE**).
Minors need a parent/guardian signature. Every action records which crew member did it and when.

## Test on your phone with Expo Go

1. Install **Expo Go** from the App Store / Play Store.
2. On the Mac, in this folder: `npx expo start --port 8082`
3. Phone on the **same Wi-Fi** as the Mac → scan the QR code (iPhone: Camera app; Android: Expo Go).
4. Sign in: pick your name from the list and type your name as the password.

Web version while developing: open http://localhost:8082

## Changing things

`src/lib/config.ts` — roles, device types, inspection checklists and the **waiver text**
(currently placeholder — replace with your lawyer-approved waivers).

## Code map

- `src/app/` — screens (Expo Router: each file is a screen)
  - `(tabs)/` — Dashboard, People, Register, Settings
  - `person/[id]`, `edit/[id]`, `waiver/[id]`, `inspect/[id]?kind=device|gear`
- `src/components/` — shared UI, signature pad, person form
- `src/lib/` — config, data types, rules (`logic.ts`), storage (`store.tsx`)

## Data, sign-in and limits

1. **Live database (Supabase).** All crew devices share one database and update live. Changes made with no
   connection are saved on the device and sent when it reconnects. Setup: copy `.env.example` to `.env.local`
   with your project's URL and publishable key, then run `supabase/setup.sql` and `supabase/02-name-sign-in.sql`
   in the Supabase SQL Editor, and turn off "Confirm email" (Authentication → Sign In / Providers → Email).
   Without `.env.local` the app saves on the device only and uses the passcode in `src/lib/config.ts`.
2. **Sign-in is for tracking who did what, not for security.** Crew pick their name and type it as the password;
   anyone with the crew link could do the same. Admins manage the crew list in Settings → Manage crew.
3. Use **Settings → Download backup** while testing.
