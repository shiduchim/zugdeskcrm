# Tests & checks

## Automatic (Claude runs these)
- Syntax: `cp Code.gs /tmp/c.js && node --check /tmp/c.js`
- Tests: `node tests/test.js` (phones, ranking, finding names in text, cleaning replies, auto-reply detection, helpers' list / who sees whom / holds)

## Manual — first run inside Google (only you can do these)
_Phone: multiple Google accounts → use Samsung Internet (or another browser) logged in only to the shidduchim account. Firefox on Android fails with an internet filter unless "Use third party CA certificates" is on._
- [x] `setup()` runs without errors; Contacts has a `Type` column filled with "Shadchan"; Settings has `SKIP_DATES`; `EMAILS_PER_DAY` is 5
- [x] Web app opens on PC and phone; Today shows 1 call + up to 10 WhatsApp
- [x] On the phone, "Call …" opens the dialer and "Open WhatsApp" opens WhatsApp with the message
- [ ] Type `0501234567` in `MY_PHONE` → the test email shows it with the 0
- [x] "Send test email to me" → Hebrew is right-to-left, Russian is fine
- [ ] Autopilot on → after an hour, Email screen shows "last check" and sent count ≤ 5/day
- [ ] Reply to one of the test-style emails from another address → appears in "Wrote back to you" within an hour
- [ ] Follow-up (after 8 days) arrives inside the first email's thread, not as a separate email
- [ ] Out-of-office reply does NOT show as "Wrote back"
- [ ] Tapping buttons while "Check for replies now" runs still works

## Regression (one line per fixed bug or approved feature)
- Follow-up emails only go to people reached by email alone (Status Contacted + LastChannel Email).
- Only `Type = Shadchan` gets emails, WhatsApp plan or "ask" emails.
- Blank/short email template → nothing is sent, Email screen shows why.
- No automatic emails on dates in `SKIP_DATES`.
- A Gmail error stops the batch; nobody is marked "Error" (except a truly invalid address).
- Reply check = one Gmail search (last 3 days), not one per contact.
- Gmail work never holds the app's lock (taps don't fail while it runs).
- Auto-replies are not counted as replies.
- `MY_PHONE` keeps its leading 0.
- Names with an apostrophe (ג') don't break "They sent a list or file".
- "Message sent" / "Didn't reach" never moves a Talking contact back or closes it.
- "Ask by email" refuses Closed / Do-not-contact people.
- `MY_PHONE` shows in emails without a plus (1-612-888-5778 / 050-1234567) and is a tap-to-WhatsApp link (wa.me), even if Sheets turned it into bare digits.
- On a wide PC screen the title and bottom tabs stay inside the centered column.
- Today card note box: type a note, tap a result → note saved with date in Notes + Log. "Save note" saves without a result.
- Card opens instantly from loaded data; history fills in ~1 s (api_history).
- Tapping a result updates only that card: no full Today reload, scroll position and typed notes kept; "Check in again" item disappears after a result.
- Search in Contacts finds everyone (also people already contacted/closed) when the filter is "Best first".
- Note added from Today while the card is open is not wiped by "Save changes".
- "Back to new" does not mark the contact as contacted today.
- WhatsApp cards on Today have Call too; More has Spoke / Didn't reach (logged as Call).
- Contacts: source bubbles with counts ("Book p. 12" and "Book" = one bubble; the insert sheet "שדכנים חדשים" counts as Book); Show / Sort menus; Russian / Chabad toggles; count line "N people here · total"; search finds everyone incl. by phone digits.
- Insert-sheet contacts: on first app open after v4, Source becomes "Book" and the old wording moves to SourceRef (runs once; Book rows untouched).
- Contacts list loads more by itself while scrolling (no "Show more" button); opening a contact from the list is instant and WhatsApp link is built on the device.
- Settings button (top right) → Theme Auto / Light / Dark; choice is remembered on this device after reload; Auto follows the phone/PC.
- Contact card has Basic / Details tabs. Basic: call/WhatsApp/email/copy profile, note box, result buttons, next date (Save date), latest 3 history lines + "All history". Details: about/source/email status, language, notes editor, ask for more shadchanim, add referral, received list, full history. Opening another contact starts on Basic; saving keeps the current tab.
- Card note box (id sn-…) does not clash with the Today card's note box (n-…); a result tapped in the card saves the card's note.
- PC (≥900px wide): list on the left, the card stays open on the right (no going back and forth); the open person is highlighted in the list; ↑/↓ move through the list; Esc closes the card. Phone layout unchanged (card opens full screen).
- Look: ZugDesk (default: warm paper background, white cards with soft shadow, black main buttons, Inter, small uppercase section titles) or Classic in Settings → Look; remembered per device; works with Light/Dark/Auto. Cards and list rows stand out from the background in both themes.
- Import (Settings → Import contacts): file (CSV/TXT) or pasted rows; headers in EN/HE/RU recognised, or loose lines "Name 054-… mail@x"; preview shows new / already in list / do-not-contact / skipped before anything is saved; matches only by exact phone or email (same name with another phone = new person); new people get next IDs, Status New, chosen Source + Type, SourceRef "Imported <date>"; existing people get "also in <source>"; one Log line per import.

## Manual — Helpers (only you can do these)
- [x] Settings → Helpers → Set up helpers → a sheet "zugdeskcrm – Helpers" appears in Drive with tabs Helpers, List, Reservations, Results, Texts, Config; List is filled
- [x] Helper link opens in incognito (PC) with Mom's page in Russian, list 687 (2026-11-14; note: first deployment gave "Sorry, unable to open the file" — fixed by creating a NEW web-app deployment)
- [ ] Add "Mom" (Russian speakers, RU) → Copy link → opens on her iPhone in Safari without any Google login, page in Russian
- [ ] Call button opens the dialer; the person moves to "My calls"; on a second link (another helper) the same person shows "Mom is calling"
- [ ] Save "We spoke" + "Eliyahu should call" + a note → within an hour (or when you open your app) it shows under "From your helpers — your turn" with the note
- [ ] Names given with a phone number → appear in "Recommended to you"
- [ ] Pause a helper → their link shows "This link is not active"
- [ ] Contact card → Details → Helpers "Only me" → person disappears from the helpers' list (within 15 minutes)

## Manual — Types, Country, merge (only you can do these)
- [ ] Contacts: "Who" dropdown shows Shadchanim by default; Connectors and Everyone work; no organizations or "never answered" people anywhere in Contacts or search
- [ ] Settings → Separate lists → Organizations / Never answered open their own lists; tapping a name opens the card
- [ ] Contact card → Details: Country field saves
- [ ] After an import, a contact you already had keeps its group (e.g. Book) and gets the new note added once (not twice)
- [ ] Email screen shows "up to 10 a day today, rising each week to 40" after turning the autopilot on; Settings tab has EMAILS_PER_DAY 10, EMAILS_PER_DAY_MAX 40, EMAIL_RAMP YES
- [ ] Settings → Messages and profile: preview shows the first email, follow-up and WhatsApp message in Hebrew / Russian / English (tick "referred" shows the referral line); Edit → change a text → "See how it looks" shows the unsaved version with a banner → Save writes it to the Settings tab (old value in Log)
- [ ] Settings → App settings: change e.g. emails per day → Save; AUTO_EMAIL is not listed (only the Email screen switches autopilot); Email screen → "See and edit messages" opens Messages
- [ ] Node: settingsSections_ / settingsPatch_ (tests/test.js)
- [ ] Helper static page (no Google cookies): `<pages-url>/#k=<key>` opens in a NORMAL multi-account Chrome window and on iPhone; Call/Save work; old `/exec?k=` link still works.
- [ ] Helper page: Оригинал / Русский switch on top; Russian shows translated city/description/chips and 'Name (Hebrew name)'; choice remembered; Hebrew helpers see no switch. Translations fill in ~150 per refresh (hidden tab Tr in helpers sheet).
- [ ] Helper 'Copy Eliyahu's details' ends with his Israeli phone (MY_PHONE) in the helper's language.
- [ ] Helper page: Sort (Best / City / Name) works and is remembered.
- [ ] Helper page: Filters sheet (City with search, Language, Source, Mobile only): list updates as you tick, counts per option, a text line "Filters: … · Change" above the list opens the sheet at that group (tapping it never removes a filter), Clear all; sheet closes with Done, Show N, outside tap, phone back button, Esc. Remembered per device.
- [ ] Main app Contacts: Show stays visible; Filters sheet (Who, Language, Community, Location, Can reach by, Where they came from) with the same behaviour; quick Russian / WhatsApp buttons; Sort defaults to Last contact for Talking/Contacted and Next date for Later until picked; search hides filters.
- [ ] Country filter (both apps): uses the Country field, else phone code (+972 Israel, +1 USA); group shows only with 2+ countries; shows in the Filters: … · Change line.
- [ ] Helper page top: title "{name}'s list" (no hello), small Original/Translation pill in the corner, My calls / List switch stays at the top while scrolling; What to say / Copy details are links; no quick buttons (Mobile only / Russian live in the Filters panel and show in the Filters line).
- [ ] Helper My calls: results and What next in an even 2-column grid; Save greyed until a result is picked; "names of other shadchanim" box only after We spoke; languages shown as words.
- [ ] Helper page in Russian starts once with Russian + English + Book ticked; unticking is remembered (English/Hebrew pages start with nothing).
- [ ] Helper page in Russian, sort Best first: Russian speakers first, then the rest, each in best-match order.
- [ ] Helper page: "Eliyahu's profile:" row with Русский | עברית | English; each copies that language's profile (her own language first); toast names the language.
- [ ] Helper My calls: notes box first (big, grows, mic hint); Save works with only a note ("Save note", person stays, note shows with date) or with a result ("Save and finish"); nothing filled → friendly reminder; tap a result again to undo.
- [ ] Helper What next: "Something else" box (60 chars) replaces the buttons; her last 4 own texts become buttons on later cards (from the Helpers sheet). Main app: note-only adds note + history, status unchanged; own text shows as "→ text" and sets needs reply.
- [ ] Helper tabs Позвонить | После звонка | Готово (To call / After call / Done). Done: her finished people, newest first, search (also translated names), notes with dates, Call again (back on the list → reserves like Call; no button after stop/wrong/inactive or closed/do-not-contact), Add note (doesn't move them back; reaches the main app). List search with no match shows "Found in Done: n".
- [ ] Crossed out in the book = always last, in every list and sort (main app, Today plan ranking, helper page).
- [ ] Helper cards: languages as their own blue outlined chips (own row, before the green why chips); no green "Speaks Russian" on the helper page.
- [ ] "Not for us": helper To call card → one-tap reason → off every helper's list, toast "Eliyahu will take a look"; main Today "Helpers set these aside" → Agree (Closed, Not a fit) / Keep (back to helpers). Main contact card "Not for me" + reason → Closed; "Back to new" undoes.
- [ ] Helper after-call box "Who else did they suggest? Shadchanim, WhatsApp groups, links" → names/phones to Recommended, the rest in notes.
- [ ] Best first: Chabad on top (helper: then Russian speakers for Russian helpers), crossed out always last even if Chabad (helper page + main Contacts).
- [ ] Helper chips always in her language (Original mode switches only name, city, specialty).
- [ ] Ranking (2026-11-14): Israel first, then Russian speakers above Chabad, crossed out last — Contacts list order + first autopilot emails Sunday are Russian-speaking Israelis (node tests cover the order).
- [ ] Email "how I found you" line: book/insert contacts only; referred = "{by} suggested…"; Gmail/Web search/others = no line (unit-tested).
- Chat commands: Name__Commands.csv → close/note/set/delete/restore applied, file renamed with 'N done, N failed'; wrong name refused; deleted contact in hidden Deleted tab and its ID not reused; Contacts index.csv appears in Drive root after hourly run.
- [ ] Email autopilot: first emails go to book contacts (Source Book…) before other sources; within each group best leads first (`emailOrder_`, unit-tested).
- [ ] Helper page: swipe left/right switches Done / After call / To call; no switch when swiping in a text box or with Filters open
- [ ] Autopilot pause after 5 bounces sends "email autopilot paused" email to owner
- [ ] Autopilot: after each send the contact is marked right away (a later label/Sheet hiccup can't resend). If the Sheet write fails, autopilot pauses with the contact's ID in the reason. (node: n/a, live only)
- [x] Ask-by-email answers the person's own latest message — never a bounce notice, auto-reply or our own mail (node: pickTheirs_).
- [x] No email sending on Shabbat (Fri 12:00 → Sat night) or SKIP_DATES, also for the Ask-by-email button (node: sendBlock_). Manual sends count in today's total.
- [ ] Card → Details: "Email didn't arrive" → status shows "Didn't arrive", contact back to New, never emailed again (live).
- [x] Changing the email (card Details or chat `set Email`) moves the old address to Notes and clears EmailStatus/SentAt/FollowupAt, so the new address can be emailed (node: emailChangePatch_); bad address refused.
- [x] Bounces from mailer-daemon, postmaster and Outlook/Exchange (MicrosoftExchange329e…@domain) are all detected; inbox/read state doesn't matter (node: isBounceFrom_).
- [x] Bounce reading (node: bounceInfo_, isBounceMsg_, tested on real Gmail notices): "Delay", spam-filter blocks (5.7.x) and other 4.x.x = address kept, logged "Email delayed or held"; only real failures (5.1.1 address not found, domain not found, mailbox full 4.2.2 — user choice, unknown) mark "didn't arrive" and count toward the 5-bounce pause. Log shows the reason + code.
- [x] Later bounce notices in an already-seen thread are still read (tracked by message ID, property bounce_ids).
- [ ] Autopilot stays paused while paused_reason is set (even if the Sheet write AUTO_EMAIL=OFF failed); turning it on in the app clears it.
- [x] Email change keeps Replied/Asked (replies still noticed); Contacted-by-email goes back to New so the new address gets the first email (node). Ask-by-email never replies to an old address from Notes (node: pickTheirs_ + oldEmails_).
- RULE: never trash or delete bounce emails (the app can't see Trash or Spam). Archiving / marking read is fine.

## My shadchanim + Hot (2026-11-26)
- [ ] Today shows a "My shadchanim" card (N talking · ⭐ K hot) when anyone is Talking; tap → list, Back to Today works.
- [ ] Contact card: "☆ Mark as hot" → "⭐ Hot"; next check-in moves to ≤10 days (HOT_CHECKIN_DAYS); ⭐ shows in Contacts list.
- [ ] Hot person + "Spoke" → next date 10 days, not 21. Unit: resultDays_, mineList_.

## Speed (2026-11-27)
- [ ] Today opens fast even when the helpers' list is old (no helper translating from the app; hourly job translates, after the lock is free).
- [ ] Tapping Sent/Spoke right after opening Today never gives a lock/timeout error.
- [ ] Contact card history still shows all of that person's lines, newest first (TextFinder on Log column B).
- [ ] After "Pick new people for today", today's people leave the helpers' list.

## Bug fixes from the Opus review (2026-11-27)
- [x] Notes added meanwhile (helper/chat/import) survive "Save date"/"Save changes"; Lang saved only if changed (node: mergeNotes_).
- [ ] Helper result on a contact closed meanwhile → note only, stays Closed (log "Result after closing (kept closed)").
- [x] Email reply: Do-not-contact / Not a fit stay Closed; Not reached / Wrong number reopen to Talking (node: replyKeepsClosed_). My shadchanim never shows Do-not-contact.
- [x] Bounce matches whole address only (node: hasAddr_). Bounce / "Email didn't arrive" → New only if the last contact was by email.
- [x] Autopilot: one email per address (node: oneEmailPerAddress_); each email re-checks the person under a short lock right before sending (node: emailStillDue_).

- [ ] Import inbox `Chat__Commands.csv` (15 organizations → Type=Organization) gets renamed "Imported … – 15 done"; they show in Settings → Separate lists → Organizations and are gone from Mom's list (2026-11-28).
- Fixes 8-11 (2026-11-28): Back to new clears Attempts+CloseReason; Messages/Edit reload settings; helperBusy_ honors Released; addReferral checks phone2 duplicates. Check: card → Back to new on a closed contact shows 0 attempts.

## Fable safety review fixes (2026-11-30)
- [ ] Autopilot: max 10 emails per hourly run; stops after 4 minutes; >3 "invalid" errors in one run stop the batch.
- [ ] Follow-up skipped (contact → Wrote back) when the thread already has a real reply. First emails go before follow-ups.
- [ ] Import inbox: empty Settings value is ignored; `reopen` only works on Closed; `set Status New` refused for active contacts; name must match 2 words.
- [ ] Helper: Call opens the dialer only after the hold succeeds ("taken" toast otherwise) — check on Mom's iPhone that the dialer still opens.
- [ ] Helper: a guessed ID outside her list → "Not on your list".
- [ ] Photo on request: `Photo__Commands.csv` (id,name,sendphoto) → Log "Photo queued" → next hourly run (Sun–Thu 9–19, not Yom Tov ±1) replies in her thread with the photo from "zugdeskcrm – Profile"; Today shows "Your photo was sent"; second command for the same person fails "photo already sent".
- [x] Yom Tov (Israel, computed): Yom Tov day, day before and day after block all sending (node test vs Hebrew calendar 2000–2100).
- [ ] Photo switch: Email screen → My photo → Turn off → a queued person shows on Today "Asked for your photo"; Send photo sends, Not now removes. Contact card "Send photo" (confirm) works with the switch off; after sending it says "Send photo again".
- Fill from replies: a reply with a From name renames a contact whose Name was just her email; a referral's phone is never taken as hers; real names are never overwritten (node test `fillFromReply_`). Live: Log shows "Filled from email".
- Rest: no hourly job / backup Friday 12:00 – Saturday night and Yom Tov ± 1 day; next run searches Gmail back to the last scan (node test `restBlock_ / scanDays_`).
- Suggestions: Settings → Suggestions → add one, change status, save notes; contact card → Suggestions from this shadchan shows only hers; chat command `suggestion` adds a row (Log 'Suggestion added').
- Helpers: a person the helper tapped Call on stays in her After call tab after 24h until she saves a result or gives them back (myOpen_).
- Photo on request: if I already emailed her an image (jpg/png/heic/webp, by hand or app), the automatic photo is skipped and she is marked sent (Log 'you already sent her a photo').
- Replies tab (bottom bar): everyone who wrote back by email (not Closed), newest first; New chip; What next: I answered / We're talking / Send my photo / Later / Not for me (reason → closed, leaves list) / Asked to stop (confirm → DNC).
- Replies tab: each card shows the email conversation (last 3, 'Show earlier'); quotes/template cut; 'Send my photo' hidden when I already emailed her an image (by hand or app).
- Replies tab: Your turn / You answered sections; if my email is the newest in the conversation, she moves to You answered automatically (Log 'Seen in Gmail: you already answered', next check-in +14).
- 'No longer a shadchan' button (Replies card + contact card): Closed, CloseReason 'Not active', leaves Replies/Today, no more emails.
- Imports from lists: 2026-12-10 Shmuel list, Gmach Chabad list, Project 252 uploaded; verify Import inbox renames 'N added, N known' (48+4, 6+1, 20 new).
