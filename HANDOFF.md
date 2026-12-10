# Handoff
_Last updated: 2026-12-10_

## Now (2026-12-10) — new lists uploaded, waiting for the hourly import
- Uploaded to Import inbox (Drive "zugdeskcrm – Import inbox"): `Shmuel list Sep 2024__Shadchan/Organization.csv` (48+4 new, 27 known), `Gmach Chabad shadchan list__Shadchan/Organization.csv` (6+1 new, 4 known), `Project 252 list 2025__Shadchan.csv` (20 new, 3 known). Each note names its source. Known people only get notes/empty fields; Lang cleared for them.
- Check next session: files renamed "Imported … N added, N known" and match those numbers (CSVs are only in the scratchpad, never the repo).
- Ask user: C0168 "דורש" (Organization) is really Devorah (Doris) Levine, a shadchan → set Shadchan? כיוון (Gmach) was put as Organization; שרה כהן (Afula) may duplicate C0128. 2 new emails (Feust, Kramer) will be auto-emailed.
- Live (pushed, deploy auto): Replies tab (Your turn / You answered, email conversation bubbles, auto "answered" when my email is newest, What next buttons, No longer a shadchan), photo skipped if I already emailed an image, autopilot keeps 10 of Gmail's 100/day free.
- User set EMAILS_PER_DAY_MAX=80 and EMAILS_PER_DAY=15 (≈60/day now, 75 next week, 80 after). Asked to check the Email screen shows the new number (no answer yet) and to try the Replies tab and No longer a shadchan button on the phone.

## Now (2026-12-03) — Suggestions list + helper fix live
- Live: private Suggestions list (Settings → Suggestions; card button "Suggestions from this shadchan"). User has not tried it yet.
- Live: helper "After call" keeps called people until a result is saved (myOpen_). Mom's tab now shows 9 (30 Nov calls). Mom must tap a result for each; then check results arrive in the main app.
- Offered, no answer: check/fix bad name translations in helper Tr tab (e.g. סוקולוב פרידה → "Прощание Соколова", should be "Соколов Фрида").
- Next: email trail on the contact card (plan first, wait for OK), then reply box / send photo, then bounce view in the app (bounce steps 1+2 done).

## Now (2026-12-02, later) — Photo on request + Yom Tov block (deploy 0a321d7 OK)
- Live: `sendphoto` command → queue → hourly job replies in her thread with the Profile photo (once per person, Sun–Thu 9–19). Today: "Your photo was sent". Settings rows AUTO_PHOTO, PHOTO_TEXT_HE/RU/EN added on next run (schema 9).
- Live: no sending on Israeli Yom Tov, the day before and the day after (computed).
- Scheduled task "Shidduch photo check" (trig_011oQ5MWmBxP5CWRCcMWNL2m), Sun–Thu 9:47 + 17:47 Israel. Gmail + Google Drive connectors added (checked 2026-12-02). Asks for a different/full photo → note + NextDate today, nothing sent.
- Check after first real case: Log "Photo queued" / "Photo sent"; Settings → App settings shows PHOTO_TEXT_*.

## Now (2026-12-02) — Fable review fixes live, waiting for user checks
Live (deploy 091e775 OK; helper page copied to zugdeskcrm.helper):
- Autopilot: first emails before follow-ups; max 10/run, 4-min stop; >3 invalid errors stop the batch; no follow-up if the thread already has a reply (→ Wrote back).
- Import/commands: empty Settings values ignored; reopen only Closed; no Status New for active; 2-word name match; only my own Import inbox folder/files.
- Helper: acts only on own list/history; Call holds before dialing; one bad result no longer blocks the sync.
- Queued 2026-11-30: `Chat__Commands.csv` sets 12 quoted-name Book entries (C0084 C0086 C0089 C0144 C0164 C0168 C0231 C0244 C0290 C0334 C0392 C0458) to Organization. Check it was renamed "12 done". C0144/C0164 may be real shadchaniot — user may want them back.
User checks pending: Mom's iPhone — Call still opens the dialer (iOS may block the delayed tel: link; if so, fallback = open dialer first, hold in background). Also older: My shadchanim + Hot, Save date keeps notes, Today fast.
Not done: formula-prefix escaping (skipped: sheets are text format). Follow-up email text not yet seen by Claude (Settings → Messages).

Next steps (in order):
1. Queued 2026-12-02: `Chat 2026-12-02 orgs__Commands.csv` → C1576, C1578, C1585 = Organization; C1580 closed "Not active". Check it was renamed "4 done".
2. Suggestions list BUILT 2026-12-02 (tab Proposals, Settings → Suggestions, card button, chat action `suggestion`: id,name,suggestion,<person name>,<details>). User to try it.
3. Then the older plan below (bounce steps, email trail, reply box, send photo).

## Now (2026-11-25/26) — email + bounce work (from ClickCRM ideas)
Done and live (commits up to a6f7ca6, deploy OK):
- Safety fixes; Details tab: editable Email field + "Email didn't arrive" button (not yet checked on phone by the user).
- Bounces: bounceInfo_ reads the reason. Delay / spam-filter block / other 4.x.x = address kept (log only). Address not found, domain not found, **mailbox full (user choice: don't retry)** = Bounced. Outlook/Exchange bounces detected. Fable review fixes all done.
- Gmail: label "Bounces" (Label_3) created; the 6 inbox bounce threads labelled + archived. Never trash bounces.

Bounce request, next steps (one at a time, wait for "done"; plain English; no "+" in button labels; no red):
1. DONE 2026-12-02: 33 bounce threads labelled Bounces + archived.
2. DONE 2026-12-02: Gmail filter for bounces set up by user.
3. Short bounce view in the app: address + one-line reason, buttons on top, "Show the full bounce message" folded, "probably fine" note for temporary ones.

Then the main plan (approved): 3 email trail on the card (read-only bubbles) → 4 reply box with "attach my photo" tick → 5 Send my photo (email attach; WhatsApp via navigator.share with file, else download; no public Drive link) → 6 polish (reply from Closed doesn't reopen; Spam search for replies; "address needed" list on Email screen).

## Latest (2026-11-19) — open items
- Helper page swipe left/right between tabs: pushed, not yet tried on a phone.
- Open question to user: list order changes on Original/Russian switch — only expected with Name/City sort (A→Z by shown text). If it happens with Best first → bug to check.
- Autopilot now emails the owner when it pauses after 5 bounces (pushed, not yet seen live).
- List-request emails: all 28 sent 16–19 Nov (label zugdeskcrm). Lists received: Shmuel Wolfson, reshimatsh (link + WA group), Project 252 (252project.co.il/match-makers + WA groups link), Heimish Giving (old), Livnot Bayit (s05484098, likely attachment). Next: user sends lists in chat → Claude makes import CSV (scratchpad).
- Other CRM (different repo): user wants command-file editing like zugdeskcrm; must be done in a chat with that repo.

## Chat management (built + pushed 2026-11-14, not yet run in Google)
- Hourly job writes `zugdeskcrm – Contacts index.csv` (My Drive root). Claude finds it with Drive search, reads it to look people up.
- Changes: Claude creates `Chat__Commands.csv` in Import inbox (id,name,action,field,value; close/reopen/delete/restore/note/set). File renamed "Imported … – N done, N failed: …" → read back to confirm.
- First live test: user asks "find Larisa 054-588-2906" (user does NOT want her on Do-not-contact; that file was trashed — check DoNotContact tab has no 054-588-2906 row).
- Offered: Fable helper final safety review of this feature (ask first).

## Email texts (2026-11-14, ~23:30) — waiting for the hourly import + test email
- Code (pushed): "how I found you" line only for Book/insert contacts; referred → "{by} suggested I write to you"; all others → no line. Unit-tested.
- Import inbox: `Texts__Settings.csv` (shorter EMAIL_BODY HE/RU/EN for people who may already know him, no "reply remove" line, SOURCE_DIRECTORY/REFERRAL) + `Book__Settings.csv` (EN line without "Chabad"). If Texts was applied after Book, EN may still say "Chabad" → re-upload Book file.
- Next: user checks Settings → Messages, then Email → Send test email (HE + RU). Offered (not asked yet): shorter follow-up email / profile.
- Then the phone check (step 1): Filters panel + Back button in Samsung Internet.

## Tonight (2026-11-14, late) — pushed, not yet seen on a phone
- Ranking changed (user's choice): Israel first, then Russian speakers above Chabad, crossed out last (fixed tiers in scoreContact; also Today + helper Best first). Tests pass.
- User turns autopilot ON after 22:00 tonight (test email first); first sends Sunday 9:00 Israel time.
- Main header: one-line date + Hebrew date (e.g. "Sat 14 Nov · 4 בכסלו").
- Helper page: tiny ◐ dark/light switch (remembered), warm Claude-style dark colors, color only for meaning (green/amber/red), clearer note boxes and cards. Both helper copies + zugdeskcrm.helper repo in sync.
- Next phone check: Filters panel + Back button in Samsung Internet (check 1), then helper page on Mom's iPhone.

## Filters + helper page cleanup (published 2026-11-14 evening) — waiting for the user's phone check
- Live in both apps: Filters panel (counts, live list, closes with Done / outside tap / Esc / phone Back), "Filters: … · Change" line + Clear all (no removable tags), Country group (Country field, else phone code), main app quick Russian / WhatsApp.
- Helper page: title "{name}'s list", small Original/Russian pill, sticky My calls / List switch, links for What to say + "Eliyahu's profile: Русский | עברית | English" copy, result grid, clearer "I won't call — put back in the main list" + toast, no quick buttons. Russian-language helpers start once with Russian + English + Book ticked and Best first puts Russian speakers on top. Mom's Show must stay **All** (Russian would hide English speakers).
- Not tested on a real phone: Samsung Internet Back button inside the Apps Script page, Mom's iPhone, real data. Profile language buttons appear after the hourly helper sync.
- My calls card redone (Fable review): notes first, note-only save, custom "What next" buttons. Check on Mom's phone that a note-only save shows in your app after the hourly sync.
- Tabs now Позвонить | После звонка | Готово (Done = history with search, Call again, Add note). Results tab has new columns Phone, Tel, City; older results have no phone, so no Call again for them. Main app writes Config NoCall each rebuild.
- Also live (not yet checked on a real phone): "Не подходит / Not for us" (helper → owner decides in Today "Helpers set these aside"; owner "Not for me" on contact card), suggestions box always visible after call, blue language chips, chips always in her language, Best first = Chabad on top, crossed out always last. To call tab is on the right.
- Maybe later (user said not now): amber warning chips; blue language chips in the main app.

## Helper app (live, 2026-11-14)
Deployed and wired (helper/.clasp.json, HELPER_URL, HELPER_DEPLOYMENT_ID set; Mom's page opens in incognito).
Left: user sends Mom her link (Settings → Helpers → Copy link) and tests on her iPhone (TESTS.md Helpers, remaining boxes). Fable only for a final safety review before sending links widely, or a bug failing twice.

## Now (2026-11-14)
- Built + pushed (commit 7dbeb29): in-app Messages (preview-first, then edit) and App settings. Deploy result not yet confirmed by Claude; reload the app if the Messages button is missing.
- Email texts: ONE file `Profile__Settings.csv` is waiting in the Import inbox (hourly job applies it; check it gets renamed "Imported …"). It has: short intro, LONG profile (user's choice) between two divider lines, the ask for other shadchanim + WhatsApp groups (user's explicit change to the 'first message never asks' rule), contact lines on 3 short lines, references, MY_PHONE, MY_WHATSAPP. Old files were trashed in Drive. Then: Settings → Messages to check, Email → Send test email before Sunday 9:00.
- Idea dropped by the user: emailing shadchan-network websites (ChabadMatch, Rebbetzins, Gateways…) for their lists.
- Uploaded to Import inbox (processed by the hourly job): Gmail__DoNotContact/Shadchan/Connector/Organization.csv, "Gmail no answer__Other.csv", Profile__Settings.csv. Check the files were renamed "Imported … – N added, N known (N updated)…".
- Email autopilot: user is turning it ON; first sends Sunday 9:00, ramp 10→20→30→40/day. Ask user to send a test email to himself first to see the new profile + ending.
- Gmail review sheet "zugdeskcrm – Gmail review" in Drive; working files only in the scratchpad (never the repo).
- Helper app: still waiting for the user's one-time steps (Settings → Helpers → Set up helpers, then Script ID, then deploy URL).

## In progress
Done and live: steps 1–4, first run, auto-deploy, Book grouping + v4 migration, Settings (Theme, Look), card Basic/Details tabs, PC layout, ZugDesk look, Import button.
Waiting on the user:
1. Send the ChatGPT web-search list in chat → Claude cleans it to a CSV in the scratchpad (never the repo), Source "Web search", Type Shadchan only for real shadchanim → user imports it (first real Import save = the live test; start small).
2. Confirm: ZugDesk look OK on phone + PC; insert contacts show under Book; Samsung home-screen icon.
3. Make the GitHub repo private (walk through one step at a time; check deploy still works after).
4. Decide: email autopilot on now (5/day) or a day of call/WhatsApp first.
Later imports: ZugDesk survey list (Source "ZugDesk survey"), then Gmail (non-shadchanim must not be Type Shadchan).

Original plan:
1. Code into the repo, renamed to zugdeskcrm.
2. Safety fixes: follow up only people not reached another way; `Type` column (email only `Shadchan`); refuse blank emails; Ask-by-email respects Do-Not-Contact; `SKIP_DATES` (Yom Tov / fasts); start at 5 emails/day.
3. Reliability fixes: send first, then one Gmail search for replies; stop at the first send error (don't mark "Error"); don't block UI taps; follow-up inside the original thread; ignore auto-replies; keep MY_PHONE leading 0; apostrophe bug in "They sent a list"; statuses never go backwards.
4. Tests in TESTS.md + Node checks; first-run checklist for the user (incl. tel: links on phone).

## Next steps (after the plan)
- Easy mode + WhatsApp send mode (planned 2+3), then WhatsApp check (9, also fixes growing check-ins), then Source/Connectors tags (6+7) before the Gmail import (12), then quick-add (5, no photo intake).
- Later, after a month of data: thank-you reminder (8), What works panel (11).
- Dropped: parsing call hours (4 — hours already shown), WhatsApp/SMS import (10).

## Notes / blockers
- Google Drive + Gmail connectors are connected to the shidduchim account: Claude can read the Sheet (export) and Gmail directly. Drive connector cannot edit Sheet cells.
- The app runs in Google (first run OK 2026-11-12); Google-side features are tested by the user. First real Import save not yet confirmed.
