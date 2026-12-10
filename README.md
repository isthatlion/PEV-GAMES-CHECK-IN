# Mini PEV Check

Crew-only web app for running a PEV (personal electric vehicle) race event.
Works on phones and computers in any browser.

## What it does

Every person at the event is registered as a **Racer, Volunteer, Staff or Spectator**, then moved through these steps:

| Step | Everyone | Racers only |
|---|---|---|
| Waiver signed (on-screen signature, or "paper waiver on file") | ✓ | |
| Checked in (blocked until the waiver is done) | ✓ | |
| Device inspection (brakes, battery, wheels…) | | ✓ |
| Gear inspection (helmet, pads, gloves…) | | ✓ |

When every step is green the person shows **CLEARED** (racers: **CLEARED TO RACE**).

- **Dashboard** — totals, a per-group table, and a "Needs attention" list (failed inspections, racers waiting to be inspected).
- **People** — search by name, bib #, phone or device; filter by group or status.
- **Minors** — a parent or guardian signs the waiver.
- **Activity log** — every action records which crew member did it and when.
- **Settings** — event name, export a spreadsheet (CSV), backup/restore, sample data.

## Changing things

Open `js/config.js` to change the crew passcode, roles, device types, the inspection checklists and the **waiver text** (the current text is placeholder — replace it with your lawyer-approved waivers).

## Running it

It's plain HTML/CSS/JavaScript with no build step. Open `index.html` in a browser, or upload the whole folder to your website.

## Putting it on your website (crew-only link)

Upload the folder to a hard-to-guess path on your site, for example
`https://yoursite.com/crew-7f3k/`. The page tells search engines not to index it.

## ⚠️ Current prototype limits

1. **Data is saved on each device only.** Two crew phones do not see each other's check-ins yet. Next step: a shared online database so all crew devices sync live.
2. **The passcode is not real security** — it can be read from the page source. Real crew logins come with the online database.
3. Use **Settings → Download backup** regularly while testing.
