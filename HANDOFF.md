# Handoff
_Last updated: 2026-11-28_

## Now (2026-11-26..28) — shipped, waiting for the user's checks
Pushed + deployed (commits aca9da0, 21b5794, 7d47265; deploy of the last one not yet seen by Claude):
- **My shadchanim** card on Today + ⭐ Hot (`Hot` column, `api_setHot`, HOT_CHECKIN_DAYS=10).
- **Speed:** Today no longer rebuilds/translates the helpers' list; spreadsheets opened once per run; history reads only that person's Log lines.
- **Opus review fixes 1-7** (notes never overwritten, closed stays closed, exact bounce address match, bounce→New only if last contact was email, one email per address, autopilot re-checks each person under a short lock).
- **Queued, not yet applied:** `Chat__Commands.csv` in the Import inbox sets 15 organizations (C0013 C0115 C0472 C0174 C0175 C0515 C0476 C0263 C0077 C0357 C0488 C0482 C0368 C0497 C0261) to Type=Organization (off Mom's list, plan and email). The hourly job applies it and renames the file "Imported …". Next: check the file was renamed and Settings → Separate lists → Organizations shows 15.
User's checks pending: reload app, My shadchanim + Mark as hot, Save date keeps notes, Today opens fast.

Next steps (in order):
1. Opus review fixes 8-11: "Back to new" must reset Attempts + CloseReason; openMessages/openEdit use loadSet(true); helperBusy_ must honor Released rows (like holds_); api_addReferral must normalize/check phone2 for duplicates.
2. Offered to user, no answer yet: move borderline C1576 (coach), C1585 (JRCC Toronto), C1578 (Zabrodsky) to Organization; set C1580 "said not active" aside.
3. Step 2 of the shidduch-seeker plan: private Suggestions list (who was suggested, by which shadchan, status).
4. Then the older plan below (bounce steps, email trail, reply box, send photo).
Known: no Russian-speaking person on Mom's list has replied or been emailed (all 636 are New; 6 Russian-related have an email, so the autopilot could email them before Mom calls).

## Now (2026-11-25/26) — email + bounce work (from ClickCRM ideas)
Done and live (commits up to a6f7ca6, deploy OK):
- Safety fixes; Details tab: editable Email field + "Email didn't arrive" button (not yet checked on phone by the user).
- Bounces: bounceInfo_ reads the reason. Delay / spam-filter block / other 4.x.x = address kept (log only). Address not found, domain not found, **mailbox full (user choice: don't retry)** = Bounced. Outlook/Exchange bounces detected. Fable review fixes all done.
- Gmail: label "Bounces" (Label_3) created; the 6 inbox bounce threads labelled + archived. Never trash bounces.

Bounce request, next steps (one at a time, wait for "done"; plain English; no "+" in button labels; no red):
1. Label + archive the other ~33 bounce threads: `from:(mailer-daemon OR postmaster OR MicrosoftExchange329e71ec88ae4615bbc36ab6ce41109e) -label:Bounces` (add Bounces, remove INBOX; never trash). Report the count.
2. Give the Gmail filter steps (same search; Skip Inbox, Mark as read, label Bounces, Never send to Spam, also apply to matching; NOT Delete).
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
