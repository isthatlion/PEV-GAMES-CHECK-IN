# Mini PEV Check — to-do list

_Last updated: December 10, 2026. Event: The Mini PEV Games 2027 — Saturday, February 20, 2027, The Demo Room, Toronto._

## Where things stand

- Expo app (SDK 58) that runs in Expo Go and in a web browser, branded to match eriderracing.ca.
- Live Supabase database (`perrzxaevntlxoymmpuq`, Canada). All crew devices sync live; changes made offline are queued and sent later.
- Crew sign in with their name + a 4–8 digit PIN that an admin sets (Settings → Manage crew). Admin: **Leo**.
- Phone numbers and emails are **not collected** in this build (`collectContactInfo: false` in `src/lib/config.ts`; code kept). Stored ones were cleared.
- All code is on GitHub: `isthatlion/PEV-GAMES-CHECK-IN`, branch `main`.

## To do

### Needed before the event
- [ ] **Real waiver text.** `CONFIG.waivers` in `src/lib/config.ts` still has placeholder wording. Replace it with the official racer and general waivers, then bump `waiverVersion`.
- [x] **Web version on GitHub Pages:** https://isthatlion.github.io/PEV-GAMES-CHECK-IN/ (rebuilds on every push to `main`; see `.github/workflows/deploy-web.yml`).
- [ ] **Optional: also link it from a secret crew path** on eriderracing.ca. Still need to know what the site is hosted on (Squarespace, Wix, WordPress, Netlify, etc.). Then: `npx expo export -p web` and host the `dist/` folder there, or on its own address that the secret link points to.
- [ ] **Set PINs** for Brett, Karan, Sawm and Shira in Settings → Manage crew, and make your second admin.
- [ ] **Supabase → Authentication → Sign In / Providers:** turn off "Allow new users to sign up". Extra safety; the app no longer needs it.
- [ ] **Test live sync with two devices:** phone (Expo Go) plus computer. Register on one and check it appears on the other. Then test Airplane Mode: make changes offline, reconnect, and confirm they arrive.
- [ ] **Erase the test data** before event day: Settings → Erase all data, admins only.
- [ ] **Keep Supabase awake.** Free projects pause after about a week with no activity. Open the app, or the Supabase dashboard, in the days before the event, and check that it is active on the morning of the race.

### Friend's review (Dec 10): phases 2–5
Phase 1 (data safety) is DONE: edit-overwrite fix (#19), PINs (#20), admin-only tools with typed word (#16, #17), live/offline light (#21).

**Phase 2: bugs** ✅ done (Dec 10)
- [x] #2 Signature box: strokes now work anywhere in the box (including on the hint text and over earlier lines); swipe-back disabled on the waiver screen.
- [x] #14 Bib number: digits only.
- [x] #3 Export is now a real Excel file (`.xlsx`): real date cells shown as `2026-12-10 11:54` local time, column widths, frozen red header, filter arrows. Phones open the share sheet.
- [x] #1 Re-inspection keeps the items that passed; failed items are marked RE-CHECK.
- [x] #7 / #8 People filters reset when you leave the page; "Clear filters" button + "Showing X of Y".

**Phase 3: dashboard** ⏸ PENDING: planned Dec 10, revisit later
- [ ] #10 / #6 One collapsible section per group (Racers, Volunteers, Staff, Spectators).
  - Header: group name + "7 / 9 cleared" + coloured bar; tap to open/close; remember open/closed per phone.
  - Inside: each step spelled out with a progress bar. Racers: Waiver signed, Checked in, Device passed, Gear passed, Cleared to race. Others: Waiver signed, Checked in, Cleared.
  - Each section has its own short Needs-attention list + "See all racers" link.
  - Top of page: one headline status ("ALL CLEAR" green / "3 need attention"); the four stat boxes go.
- [ ] #5 Status colours mean something: green = all cleared, amber = still in progress, red = failed inspection / problem. Brand red no longer used on status boxes.
  - Cause found: the "Racers cleared to race" box is red only because it uses the brand colour.
- Decisions before starting:
  - [ ] Which sections open by default (suggested: Racers open, others closed)?
  - [ ] Spectators: waiver + check-in like volunteers, or only counted?
  - [ ] Amber for "not done yet" + red for failures, or red/green only?

**Phase 4: forms** (partly done Dec 10)
- [x] #13 Red asterisk (*) on required fields + "* Required" note at the top of the form.
- [x] #4 "Pass all remaining" button on inspections: asks first, fills only unanswered items, never overrides a Fail.
- [x] #12 Device model dropdown with "Other (type it in)". Admins fill the lists in Settings → Device models (one model per line, per race class); a class with no list shows a plain text box.
  - [ ] **You:** run `supabase/05-device-models.sql` in Supabase → SQL Editor (until then Settings shows a reminder and the form uses the text box).
  - [ ] **Team:** compile the model lists, then an admin enters them in Settings → Device models.
- [ ] #15 Emergency contact: ⏸ ON HOLD for team discussion (first/last name, phone, optional second contact; reverses "no phone numbers" / `collectContactInfo`).

**Phase 5: features** ⏸ ON HOLD: notes Dec 10, revisit later. Suggested order: keep-alive → paper kit → area owners → side menu.
- [ ] #22 Supabase keep-alive: scheduled GitHub job touches the database every 3 days (free projects pause after ~7 idle days). GitHub disables scheduled jobs after 60 days with no commits, so push something or open the app by mid-January. No decisions needed.
- [ ] #9 Paper backup kit: "Print kit" in Settings (computer browser) with a check-in sheet (grouped by role, tick boxes Waiver / In / Device / Gear, bib, notes), a blank paper waiver and blank device/gear inspection sheets. Paper work gets entered back into the app afterwards.
  - Decide: check-in sheet for racers only or everyone? QR code to the app on each sheet?
- [ ] #18 Area owners: admins assign crew to Waivers / Check-in / Device / Gear in Manage crew; Needs attention gets a "Mine / Everyone" switch; person page shows each step's owner. Needs one more SQL snippet.
  - Decide: can one person own several areas (suggested yes)? Can crew pick their own area on the day, or admins only?
- [ ] #11 Side menu on wide screens only (cosmetic, optional; phones keep bottom tabs).

**Ticket-list import + two-class racing** (built + pushed Dec 11, c63d779)
- [x] Settings → Import ticket list (CSV): preview first, then Import; "Past imports" with Undo (removes only that batch).
- [x] Rules: E-Skate / EUC / Onewheel Race → racer in that class; Secondary PEV → 2nd class on the same name (other of Onewheel/E-Skate; after EUC → "confirm on the day"); Spectator → spectator; extra tickets → "Guest of …" placeholders with a note. Names in ALL CAPS / lowercase are tidied. Re-importing skips people already in the app.
- [x] Racer can have a 2nd class: own model + own device inspection; waiver, check-in, gear and bib (one per person) shared.
- [x] SQL 06 run in Supabase (Dec 11).
- [ ] Note: a renamed guest placeholder isn't recognized on re-import (would be created again); check the preview.

**Idea for later: Broadcast notes** (saved Dec 11, not started)
- Per-racer "Broadcast notes" card: hometown, board/class (auto), facts/storylines, name pronunciation, highlight best facts.
- Broadcast tab: racers by bib, highlighted facts at a glance; live updates.
- New "Broadcast" crew type: sees broadcast notes only, no contact info / waivers / check-in. Admin sets it in Manage crew. Needs SQL 07.
- Decide: can broadcasters edit or only read? Optional "tell us about yourself" (hometown, fun fact) at check-in? Racers only or spectators too? (Suggested: edit, yes, racers only.)

**Security pass (vibe-check list, Dec 18)**: pushed + live (222852f). Database part waits on the steps below
- Already fine: database locked to signed-in crew with a PIN; no secret keys in code or git history; no .env/.git/source maps on the site; HTTPS forced; no injection/XSS risks found.
- [ ] **You:** Supabase → Authentication → Sign In / Providers → turn OFF "Allow new users to sign up" (two crew have no PIN yet; someone could grab their login first).
- [ ] **You:** run `supabase/07-security.sql` (paste the file's contents, not its name). Until then a PIN reset takes up to an hour to sign someone out.
- [ ] **You:** Authentication → Rate Limits → lower sign-in attempts (about 10 per 5 minutes).
- [ ] **You:** in the app, reset any 4–5 digit PIN to a new 6-digit one (signs that person out; tell them the new PIN in person).
- [x] SQL 07: a PIN change signs that person out at once; new PINs 6–8 digits, obvious ones refused (old 4-digit PINs keep working until reset, so reset them); database writes the real signed-in name on activity, check-ins, inspections and waivers (admins exempt so restores keep names).
- [x] App: new-PIN rule 6–8 digits; a phone whose sign-in stops counting goes back to the lock screen within 15 s.
- [x] Website: Content-Security-Policy + Referrer-Policy added at deploy (scripts/web-security-meta.mjs); refuses to run inside another site's frame.
- Left as is: 6 moderate `npm audit` items are build tools only; public crew name list is needed for the sign-in dropdown.

**VIP guests** (pushed + live Dec 18, e59230b)
- [x] Edit details → "VIP guest" checkbox (racers + spectators) → "Bring them to" dropdown of Staff profiles (+ Other) and an optional note.
- [x] Gold VIP banner on the profile; checking them in pops up "VIP: take X to Y"; Needs attention shows "VIP arrived — take to Y" until someone taps "Greeted" (logged with who/when; can undo).
- [x] People list: VIP badge + "VIP" filter; search "vip" finds them. Excel export has VIP columns.
- [x] Ticket import: any ticket type with "VIP" in it marks the person VIP (plain "VIP" ticket = Spectator); preview lists them under CHECK THESE to pick a greeter.
- [ ] **You:** run `supabase/08-vip.sql` in Supabase before using VIP on the live site (also stamps the real "greeted by" name).
- [ ] Later: heads-up notification to the greeter (tabled Dec 18).
- Note: re-importing doesn't add VIP to someone already in the app; tick it in Edit details.

**Crew pick their own PIN** (built Dec 18, NOT pushed)
- [x] PIN an admin sets for someone else is TEMPORARY ("TEMPORARY PIN" badge in Crew). First sign-in shows "Pick your PIN": temporary PIN + new PIN twice; admin never knows it.
- [x] Settings → Crew → "Change my PIN" any time (needs current PIN); signs them out elsewhere and straight back in here. Forgotten PIN: admin sets a new temporary one.
- [x] Same rules as before: 6–8 digits, no obvious PINs.
- [ ] **You:** run `supabase/09-own-pin.sql` AFTER `07-security.sql`. Until 09 is run nothing changes (no forced screen; "Change my PIN" says to run 09).
- Not tested end to end: needs a real sign-in on the live database (SQL tested on a practice copy).

### Decisions to make
- [ ] How long to keep waivers and records after the event. Check with whoever writes the waiver.
- [ ] Whether to bring back phone numbers and emails later. Flip `collectContactInfo` to `true`.

### Nice to have
- [ ] Supabase → Authentication → URL Configuration: change the Site URL from `localhost:3000` to your site. No emails are sent now, so this is low priority.
- [ ] A real app build (TestFlight / Play Store) if crew shouldn't need Expo Go. This needs an Apple developer account ($99/yr).
- [ ] Sharper marketing screenshots taken on a phone. The current ones in `screenshots/` are 390×844 and not in git.

## Good to know

- Sign-in: name + PIN. Only admins can create logins (by setting a PIN). A new PIN signs that person out everywhere.
- Database setup for a fresh Supabase project: run `supabase/setup.sql`, then `02-name-sign-in.sql`, `03-clear-contact-info.sql` (optional) and `04-pins.sql` (change the PIN on its last line first), then `05-device-models.sql`, `06-second-class-import.sql`, `07-security.sql`, `08-vip.sql` and `09-own-pin.sql`. Then turn off "Confirm email" and "Allow new users to sign up" (Authentication → Sign In / Providers → Email).
- Settings live in `.env.local`, which is not in git; see `.env.example`. Without it, the app runs in device-only mode with the passcode from `config.ts`.
- To run locally: `npx expo start --port 8082`, then scan the QR code with Expo Go, or open http://localhost:8082.
