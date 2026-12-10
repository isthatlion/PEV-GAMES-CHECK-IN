# Mini PEV Check — to-do list

_Last updated: December 9, 2026. Event: The Mini PEV Games 2027 — Saturday, February 20, 2027, The Demo Room, Toronto._

## Where things stand

- Expo app (SDK 58) that runs in Expo Go and in a web browser, branded to match eriderracing.ca.
- Live Supabase database (`perrzxaevntlxoymmpuq`, Canada). All crew devices sync live; changes made offline are queued and sent later.
- Crew sign in by picking their name from a dropdown and typing their name as the password. Admin: **Leo**.
- Phone numbers and emails are **not collected** in this build (`collectContactInfo: false` in `src/lib/config.ts`; code kept). Stored ones were cleared.
- All code is on GitHub: `isthatlion/PEV-GAMES-CHECK-IN`, branch `main`.

## To do

### Needed before the event
- [ ] **Real waiver text.** `CONFIG.waivers` in `src/lib/config.ts` still has placeholder wording. Replace it with the official racer and general waivers, then bump `waiverVersion`.
- [x] **Web version on GitHub Pages:** https://isthatlion.github.io/PEV-GAMES-CHECK-IN/ (rebuilds on every push to `main`; see `.github/workflows/deploy-web.yml`).
- [ ] **Optional: also link it from a secret crew path** on eriderracing.ca. Still need to know what the site is hosted on (Squarespace, Wix, WordPress, Netlify, etc.). Then: `npx expo export -p web` and host the `dist/` folder there, or on its own address that the secret link points to.
- [ ] **Add the crew** in Settings → Manage crew (names only), and decide who else should be an admin.
- [ ] **Test live sync with two devices:** phone (Expo Go) plus computer. Register on one and check it appears on the other. Then test Airplane Mode: make changes offline, reconnect, and confirm they arrive.
- [ ] **Erase the test data** before event day: Settings → Erase all data, admins only.
- [ ] **Keep Supabase awake.** Free projects pause after about a week with no activity. Open the app, or the Supabase dashboard, in the days before the event, and check that it is active on the morning of the race.

### Decisions to make
- [ ] How long to keep waivers and records after the event. Check with whoever writes the waiver.
- [ ] Whether to bring back phone numbers and emails later. Flip `collectContactInfo` to `true`.

### Nice to have
- [ ] Supabase → Authentication → URL Configuration: change the Site URL from `localhost:3000` to your site. No emails are sent now, so this is low priority.
- [ ] A real app build (TestFlight / Play Store) if crew shouldn't need Expo Go. This needs an Apple developer account ($99/yr).
- [ ] Sharper marketing screenshots taken on a phone. The current ones in `screenshots/` are 390×844 and not in git.

## Good to know

- Sign-in by name is for **tracking who did what**, not security: anyone with the crew link can pick a name. This was a deliberate choice.
- Database setup for a fresh Supabase project: run `supabase/setup.sql`, then `02-name-sign-in.sql`, then (optional) `03-clear-contact-info.sql`. Then turn off "Confirm email" (Authentication → Sign In / Providers → Email).
- Settings live in `.env.local`, which is not in git; see `.env.example`. Without it, the app runs in device-only mode with the passcode from `config.ts`.
- To run locally: `npx expo start --port 8082`, then scan the QR code with Expo Go, or open http://localhost:8082.
