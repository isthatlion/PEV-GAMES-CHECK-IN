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
   (8081 is used by Parish Finder when it's running.)
3. Phone on the **same Wi-Fi** as the Mac → scan the QR code (iPhone: Camera app; Android: Expo Go).
4. Crew passcode: see `src/lib/config.ts`.

Web version while developing: open http://localhost:8082

## Changing things

`src/lib/config.ts` — passcode, roles, device types, inspection checklists and the **waiver text**
(currently placeholder — replace with your lawyer-approved waivers).

## Code map

- `src/app/` — screens (Expo Router: each file is a screen)
  - `(tabs)/` — Dashboard, People, Register, Settings
  - `person/[id]`, `edit/[id]`, `waiver/[id]`, `inspect/[id]?kind=device|gear`
- `src/components/` — shared UI, signature pad, person form
- `src/lib/` — config, data types, rules (`logic.ts`), storage (`store.tsx`)

## ⚠️ Prototype limits

1. **Data is saved on each device only.** Crew phones don't see each other's records yet — next step is a shared online database with live sync.
2. **The passcode is not real security** — it ships inside the app. Real crew logins come with the database.
3. Use **Settings → Download backup** while testing.
