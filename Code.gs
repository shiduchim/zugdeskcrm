/**
 * zugdeskcrm — personal shadchan outreach CRM
 * Google Sheet + Apps Script web app (Execute as: me, Access: only myself)
 *
 * Tabs used: Contacts, Log, Received, DoNotContact, Settings
 * First-time setup: run setup() once from the editor, then deploy as a web app.
 */

const TZ = 'Asia/Jerusalem';
const LABEL = 'zugdeskcrm';
const C_HEADERS = ['ID','Name','City','Sector','Specialty','Languages','Symbol','Hours','Phone1','Phone2','Email','Other',
  'Source','SourceRef','ReferredBy','Status','CloseReason','NextDate','Attempts','LastContact','LastChannel','NeedsReply',
  'EmailStatus','EmailSentAt','EmailFollowupAt','EmailThreadIds','EmailLastSeen','Lang','Boost','CrossedOut','InZugDesk','Notes',
  'AskedReferralsAt','Type','Helpers','Country','Hot'];
const S_HEADERS = ['When','FromID','FromName','Name','Phone','Phone2','Email','Text','Status','ContactID'];
const SCHEMA = '10';
/** Private list of people suggested to me (never in the index file, helpers or any export). */
const P_HEADERS = ['ID','When','Name','Details','FromID','FromName','Status','Notes','Updated'];
const P_STATUS = ['New','Looking into it','Met','Not for me','Closed'];

/** Adds new tabs/columns/settings to an older sheet without touching existing data. */
function schema_() {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('schema') === SCHEMA) return;
  const ct = ensureSheet_('Contacts', C_HEADERS);
  const sh = ensureSheet_('Suggested', S_HEADERS);
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');
  // v3: Type column. Everyone already in the list came from shadchan directories → 'Shadchan'.
  const head = ct.getRange(1, 1, 1, ct.getLastColumn()).getValues()[0].map(String);
  const ti = head.indexOf('Type'), last = ct.getLastRow();
  if (ti >= 0 && last > 1) {
    const r = ct.getRange(2, ti + 1, last - 1, 1);
    const ids = ct.getRange(2, 1, last - 1, 1).getValues();
    r.setValues(r.getValues().map((v, i) => [v[0] || (ids[i][0] ? 'Shadchan' : '')]));
  }
  // v4: the insert sheet "שדכנים חדשים" is part of the book → Source 'Book' (old wording kept in SourceRef).
  const si = head.indexOf('Source'), ri = head.indexOf('SourceRef');
  if (si >= 0 && ri >= 0 && last > 1) {
    const sr = ct.getRange(2, si + 1, last - 1, 1), rr = ct.getRange(2, ri + 1, last - 1, 1);
    const sv = sr.getValues(), rv = rr.getValues();
    let changed = false;
    sv.forEach((v, i) => {
      const src = String(v[0] || '');
      if (!/^book\b/i.test(src) && /insert|שדכנים חדשים/i.test(src)) {
        const ref = String(rv[i][0] || '');
        rv[i][0] = ref ? (ref.indexOf(src) >= 0 ? ref : src + ' · ' + ref) : src;
        v[0] = 'Book'; changed = true;
      }
    });
    if (changed) { sr.setValues(sv); rr.setValues(rv); }
  }
  const st = ss_().getSheetByName('Settings');
  st.getRange(1, 2, st.getMaxRows(), 1).setNumberFormat('@');
  const s = settings_();
  if (s.SKIP_DATES === undefined) st.appendRow(['SKIP_DATES', '', 'Dates with no automatic emails (Yom Tov, fast days), e.g. 2026-12-25, 2027-03-23']);
  if (s.EMAILS_PER_DAY === '20') setSetting_('EMAILS_PER_DAY', '5');   // start slowly; raise over 2–3 weeks
  // v7: automatic weekly increase 10 → 20 → 30 → 40 (well under Gmail's 100/day for scripts)
  if (s.EMAILS_PER_DAY === '5') setSetting_('EMAILS_PER_DAY', '10');
  if (s.EMAILS_PER_DAY_MAX === undefined) st.appendRow(['EMAILS_PER_DAY_MAX', '40', 'Most emails per day once fully warmed up (Gmail allows scripts 100; the app always keeps 10 free for replies, photos and alerts).']);
  if (s.EMAIL_RAMP === undefined) st.appendRow(['EMAIL_RAMP', 'YES', 'YES = start at EMAILS_PER_DAY and add that many each week until EMAILS_PER_DAY_MAX. NO = always EMAILS_PER_DAY.']);
  // v8: Hot = a shadchan who is actively working on a suggestion → checked in more often
  if (s.HOT_CHECKIN_DAYS === undefined) st.appendRow(['HOT_CHECKIN_DAYS', '10', 'Hot shadchanim (⭐): check in again after at most this many days.']);
  // v9: photo sent automatically when a shadchan asks for it (decided by the scheduled Claude check → Photo__Commands.csv)
  if (s.AUTO_PHOTO === undefined) st.appendRow(['AUTO_PHOTO', 'YES', 'YES = send my photo (Drive folder "zugdeskcrm – Profile") when a shadchan asks for it. NO = never.']);
  if (s.PHOTO_TEXT_HE === undefined) st.appendRow(['PHOTO_TEXT_HE', 'שלום,\nמצורפת התמונה שלי, כפי שביקשת.\nתודה רבה!\n{sender}', 'Short line sent with the photo (Hebrew).']);
  if (s.PHOTO_TEXT_RU === undefined) st.appendRow(['PHOTO_TEXT_RU', 'Здравствуйте,\nкак вы просили, прилагаю свою фотографию.\nБольшое спасибо!\n{sender}', 'Short line sent with the photo (Russian).']);
  if (s.PHOTO_TEXT_EN === undefined) st.appendRow(['PHOTO_TEXT_EN', 'Hello,\nAs you asked, my photo is attached.\nThank you very much!\n{sender}', 'Short line sent with the photo (English).']);
  // v10: private Suggestions list
  const pr = ensureSheet_('Proposals', P_HEADERS);
  pr.getRange(1, 1, pr.getMaxRows(), pr.getMaxColumns()).setNumberFormat('@');
  p.setProperty('schema', SCHEMA);
}

/** Only real shadchanim get outreach (later: Connector, Family… must never get autopilot emails). */
function isShadchan_(c) { return c.Type === 'Shadchan'; }
/** Organizations and 'Other' (e.g. old emails that were never answered) live in their own lists under Settings. */
function isSeparate_(c) { return c.Type === 'Organization' || c.Type === 'Other'; }
const TYPES = ['Shadchan', 'Connector', 'Organization', 'Other'];

/* ------------------------------------------------------------------ */
/* Web app entry                                                       */
/* ------------------------------------------------------------------ */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('zugdeskcrm')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  props.setProperty('SS_ID', ss.getId());
  ensureSheet_('Contacts', C_HEADERS);
  ensureSheet_('Log', ['When','ContactID','Name','Channel','Action','Details']);
  ensureSheet_('Received', ['When','ContactID','From','Channel','What','Link','Imported','Notes']);
  ensureSheet_('DoNotContact', ['Email','Phone','Reason','Date','Source']);
  ensureSheet_('Suggested', S_HEADERS);
  // keep everything as plain text so phones keep their leading 0 and dates stay readable
  ['Contacts','Log','Received','DoNotContact','Suggested'].forEach(n => {
    const sh = ss.getSheetByName(n);
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');
  });
  receivedFolder_();
  GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  ensureTrigger_();
  PropertiesService.getScriptProperties().deleteProperty('schema');
  schema_();
  return 'Setup done. Now deploy as a web app (Execute as: Me, Who has access: Only myself).';
}

function ensureSheet_(name, headers) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  const first = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0];
  if (!first[0]) { sh.getRange(1, 1, 1, headers.length).setValues([headers]); sh.setFrozenRows(1); return sh; }
  // add any missing columns at the end
  const missing = headers.filter(h => first.indexOf(h) < 0);
  if (missing.length) sh.getRange(1, sh.getLastColumn() + 1, 1, missing.length).setValues([missing]);
  return sh;
}

function ensureTrigger_() {
  const names = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction());
  if (names.indexOf('hourlyJob') < 0) ScriptApp.newTrigger('hourlyJob').timeBased().everyHours(1).create();
  if (names.indexOf('dailyBackup') < 0) ScriptApp.newTrigger('dailyBackup').timeBased().atHour(3).everyDays(1).inTimezone(TZ).create();
}

/** Daily copy of the whole sheet to Drive; keeps the last 30. Also tidies old daily counters. */
function dailyBackup() {
  if (restNow_()) return;
  const props = PropertiesService.getScriptProperties();
  let folder = null;
  try { folder = DriveApp.getFolderById(props.getProperty('BACKUP_ID')); } catch (e) {}
  if (!folder) { folder = DriveApp.createFolder('zugdeskcrm – Backups'); props.setProperty('BACKUP_ID', folder.getId()); }
  DriveApp.getFileById(ss_().getId()).makeCopy('zugdeskcrm backup ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), folder);
  const files = []; const it = folder.getFiles(); while (it.hasNext()) files.push(it.next());
  files.sort((a, b) => b.getDateCreated() - a.getDateCreated()).slice(30).forEach(f => f.setTrashed(true));
  const keep = today_();
  Object.keys(props.getProperties()).forEach(k => {
    if (/^(plan_|sent_|bounce_)/.test(k) && k.indexOf(keep) < 0) props.deleteProperty(k);
  });
}

let SS_MEMO_ = null, HSS_MEMO_;   // opened once per run (each open costs time)
function ss_() {
  if (SS_MEMO_) return SS_MEMO_;
  const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return (SS_MEMO_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet());
}

function receivedFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder('zugdeskcrm – Received lists');
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function addDays_(n) { return Utilities.formatDate(new Date(Date.now() + n * 864e5), TZ, 'yyyy-MM-dd'); }
function str_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm').replace(' 00:00', '');
  return v === null || v === undefined ? '' : String(v).trim();
}
function fill_(tpl, map) { return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (map[k] !== undefined ? map[k] : '')); }

/** Israeli phone → {local:'050-1234567', intl:'972501234567', mobile:true} or null */
function normPhone_(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('972')) d = '0' + d.slice(3);
  if (!d.startsWith('0')) {
    if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
    if (d.length === 10 && /^[2-9]\d{2}[2-9]/.test(d))
      return { local: '+1 ' + d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6), intl: '1' + d, mobile: true };
    return null;
  }
  const ok = (d.length === 9 && /^0[2-489]/.test(d)) || (d.length === 10 && /^0[5-7]/.test(d));
  if (!ok) return null;
  const local = d.length === 9 ? d.slice(0, 2) + '-' + d.slice(2) : d.slice(0, 3) + '-' + d.slice(3);
  return { local: local, intl: '972' + d.slice(1), mobile: /^05/.test(d) };
}
let ME_ = '';
function me_() { return ME_ || (ME_ = Session.getEffectiveUser().getEmail().toLowerCase()); }
function threadUrl_(tid) { return tid ? 'https://mail.google.com/mail/?authuser=' + encodeURIComponent(me_()) + '#all/' + tid : ''; }

/** Plain text → simple HTML with the right text direction (Hebrew right-to-left). */
/** wa: which numbers open WhatsApp when tapped — true = all, false = none, or the digits of your WhatsApp number (others open the dialer). */
function toHtml_(text, lang, wa) {
  const rtl = lang === 'HE';
  const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
    .replace(/https?:\/\/[^\s<]+/g, u => '<a href="' + u + '" dir="ltr">' + u + '</a>')
    .replace(/(^|[^\d-])(1-[2-9]\d{2}-\d{3}-\d{4}|05\d-\d{7}|05\d-\d{3}-\d{4})(?![\d-])/g, (m, pre, ph) => {   // phone → tap opens WhatsApp or the dialer
      const intl = ph.startsWith('1-') ? ph.replace(/\D/g, '') : '972' + ph.replace(/\D/g, '').slice(1);
      const isWa = wa === undefined || wa === true || (typeof wa === 'string' && wa === intl);
      return pre + '<a href="' + (isWa ? 'https://wa.me/' + intl : 'tel:+' + intl) + '" dir="ltr">' + ph + '</a>';
    });
  return '<div dir="' + (rtl ? 'rtl' : 'ltr') + '" style="direction:' + (rtl ? 'rtl' : 'ltr') + ';text-align:' + (rtl ? 'right' : 'left') +
    ';font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6">' + esc.replace(/\n/g, '<br>') + '</div>';
}

/** Keep only what the person wrote: cut quoted history, drop lines copied from our own messages. */
function ownText_(body, s) {
  const lines = String(body || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  for (const raw of lines) {
    const t = raw.replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim();
    if (/^>/.test(t) || /^--\s*$/.test(t)) break;
    if (/^On .{5,250}wrote:$/i.test(t) || /^בתאריך .{3,250}(מאת|כתב)/.test(t) || /^(-{2,}\s*(Original|Forwarded)|From:\s|מאת:\s|От:\s)/i.test(t)) break;
    if (/(написал|пишет).{0,40}:$/i.test(t)) break;
    out.push(t);
  }
  const mine = new Set();
  ['HE', 'RU', 'EN'].forEach(l => ['EMAIL_BODY_', 'EMAIL_FOLLOWUP_', 'ASK_EMAIL_', 'PROFILE_'].forEach(k =>
    String(s[k + l] || '').split('\n').forEach(x => { const n = x.replace(/\s+/g, ' ').trim().toLowerCase(); if (n.length >= 8) mine.add(n); })));
  return out.filter(x => !mine.has(x.replace(/\s+/g, ' ').trim().toLowerCase())).join('\n').trim();
}

function validEmail_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim()); }

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

function settings_() {
  const sh = ss_().getSheetByName('Settings');
  const vals = sh.getDataRange().getValues();
  const s = {};
  vals.slice(1).forEach(r => { if (r[0]) s[String(r[0]).trim()] = r[1] instanceof Date ? str_(r[1]) : String(r[1]); });
  if (/^[2-9]\d{7,8}$/.test(String(s.MY_PHONE || '').trim())) s.MY_PHONE = '0' + String(s.MY_PHONE).trim();   // Sheets dropped the 0
  return s;
}
function setSetting_(key, value) {
  const sh = ss_().getSheetByName('Settings');
  const vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]).trim() === key) { sh.getRange(i + 1, 2).setValue(value); return; }
  sh.appendRow([key, value, '']);
}
/** Pure: Settings rows → sections [{title, items:[{key, value, help}]}]. A row like "— AUTOPILOT —" starts a section. */
function settingsSections_(vals) {
  const out = []; let cur = null;
  vals.slice(1).forEach(r => {
    const k = String(r[0] == null ? '' : r[0]).trim();
    if (!k) return;
    if (k.charAt(0) === '—') {
      const t = k.replace(/—/g, '').trim().toLowerCase();
      cur = { title: t.charAt(0).toUpperCase() + t.slice(1), items: [] }; out.push(cur); return;
    }
    if (!cur) { cur = { title: 'Other', items: [] }; out.push(cur); }
    cur.items.push({ key: k, value: r[1] instanceof Date ? str_(r[1]) : String(r[1] == null ? '' : r[1]), help: String(r[2] == null ? '' : r[2]) });
  });
  return out;
}
/** Pure: which Settings cells to change. Known keys are updated, new text keys appended, AUTO_EMAIL and anything unknown skipped. */
function settingsPatch_(vals, changes) {
  const rowOf = {};
  vals.forEach((r, i) => { if (i > 0 && r[0]) rowOf[String(r[0]).trim()] = i + 1; });
  const writes = [], appends = [], skipped = [];
  Object.keys(changes || {}).forEach(k => {
    const v = String(changes[k] == null ? '' : changes[k]).replace(/\r\n/g, '\n');
    if (k === 'AUTO_EMAIL' || k.charAt(0) === '—') { skipped.push(k); return; }
    if (rowOf[k]) {
      const old = String(vals[rowOf[k] - 1][1] == null ? '' : vals[rowOf[k] - 1][1]);
      if (old !== v) writes.push({ row: rowOf[k], key: k, value: v, old: old });
    } else if (TEXT_KEYS.test(k)) appends.push({ key: k, value: v, old: '' });
    else skipped.push(k);
  });
  return { writes: writes, appends: appends, skipped: skipped };
}
function num_(s, k, d) { const n = parseFloat(s[k]); return isNaN(n) ? d : n; }
function list_(s, k) { return String(s[k] || '').split(',').map(x => x.trim()).filter(Boolean); }

/* ------------------------------------------------------------------ */
/* Data access                                                         */
/* ------------------------------------------------------------------ */

function loadContacts_() {
  const sh = ss_().getSheetByName('Contacts');
  const vals = sh.getDataRange().getValues();
  const head = vals[0].map(h => String(h).trim());
  const rows = [];
  for (let i = 1; i < vals.length; i++) {
    if (!vals[i][0]) continue;
    const o = { _row: i + 1 };
    head.forEach((h, j) => (o[h] = str_(vals[i][j])));
    rows.push(o);
  }
  return { sh: sh, head: head, rows: rows };
}

/** Re-reads one contact's row from the Sheet (the app or a helper may have changed it since the snapshot).
 *  Returns false if that row now holds someone else. */
function refresh_(db, c) {
  const v = db.sh.getRange(c._row, 1, 1, db.head.length).getValues()[0];
  if (str_(v[db.head.indexOf('ID')]) !== c.ID) return false;
  db.head.forEach((h, j) => (c[h] = str_(v[j])));
  return true;
}

/** Pure: is this email still due? (re-checked right before sending, on fresh data) */
function emailStillDue_(c, followup) {
  if (followup) return c.EmailStatus === 'Sent' && c.Status === 'Contacted' && c.LastChannel === 'Email' && c.NeedsReply !== 'YES';
  return (c.Status || 'New') === 'New' && !c.EmailStatus;
}

/** Pure: drop people whose address already got (or is about to get) an email — one email per inbox. */
function oneEmailPerAddress_(list, rows) {
  const norm = e => String(e || '').trim().toLowerCase();
  const used = new Set(rows.filter(c => c.EmailStatus && c.EmailStatus !== 'Error').map(c => norm(c.Email)));
  return list.filter(c => { const e = norm(c.Email); if (used.has(e)) return false; used.add(e); return true; });
}

/** Pure: the address appears in the text as a whole address (jordan@x.com does not contain dan@x.com). */
function hasAddr_(text, addr) {
  addr = String(addr || '').trim().toLowerCase(); if (!addr) return false;
  const esc = addr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^\\w.+-])' + esc + '($|[^\\w.-]|\\.(?![\\w-]))').test(String(text || '').toLowerCase());
}

/** Pure: someone added lines to Notes while the card was open → keep them (edited = what the user saved). */
function mergeNotes_(current, old, edited) {
  current = String(current || ''); old = String(old || ''); edited = String(edited || '');
  if (current === old) return edited;
  const had = new Set(old.split('\n')), mine = new Set(edited.split('\n'));
  const added = current.split('\n').filter(l => l && !had.has(l) && !mine.has(l));
  return added.length ? (edited ? edited + '\n' : '') + added.join('\n') : edited;
}

/** Pure: does an email reply leave this person closed? (asked to stop, not a fit, or on Do-not-contact) */
function replyKeepsClosed_(c, isBlocked) {
  return c.Status === 'Closed' && (/Do not contact|Not a fit/.test(c.CloseReason || '') || !!isBlocked);
}

function patchContact_(db, c, patch) {
  Object.keys(patch).forEach(k => {
    const j = db.head.indexOf(k);
    if (j < 0) return;
    db.sh.getRange(c._row, j + 1).setValue(patch[k]);
    c[k] = String(patch[k]);
  });
}

function log_(c, channel, action, details) {
  ss_().getSheetByName('Log').appendRow([now_(), c ? c.ID : '', c ? c.Name : '', channel, action, details || '']);
}

function dnc_() {
  const vals = ss_().getSheetByName('DoNotContact').getDataRange().getValues().slice(1);
  const emails = new Set(), phones = new Set();
  vals.forEach(r => {
    if (r[0]) emails.add(String(r[0]).toLowerCase().trim());
    const p = normPhone_(r[1]); if (p) phones.add(p.intl);
  });
  return { emails: emails, phones: phones };
}

function phonesOf_(c) { return [c.Phone1, c.Phone2].map(normPhone_).filter(Boolean); }

function blocked_(c, dnc) {
  if (dnc.emails.has(String(c.Email).toLowerCase())) return true;
  return phonesOf_(c).some(p => dnc.phones.has(p.intl));
}

/* ------------------------------------------------------------------ */
/* Priority: best leads first (pure function, no Google calls)         */
/* ------------------------------------------------------------------ */

function scoreContact(c, s) {
  const why = []; let score = 0;
  const text = (c.Specialty || '') + ' ' + (c.Other || '');
  const tag = c.Sector || '';
  const langs = c.Languages || '';
  const myAge = parseFloat(s.MY_AGE) || 41;
  const W = k => parseFloat(s[k]) || 0;

  const chabad = /חב["״']?ד|חבד|אנ["״']?ש/.test(text + ' ' + tag);
  if (chabad) {
    score += W('W_CHABAD'); why.push('Chabad');
    if (/(רק|בעיקר|בציבור)\s*ל?חב["״']?ד/.test(text)) score += 1;
  }
  const ruLang = langs.indexOf('ר') >= 0, ruText = /רוס/.test(text);
  if (ruLang || ruText) { score += W('W_RUSSIAN') + (ruText ? 1 : 0); if (ruLang) why.push('Speaks Russian'); if (ruText) why.push('Works with Russian speakers'); }
  if (langs.indexOf('א') >= 0 || /אמריק|אנגלית/.test(text)) { score += W('W_ENGLISH'); if (/אמריק|אנגלית/.test(text)) why.push('Works with Americans/English'); }
  if (/תשובה|מקורבים/.test(text)) { score += W('W_BT'); why.push('Baalei teshuva'); }

  // age fit
  let ageNote = '', ageFit = 0;
  const range = text.match(/(\d{2})\s*[-–]\s*(\d{2})/);
  const upTo = text.match(/עד\s*(?:גיל\s*)?(\d{2})/);
  const plus = text.match(/(\d{2})\s*\+/);
  if (range) { const a = +range[1], b = +range[2]; ageFit = (myAge >= Math.min(a, b) && myAge <= Math.max(a, b)) ? 1 : -1; ageNote = 'ages ' + a + '–' + b; }
  else if (upTo) { ageFit = myAge <= +upTo[1] ? 1 : -1; ageNote = 'up to ' + upTo[1]; }
  else if (plus) { ageFit = myAge >= +plus[1] ? 1 : -1; ageNote = plus[1] + '+'; }
  if (ageFit > 0) { score += W('W_AGE_FIT'); why.push('Fits age (' + ageNote + ')'); }
  else if (ageFit < 0) { score -= W('W_AGE_MISMATCH'); why.push('Age limit ' + ageNote); }
  else if (/כל הגילאים|לכל הגילאים|בכל גיל|כל גיל|מבוגרים|גיל המעבר/.test(text)) { score += W('W_ALL_AGES'); why.push('All ages / older'); }
  else if (/צעירים|צעירות|בחורי|אם-בית|בנות סמינר/.test(text)) { score -= W('W_YOUNG'); }

  // narrow focus on other communities
  if (!chabad && !ruText && /(^|\s)רק\s|בלבד/.test(text)) { score -= W('W_ONLY_OTHER'); why.push('Only other communities'); }
  if (!chabad && /דת["״']?ל|דתי לאומי|דתיים לאומיים/.test(tag + ' ' + text)) score -= W('W_DATI_LEUMI');

  if (c.Symbol === '**') score += W('W_OPEN_TO_ALL');

  const city = c.City || '';
  if (s.MY_CITY && city.indexOf(s.MY_CITY) >= 0) { score += W('W_MY_CITY'); why.push('In ' + s.MY_CITY); }
  else if (list_(s, 'NEAR_CITIES').some(x => city.indexOf(x) >= 0)) { score += W('W_NEAR'); why.push('Nearby'); }
  if (list_(s, 'CHABAD_CITIES').some(x => city.indexOf(x) >= 0)) score += W('W_CHABAD_TOWN');

  if (phonesOf_(c).some(p => p.mobile)) score += W('W_MOBILE');
  if (c.ReferredBy) { score += W('W_REFERRED'); why.unshift('Recommended by ' + c.ReferredBy); }
  // Fixed order (user's choice): Israel above outside Israel, then Russian speakers above everyone else (incl. Chabad).
  if (inIsrael_(c)) score += 2000;
  if (ruLang || ruText) score += 1000;
  // Litvish / Haredi-only contacts (user's choice 2026-12-10): smallest chance, so always after everyone else (but before crossed out).
  if (!chabad && !ruLang && !ruText && /ליטאי|ליטאים|חזו["״]?א|חסידי|חסידים|ישיבתי/.test(text + ' ' + tag)) { score -= 3000; why.push('Litvish / Haredi (asked last)'); }
  if (c.CrossedOut === 'YES') { score -= W('W_CROSSED_OUT') + 10000; /* probably not active: always last */ why.push('Crossed out in book'); }
  if (c.InZugDesk === 'YES') score -= 1;
  score += parseFloat(c.Boost) || 0;
  return { score: Math.round(score * 10) / 10, why: why.slice(0, 4) };
}

/** Israel unless Country says otherwise, or (no Country) every phone is a US/Canada number. */
function inIsrael_(c) {
  const ctry = String(c.Country || '').trim().toLowerCase();
  if (ctry) return /^(israel|isr|il|ישראל|израиль)$/.test(ctry);
  const ph = phonesOf_(c);
  return !ph.length || ph.some(p => /^972/.test(p.intl));
}

/* ------------------------------------------------------------------ */
/* Recommended shadchanim: find names/phones/emails in what people write */
/* ------------------------------------------------------------------ */

const PHONE_RE = /(?<!\d)(?:(?:\+?972[\s-]?|0)(?:[23489]|5\d|7\d)[\s-]?\d{3}[\s-]?\d{4}|(?:\+?1[\s.-]?)?\(?[2-9]\d{2}\)?[\s.-]\d{3}[\s.-]\d{4})(?!\d)/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const LABEL_RE = /(טלפון|טל['׳]?|נייד|פלאפון|פל['׳]|מייל|אימייל|דוא["״]ל|ווטסאפ|וואטסאפ|email|e-mail|mail|phone|tel|cell|mobile|whatsapp|телефон|тел\.?|почта)\s*[:.]?/gi;

/** Returns [{name, phone, phone2, email, line}] found in free text. exclude = {phones:Set(intl), emails:Set(lower)} */
function extractPeople(text, exclude) {
  const lines = String(text || '').split('\n').map(l => l.replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim());
  const out = []; let prevName = '', prevIdx = -9;
  const cleanName = seg => {
    let t = seg.replace(LABEL_RE, ' ');
    const cut = Math.max(t.lastIndexOf('!'), t.lastIndexOf('?'));
    if (cut >= 0) t = t.slice(cut + 1);
    t = t.replace(/[\-–—:|,;•*·()\[\]\d+\/]/g, ' ').replace(/\s+/g, ' ').trim()
      .replace(/^(and|try|also|or|recommend|ו?גם|או|и|также|или)\s+/i, '').trim();
    const w = t.split(' ').filter(Boolean);
    return w.slice(-4).join(' ').slice(0, 60);
  };
  lines.forEach((line, i) => {
    const toks = [];
    let m; PHONE_RE.lastIndex = 0;
    while ((m = PHONE_RE.exec(line))) { const p = normPhone_(m[0]); toks.push({ at: m.index, end: m.index + m[0].length, phone: p ? p.local : '', skip: !p || exclude.phones.has(p.intl) }); }
    EMAIL_RE.lastIndex = 0;
    while ((m = EMAIL_RE.exec(line))) { const e = m[0].toLowerCase(); toks.push({ at: m.index, end: m.index + m[0].length, email: e, skip: exclude.emails.has(e) }); }
    if (!toks.some(t => !t.skip)) {
      prevName = (!toks.length && /\p{L}{2}/u.test(line) && line.length <= 40 && !/[?:]$/.test(line)) ? line : ''; prevIdx = i; return;
    }
    toks.sort((a, b) => a.at - b.at);
    let pos = 0, firstOnLine = true;
    toks.forEach(t => {
      if (t.skip) { pos = t.end; return; }
      let name = cleanName(line.slice(pos, t.at));
      pos = t.end;
      const last = out[out.length - 1];
      if (name.length < 2 && firstOnLine && prevIdx === i - 1 && prevName) name = cleanName(prevName) || prevName;
      if (name.length < 2 && last && (last._i === i || last._i === i - 1)) {   // more details for the same person
        if (t.email && !last.email) last.email = t.email;
        else if (t.phone && !last.phone) last.phone = t.phone;
        else if (t.phone && !last.phone2) last.phone2 = t.phone;
        last._i = i; firstOnLine = false; return;
      }
      out.push({ name: name, phone: t.phone || '', phone2: '', email: t.email || '', line: line.slice(0, 200), _i: i });
      firstOnLine = false;
    });
    prevName = '';
  });
  return out;
}

function excludeFor_(c, s) {
  const phones = new Set(phonesOf_(c).map(p => p.intl)), emails = new Set();
  const mine = normPhone_(s.MY_PHONE); if (mine) phones.add(mine.intl);
  if (c.Email) emails.add(c.Email.toLowerCase().trim());
  try { emails.add(me_()); } catch (e) {}
  return { phones: phones, emails: emails };
}

/** Saves found people. Already-known ones are linked as "recommended by"; new ones wait in Today for one tap. */
function saveSuggestions_(from, people, db) {
  if (!people.length) return 0;
  const sh = ss_().getSheetByName('Suggested');
  const pending = sh.getDataRange().getValues().slice(1).filter(r => String(r[8]) === 'New');
  let added = 0;
  people.forEach(p => {
    const ph = [p.phone, p.phone2].map(normPhone_).filter(Boolean).map(x => x.intl);
    const em = (p.email || '').toLowerCase();
    if (!ph.length && !em) return;
    const known = db.rows.find(c => c.ID !== from.ID && ((ph.length && phonesOf_(c).some(x => ph.indexOf(x.intl) >= 0)) || (em && String(c.Email).toLowerCase() === em)));
    if (known) {
      if ((known.ReferredBy || '').indexOf(from.Name) < 0)
        patchContact_(db, known, { ReferredBy: known.ReferredBy ? known.ReferredBy + ', ' + from.Name : from.Name });
      log_(known, 'Referral', 'Also recommended', 'by ' + from.Name);
      sh.appendRow([now_(), from.ID, from.Name, p.name, p.phone, p.phone2, p.email, p.line, 'Linked', known.ID]);
      return;
    }
    const dup = pending.some(r => (ph.length && ph.some(x => { const n = normPhone_(r[4]); return n && n.intl === x; })) || (em && String(r[6]).toLowerCase() === em));
    if (dup) return;
    sh.appendRow([now_(), from.ID, from.Name, p.name, p.phone, p.phone2, p.email, p.line, 'New', '']);
    pending.push(['', '', '', p.name, p.phone, p.phone2, p.email, '', 'New']);
    added++;
  });
  if (added) log_(from, 'Referral', 'Recommended ' + added + ' shadchanim', 'waiting in Today to add');
  return added;
}

function api_suggestions() {
  schema_();
  const vals = ss_().getSheetByName('Suggested').getDataRange().getValues();
  return vals.slice(1).map((r, i) => ({ row: i + 2, when: str_(r[0]), fromId: str_(r[1]), from: str_(r[2]), name: str_(r[3]),
    phone: str_(r[4]), phone2: str_(r[5]), email: str_(r[6]), text: str_(r[7]), status: str_(r[8]) })).filter(x => x.status === 'New');
}

function api_acceptSuggestion(row, name) {
  const sh = ss_().getSheetByName('Suggested');
  const r = sh.getRange(row, 1, 1, S_HEADERS.length).getValues()[0].map(str_);
  const res = api_addReferral(r[1], { name: name || r[3] || '(no name)', phone: r[4], email: r[6], byName: r[2], phone2: r[5] });
  sh.getRange(row, 9, 1, 2).setValues([[res.status === 'linked' ? 'Linked' : 'Added', res.id]]);
  return res;
}
function api_ignoreSuggestion(row) { ss_().getSheetByName('Suggested').getRange(row, 9).setValue('Ignored'); return true; }

/** Paste a WhatsApp message (or any text) from a contact; finds the people in it. */
function api_extractFromText(fromId, text) {
  schema_();
  const s = settings_(), db = loadContacts_();
  const from = db.rows.find(c => c.ID === fromId);
  const people = extractPeople(text, excludeFor_(from, s));
  const n = saveSuggestions_(from, people, db);
  return { found: people.length, added: n };
}

/** Ask for recommendations by email: replies inside their own email if they wrote to us. */
function api_askEmail(id) {
  const s = settings_(), db = loadContacts_();
  const c = db.rows.find(r => r.ID === id);
  if (!validEmail_(c.Email)) throw new Error('No email address for this person');
  if (c.Status === 'Closed' || blocked_(c, dnc_())) throw new Error('This person is closed or on the Do-not-contact list');
  if (!isShadchan_(c)) throw new Error('Only shadchanim get this email');
  if (c.EmailStatus === 'Bounced') throw new Error('Email to this address failed before — ask by WhatsApp or phone');
  const lang = pickLang_(c, s);
  const body = fill_(s['ASK_EMAIL_' + lang] || s.ASK_EMAIL_HE, { sender: s.SENDER_NAME });
  if (body.trim().length < 20) throw new Error('ASK_EMAIL_' + lang + ' is empty — check the Settings tab');
  const opts = { name: s.SENDER_NAME, htmlBody: toHtml_(body, lang, waOk_(s)) };
  const stop = canSendNow_(s);
  if (stop) throw new Error(stop);
  const theirs = theirLastMessage_(c);
  const ids = (c.EmailThreadIds || '').split(',').filter(Boolean);
  if (theirs) theirs.reply(body, opts);
  else {
    const msg = GmailApp.createDraft(c.Email.trim(), fill_(s['ASK_SUBJECT_' + lang] || s.ASK_SUBJECT_HE, {}), body, opts).send();
    try {
      const th = msg.getThread(); th.addLabel(GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL));
      if (ids.indexOf(th.getId()) < 0) ids.push(th.getId());
    } catch (e) {}   // the email is already sent; the label is a bonus
  }
  countSend_();
  patchContact_(db, c, { AskedReferralsAt: now_(), EmailThreadIds: ids.join(','), EmailStatus: c.EmailStatus || 'Asked' });
  log_(c, 'Email', 'Asked for recommendations', lang);
  return card_(c, s);
}

/** Mark that you asked by WhatsApp/phone, or that now isn't a good time ('skip'). */
function api_askMark(id, how) {
  const s = settings_(), db = loadContacts_();
  const c = db.rows.find(r => r.ID === id);
  patchContact_(db, c, { AskedReferralsAt: how === 'skip' ? 'skip ' + today_() : now_() });
  log_(c, how === 'skip' ? '' : how, how === 'skip' ? 'Not asking for recommendations now' : 'Asked for recommendations', '');
  return card_(c, s);
}

/* ------------------------------------------------------------------ */
/* Today plan                                                          */
/* ------------------------------------------------------------------ */

function buildPlan_(db, s, dnc) {
  const busy = helperBusy_();
  const autoEmail = String(s.AUTO_EMAIL).toUpperCase() === 'ON';
  const touched = new Set();
  db.rows.forEach(c => { if (c.Status && c.Status !== 'New') phonesOf_(c).forEach(p => touched.add(p.intl)); });

  const pool = db.rows
    .filter(c => (c.Status || 'New') === 'New' && isShadchan_(c) && !blocked_(c, dnc) && !busy.has(c.ID))
    .filter(c => phonesOf_(c).length && !phonesOf_(c).some(p => touched.has(p.intl)))
    // when the email autopilot is on, people with an email get the email first
    .filter(c => !(autoEmail && validEmail_(c.Email) && !c.EmailStatus))
    .map(c => ({ c: c, sc: scoreContact(c, s).score }))
    .sort((a, b) => b.sc - a.sc);

  const used = new Set();
  const take = (pred, n) => {
    const out = [];
    for (const x of pool) {
      if (out.length >= n) break;
      if (used.has(x.c.ID) || !pred(x.c)) continue;
      const ph = phonesOf_(x.c).map(p => p.intl);
      if (ph.some(p => used.has(p))) continue;
      used.add(x.c.ID); ph.forEach(p => used.add(p));
      out.push(x.c.ID);
    }
    return out;
  };
  // the daily call goes to the best lead that can only be reached by phone; otherwise the best lead overall
  const callsN = num_(s, 'CALLS_PER_DAY', 1);
  let calls = take(c => !phonesOf_(c).some(p => p.mobile), callsN);
  if (calls.length < callsN) calls = calls.concat(take(() => true, callsN - calls.length));
  const wa = take(c => phonesOf_(c).some(p => p.mobile), num_(s, 'WA_PER_DAY', 10));
  return { call: calls, wa: wa };
}

function getPlan_(db, s, dnc, rebuild) {
  const props = PropertiesService.getScriptProperties();
  const key = 'plan_' + today_();
  let plan = rebuild ? null : props.getProperty(key);
  if (plan) return JSON.parse(plan);
  const p = buildPlan_(db, s, dnc);
  props.setProperty(key, JSON.stringify(p));
  return p;
}

function card_(c, s, lean) {
  const lang = pickLang_(c, s);
  const sc = scoreContact(c, s);
  const phones = phonesOf_(c);
  const mob = phones.find(p => p.mobile);
  return {
    id: c.ID, name: c.Name, city: c.City, sector: c.Sector, specialty: c.Specialty, languages: c.Languages,
    hours: c.Hours, email: c.Email, other: c.Other, status: c.Status || 'New', nextDate: c.NextDate,
    needsReply: c.NeedsReply === 'YES', emailStatus: c.EmailStatus, referredBy: c.ReferredBy, notes: c.Notes,
    lastContact: c.LastContact, lastChannel: c.LastChannel, lang: lang, why: sc.why,
    phones: phones.map(p => ({ local: p.local, tel: 'tel:+' + p.intl, mobile: p.mobile })),
    askWaUrl: mob && !lean ? 'https://api.whatsapp.com/send?phone=' + mob.intl + '&text=' + encodeURIComponent(fill_(s['ASK_WA_' + lang] || s.ASK_WA_HE, {})) : '',
    asked: c.AskedReferralsAt || '',
    gmailUrl: threadUrl_((c.EmailThreadIds || '').split(',').filter(Boolean).pop()),
    waUrl: mob && !lean ? 'https://api.whatsapp.com/send?phone=' + mob.intl + '&text=' + encodeURIComponent(waText_(c, s, lang)) : '',
    doneToday: (c.LastContact || '').slice(0, 10) === today_(),
    source: c.Source, sourceRef: c.SourceRef, closeReason: c.CloseReason, attempts: c.Attempts, rank: sc.score,
    helpers: c.Helpers || '', country: c.Country || '', type: c.Type || '', hot: c.Hot === 'YES',
    photoSent: lean ? false : photoState_(c.ID).sent
  };
}

function pickLang_(c, s) {
  if (c.Lang) return c.Lang.toUpperCase();
  if (String(s.RUSSIAN_FOR_RUSSIAN_SPEAKERS).toUpperCase() === 'YES' && (c.Languages || '').indexOf('ר') >= 0) return 'RU';
  return 'HE';
}
function sourceLine_(c, s, lang) {
  if (c.ReferredBy) return fill_(s['SOURCE_REFERRAL_' + lang], { by: c.ReferredBy });
  return srcGroup_(c.Source) === 'Book' ? s['SOURCE_DIRECTORY_' + lang] || '' : ''; // only book contacts hear "found you in the book"
}
function waText_(c, s, lang) {
  const withProfile = String(s.WA_INCLUDE_PROFILE).toUpperCase() === 'YES';
  return fill_(s['WA_INTRO_' + lang] || s.WA_INTRO_HE, {
    source_line: sourceLine_(c, s, lang),
    profile: withProfile ? '\n\n' + (s['PROFILE_' + lang] || s.PROFILE_HE) : ''
  }).trim();
}

/* ------------------------------------------------------------------ */
/* API for the web app                                                 */
/* ------------------------------------------------------------------ */

function api_today(rebuild) {
  schema_();
  const newPlan = rebuild || !PropertiesService.getScriptProperties().getProperty('plan_' + today_());
  let got = null;
  try { got = helperSync_(false, { quick: true, noRebuild: newPlan }); } catch (e) { console.error(e); }   // helpers' results first
  const s = (got && got.s) || settings_(), db = (got && got.db) || loadContacts_(), dnc = dnc_();
  const plan = getPlan_(db, s, dnc, rebuild);
  if (newPlan) try { helperRebuildQuick_(s, db); } catch (e) { console.error(e); }   // today's people leave the helpers' list
  const busy = helperBusy_();
  plan.call = plan.call.filter(id => !busy.has(id)); plan.wa = plan.wa.filter(id => !busy.has(id));
  const byId = {}; db.rows.forEach(c => (byId[c.ID] = c));
  const t = today_();
  const inPlan = new Set(plan.call.concat(plan.wa));
  const replies = db.rows.filter(c => c.NeedsReply === 'YES' && c.Status !== 'Closed' && !isSeparate_(c));
  const checkins = db.rows
    .filter(c => !inPlan.has(c.ID) && isShadchan_(c) && c.NeedsReply !== 'YES' && ['Contacted', 'Talking', 'Later'].indexOf(c.Status) >= 0
      && c.NextDate && c.NextDate <= t && !blocked_(c, dnc))
    .map(c => ({ c: c, sc: scoreContact(c, s).score })).sort((a, b) => b.sc - a.sc)
    .slice(0, num_(s, 'CHECKINS_PER_DAY', 8)).map(x => x.c);
  const recent = addDays_(-21);
  const asks = db.rows.filter(c => c.Status === 'Talking' && isShadchan_(c) && !c.AskedReferralsAt && c.NeedsReply !== 'YES'
      && (c.LastContact || '').slice(0, 10) >= recent && !blocked_(c, dnc))
    .map(c => ({ c: c, sc: scoreContact(c, s).score })).sort((a, b) => b.sc - a.sc)
    .slice(0, num_(s, 'ASKS_PER_DAY', 3)).map(x => x.c);
  const sh = db.rows.filter(isShadchan_);
  const counts = { total: sh.length, fresh: sh.filter(c => (c.Status || 'New') === 'New').length,
    talking: sh.filter(c => c.Status === 'Talking').length, hot: sh.filter(c => c.Hot === 'YES' && c.Status !== 'Closed').length };
  return {
    date: t,
    call: plan.call.map(id => byId[id]).filter(Boolean).map(c => card_(c, s)),
    wa: plan.wa.map(id => byId[id]).filter(Boolean).map(c => card_(c, s)),
    replies: replies.map(c => card_(c, s)),
    emailReplies: db.rows.filter(c => (c.EmailStatus === 'Replied' || (c.NeedsReply === 'YES' && c.LastChannel === 'Email')) && c.Status !== 'Closed' && !isSeparate_(c))
      .sort((a, b) => String(b.EmailLastSeen || b.LastContact || '').localeCompare(String(a.EmailLastSeen || a.LastContact || '')))
      .slice(0, 100).map(c => Object.assign(card_(c, s), { lastSeen: String(c.EmailLastSeen || c.LastContact || '').slice(0, 10) })),
    checkins: checkins.map(c => card_(c, s)),
    asks: asks.map(c => card_(c, s)),
    mine: mineList_(db.rows, c => blocked_(c, dnc)).map(c => card_(c, s)),
    suggestions: api_suggestions(),
    aside: db.rows.filter(c => /^set aside/i.test(c.Helpers || '') && c.Status !== 'Closed').map(c => Object.assign(card_(c, s),
      { asideBy: String(c.Helpers).replace(/^set aside:\s*/i, ''), asideWhy: ((c.Notes || '').split('\n').reverse().find(l => /Not for us/.test(l)) || '').replace(/^.*Not for us:\s*/, '') })),
    counts: counts,
    photos: (() => { try { return recentPhotos_(); } catch (e) { return []; } })(),
    photoAsked: autoPhotoOn_(s) ? [] : photoQueue_().map(id => byId[id]).filter(c => c && c.Status !== 'Closed').map(c => card_(c, s)),
    autoEmail: String(s.AUTO_EMAIL).toUpperCase() === 'ON',
    profiles: { HE: s.PROFILE_HE || '', RU: s.PROFILE_RU || '', EN: s.PROFILE_EN || '' },
    references: { HE: s.REFERENCES_HE || '', RU: s.REFERENCES_RU || '', EN: s.REFERENCES_EN || '' },
    callScript: s.CALL_SCRIPT || '',
    sheetUrl: ss_().getUrl(),
    helperNames: helperNames_()
  };
}

const RESULTS = {
  sent:      { label: 'Message sent',     status: 'Contacted', days: 6,  attempt: true },
  noreach:   { label: "Didn't reach",     status: 'Contacted', days: 4,  attempt: true },
  spoke:     { label: 'Spoke',            status: 'Talking',   days: 21, clearReply: true },
  wroteback: { label: 'They wrote back',  status: 'Talking',   days: 0,  needsReply: true },
  answered:  { label: 'I answered',       status: 'Talking',   days: 14, clearReply: true },
  later:     { label: 'Later',            status: 'Later',     days: 60, clearReply: true },
  wrong:     { label: 'Wrong number',     status: 'Closed',    close: 'Wrong number' },
  stop:      { label: 'Do not contact',   status: 'Closed',    close: 'Do not contact' },
  reopen:    { label: 'Reopened',         status: 'New',       days: 0 },
  notfit:    { label: 'Not a fit',        status: 'Closed',    close: 'Not a fit' },
  callback:  { label: 'Call back later',  status: 'Contacted', days: 3 },
  inactive:  { label: 'Not active anymore', status: 'Closed',  close: 'Not active' }
};

function api_result(id, action, channel, note, nextDate) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const s = settings_(), db = loadContacts_();
    const c = db.rows.find(r => r.ID === id);
    if (!c) throw new Error('Contact not found: ' + id);
    applyResult_(s, db, c, action, channel, note, nextDate);
    try { helperHide_(id); } catch (e) {}   // you contacted them yourself → off the helpers' list
    return card_(c, s);
  } finally { lock.releaseLock(); }
}

/** Days until the next check-in for a result. Hot shadchanim are never left longer than HOT_CHECKIN_DAYS. */
function resultDays_(r, c, s) {
  if (r.days === undefined) return undefined;
  return c.Hot === 'YES' ? Math.min(r.days, num_(s, 'HOT_CHECKIN_DAYS', 10)) : r.days;
}

/** "My shadchanim": everyone you're talking with, plus hot ones. Hot first, then most recent contact. */
function mineList_(rows, isBlocked) {
  return rows.filter(c => isShadchan_(c) && c.Status !== 'Closed' && (c.Status === 'Talking' || c.Hot === 'YES') && !(isBlocked && isBlocked(c)))
    .sort((a, b) => (b.Hot === 'YES') - (a.Hot === 'YES') || String(b.LastContact || '').localeCompare(String(a.LastContact || '')));
}

/** Mark / unmark a shadchan as hot (working on a suggestion). Hot → next check-in within HOT_CHECKIN_DAYS. */
function api_setHot(id, on) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const s = settings_(), db = loadContacts_();
    const c = db.rows.find(r => r.ID === id);
    if (!c) throw new Error('Contact not found: ' + id);
    const patch = { Hot: on ? 'YES' : '' };
    const soon = addDays_(num_(s, 'HOT_CHECKIN_DAYS', 10));
    if (on && c.Status !== 'Closed' && (!c.NextDate || c.NextDate > soon)) patch.NextDate = soon;
    patchContact_(db, c, patch);
    log_(c, '', on ? 'Marked hot' : 'Not hot anymore', '');
    const card = card_(c, s); card.history = api_history(id);
    return card;
  } finally { lock.releaseLock(); }
}

/** Saves one result on a contact (no lock: callers hold it). */
function applyResult_(s, db, c, action, channel, note, nextDate) {
    const r = RESULTS[action]; if (!r) throw new Error('Unknown action ' + action);
    const patch = { Status: r.status, LastContact: now_(), LastChannel: channel || c.LastChannel || '' };
    if (action === 'reopen') { delete patch.LastContact; delete patch.LastChannel; patch.Attempts = ''; patch.CloseReason = ''; }
    // someone you're already talking with stays "Talking" (no attempts counted, never auto-closed)
    const keep = c.Status === 'Talking' && (action === 'sent' || action === 'noreach' || action === 'callback');
    if (keep) patch.Status = 'Talking';
    if (r.attempt && !keep) patch.Attempts = (parseInt(c.Attempts, 10) || 0) + 1;
    if (action === 'noreach' && !keep && patch.Attempts >= num_(s, 'MAX_ATTEMPTS', 3)) { patch.Status = 'Closed'; patch.CloseReason = 'Not reached'; }
    if (r.close) patch.CloseReason = r.close;
    if (r.needsReply) patch.NeedsReply = 'YES';
    if (r.clearReply || r.close) patch.NeedsReply = '';
    const days = resultDays_(r, c, s);
    patch.NextDate = nextDate || (days !== undefined && patch.Status !== 'Closed' ? addDays_(days) : '');
    if (note) patch.Notes = (c.Notes ? c.Notes + '\n' : '') + today_() + ': ' + note;
    patchContact_(db, c, patch);
    if (action === 'stop') {
      const sh = ss_().getSheetByName('DoNotContact');
      const ph = phonesOf_(c).map(p => p.local);
      sh.appendRow([c.Email || '', ph[0] || '', 'Asked not to be contacted', today_(), 'zugdeskcrm']);
      if (ph[1]) sh.appendRow(['', ph[1], 'Asked not to be contacted', today_(), 'zugdeskcrm']);
    }
    log_(c, channel || '', r.label, note || '');
}

function api_contacts(q, filter, offset) {
  const s = settings_(), db = loadContacts_(), dnc = dnc_();
  q = String(q || '').trim().toLowerCase();
  let rows = db.rows.map(c => ({ c: c, sc: scoreContact(c, s) }));
  // a search looks through everyone unless a specific filter was picked
  const f = (q && (!filter || filter === 'best')) ? 'all' : (filter || 'best');
  rows = rows.filter(x => {
    const c = x.c, st = c.Status || 'New';
    if (q && (c.Name + ' ' + c.City + ' ' + c.Phone1 + ' ' + c.Phone2 + ' ' + c.Email + ' ' + c.Specialty).toLowerCase().indexOf(q) < 0) return false;
    if (f === 'best') return st === 'New' && !blocked_(c, dnc);
    if (f === 'russian') return (c.Languages || '').indexOf('ר') >= 0 || /רוס/.test(c.Specialty);
    if (f === 'chabad') return x.sc.why.indexOf('Chabad') >= 0;
    if (f === 'talking') return st === 'Talking';
    if (f === 'contacted') return st === 'Contacted';
    if (f === 'later') return st === 'Later';
    if (f === 'closed') return st === 'Closed' || blocked_(c, dnc);
    return true;
  }).sort((a, b) => b.sc.score - a.sc.score);
  const start = offset || 0;
  return { total: rows.length, items: rows.slice(start, start + 40).map(x => card_(x.c, s)) };
}

/**
 * Everyone, once, in a light form for the Contacts screen (filter/sort/search happen on the device).
 * WhatsApp links are built on the device from `wa` / `ask` texts (only referred people need their own text).
 */
function api_directory() {
  const s = settings_(), db = loadContacts_(), dnc = dnc_();
  const wa = {}, ask = {};
  ['HE', 'RU', 'EN'].forEach(l => { wa[l] = waText_({}, s, l); ask[l] = fill_(s['ASK_WA_' + l] || s.ASK_WA_HE, {}); });
  const items = db.rows.filter(c => !isSeparate_(c)).map(c => {
    const card = card_(c, s, true);
    card.blocked = blocked_(c, dnc);
    card.ru = (c.Languages || '').indexOf('ר') >= 0 || /רוס/.test(c.Specialty || '');
    card.type = c.Type || '';
    if (c.ReferredBy) card.waText = waText_(c, s, card.lang);
    return card;
  });
  return { wa: wa, ask: ask, items: items, at: now_() };
}

/** Settings → Separate lists: 'Organization' or 'Other' (light cards, newest contact first). */
function api_separate(type) {
  const s = settings_(), db = loadContacts_();
  return db.rows.filter(c => c.Type === type).map(c => card_(c, s, true))
    .sort((a, b) => String(b.lastContact || '').localeCompare(String(a.lastContact || '')) || String(a.name).localeCompare(String(b.name)));
}

function api_contact(id) {
  const s = settings_(), db = loadContacts_();
  const c = db.rows.find(r => r.ID === id);
  if (!c) throw new Error('Contact not found');
  const card = card_(c, s);
  card.history = api_history(id);
  return card;
}

/** History of one contact (newest first). Reads only the Log sheet, so a card opens fast. */
function api_history(id) {
  const sh = ss_().getSheetByName('Log'), last = sh.getLastRow();
  if (last < 2 || !id) return [];
  const hit = sh.getRange(2, 2, last - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findAll();
  if (!hit.length) return [];
  const rows = hit.map(r => r.getRow()), first = Math.min.apply(null, rows), end = Math.max.apply(null, rows);   // read only from their first to their last line
  return sh.getRange(first, 1, end - first + 1, 6).getValues()
    .filter(r => String(r[1]) === id).map(r => ({ when: str_(r[0]), channel: str_(r[3]), action: str_(r[4]), details: str_(r[5]) })).reverse();
}

function api_saveContact(id, patch) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const db = loadContacts_(); const c = db.rows.find(r => r.ID === id);
    if (!c) throw new Error('Contact not found: ' + id);
    const allowed = {}; ['Notes', 'NextDate', 'Lang', 'Boost', 'Helpers', 'Country'].forEach(k => { if (patch[k] !== undefined) allowed[k] = patch[k]; });
    if (allowed.Notes !== undefined && patch.oldNotes !== undefined) allowed.Notes = mergeNotes_(c.Notes, patch.oldNotes, allowed.Notes);   // keep notes added meanwhile
    if (patch.Email !== undefined) {   // a new address: old one goes to Notes, email status starts fresh
      const notes = allowed.Notes !== undefined ? allowed.Notes : c.Notes;   // keep notes typed in the same save
      const ep = emailChangePatch_(Object.assign({}, c, { Notes: notes }), patch.Email, today_());
      if (ep.Email !== undefined) {
        log_(c, '', 'Email changed', 'to "' + ep.Email + '". Old: ' + (c.Email || '(empty)'));
        Object.assign(allowed, ep);
      }
    }
    patchContact_(db, c, allowed);
    return api_contact(id);
  } finally { lock.releaseLock(); }
}

/** Pure: the fields to change when the email address changes. Old address is kept in Notes, and the email status
 *  starts fresh so the new address can be emailed. {} = no change. Throws on an invalid address. Tested with node. */
function emailChangePatch_(c, email, date) {
  email = String(email || '').trim();
  const old = String(c.Email || '').trim();
  if (email.toLowerCase() === old.toLowerCase()) return {};
  if (email && !validEmail_(email)) throw new Error('That email address doesn\'t look right: ' + email);
  const p = { Email: email };
  // start fresh only if they never answered by email (Replied/Asked stay, so their new replies are still noticed)
  if (['', 'Sent', 'Followed up', 'Bounced', 'Error'].indexOf(String(c.EmailStatus || '')) >= 0) {
    Object.assign(p, { EmailStatus: '', EmailSentAt: '', EmailFollowupAt: '' });
    if (c.Status === 'Contacted' && c.LastChannel === 'Email') p.Status = 'New';   // so the new address gets the first email
  }
  if (old) p.Notes = (c.Notes ? c.Notes + '\n' : '') + date + ': old email ' + old + (c.EmailStatus === 'Bounced' ? ' (did not arrive)' : '');
  return p;
}

/** "Email didn't arrive": never email this address again; back to the phone/WhatsApp list. */
function api_emailBad(id) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const db = loadContacts_(); const c = db.rows.find(r => r.ID === id);
    if (!c) throw new Error('Contact not found: ' + id);
    patchContact_(db, c, { EmailStatus: 'Bounced', NeedsReply: '', Status: c.Status === 'Contacted' && c.LastChannel === 'Email' ? 'New' : c.Status });
    log_(c, 'Email', 'Email didn\'t arrive (marked by hand)', c.Email);
    PropertiesService.getScriptProperties().deleteProperty('plan_' + today_());
    return api_contact(id);
  } finally { lock.releaseLock(); }
}

/** Add a dated note without changing the status (note box on Today cards). */
function api_addNote(id, note) {
  note = String(note || '').trim(); if (!note) return null;
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const db = loadContacts_(); const c = db.rows.find(r => r.ID === id);
    if (!c) throw new Error('Contact not found: ' + id);
    patchContact_(db, c, { Notes: (c.Notes ? c.Notes + '\n' : '') + today_() + ': ' + note });
    log_(c, '', 'Note', note);
    return card_(c, settings_());
  } finally { lock.releaseLock(); }
}

/** Add a recommended shadchan. Duplicates (same phone or email) are linked, not added twice. */
function api_addReferral(byId, data) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const db = loadContacts_();
    const by = byId ? db.rows.find(r => r.ID === byId) : null;
    const byName = by ? by.Name : (data.byName || '');
    const p1 = normPhone_(data.phone), p2 = normPhone_(data.phone2), em = String(data.email || '').trim().toLowerCase();
    const mine = [p1, p2].filter(Boolean).map(p => p.intl);
    const dup = db.rows.find(c => (mine.length && phonesOf_(c).some(p => mine.indexOf(p.intl) >= 0)) || (em && String(c.Email).toLowerCase() === em));
    if (dup) {
      if (byName && (dup.ReferredBy || '').indexOf(byName) < 0)
        patchContact_(db, dup, { ReferredBy: dup.ReferredBy ? dup.ReferredBy + ', ' + byName : byName });
      log_(dup, 'Referral', 'Also recommended', 'by ' + byName);
      return { status: 'linked', id: dup.ID, name: dup.Name };
    }
    const id = nextId_(db);
    const row = C_HEADERS.map(h => ({
      ID: id, Name: data.name || '', City: data.city || '', Phone1: p1 ? p1.local : (data.phone || ''), Phone2: p2 ? p2.local : (data.phone2 || ''), Email: data.email || '',
      Specialty: data.note || '', Languages: data.languages || '', Source: 'Referral', ReferredBy: byName, Status: 'New', Type: 'Shadchan'
    })[h] || '');
    db.sh.appendRow(row);
    log_({ ID: id, Name: data.name }, 'Referral', 'Added', 'recommended by ' + byName);
    if (by) log_(by, 'Referral', 'Recommended someone', data.name || '');
    return { status: 'added', id: id, name: data.name };
  } finally { lock.releaseLock(); }
}

/* ------------------------------------------------------------------ */
/* Import a list (file or pasted table). Match only by exact phone/email. */
/* ------------------------------------------------------------------ */

/** Pure: sorts incoming rows into new / already in list / do-not-contact / skipped. */
function planImport_(rows, existing, dnc) {
  const byPhone = {}, byEmail = {};
  existing.forEach(c => {
    phonesOf_(c).forEach(p => (byPhone[p.intl] = byPhone[p.intl] || c));
    const e = String(c.Email || '').trim().toLowerCase(); if (e) byEmail[e] = byEmail[e] || c;
  });
  const out = { add: [], known: [], blocked: [], skipped: [] }, seenP = {}, seenE = {};
  rows.forEach(r => {
    const ph = [r.phone, r.phone2].map(normPhone_).filter(Boolean);
    const em = validEmail_(r.email) ? String(r.email).trim().toLowerCase() : '';
    const name = String(r.name || '').trim();
    if (!ph.length && !em) return out.skipped.push({ name: name || '(no name)', why: 'no phone or email' });
    if ((em && dnc.emails.has(em)) || ph.some(p => dnc.phones.has(p.intl))) return out.blocked.push({ name: name || em });
    const hit = (em && byEmail[em]) || ph.map(p => byPhone[p.intl]).find(Boolean);
    if (hit) return out.known.push({ id: hit.ID, name: hit.Name, theirName: name, merge: mergePatch_(hit, r, ph, em) });
    if ((em && seenE[em]) || ph.some(p => seenP[p.intl])) return out.skipped.push({ name: name || em, why: 'twice in this list' });
    if (em) seenE[em] = 1; ph.forEach(p => (seenP[p.intl] = 1));
    out.add.push(Object.assign({ Name: name || em, City: String(r.city || '').trim(), Phone1: ph[0] ? ph[0].local : '', Phone2: ph[1] ? ph[1].local : '',
      Email: em, Notes: String(r.notes || '').trim(), Specialty: String(r.specialty || '').trim(), Languages: String(r.languages || '').trim(),
      Lang: ['HE', 'RU', 'EN'].indexOf(String(r.lang || '').trim().toUpperCase()) >= 0 ? String(r.lang).trim().toUpperCase() : '',
      Country: String(r.country || '').trim() }, history_(r)));
  });
  return out;
}

/** Pure: optional history columns of an import row (status / lastcontact / lastchannel / nextdate / needsreply / sourceref). */
const ST_ORDER = { New: 0, Contacted: 1, Later: 2, Talking: 3, Closed: 4 };
function history_(r) {
  const h = {};
  const st = String(r.status || '').trim();
  if (st === 'Contacted' || st === 'Talking') h.Status = st;
  const d = s => /^\d{4}-\d{2}-\d{2}/.test(String(s || '').trim()) ? String(s).trim().slice(0, 16) : '';
  if (d(r.lastcontact)) h.LastContact = d(r.lastcontact);
  if (String(r.lastchannel || '').trim()) h.LastChannel = String(r.lastchannel).trim().slice(0, 40);
  if (d(r.nextdate)) h.NextDate = d(r.nextdate).slice(0, 10);
  if (/^yes$/i.test(String(r.needsreply || '').trim())) h.NeedsReply = 'YES';
  if (String(r.sourceref || '').trim()) h.SourceRef = String(r.sourceref).trim().slice(0, 200);
  return h;
}

/** Pure: what an import row adds to a contact you already have. Never overwrites; notes are appended once. */
function mergePatch_(c, r, ph, em) {
  const patch = {};
  const note = String(r.notes || '').trim();
  if (note && String(c.Notes || '').indexOf(note) < 0) patch.Notes = (c.Notes ? c.Notes + '\n' : '') + note;
  if (em && !String(c.Email || '').trim()) patch.Email = em;
  const have = phonesOf_(c).map(p => p.intl);
  const extra = ph.filter(p => have.indexOf(p.intl) < 0);
  if (extra.length && !String(c.Phone1 || '').trim()) { patch.Phone1 = extra.shift().local; }
  if (extra.length && !String(c.Phone2 || '').trim()) { patch.Phone2 = extra.shift().local; }
  if (r.country && !String(c.Country || '').trim()) patch.Country = String(r.country).trim();
  const lang = String(r.lang || '').trim().toUpperCase();
  if (['HE', 'RU', 'EN'].indexOf(lang) >= 0 && !c.Lang) patch.Lang = lang;
  // history only moves forward: a newer last contact, a status further along, never back
  const h = history_(r);
  if (h.LastContact && h.LastContact > String(c.LastContact || '')) { patch.LastContact = h.LastContact; if (h.LastChannel) patch.LastChannel = h.LastChannel; }
  if (h.Status && (ST_ORDER[h.Status] || 0) > (ST_ORDER[c.Status || 'New'] || 0) && c.Status !== 'Closed') {
    patch.Status = h.Status;
    if (h.NextDate && !c.NextDate) patch.NextDate = h.NextDate;
  }
  if (h.NeedsReply && c.Status !== 'Closed' && c.NeedsReply !== 'YES') patch.NeedsReply = 'YES';
  return patch;
}

/** commit=false → preview only. type: Shadchan / Connector / Other (only Shadchan ever gets outreach). */
function api_import(rows, source, type, commit) {
  source = String(source || '').trim() || 'Import';
  type = TYPES.indexOf(type) >= 0 ? type : 'Other';
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const db = loadContacts_(), plan = planImport_(rows || [], db.rows, dnc_());
    const res = { add: plan.add.length, known: plan.known.length, blocked: plan.blocked.length, skipped: plan.skipped.length,
      sampleAdd: plan.add.slice(0, 8).map(r => r.Name), sampleKnown: plan.known.slice(0, 8).map(k => k.name),
      sampleSkipped: plan.skipped.slice(0, 8).map(k => k.name + ' – ' + k.why) };
    if (!commit) return res;
    const date = today_();
    let n = parseInt(nextId_(db).slice(1), 10);
    const out = plan.add.map(r => {
      const o = Object.assign({ Status: 'New' }, r, { ID: 'C' + String(n++).padStart(4, '0'), Source: source, Type: type });
      o.SourceRef = 'Imported ' + date + (r.SourceRef ? ' · ' + r.SourceRef : '');
      return db.head.map(h => o[h] || '');
    });
    if (out.length) {
      const start = db.sh.getLastRow() + 1;
      db.sh.getRange(start, 1, out.length, db.head.length).setNumberFormat('@').setValues(out);
    }
    let merged = 0;
    plan.known.forEach(k => {
      const c = db.rows.find(x => x.ID === k.id); if (!c) return;
      const patch = Object.assign({}, k.merge);
      if (String(c.SourceRef || '').indexOf(source) < 0) patch.SourceRef = c.SourceRef ? c.SourceRef + ' · also in ' + source : 'Also in ' + source;
      if (Object.keys(k.merge).length) merged++;
      patchContact_(db, c, patch);
    });
    res.merged = merged;
    log_(null, 'Import', 'Imported list', source + ' (' + type + '): ' + out.length + ' added, ' + plan.known.length + ' already in list, ' +
      plan.blocked.length + ' do-not-contact, ' + plan.skipped.length + ' skipped');
    res.done = true; return res;
  } finally { lock.releaseLock(); }
}

/** Drive folder "zugdeskcrm – Import inbox": each CSV named "Source__Type.csv" is imported once, then renamed "Imported …". */
function importInbox_() {
  const mine = o => { try { const w = o.getOwner(); return !!w && w.getEmail().toLowerCase() === me_(); } catch (e) { return false; } };
  const it = DriveApp.getFoldersByName('zugdeskcrm – Import inbox');
  let folder = null;
  while (it.hasNext()) { const x = it.next(); if (mine(x)) { folder = x; break; } }   // never a same-named folder someone shared
  if (!folder) return;
  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next(), name = f.getName();
    if (/^Imported /.test(name) || !/\.csv$/i.test(name) || !mine(f)) continue;
    const parts = name.replace(/\.csv$/i, '').split('__');
    if (/^settings$/i.test(parts[1] || '')) {
      try { const n = applySettings_(csvRows_(f.getBlob().getDataAsString('UTF-8')), parts[0]); f.setName('Imported ' + today_() + ' – ' + name + ' – ' + n + ' settings updated'); }
      catch (e) { log_(null, 'Import', 'Import inbox error', name + ': ' + e); }
      continue;
    }
    if (/^commands$/i.test(parts[1] || '')) {
      try { const r = applyCommands_(csvRows_(f.getBlob().getDataAsString('UTF-8')), parts[0]); f.setName('Imported ' + today_() + ' – ' + name + ' – ' + r.done + ' done, ' + r.failed.length + ' failed' + (r.failed.length ? ': ' + r.failed.join('; ') : '').slice(0, 300)); }
      catch (e) { log_(null, 'Import', 'Import inbox error', name + ': ' + e); }
      continue;
    }
    if (/^donotcontact$/i.test(parts[1] || '')) {
      try { const n = addDoNotContact_(csvRows_(f.getBlob().getDataAsString('UTF-8')), parts[0]); f.setName('Imported ' + today_() + ' – ' + name + ' – ' + n + ' added to Do-not-contact'); }
      catch (e) { log_(null, 'Import', 'Import inbox error', name + ': ' + e); }
      continue;
    }
    try {
      const res = api_import(csvRows_(f.getBlob().getDataAsString('UTF-8')), parts[0], parts[1] || 'Other', true);
      f.setName('Imported ' + today_() + ' – ' + name + ' – ' + res.add + ' added, ' + res.known + ' known (' + (res.merged || 0) + ' updated), ' + res.blocked + ' blocked, ' + res.skipped + ' skipped');
    } catch (e) { log_(null, 'Import', 'Import inbox error', name + ': ' + e); }
  }
}

/** Texts Claude may update from the chat (profile, message templates…). The old value is kept in the Log. */
const TEXT_KEYS = /^(PROFILE|REFERENCES|WA_INTRO|EMAIL_SUBJECT|EMAIL_BODY|EMAIL_FOLLOWUP|ASK_WA|ASK_EMAIL|ASK_SUBJECT|SOURCE_DIRECTORY|SOURCE_REFERRAL|CONTACT_LINE)_(HE|RU|EN)$|^(CALL_SCRIPT|SENDER_NAME|MY_PHONE|MY_WHATSAPP|WA_INCLUDE_PROFILE)$/;
function applySettings_(rows, source) {
  const s = settings_(); let n = 0;
  rows.forEach(r => {
    const k = String(r.key || '').trim(), v = String(r.value == null ? '' : r.value).replace(/\r\n/g, '\n');
    if (!TEXT_KEYS.test(k) || !v.trim() || s[k] === v) return;   // an empty value never blanks a text (profile, templates…)
    log_(null, 'Settings', 'Changed ' + k, 'from ' + source + '. Old value: ' + (s[k] || '(empty)'));
    setSetting_(k, v); n++;
  });
  return n;
}

/** Adds rows (email / phone / reason) to DoNotContact, skipping ones already there. */
function addDoNotContact_(rows, source) {
  const dnc = dnc_(), sh = ss_().getSheetByName('DoNotContact');
  let n = 0;
  rows.forEach(r => {
    const em = validEmail_(r.email) ? String(r.email).trim().toLowerCase() : '';
    const p = normPhone_(r.phone);
    if ((!em || dnc.emails.has(em)) && (!p || dnc.phones.has(p.intl))) return;
    sh.appendRow([em, p ? p.local : '', String(r.reason || 'Asked not to be contacted').slice(0, 300), today_(), source || 'Import']);
    if (em) dnc.emails.add(em); if (p) dnc.phones.add(p.intl);
    n++;
  });
  log_(null, 'Import', 'Do-not-contact list', source + ': ' + n + ' added');
  return n;
}

/* ---------- Chat commands (Claude manages contacts from the chat) ----------
   File "Name__Commands.csv" in the Import inbox, columns: id, name, action, field, value.
   Actions: close / reopen / delete / restore / note / set. Nothing is erased: delete moves the row to the hidden "Deleted" tab.
   The name must match the contact (guards against a stale index). Every change is logged with the old value. */
const CMD_FIELDS = ['Name','City','Sector','Specialty','Languages','Hours','Phone1','Phone2','Email','Other','ReferredBy','Status','CloseReason','NextDate','Lang','Boost','Type','Helpers','Country'];
const CMD_STATUS = ['New','Contacted','Talking','Later','Closed'];

/** Pure: one CSV row → {ok, cmd} or {ok:false, why}. */
function parseCommand_(r) {
  const id = String(r.id || '').trim().toUpperCase(), action = String(r.action || '').trim().toLowerCase();
  const name = String(r.name || '').trim(), value = String(r.value == null ? '' : r.value).trim();
  const fk = String(r.field || '').trim(), field = CMD_FIELDS.find(f => f.toLowerCase() === fk.toLowerCase()) || '';
  if (!/^C\d{4,}$/.test(id)) return { ok: false, why: 'bad id "' + id + '"' };
  if (!name) return { ok: false, why: id + ' no name given' };
  if (['close','reopen','delete','restore','note','set','sendphoto','suggestion'].indexOf(action) < 0) return { ok: false, why: id + ' unknown action "' + action + '"' };
  // suggestion: id/name = the shadchan, field = the suggested person's name, value = short details
  if (action === 'suggestion') return fk ? { ok: true, cmd: { id: id, name: name, action: action, field: fk, value: value } } : { ok: false, why: id + ' suggestion needs the person\'s name in "field"' };
  if (action === 'note' && !value) return { ok: false, why: id + ' empty note' };
  if (action === 'set') {
    if (!field) return { ok: false, why: id + ' field not allowed "' + fk + '"' };
    if (field === 'Name' && !value) return { ok: false, why: id + ' empty name' };
    if (field === 'Status' && CMD_STATUS.indexOf(value) < 0) return { ok: false, why: id + ' bad status' };
    if (field === 'NextDate' && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { ok: false, why: id + ' date must be YYYY-MM-DD' };
    if (field === 'Lang' && value && ['HE','RU','EN'].indexOf(value) < 0) return { ok: false, why: id + ' Lang must be HE/RU/EN' };
    if (field === 'Type' && TYPES.indexOf(value) < 0) return { ok: false, why: id + ' bad type' };
  }
  return { ok: true, cmd: { id: id, name: name, action: action, field: field, value: value } };
}

/** Pure: does the name in the command match the contact's name? (same words, ignoring case/punctuation/order) */
function nameMatches_(given, actual) {
  const w = x => String(x || '').toLowerCase().replace(/["'׳״.,()\-]/g, ' ').split(/\s+/).filter(Boolean);
  const g = w(given), a = w(actual);
  return g.length >= Math.min(2, a.length) && g.length > 0 && g.every(x => a.indexOf(x) >= 0);   // 2 words when the name has 2+
}

function applyCommands_(rows, source) {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  let done = 0; const failed = [];
  try {
    rows.forEach(r => {
      const p = parseCommand_(r);
      if (!p.ok) { failed.push(p.why); return; }
      try { applyCommand_(p.cmd, source); done++; } catch (e) { failed.push(p.cmd.id + ' ' + String(e.message || e)); }
    });
  } finally { lock.releaseLock(); }
  if (failed.length) log_(null, 'Chat', 'Commands failed', source + ': ' + failed.join('; ').slice(0, 500));
  try { writeContactsIndex_(); } catch (e) {}
  return { done: done, failed: failed };
}

function applyCommand_(cmd, source) {
  const by = ' (from chat: ' + source + ')';
  if (cmd.action === 'restore') return restoreContact_(cmd, by);
  const db = loadContacts_(), c = db.rows.find(x => x.ID === cmd.id);
  if (!c) throw new Error('not found');
  if (!nameMatches_(cmd.name, c.Name)) throw new Error('name does not match "' + c.Name + '"');
  if (cmd.action === 'close') {
    patchContact_(db, c, { Status: 'Closed', CloseReason: cmd.value || 'Removed by owner', NextDate: '' });
    log_(c, 'Chat', 'Closed', (cmd.value || 'Removed by owner') + by);
  } else if (cmd.action === 'reopen') {
    if (c.Status !== 'Closed') throw new Error('not closed (' + (c.Status || 'New') + ') – reopen is only for closed contacts');
    patchContact_(db, c, { Status: 'New', CloseReason: '' });
    log_(c, 'Chat', 'Reopened', by.trim());
  } else if (cmd.action === 'note') {
    patchContact_(db, c, { Notes: c.Notes ? c.Notes + '\n' + today_() + ': ' + cmd.value : today_() + ': ' + cmd.value });
    log_(c, 'Chat', 'Note added', cmd.value.slice(0, 200) + by);
  } else if (cmd.action === 'set') {
    if (cmd.field === 'Status' && cmd.value === 'New' && c.Status !== 'Closed' && (c.Status || 'New') !== 'New')
      throw new Error('already ' + c.Status + ' – would get a first email again');
    const old = c[cmd.field] || '';
    const v = /^(Phone1|Phone2)$/.test(cmd.field) && normPhone_(cmd.value) ? normPhone_(cmd.value).local : cmd.value;
    patchContact_(db, c, cmd.field === 'Email' ? Object.assign({ Email: v }, emailChangePatch_(c, v, today_())) : { [cmd.field]: v });
    log_(c, 'Chat', 'Changed ' + cmd.field, 'to "' + v + '". Old value: ' + (old || '(empty)') + by);
  } else if (cmd.action === 'sendphoto') {
    if (!isShadchan_(c)) throw new Error('not a shadchan');
    if (c.Status === 'Closed' || blocked_(c, dnc_())) throw new Error('closed or Do-not-contact');
    if (photoSent_().indexOf(c.ID) >= 0) throw new Error('photo already sent');
    const q = photoQueue_();
    if (q.indexOf(c.ID) < 0) { q.push(c.ID); PropertiesService.getScriptProperties().setProperty('photo_queue', JSON.stringify(q)); }
    log_(c, 'Email', 'Photo queued', (cmd.value || 'asked for a photo') + by);
  } else if (cmd.action === 'suggestion') {
    addProposal_({ name: cmd.field, details: cmd.value, fromId: c.ID, fromName: c.Name });
    log_(c, 'Chat', 'Suggestion added', by.trim());
  } else if (cmd.action === 'delete') {
    const del = ensureSheet_('Deleted', db.head.concat(['DeletedAt']));
    const dhead = del.getRange(1, 1, 1, del.getLastColumn()).getValues()[0].map(String);
    const row = dhead.map(h => h === 'DeletedAt' ? now_() : (c[h] || ''));
    del.getRange(del.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    if (!del.isSheetHidden()) del.hideSheet();
    const props = PropertiesService.getScriptProperties(), num = parseInt(c.ID.slice(1), 10);
    if (num > (parseInt(props.getProperty('max_deleted_id') || '0', 10) || 0)) props.setProperty('max_deleted_id', String(num));
    db.sh.deleteRow(c._row);
    log_(c, 'Chat', 'Deleted', 'moved to the Deleted tab' + by);
  }
}

function restoreContact_(cmd, by) {
  const del = ss_().getSheetByName('Deleted');
  if (!del) throw new Error('no Deleted tab');
  const vals = del.getDataRange().getValues(), dhead = vals[0].map(String);
  let i = -1;
  for (let k = vals.length - 1; k > 0; k--) if (String(vals[k][0]) === cmd.id) { i = k; break; }
  if (i < 0) throw new Error('not in Deleted tab');
  const o = {}; dhead.forEach((h, j) => (o[h] = str_(vals[i][j])));
  if (!nameMatches_(cmd.name, o.Name)) throw new Error('name does not match "' + o.Name + '"');
  const db = loadContacts_();
  if (db.rows.some(x => x.ID === cmd.id)) throw new Error('already in Contacts');
  const row = db.head.map(h => o[h] || '');
  db.sh.getRange(db.sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
  del.deleteRow(i + 1);
  log_(o, 'Chat', 'Restored', 'back from the Deleted tab' + by);
}

/** Private Drive file "zugdeskcrm – Contacts index.csv" (no notes) so Claude can look people up cheaply. Rewritten every hour. */
const INDEX_COLS = ['ID','Name','City','Phone1','Phone2','Email','Status','CloseReason','Type','Lang','NextDate','Source','ReferredBy'];
function writeContactsIndex_() {
  const db = loadContacts_();
  const q = v => /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  const csv = [INDEX_COLS.join(',')].concat(db.rows.map(c => INDEX_COLS.map(h => q(String(c[h] || '').replace(/\r?\n/g, ' '))).join(','))).join('\n');
  const props = PropertiesService.getScriptProperties();
  let f = null;
  try { f = DriveApp.getFileById(props.getProperty('INDEX_ID')); if (f.isTrashed()) f = null; } catch (e) {}
  if (f) { f.setContent(csv); return; }
  f = DriveApp.getRootFolder().createFile('zugdeskcrm – Contacts index.csv', csv, 'text/csv');
  props.setProperty('INDEX_ID', f.getId());
}

/** Pure: CSV text (with header row) → array of objects with lower-case keys. */
function csvRows_(text) {
  const t = String(text).replace(/^﻿/, ''), out = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(Boolean)) out.push(row); row = []; }
    else cell += ch;
  }
  row.push(cell); if (row.some(Boolean)) out.push(row);
  const head = (out.shift() || []).map(h => h.trim().toLowerCase());
  return out.map(r => { const o = {}; head.forEach((h, i) => (o[h] = r[i] || '')); return o; });
}

function nextId_(db) {
  const del = parseInt(PropertiesService.getScriptProperties().getProperty('max_deleted_id') || '0', 10) || 0;   // deleted IDs are never reused
  const n = db.rows.map(c => parseInt(String(c.ID).replace(/\D/g, ''), 10) || 0).reduce((a, b) => Math.max(a, b), del);
  return 'C' + String(n + 1).padStart(4, '0');
}

function api_received() {
  const vals = ss_().getSheetByName('Received').getDataRange().getValues();
  return vals.slice(1).map((r, i) => ({ row: i + 2, when: str_(r[0]), contactId: str_(r[1]), from: str_(r[2]), channel: str_(r[3]),
    what: str_(r[4]), link: str_(r[5]), imported: str_(r[6]) === 'YES', notes: str_(r[7]) })).reverse();
}
function api_addReceived(d) {
  ss_().getSheetByName('Received').appendRow([now_(), d.contactId || '', d.from || '', d.channel || '', d.what || '', d.link || '', '', d.notes || '']);
  return api_received();
}
function api_markReceived(row, imported) {
  ss_().getSheetByName('Received').getRange(row, 7).setValue(imported ? 'YES' : '');
  return api_received();
}

/* ---------- Suggestions (private): people shadchanim suggested to me ---------- */
function proposalSheet_() { return ss_().getSheetByName('Proposals') || ensureSheet_('Proposals', P_HEADERS); }
/** Pure: next P-id from existing ids. */
function nextProposalId_(ids) {
  const n = ids.map(x => parseInt(String(x).replace(/\D/g, ''), 10) || 0).reduce((a, b) => Math.max(a, b), 0);
  return 'P' + String(n + 1).padStart(4, '0');
}
function addProposal_(d) {
  const name = String(d.name || '').trim();
  if (!name) throw new Error('Add a name');
  const sh = proposalSheet_(), last = sh.getLastRow();
  const ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(r => r[0]) : [];
  const row = [nextProposalId_(ids), now_(), name, String(d.details || '').trim(), d.fromId || '', String(d.fromName || '').trim(), 'New', String(d.notes || '').trim(), now_()];
  sh.getRange(last + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
  return row[0];
}
function api_proposals() {
  const sh = proposalSheet_(), vals = sh.getDataRange().getValues(), head = vals[0].map(String);
  return vals.slice(1).filter(r => r[0]).map((r, i) => {
    const o = { row: i + 2 }; head.forEach((h, j) => (o[h] = str_(r[j]))); return o;
  }).reverse();
}
function api_addProposal(d) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { addProposal_(d); } finally { lock.releaseLock(); }
  return api_proposals();
}
/** Update status / notes / details of one suggestion (matched by ID, so a moved row is never overwritten). */
function api_saveProposal(id, p) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = proposalSheet_(), vals = sh.getDataRange().getValues(), head = vals[0].map(String);
    const i = vals.findIndex((r, k) => k > 0 && String(r[0]) === id);
    if (i < 0) throw new Error('Suggestion not found');
    if (p.Status !== undefined && P_STATUS.indexOf(p.Status) < 0) throw new Error('Bad status');
    ['Name','Details','Status','Notes'].forEach(k => { if (p[k] !== undefined) sh.getRange(i + 1, head.indexOf(k) + 1).setValue(String(p[k])); });
    sh.getRange(i + 1, head.indexOf('Updated') + 1).setValue(now_());
  } finally { lock.releaseLock(); }
  return api_proposals();
}

function api_status() {
  const s = settings_(), db = loadContacts_();
  const t = today_();
  const props = PropertiesService.getScriptProperties();
  const queue = db.rows.filter(c => (c.Status || 'New') === 'New' && validEmail_(c.Email) && !c.EmailStatus).length;
  const by = k => db.rows.filter(c => c.EmailStatus === k).length;
  return {
    autoEmail: String(s.AUTO_EMAIL).toUpperCase() === 'ON',
    sentToday: parseInt(props.getProperty('sent_' + t) || '0', 10),
    perDay: capToday_(s), perDayMax: num_(s, 'EMAILS_PER_DAY_MAX', 40), days: s.EMAIL_DAYS, hours: s.EMAIL_START_HOUR + ':00–' + s.EMAIL_END_HOUR + ':00',
    queue: queue, sent: by('Sent'), followedUp: by('Followed up'), replied: by('Replied'), bounced: by('Bounced'),
    bouncesToday: parseInt(props.getProperty('bounce_' + t) || '0', 10), pausedReason: props.getProperty('paused_reason') || props.getProperty('send_problem') || '',
    lastRun: props.getProperty('last_run') || '', me: me_(), sheetUrl: ss_().getUrl(),
    autoPhoto: autoPhotoOn_(s), photosSent: photoSent_().length
  };
}

/** Pure: today's email limit. Week 1 = start, week 2 = 2×start … up to max. */
function emailCap_(start, max, ramp, since, today) {
  if (!ramp || !since) return Math.min(start, max || start);
  const days = Math.max(0, Math.floor((Date.parse(today) - Date.parse(since)) / 864e5));
  return Math.min(max, start * (1 + Math.floor(days / 7)));
}
function capToday_(s) {
  return emailCap_(num_(s, 'EMAILS_PER_DAY', 10), num_(s, 'EMAILS_PER_DAY_MAX', 40), String(s.EMAIL_RAMP).toUpperCase() !== 'NO',
    PropertiesService.getScriptProperties().getProperty('auto_since') || '', today_());
}

function api_setAutopilot(on) {
  setSetting_('AUTO_EMAIL', on ? 'ON' : 'OFF');
  const pp = PropertiesService.getScriptProperties();
  if (on && !pp.getProperty('auto_since')) pp.setProperty('auto_since', today_());   // the weekly increase counts from the first day
  if (on) PropertiesService.getScriptProperties().deleteProperty('paused_reason');
  ensureTrigger_();
  PropertiesService.getScriptProperties().deleteProperty('plan_' + today_());
  return api_status();
}

function api_testEmail() {
  const s = settings_();
  const me = Session.getEffectiveUser().getEmail();
  const fake = { Name: 'Test', Languages: 'ע,ר', ReferredBy: '' };
  ['HE', 'RU'].forEach(lang => {
    const m = composeEmail_(fake, s, lang, false);
    GmailApp.sendEmail(me, '[TEST] ' + m.subject, m.body, { name: s.SENDER_NAME, htmlBody: toHtml_(m.body, lang, waOk_(s)) });
  });
  log_(null, 'Email', 'Test email', 'sent to ' + me);
  return 'Two test emails (Hebrew and Russian) sent to ' + me;
}

/** Everything in the Settings tab, grouped (for the in-app Messages and Settings screens). */
function api_settingsAll() {
  return { sections: settingsSections_(ss_().getSheetByName('Settings').getDataRange().getValues()) };
}

const PLAN_KEYS = /^(CALLS_PER_DAY|WA_PER_DAY|CHECKINS_PER_DAY|MAX_ATTEMPTS|W_\w+|MY_AGE|MY_CITY|NEAR_CITIES|CHABAD_CITIES|RUSSIAN_FOR_RUSSIAN_SPEAKERS|SKIP_ZUGDESK)$/;
/** Save changed settings from the app. The old value of each is kept in the Log. AUTO_EMAIL only changes through the autopilot button. */
function api_saveSettings(changes) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = ss_().getSheetByName('Settings');
    const p = settingsPatch_(sh.getDataRange().getValues(), changes || {});
    p.writes.forEach(w => sh.getRange(w.row, 2).setValue(w.value));
    p.appends.forEach(w => sh.appendRow([w.key, w.value, '']));
    const all = p.writes.concat(p.appends);
    all.forEach(w => log_(null, 'Settings', 'Changed ' + w.key, 'from the app. Old value: ' + (w.old || '(empty)')));
    if (all.some(w => PLAN_KEYS.test(w.key))) PropertiesService.getScriptProperties().deleteProperty('plan_' + today_());
    return { saved: all.length, skipped: p.skipped };
  } finally { lock.releaseLock(); }
}

/** Exactly what a shadchan would receive, for one language. `draft` = unsaved edits (key → text); `referredBy` shows the "referred" version. */
function api_previewMessages(lang, draft, referredBy) {
  lang = ['HE', 'RU', 'EN'].indexOf(lang) >= 0 ? lang : 'HE';
  const s = Object.assign(settings_(), draft || {});
  const fake = { Name: 'Test', Languages: 'ע,ר', ReferredBy: String(referredBy || '') };
  const out = { lang: lang };
  [['email', false], ['followup', true]].forEach(a => {
    try { const m = composeEmail_(fake, s, lang, a[1]); out[a[0]] = { subject: m.subject, html: toHtml_(m.body, lang, waOk_(s)) }; }
    catch (e) { out[a[0]] = { error: String(e.message || e) }; }
  });
  out.wa = waText_(fake, s, lang);
  return out;
}

function api_checkNow() { runJob_(scanReplies_); return api_status(); }

/* ------------------------------------------------------------------ */
/* Email autopilot (hourly trigger)                                    */
/* ------------------------------------------------------------------ */

function hourlyJob() {
  if (restNow_()) return;   // the whole app rests on Shabbat and Yom Tov (+ day before/after); Sunday catches up
  runJob_(() => {
    try { importInbox_(); } catch (e) { log_(null, 'Import', 'Import inbox error', String(e)); }
    scanReplies_();
    try { sendPhotos_(); } catch (e) { log_(null, 'Email', 'Photo send error', String(e).slice(0, 200)); }
    sendBatch_();
    try { helperSync_(true); } catch (e) { log_(null, 'Helpers', 'Helper sync error', String(e).slice(0, 200)); }
    try { writeContactsIndex_(); } catch (e) { log_(null, 'Chat', 'Index error', String(e).slice(0, 200)); }
  });
}

/* ---------------- Photo on request ---------------- */
function photoQueue_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('photo_queue') || '[]'); } catch (e) { return []; } }
function photoSent_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('photo_sent') || '[]'); } catch (e) { return []; } }
/** Newest image in the Drive folder "zugdeskcrm – Profile" (private; attached, never shared by link). */
function profilePhoto_() {
  const it = DriveApp.getFoldersByName('zugdeskcrm – Profile');
  let best = null;
  while (it.hasNext()) {
    const files = it.next().getFiles();
    while (files.hasNext()) { const f = files.next(); if (/^image\//.test(f.getMimeType()) && (!best || f.getLastUpdated() > best.getLastUpdated())) best = f; }
  }
  return best;
}
/** Sends queued photos as a reply in the shadchan's own thread. Same days/hours as the email autopilot
 *  (Sun–Thu, 9–19, no Shabbat, no Yom Tov ± 1 day), but works even when the autopilot is OFF. Once per person. */
function sendPhotos_() {
  const props = PropertiesService.getScriptProperties();
  let q = photoQueue_();
  if (!q.length) return;
  const s = settings_();
  if (!autoPhotoOn_(s)) return;   // off: they show on Today as "Asked for your photo" with a Send photo button
  const now = new Date(), hour = parseInt(Utilities.formatDate(now, TZ, 'H'), 10);
  if (list_(s, 'EMAIL_DAYS').indexOf(Utilities.formatDate(now, TZ, 'EEE')) < 0 || canSendNow_(s)) return;
  if (hour < num_(s, 'EMAIL_START_HOUR', 9) || hour >= num_(s, 'EMAIL_END_HOUR', 19)) return;
  const photo = profilePhoto_();
  if (!photo) { log_(null, 'Email', 'Photo not sent', 'no image in Drive folder "zugdeskcrm – Profile"'); return; }
  const db = loadContacts_(), dnc = dnc_(), sent = photoSent_();
  const save = () => { props.setProperty('photo_queue', JSON.stringify(q)); props.setProperty('photo_sent', JSON.stringify(sent)); };
  q.slice(0, 10).forEach(id => {
    q = q.filter(x => x !== id);
    const c = db.rows.find(x => x.ID === id);
    if (!c || sent.indexOf(id) >= 0) return save();
    if (c.Status === 'Closed' || blocked_(c, dnc) || !isShadchan_(c)) { log_(c, 'Email', 'Photo not sent', 'closed / Do-not-contact / not a shadchan'); return save(); }
    if (!theirLastMessage_(c)) { log_(c, 'Email', 'Photo not sent', 'no email from them to reply to'); return save(); }
    if (photoAlreadySent_(c)) { sent.push(id); log_(c, 'Email', 'Photo not sent', 'you already sent her a photo'); return save(); }
    sendPhotoTo_(c, s, db, photo, false);   // a Gmail error stops the run before save(): the person stays queued for next hour
    sent.push(id); save();
  });
}
/** Sends the photo to one contact: a reply in their own thread, or (by hand only) a new email. */
function sendPhotoTo_(c, s, db, photo, allowNew) {
  const lang = pickLang_(c, s), theirs = theirLastMessage_(c);
  const body = fill_(s['PHOTO_TEXT_' + lang] || s.PHOTO_TEXT_HE || '{sender}', { sender: s.SENDER_NAME });
  const opts = { name: s.SENDER_NAME, htmlBody: toHtml_(body, lang, waOk_(s)), attachments: [photo.getBlob().copyBlob()] };
  if (theirs) theirs.reply(body, opts);
  else if (allowNew) GmailApp.sendEmail(c.Email.trim(), { HE: 'תמונה', RU: 'Фото', EN: 'Photo' }[lang] + ' – ' + s.SENDER_NAME, body, opts);
  else throw new Error('no email from them to reply to');
  countSend_();
  patchContact_(db, c, { LastContact: now_(), LastChannel: 'Email' });
  log_(c, 'Email', 'Photo sent', lang + (theirs ? '' : ', new email'));
}
/** True when I already emailed this person an image myself (by hand or from the app), so the automatic photo is skipped. */
function photoAlreadySent_(c) {
  const em = String(c.Email || '').trim();
  if (!validEmail_(em)) return false;
  return GmailApp.search('from:me to:' + em + ' has:attachment filename:(jpg OR jpeg OR png OR heic OR webp)', 0, 1).length > 0;
}
function autoPhotoOn_(s) { return !/^no$/i.test(String(s.AUTO_PHOTO || 'YES').trim()); }

/** Send photo button on the contact card / Today (works when the automatic photo is off too). */
function api_sendPhoto(id) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const s = settings_(), db = loadContacts_(), c = db.rows.find(r => r.ID === id);
    if (!c) throw new Error('Contact not found');
    if (!validEmail_(c.Email)) throw new Error('No email address for this person');
    if (c.Status === 'Closed' || blocked_(c, dnc_())) throw new Error('This person is closed or on the Do-not-contact list');
    if (c.EmailStatus === 'Bounced') throw new Error('Email to this address failed before');
    const stop = canSendNow_(s); if (stop) throw new Error(stop);
    const photo = profilePhoto_();
    if (!photo) throw new Error('No photo in the Drive folder "zugdeskcrm – Profile"');
    sendPhotoTo_(c, s, db, photo, true);
    const props = PropertiesService.getScriptProperties(), sent = photoSent_();
    if (sent.indexOf(id) < 0) { sent.push(id); props.setProperty('photo_sent', JSON.stringify(sent)); }
    props.setProperty('photo_queue', JSON.stringify(photoQueue_().filter(x => x !== id)));
    PHOTO_MEMO_ = null;
    return card_(c, s);
  } finally { lock.releaseLock(); }
}
/** Replies tab: the email conversation with one person (her threads + any mail to/from her address), oldest first.
 *  Quoted history and our own template lines are cut, so each bubble shows only what was newly written.
 *  photoSent = I already emailed her an image (by hand or from the app) -> the UI hides "Send my photo". */
function api_conversation(id) {
  const c = loadContacts_().rows.find(r => r.ID === id);
  if (!c) throw new Error('Contact not found');
  const s = settings_(), me = String(me_()).toLowerCase(), em = String(c.Email || '').trim().toLowerCase();
  const threads = {}, add = t => { if (t) threads[t.getId()] = t; };
  (c.EmailThreadIds || '').split(',').filter(Boolean).forEach(t => { try { add(GmailApp.getThreadById(t)); } catch (e) {} });
  if (validEmail_(em)) try { GmailApp.search('from:' + em + ' OR to:' + em, 0, 5).forEach(add); } catch (e) {}
  let photoSent = photoState_(c.ID).sent, msgs = [];
  Object.keys(threads).forEach(k => threads[k].getMessages().forEach(m => {
    if (m.isDraft()) return;
    const from = m.getFrom(), mine = from.toLowerCase().indexOf(me) >= 0;
    let imgs = 0; try { imgs = m.getAttachments().filter(a => /^image\//.test(a.getContentType())).length; } catch (e) {}
    if (mine && imgs) photoSent = true;
    const raw = m.getPlainBody() || '', text = ownText_(raw, s) || (mine ? '' : raw.trim());
    msgs.push({ mine: mine, from: from.replace(/\s*<.*>$/, '').replace(/"/g, ''), when: m.getDate().getTime(),
      date: Utilities.formatDate(m.getDate(), TZ, 'd MMM HH:mm'), subject: m.getSubject(),
      text: text.slice(0, 1500) + (text.length > 1500 ? '…' : ''), images: imgs, template: mine && !text });
  }));
  msgs.sort((a, b) => a.when - b.when);
  // Newest email is mine (after one of hers) -> I already answered: move her from "Your turn" to "You answered".
  let card = null;
  const last = msgs[msgs.length - 1];
  if (c.NeedsReply === 'YES' && last && last.mine && msgs.some(m => !m.mine)) {
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      const db = loadContacts_(), cc = db.rows.find(r => r.ID === id);
      if (cc && cc.NeedsReply === 'YES') { applyResult_(s, db, cc, 'answered', 'Email', 'Seen in Gmail: you already answered', ''); card = card_(cc, s); }
    } finally { lock.releaseLock(); }
  }
  return { id: id, photoSent: photoSent, messages: msgs.slice(-12), card: card };
}
/** "Not now" on an "Asked for your photo" card: off the list, nothing sent. */
function api_photoSkip(id) {
  PropertiesService.getScriptProperties().setProperty('photo_queue', JSON.stringify(photoQueue_().filter(x => x !== id)));
  const c = loadContacts_().rows.find(r => r.ID === id);
  log_(c || { ID: id, Name: '' }, 'Email', 'Photo not sent', 'owner: not now');
  return true;
}
function api_setAutoPhoto(on) { setSetting_('AUTO_PHOTO', on ? 'YES' : 'NO'); return api_status(); }
let PHOTO_MEMO_ = null;
function photoState_(id) {
  if (!PHOTO_MEMO_) PHOTO_MEMO_ = { sent: photoSent_(), queue: photoQueue_() };
  return { sent: PHOTO_MEMO_.sent.indexOf(id) >= 0, asked: PHOTO_MEMO_.queue.indexOf(id) >= 0 };
}
/** Today: photos sent in the last 3 days (from the Log). */
function recentPhotos_() {
  const sh = ss_().getSheetByName('Log'), n = sh.getLastRow();
  if (n < 2) return [];
  const from = Math.max(2, n - 400), vals = sh.getRange(from, 1, n - from + 1, 5).getValues(), since = addDays_(-3);
  return vals.filter(r => r[4] === 'Photo sent' && String(r[0]).slice(0, 10) >= since).map(r => ({ id: String(r[1]), name: String(r[2]), when: String(r[0]).slice(0, 16) })).reverse();
}

/** Runs Gmail work at most once at a time, WITHOUT the script lock (taps in the app use that lock). */
function runJob_(fn) {
  const p = PropertiesService.getScriptProperties();
  const started = parseInt(p.getProperty('job_running') || '0', 10);
  if (started && Date.now() - started < 10 * 60e3) return false;   // another run is still busy
  p.setProperty('job_running', String(Date.now()));
  try {
    schema_();
    p.setProperty('last_run', now_());
    fn();
    return true;
  } finally { p.deleteProperty('job_running'); }
}

/** MY_WHATSAPP: YES (default, every number) / NO / your WhatsApp number (only that one opens WhatsApp). */
function waOk_(s) {
  const v = String(s.MY_WHATSAPP || 'YES').trim();
  if (/^yes$/i.test(v)) return true;
  if (/^no$/i.test(v)) return false;
  const p = normPhone_(v); return p ? p.intl : false;
}

function composeEmail_(c, s, lang, followup) {
  const rawPhone = String(s.MY_PHONE || '').trim(), np = normPhone_(rawPhone);
  const myPhone = np ? (np.intl.startsWith('1') ? '1-' + np.local.slice(3) : np.local) : rawPhone;   // no plus signs; in the email it becomes a tap-to-WhatsApp link
  let contact = {
    HE: myPhone ? 'אפשר להשיב למייל הזה או לכתוב לי בוואטסאפ: ' + myPhone : 'אפשר פשוט להשיב למייל הזה.',
    RU: myPhone ? 'Можно ответить на это письмо или написать мне в WhatsApp: ' + myPhone : 'Можно просто ответить на это письмо.',
    EN: myPhone ? 'You can reply to this email or message me on WhatsApp: ' + myPhone : 'You can simply reply to this email.'
  }[lang];
  if (s['CONTACT_LINE_' + lang]) contact = fill_(s['CONTACT_LINE_' + lang], { phone: myPhone });   // your own wording (Settings)
  const map = { source_line: sourceLine_(c, s, lang), profile: s['PROFILE_' + lang] || s.PROFILE_HE, contact_line: contact, sender: s.SENDER_NAME };
  const subject = fill_(s['EMAIL_SUBJECT_' + lang] || s.EMAIL_SUBJECT_HE, map);
  const body = fill_(followup ? (s['EMAIL_FOLLOWUP_' + lang] || s.EMAIL_FOLLOWUP_HE) : (s['EMAIL_BODY_' + lang] || s.EMAIL_BODY_HE), map);
  if (subject.trim().length < 5 || body.trim().length < 40)
    throw new Error('Email template is empty or too short (' + (followup ? 'EMAIL_FOLLOWUP_' : 'EMAIL_BODY_') + lang + ' / EMAIL_SUBJECT_' + lang + ') — check the Settings tab');
  return { subject: followup ? 'Re: ' + subject : subject, body: body };
}

/** Pure: did someone (not me, not a bounce, not an auto-reply) write in this thread? msgs = [{from, subject}]. Tested with node. */
function threadHasReply_(msgs, me) {
  return msgs.some(x => { const f = addr_(x.from); return f && f !== me && !isBounceMsg_(x.from, x.subject) && !isAutoReply_('', x.subject); });
}

/** Follow-up as a reply inside the first email's thread. Returns the sent message, 'replied' when the thread already
 *  has a real reply (then no follow-up), or null to fall back to a new email. */
function replyInThread_(c, m, lang, s) {
  const tid = (c.EmailThreadIds || '').split(',').filter(Boolean)[0];
  if (!tid) return null;
  let d = null;
  try {
    const msgs = GmailApp.getThreadById(tid).getMessages();
    if (threadHasReply_(msgs.map(x => ({ from: x.getFrom(), subject: x.getSubject() })), me_())) return 'replied';
    d = msgs[msgs.length - 1].createDraftReplyAll(m.body, { name: s.SENDER_NAME, htmlBody: toHtml_(m.body, lang, waOk_(s)) });
    if (!hasAddr_(d.getMessage().getTo(), c.Email)) { d.deleteDraft(); return null; }
  } catch (e) { try { if (d) d.deleteDraft(); } catch (e2) {} return null; }
  return d.send();   // outside the try: if sending fails, the error stops the batch (no second, new email)
}

function sendBatch_() {
  const s = settings_();
  if (String(s.AUTO_EMAIL).toUpperCase() !== 'ON') return;
  // paused (5 bounces, or a send the Sheet could not record): stays paused until turned on again in the app,
  // even if writing AUTO_EMAIL=OFF to the Sheet failed
  if (PropertiesService.getScriptProperties().getProperty('paused_reason')) return;
  const now = new Date();
  const day = Utilities.formatDate(now, TZ, 'EEE');          // Sun, Mon, ...
  const hour = parseInt(Utilities.formatDate(now, TZ, 'H'), 10);
  if (list_(s, 'EMAIL_DAYS').indexOf(day) < 0) return;
  if (canSendNow_(s)) return;   // Shabbat, Yom Tov / fast days
  if (hour < num_(s, 'EMAIL_START_HOUR', 9) || hour >= num_(s, 'EMAIL_END_HOUR', 19)) return;

  const props = PropertiesService.getScriptProperties();
  const key = 'sent_' + today_();
  let sentToday = parseInt(props.getProperty(key) || '0', 10);
  const cap = capToday_(s);
  // spread the day's emails over the remaining hours
  const hoursLeft = Math.max(1, num_(s, 'EMAIL_END_HOUR', 19) - hour);
  let budget = Math.min(cap - sentToday, Math.ceil((cap - sentToday) / hoursLeft));
  budget = Math.min(budget, num_(s, 'EMAILS_PER_RUN', 10));   // small runs: never near Google's 6-minute limit
  try { budget = Math.min(budget, MailApp.getRemainingDailyQuota() - num_(s, 'EMAIL_QUOTA_RESERVE', 10)); } catch (e) {}   // keep room for replies, photos, alerts
  if (budget <= 0) return;
  const bounces = parseInt(props.getProperty('bounce_' + today_()) || '0', 10);
  if (bounces >= num_(s, 'MAX_BOUNCES_PER_DAY', 5)) {
    setSetting_('AUTO_EMAIL', 'OFF');
    props.setProperty('paused_reason', 'Paused automatically on ' + now_() + ': ' + bounces +
      ' emails failed today. Check the failed addresses, then turn the autopilot on again.');
    log_(null, 'Email', 'Autopilot paused', bounces + ' failed emails today');
    try {   // tell the owner by email (to himself), so he remembers to turn it on again
      GmailApp.sendEmail(me_(), 'zugdeskcrm: email autopilot paused – turn it on again tomorrow',
        bounces + ' emails today went to addresses that no longer exist (old book addresses).\n' +
        'To protect your Gmail account, the autopilot paused itself for today.\n\n' +
        'Nothing is lost: those people moved back to the phone/WhatsApp list.\n\n' +
        'Tomorrow: open the app → Email → Turn on autopilot.', { name: s.SENDER_NAME });
    } catch (e) {}
    return;
  }

  const db = loadContacts_(), dnc = dnc_(), busy = helperBusy_();
  const label = GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  const t = today_();
  const fuDays = num_(s, 'FOLLOWUP_DAYS', 8);

  // follow-ups: one gentle follow-up to people who haven't written back (sent only AFTER all first emails)
  const followups = db.rows.filter(c => c.EmailStatus === 'Sent' && c.Status === 'Contacted' && c.LastChannel === 'Email' && c.NeedsReply !== 'YES' && isShadchan_(c)
    && c.EmailSentAt && c.EmailSentAt.slice(0, 10) <= addDays_(-fuDays) && !blocked_(c, dnc) && validEmail_(c.Email));
  // first emails, best leads first (sent before any follow-up)
  const fresh = db.rows.filter(c => (c.Status || 'New') === 'New' && isShadchan_(c) && !c.EmailStatus && validEmail_(c.Email) && !blocked_(c, dnc) && !busy.has(c.ID)
    && !(String(s.SKIP_ZUGDESK).toUpperCase() === 'YES' && c.InZugDesk === 'YES'));
  const fresh2 = oneEmailPerAddress_(emailOrder_(fresh, s), db.rows); // book contacts first, then best leads; one per inbox

  const queue = fresh2.map(c => ({ c: c, fu: false })).concat(followups.map(c => ({ c: c, fu: true })));   // all first emails first, follow-ups only with the leftover budget
  const started = Date.now();
  let badAddr = 0;
  for (const item of queue) {
    if (budget <= 0) break;
    if (Date.now() - started > 4 * 60 * 1000) break;   // stop well before the 6-minute limit; next hour continues
    const c = item.c;
    // hold the lock for this one email only (a few seconds), so an app tap can't change the person mid-send
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) break;   // the app is busy: next hour
    try {
    if (!refresh_(db, c) || !emailStillDue_(c, item.fu) || blocked_(c, dnc)) continue;   // changed in the app meanwhile
    const lang = pickLang_(c, s);
    let msg;
    try {
      const m = composeEmail_(c, s, lang, item.fu);
      const r = item.fu ? replyInThread_(c, m, lang, s) : null;
      if (r === 'replied') {   // they already wrote back (missed by the reply check): no follow-up, show it to the owner
        patchContact_(db, c, { EmailStatus: 'Replied', NeedsReply: 'YES', Status: 'Talking', NextDate: today_() });
        log_(c, 'Email', 'Wrote back', 'found in the thread before the follow-up');
        continue;
      }
      msg = r ||
        GmailApp.createDraft(c.Email.trim(), m.subject, m.body, { name: s.SENDER_NAME, htmlBody: toHtml_(m.body, lang, waOk_(s)) }).send();
    } catch (e) {
      const err = String(e);
      log_(c, 'Email', 'Send error', err.slice(0, 200));
      if (/invalid (email|argument)/i.test(err) && ++badAddr <= 3) { patchContact_(db, c, { EmailStatus: 'Error' }); continue; }   // only this address is bad
      // more than 3 in one run = probably a Settings problem, not the addresses: stop without marking
      // quota, Gmail outage or a Settings problem: stop now, nobody is marked, next hour tries again
      props.setProperty('send_problem', 'Sending stopped on ' + now_() + ': ' + err.slice(0, 160) + ' — it will try again next hour.');
      break;
    }
    // The email is out: count it and mark the person FIRST, so a later hiccup can never send it twice.
    sentToday++; budget--; props.setProperty(key, String(sentToday));
    try {
      const ids = c.EmailThreadIds ? c.EmailThreadIds.split(',') : [];
      let th = null; try { th = msg.getThread(); th.addLabel(label); } catch (e) {}   // label is a bonus
      if (th && ids.indexOf(th.getId()) < 0) ids.push(th.getId());
      if (item.fu) {
        patchContact_(db, c, { EmailStatus: 'Followed up', EmailFollowupAt: now_(), EmailThreadIds: ids.join(','), LastContact: now_(), LastChannel: 'Email' });
        log_(c, 'Email', 'Follow-up email sent', lang);
      } else {
        patchContact_(db, c, { EmailStatus: 'Sent', EmailSentAt: now_(), EmailThreadIds: ids.join(','), Status: 'Contacted',
          LastContact: now_(), LastChannel: 'Email', NextDate: addDays_(fuDays + 6) });
        log_(c, 'Email', 'Email sent', lang);
      }
      props.deleteProperty('send_problem');
    } catch (e) {
      // sent, but the Sheet could not be updated: stop, so nobody gets the same email twice
      try { setSetting_('AUTO_EMAIL', 'OFF'); } catch (e2) {}
      props.setProperty('paused_reason', 'Paused on ' + now_() + ': the email to ' + c.Name + ' (' + c.ID + ') was sent, but the Sheet could not be updated (' +
        String(e).slice(0, 120) + '). In the Sheet set EmailStatus = ' + (item.fu ? 'Followed up' : 'Sent') + ' for ' + c.ID + ', then turn the autopilot on again.');
      break;
    }
    } finally { lock.releaseLock(); }
  }
}

const STOP_WORDS = /(^|[\s.,!?"'׳״()-])(הסר|הסירו|להסיר|תסיר|תסירו)($|[\s.,!?"'׳״()-])|לא שדכנית|לא שדכן|לא עוסק|לא עוסקת|unsubscribe|remove me|please remove|not a shadchan|no longer|удал|отпис|не пишите/i;

function bumpBounce_() {
  const p = PropertiesService.getScriptProperties(), k = 'bounce_' + today_();
  p.setProperty(k, String((parseInt(p.getProperty(k) || '0', 10)) + 1));
}

/** Why sending must wait now ('' = OK). Shabbat = Friday from 12:00 until Saturday ends; SKIP_DATES = Yom Tov / fast days. Pure; tested with node. */
function sendBlock_(dow, hour, date, s) {
  if (dow === 6 || (dow === 5 && hour >= 12)) return 'No sending on Shabbat (Friday 12:00 until Saturday night)';
  if (list_(s, 'SKIP_DATES').indexOf(date) >= 0) return 'Today is in SKIP_DATES (Yom Tov / fast day) — no sending today';
  const yt = yomTovNear_(date);
  if (yt) return 'No sending today: ' + yt;
  return '';
}

/* Israeli Yom Tov dates, computed (no yearly list to update). Checked against the Hebrew calendar for 1950–2150 with node. */
function hebElapsed_(y) {
  const m = Math.floor((235 * y - 234) / 19), parts = 12084 + 13753 * m, d = 29 * m + Math.floor(parts / 25920);
  return (3 * (d + 1)) % 7 < 3 ? d + 1 : d;
}
function roshHashanaRd_(y) {
  const a = hebElapsed_(y - 1), b = hebElapsed_(y), c = hebElapsed_(y + 1);
  return -1373427 + b + (c - b === 356 ? 2 : b - a === 382 ? 1 : 0);
}
function rdIso_(rd) { return new Date((rd - 719163) * 864e5).toISOString().slice(0, 10); }
/** Pure: Yom Tov days in Israel for a Gregorian year → [{date, name}]. */
function yomTovDates_(gy) {
  const rh = roshHashanaRd_(gy + 3761), pes = rh - 163;   // 15 Nisan is always 163 days before the next Rosh Hashana
  return [[pes, 'Pesach'], [pes + 6, 'Shvii shel Pesach'], [pes + 50, 'Shavuot'], [rh, 'Rosh Hashana'], [rh + 1, 'Rosh Hashana'],
    [rh + 9, 'Yom Kippur'], [rh + 14, 'Sukkot'], [rh + 21, 'Shemini Atzeret']].map(x => ({ date: rdIso_(x[0]), name: x[1] }));
}
/** Pure: '' or why this date is blocked — a Yom Tov day, the day before or the day after (owner's rule). date = 'yyyy-MM-dd'. */
function yomTovNear_(date) {
  const t = Date.parse(date + 'T12:00:00Z'), y = Number(date.slice(0, 4));
  const all = yomTovDates_(y - 1).concat(yomTovDates_(y), yomTovDates_(y + 1));
  for (let i = 0; i < all.length; i++) {
    const diff = Math.round((t - Date.parse(all[i].date + 'T12:00:00Z')) / 864e5);
    if (diff === 0) return all[i].name;
    if (diff === -1) return 'day before ' + all[i].name;
    if (diff === 1) return 'day after ' + all[i].name;
  }
  return '';
}
/** The whole app rests (no Gmail, no sheet changes): Friday 12:00 – Saturday night, Yom Tov + the day before and after. Pure; tested. */
function restBlock_(dow, hour, date) {
  if (dow === 6 || (dow === 5 && hour >= 12)) return 'Shabbat';
  return yomTovNear_(date);
}
function restNow_() {
  const now = new Date();
  return restBlock_(Number(Utilities.formatDate(now, TZ, 'u')), Number(Utilities.formatDate(now, TZ, 'H')), today_());
}
/** How many days back to search Gmail: 3 normally, more after a rest (long Yom Tov + Shabbat), max 14. Pure; tested. */
function scanDays_(lastMs, nowMs) {
  if (!lastMs) return 3;
  return Math.min(14, Math.max(3, Math.ceil((nowMs - lastMs) / 864e5) + 1));
}
function canSendNow_(s) {
  const now = new Date();
  return sendBlock_(Number(Utilities.formatDate(now, TZ, 'u')), Number(Utilities.formatDate(now, TZ, 'H')), today_(), s);
}
/** Count an email sent by hand in today's total (same counter as autopilot, so the Gmail limit is respected). */
function countSend_() {
  const p = PropertiesService.getScriptProperties(), k = 'sent_' + today_();
  p.setProperty(k, String(parseInt(p.getProperty(k) || '0', 10) + 1));
}
/** Which message to answer: the newest real message from this person — never ours, a draft, a bounce notice or an auto-reply.
 *  Prefers their own address; else another real person in the thread. msgs = [{from, draft, auto}]. Pure; tested with node. */
function pickTheirs_(msgs, me, email, oldEmails) {
  email = String(email || '').trim().toLowerCase();
  const old = (oldEmails || []).map(x => String(x).toLowerCase());
  let exact = -1, other = -1;
  msgs.forEach((m, i) => {
    const f = addr_(m.from || '');
    if (m.draft || m.auto || !f || f.indexOf(me) >= 0 || isBounceMsg_(f, m.subject) || old.indexOf(f) >= 0) return;
    if (email && f === email) exact = i; else other = i;
  });
  return exact >= 0 ? exact : other;
}
/** Addresses this contact used before (kept in Notes as "old email x"). Pure. */
function oldEmails_(c) { return (String(c.Notes || '').match(/old email (\S+@\S+)/gi) || []).map(x => x.replace(/^old email /i, '').replace(/[),.;]+$/, '')); }
/** The Gmail message to reply to for this contact (newest thread first), or null. */
function theirLastMessage_(c) {
  const tids = (c.EmailThreadIds || '').split(',').filter(Boolean).reverse();
  for (let t = 0; t < tids.length; t++) {
    try {
      const msgs = GmailApp.getThreadById(tids[t]).getMessages();
      const info = msgs.map(m => {
        let h = ''; try { h = m.getHeader('Auto-Submitted') || m.getHeader('X-Autoreply') || ''; } catch (e) {}
        return { from: m.getFrom(), subject: m.getSubject(), draft: m.isDraft(), auto: isAutoReply_(h, m.getSubject()) };
      });
      const i = pickTheirs_(info, me_(), c.Email, oldEmails_(c));
      if (i >= 0) return msgs[i];
    } catch (e) {}
  }
  return null;
}

/** Out-of-office / automatic replies (pure; tested with node). */
function isAutoReply_(headers, subject) {
  if (/auto-replied|auto-generated|^yes$/i.test(String(headers || '').trim())) return true;
  return /out of office|automatic reply|auto.?reply|autoreply|vacation|מענה אוטומטי|תשובה אוטומטית|אני לא נמצא|Автоответ|Автоматический ответ/i.test(String(subject || ''));
}
/** Bounce senders: Gmail/most servers (mailer-daemon, postmaster) and Outlook/Exchange (MicrosoftExchange329e…@domain). Pure; tested with node. */
function isBounceFrom_(from) { return /^(mailer-daemon|postmaster|microsoftexchange[0-9a-f]+)(@|$)/.test(addr_(from)); }
/** A bounce by sender OR by a typical bounce subject (catches gateways with other sender names). Pure; tested. */
function isBounceMsg_(from, subject) {
  return isBounceFrom_(from) || /^(undeliverable|undelivered|delivery status notification|delivery has failed|mail delivery (failed|failure|subsystem)|returned mail|failure notice|delivery failure|non.?delivery)/i.test(String(subject || '').trim());
}
/** What a bounce notice means. temp = the address is probably fine (delay, spam filter, any other 4.x.x code; mailbox full is NOT temp — user choice),
 *  so the contact is NOT marked "didn't arrive". reason = one short line for the log / bounce view. Pure; tested with node. */
function bounceInfo_(subject, body) {
  const sub = String(subject || '');
  // only the notice itself, not our quoted original email under it
  const t = (sub + '\n' + String(body || '').split(/-{2,}\s*(original message|forwarded message)|^\s*original message/im)[0]).slice(0, 4000);
  const m = t.match(/\b([45])\.(\d{1,3})\.(\d{1,3})\b/), code = m ? m[0] : '';
  const r = (reason, temp) => ({ reason: reason, temp: temp, code: code });
  if (/\(delay\)|delayed|delay notification|warning|will (retry|keep trying)|still trying/i.test(sub)) return r('Delayed — Gmail is still trying', true);
  if (/^5\.1\.[01]$/.test(code)) return r('Address not found', false);
  if (code === '5.1.2') return r('Domain not found', false);
  if (/mailbox (is )?full|inbox (is )?full|over (the )?quota|quota exceeded|insufficient storage|out of storage/i.test(t) || /^[45]\.2\.2$/.test(code)) return r('Mailbox full — no more emails to this address', false);
  if (/spam|blocked|blacklist|blocklist|policy|reputation|rejected for policy|message rejected/i.test(t) || /^5\.7\./.test(code)) return r('Blocked by their spam filter (address is probably fine)', true);
  if (/domain (name )?not found|dns|no mx|host not found|unrouteable|^5\.1\.2$/i.test(t) || code === '5.1.2') return r('Domain not found', false);
  if (/does ?n.?t exist|does not exist|not found|no such user|user unknown|unknown user|invalid recipient|recipient not found|address couldn.?t be found|mailbox unavailable|account.*disabled|no longer/i.test(t) || /^5\.1\.[01]$/.test(code)) return r('Address not found', false);
  if (/^4\./.test(code)) return r('Temporary delivery problem (address is probably fine)', true);
  return r('Could not be delivered', false);
}
const BOUNCE_SEARCH = 'mailer-daemon OR postmaster OR MicrosoftExchange329e71ec88ae4615bbc36ab6ce41109e';
function addr_(from) { const m = String(from).match(/<([^>]+)>/); return (m ? m[1] : String(from)).trim().toLowerCase(); }

function scanReplies_() {
  const db = loadContacts_(), s = settings_(), dnc = dnc_();
  const me = me_();
  const days = scanDays_(parseInt(PropertiesService.getScriptProperties().getProperty('last_scan') || '0', 10), Date.now());
  const watch = db.rows.filter(c => c.EmailThreadIds && ['Sent', 'Followed up', 'Replied', 'Asked'].indexOf(c.EmailStatus) >= 0);
  const byThread = {}, byEmail = {};
  watch.forEach(c => {
    c.EmailThreadIds.split(',').filter(Boolean).forEach(t => (byThread[t] = c));
    if (validEmail_(c.Email)) byEmail[c.Email.trim().toLowerCase()] = c;
  });
  if (watch.length) {
    // one search: everything from other people in the last 3 days (covers replies in our threads AND brand-new emails)
    const threads = GmailApp.search('newer_than:' + days + 'd -from:me', 0, 300);
    const all = threads.length ? GmailApp.getMessagesForThreads(threads) : [];
    const found = new Map();
    threads.forEach((th, i) => {
      const tid = th.getId();
      let c = byThread[tid];
      if (!c) {
        const m = all[i].find(x => byEmail[addr_(x.getFrom())]);
        if (!m) return;
        c = byEmail[addr_(m.getFrom())];
        patchContact_(db, c, { EmailThreadIds: c.EmailThreadIds + ',' + tid });
        byThread[tid] = c;
      }
      if (!found.has(c)) found.set(c, []);
      found.get(c).push.apply(found.get(c), all[i]);
    });
    if (found.size) {
      const folder = receivedFolder_(), recv = ss_().getSheetByName('Received');
      found.forEach((msgs, c) => {
        const lastSeen = c.EmailLastSeen || c.EmailSentAt || '';
        let newest = lastSeen, gotReply = false, bounced = null, soft = null, stopHint = false, preview = '';
        msgs.forEach(m => {
          const when = Utilities.formatDate(m.getDate(), TZ, 'yyyy-MM-dd HH:mm');
          if (when <= lastSeen) return;
          const from = m.getFrom().toLowerCase();
          if (from.indexOf(me) >= 0) return;
          if (when > newest) newest = when;
          if (isBounceMsg_(from, m.getSubject())) {
            const b = bounceInfo_(m.getSubject(), m.getPlainBody());
            if (b.temp) soft = b; else bounced = b;
            return;
          }
          let h = ''; try { h = m.getHeader('Auto-Submitted') || m.getHeader('X-Autoreply') || ''; } catch (e) {}
          if (isAutoReply_(h, m.getSubject())) return;   // out-of-office is not a real answer
          gotReply = true;
          const own = ownText_(m.getPlainBody() || '', s);
          preview = own.slice(0, 200);
          if (STOP_WORDS.test(own.slice(0, 600))) stopHint = true;
          try { applyFill_(db, c, m.getFrom(), own, s); } catch (e) {}
          saveSuggestions_(c, extractPeople(own, excludeFor_(c, s)), db);
          m.getAttachments({ includeInlineImages: false }).forEach(a => {
            const f = folder.createFile(a.copyBlob()).setName(c.Name + ' – ' + a.getName());
            recv.appendRow([now_(), c.ID, c.Name, 'Email', 'Attachment: ' + a.getName(), f.getUrl(), '', '']);
          });
        });
        if (bounced && !gotReply) {
          markBounced_(db, c, bounced, { EmailLastSeen: newest });
        } else if (soft && !gotReply) {
          patchContact_(db, c, { EmailLastSeen: newest });
          log_(c, 'Email', 'Email delayed or held', bounceLine_(soft) + ' — no change, address kept');
        } else if (gotReply) {
          refresh_(db, c);
          if (replyKeepsClosed_(c, blocked_(c, dnc))) {   // asked to stop / not a fit: note it, stay closed
            patchContact_(db, c, { EmailStatus: 'Replied', EmailLastSeen: newest });
            log_(c, 'Email', 'Wrote back (kept closed)', preview);
          } else {
            patchContact_(db, c, Object.assign({ EmailStatus: 'Replied', EmailLastSeen: newest, NeedsReply: 'YES', Status: 'Talking', NextDate: today_() },
              c.Status === 'Closed' ? { CloseReason: '' } : {}));
            log_(c, 'Email', stopHint ? 'Wrote back – may be asking to stop' : 'Wrote back', preview);
          }
        } else if (newest > lastSeen) {
          patchContact_(db, c, { EmailLastSeen: newest });
        }
      });
    }
  }
  PropertiesService.getScriptProperties().setProperty('last_scan', String(Date.now()));
  scanBounces_(db, Math.max(5, days));
  try { fillCatchUp_(db, s); } catch (e) { log_(null, 'Email', 'Fill catch-up error', String(e).slice(0, 200)); }
}

/* ---------------- Fill empty contact fields from a reply ---------------- */
/** Name from the From header, her own phone from her own text. Only empty fields (or a Name that is just an email). Pure; tested with node.
 *  mine = Set of our own intl numbers (never taken). */
function fillFromReply_(c, from, own, mine) {
  const patch = {};
  const disp = String(from || '').replace(/<[^>]*>/g, '').replace(/["']/g, '').replace(/\s+/g, ' ').trim();
  const nameIsEmail = !String(c.Name || '').trim() || /@/.test(c.Name);
  if (nameIsEmail && disp && !/@/.test(disp) && /\p{L}{2}/u.test(disp) && disp.length <= 60) patch.Name = disp;
  if (!String(c.Phone1 || '').trim() || !String(c.Phone2 || '').trim()) {
    const known = new Set([c.Phone1, c.Phone2].map(normPhone_).filter(Boolean).map(p => p.intl));
    const nameWords = (patch.Name || c.Name || '').toLowerCase().split(/[\s.@_-]+/).filter(w => w.length >= 2);
    const hers = extractPeople(own, { phones: new Set(mine), emails: new Set() }).filter(p => {
      if (!p.phone) return false;
      const n = p.name.toLowerCase();
      // her own number: no name before it, her own name, or "call me / my number"
      return !n || nameWords.some(w => n.indexOf(w) >= 0) || /(^|\s)(me|my|mine)(\s|$)|אלי|לי|שלי|мне|мой|мою|меня/i.test(n);
    });
    const p = hers.length ? normPhone_(hers[0].phone) : null;
    if (p && !known.has(p.intl)) {
      if (!String(c.Phone1 || '').trim()) patch.Phone1 = p.local; else patch.Phone2 = p.local;
      if (!String(c.Country || '').trim()) patch.Country = /^972/.test(p.intl) ? 'Israel' : 'USA';
    }
  }
  return patch;
}
function myPhones_(s) {
  return [s.MY_PHONE, s.MY_WHATSAPP].map(x => normPhone_(String(x || '').trim())).filter(Boolean).map(p => p.intl);
}
function applyFill_(db, c, from, own, s) {
  const patch = fillFromReply_(c, from, own, myPhones_(s));
  const keys = Object.keys(patch);
  if (!keys.length) return;
  const old = c.Name;
  patchContact_(db, c, patch);
  log_(c, 'Email', 'Filled from email', keys.map(k => k + ': ' + patch[k] + (k === 'Name' ? ' (was ' + old + ')' : '')).join(', '));
}
/** One-time catch-up: contacts whose Name is still an email, from their past threads. 30 per run until done. */
function fillCatchUp_(db, s) {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('fill_catchup_done') === 'YES') return;
  let checked = []; try { checked = JSON.parse(props.getProperty('fill_checked') || '[]'); } catch (e) {}
  const me = me_();
  const todo = db.rows.filter(c => /@/.test(c.Name) && c.EmailThreadIds && checked.indexOf(c.ID) < 0);
  todo.slice(0, 30).forEach(c => {
    checked.push(c.ID);
    c.EmailThreadIds.split(',').filter(Boolean).reverse().some(t => {
      try {
        const m = GmailApp.getThreadById(t).getMessages().reverse().find(x => {
          const f = addr_(x.getFrom()); return f && f.indexOf(me) < 0 && !isBounceMsg_(f, x.getSubject());
        });
        if (!m) return false;
        applyFill_(db, c, m.getFrom(), ownText_(m.getPlainBody() || '', s), s);
        return true;
      } catch (e) { return false; }
    });
  });
  props.setProperty('fill_checked', JSON.stringify(checked));
  if (todo.length <= 30) props.setProperty('fill_catchup_done', 'YES');
}

/** Bounce notices often arrive as separate messages; match them to contacts by address. */
function scanBounces_(db, days) {
  const seen = GmailApp.getUserLabelByName(LABEL + '/bounce-seen') || GmailApp.createLabel(LABEL + '/bounce-seen');
  const threads = GmailApp.search('from:(' + BOUNCE_SEARCH + ') newer_than:' + (days || 5) + 'd -label:' + LABEL + '-bounce-seen', 0, 30);
  const props = PropertiesService.getScriptProperties();
  let done = []; try { done = JSON.parse(props.getProperty('bounce_ids') || '[]'); } catch (e) {}
  threads.forEach(th => {
    th.getMessages().forEach(m => {
      if (done.indexOf(m.getId()) >= 0 || !isBounceMsg_(m.getFrom(), m.getSubject())) return;
      done.push(m.getId());
      const body = m.getPlainBody() || '', text = body.toLowerCase(), b = bounceInfo_(m.getSubject(), body);
      db.rows.filter(c => validEmail_(c.Email) && ['Sent', 'Followed up'].indexOf(c.EmailStatus) >= 0 && hasAddr_(text, c.Email))
        .forEach(c => {
          if (b.temp) log_(c, 'Email', 'Email delayed or held', bounceLine_(b) + ' — no change, address kept');
          else markBounced_(db, c, b, {});
        });
    });
    th.addLabel(seen);
  });
  props.setProperty('bounce_ids', JSON.stringify(done.slice(-300)));
}

/** A real bounce: never email this address again; back to the phone/WhatsApp list. */
function markBounced_(db, c, b, extra) {
  bumpBounce_();
  refresh_(db, c);   // fresh status: a WhatsApp or call may have happened since
  patchContact_(db, c, Object.assign({ EmailStatus: 'Bounced', Status: c.Status === 'Contacted' && c.LastChannel === 'Email' ? 'New' : c.Status }, extra));
  log_(c, 'Email', 'Email bounced', bounceLine_(b) + ' — moved back to phone/WhatsApp list');
}
function bounceLine_(b) { return b.reason + (b.code ? ' (' + b.code + ')' : ''); }

/* ------------------------------------------------------------------ */
/* Helpers: friends/family call shadchanim with a personal link.       */
/* Their app (folder helper/) only sees its own sheet; this app writes */
/* the List there and reads back Reservations + Results.               */
/* ------------------------------------------------------------------ */

const HELPER_URL = 'https://script.google.com/macros/s/AKfycbxjzT6OUMaH1CIajHS09t53rN7A-XYc0cX6fTv9KSZoMMOWy6pg1vhPuUpHuxTMV8Sh/exec';
const H_TABS = {
  Helpers: ['Name', 'Key', 'Active', 'Show', 'Lang', 'Added'],
  List: ['ID', 'Name', 'City', 'Languages', 'Hours', 'Phone1', 'Tel1', 'Mobile1', 'Phone2', 'Tel2', 'Mobile2', 'Specialty', 'Why', 'For', 'Source', 'Country'],
  Reservations: ['ContactID', 'Helper', 'At', 'State'],
  Results: ['When', 'Helper', 'ContactID', 'Name', 'Result', 'Next', 'Notes', 'Names', 'Phone', 'Tel', 'City'],
  Texts: ['Key', 'Value', 'Explanation'],
  Config: ['Key', 'Value']
};
/** Helper result → result in this app. */
const HELPER_ACTIONS = { spoke: 'spoke', noanswer: 'noreach', callback: 'callback', wrong: 'wrong', inactive: 'inactive', stop: 'stop' };
const HELPER_NEXT = { profile: 'wants Eliyahu\'s details', call: 'wants Eliyahu to call' };

function helperSS_() {
  if (HSS_MEMO_) return HSS_MEMO_;
  const id = PropertiesService.getScriptProperties().getProperty('HELPER_SS_ID');
  if (!id) return null;
  try { return (HSS_MEMO_ = SpreadsheetApp.openById(id)); } catch (e) { return null; }
}
const HELPER_PAGE = 'https://shiduchim.github.io/zugdeskcrm.helper/';   // static page (works with several Google accounts); key after #
function helperUrl_() { return settings_().HELPER_URL || HELPER_PAGE; }
function hTime_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

/** Pure: who helpers may call, best first. skip = IDs you are handling yourself today. */
function helperPool_(rows, s, isBlocked, skip, today) {
  return rows.filter(c => {
    if (!isShadchan_(c) || isBlocked(c) || skip.has(c.ID) || !phonesOf_(c).length) return false;
    if (/^(only me$|set aside)/i.test(String(c.Helpers || '').trim())) return false;   // "Set aside: <helper>" = a helper said not for us; owner decides
    const st = c.Status || 'New';
    if (st === 'New') return true;
    // a helper's "no answer / call back later" comes back to the helpers when it is due
    return st === 'Contacted' && /^Helper/.test(c.LastChannel || '') && c.NeedsReply !== 'YES' && (!c.NextDate || c.NextDate <= today);
  }).map(c => ({ c: c, sc: scoreContact(c, s) })).sort((a, b) => b.sc.score - a.sc.score).map(x => {
    const ph = phonesOf_(x.c);
    const p = i => ph[i] ? [ph[i].local, '+' + ph[i].intl, ph[i].mobile ? 'YES' : ''] : ['', '', ''];
    return [x.c.ID, x.c.Name, x.c.City, x.c.Languages, x.c.Hours].concat(p(0), p(1), [x.c.Specialty, x.sc.why.filter(w => w !== 'Speaks Russian').join(' · '), x.c.Helpers || '', srcGroup_(x.c.Source), x.c.Country || '']);
  });
}

/** Pure: source group shown to helpers (same as the Contacts screen bubbles; the insert sheet counts as Book). */
/** Pure: order for first emails — book contacts first (user's choice), then best leads. */
function emailOrder_(list, s) {
  return list.map(c => ({ c: c, b: srcGroup_(c.Source) === 'Book' ? 1 : 0, sc: scoreContact(c, s).score }))
    .sort((a, b) => b.b - a.b || b.sc - a.sc).map(x => x.c);
}

function srcGroup_(src) {
  const g = String(src || '').split(/\s[–—-]\s|[:(]/)[0].replace(/\s*(p\.?|page|עמ['׳]?)?\s*\d[\d\s,.-]*$/i, '').trim();
  if (/^(insert|book)\b|שדכנים חדשים|ספר/i.test(g)) return 'Book';
  return g || 'Other';
}

/** Pure: the note a helper's result leaves on the contact. */
function helperNote_(r) {
  return ['[' + r.helper + ']', r.notes, r.next ? '→ ' + (HELPER_NEXT[r.next] || r.next) : '', r.names ? 'Names given: ' + r.names : '']
    .filter(Boolean).join(' ').trim();
}

/** Contacts a helper is calling right now, or whose result is not yet in this app. Cached 2 minutes. */
function helperBusy_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('helper_busy');
  if (hit !== null) return new Set(hit ? hit.split(',') : []);
  const ids = [];
  const hs = helperSS_();
  if (hs) {
    const dayAgo = Utilities.formatDate(new Date(Date.now() - 864e5), TZ, 'yyyy-MM-dd HH:mm:ss');
    const held = {};   // same rule as the helper's holds_: newest Active per contact, a Release by the same helper ends it
    hs.getSheetByName('Reservations').getDataRange().getValues().slice(1).forEach(r => {
      const id = String(r[0]), who = str_(r[1]);
      if (String(r[3]) === 'Active' && str_(r[2]) >= dayAgo) held[id] = who;
      else if (held[id] === who) delete held[id];
    });
    Object.keys(held).forEach(id => ids.push(id));
    const done = parseInt(PropertiesService.getScriptProperties().getProperty('helper_synced') || '0', 10);
    hs.getSheetByName('Results').getDataRange().getValues().slice(1 + done).forEach(r => ids.push(String(r[2])));
  }
  cache.put('helper_busy', ids.join(','), 120);
  return new Set(ids);
}

function helperNames_() {
  const hs = helperSS_(); if (!hs) return [];
  return hs.getSheetByName('Helpers').getDataRange().getValues().slice(1).map(r => str_(r[0])).filter(Boolean);
}

/** Brings helpers' results into Contacts; then (if asked or anything changed) rewrites the helpers' List. */
function helperSync_(rebuildList, opt) {
  opt = opt || {};   // quick (from the app): no translating, no 15-minute refresh (the hourly job does those)
  const hs = helperSS_(); if (!hs) return null;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(opt.quick ? 5000 : 20000)) return null;
  let out = null, listRows = null;
  try {
    const props = PropertiesService.getScriptProperties();
    let done = parseInt(props.getProperty('helper_synced') || '0', 10);
    const res = hs.getSheetByName('Results').getDataRange().getValues().slice(1);
    const s = settings_(), db = loadContacts_();
    let applied = 0;
    for (let i = done; i < res.length; i++) {
      const r = { when: str_(res[i][0]), helper: str_(res[i][1]), id: str_(res[i][2]), result: str_(res[i][4]), next: str_(res[i][5]), notes: str_(res[i][6]), names: str_(res[i][7]) };
      const c = db.rows.find(x => x.ID === r.id), action = HELPER_ACTIONS[r.result];
      try {   // one bad row is logged and skipped, it never blocks the rows after it
      if (c && r.result === 'note' && (r.notes || r.names)) {   // only a note: add it, status unchanged
        patchContact_(db, c, { Notes: (c.Notes ? c.Notes + '\n' : '') + today_() + ': ' + helperNote_(r) });
        log_(c, 'Helper: ' + r.helper, 'Note', r.notes);
        if (r.names) saveSuggestions_(c, extractPeople(r.names, excludeFor_(c, s)), db);
      } else if (c && r.result === 'notfit') {   // a helper's "Not for us" is a suggestion: off the helpers' list, owner decides
        if (c.Status !== 'Closed') patchContact_(db, c, { Helpers: 'Set aside: ' + r.helper, Notes: (c.Notes ? c.Notes + '\n' : '') + today_() + ': [' + r.helper + '] Not for us: ' + (r.notes || '') });
        log_(c, 'Helper: ' + r.helper, 'Set aside', r.notes);
      } else if (c && action && c.Status === 'Closed') {   // closed meanwhile (e.g. wrong number): keep closed, keep the note
        patchContact_(db, c, { Notes: (c.Notes ? c.Notes + '\n' : '') + today_() + ': ' + helperNote_(r) });
        log_(c, 'Helper: ' + r.helper, 'Result after closing (kept closed)', r.result + (r.notes ? ': ' + r.notes : ''));
        if (r.names) saveSuggestions_(c, extractPeople(r.names, excludeFor_(c, s)), db);
      } else if (c && action) {
        applyResult_(s, db, c, action, 'Helper: ' + r.helper, helperNote_(r));
        if (action === 'spoke' && r.next) patchContact_(db, c, { NeedsReply: 'YES', NextDate: today_() });
        if (r.names) saveSuggestions_(c, extractPeople(r.names, excludeFor_(c, s)), db);
      }
      } catch (e) { log_(c || null, 'Helper: ' + r.helper, 'Helper result not applied', r.id + ' ' + r.result + ': ' + String(e).slice(0, 150)); }
      props.setProperty('helper_synced', String(i + 1));
      applied++;
    }
    if (applied) CacheService.getScriptCache().remove('helper_busy');
    const last = props.getProperty('helper_built') || '';
    const stale = !opt.quick && last < Utilities.formatDate(new Date(Date.now() - 15 * 60e3), TZ, 'yyyy-MM-dd HH:mm:ss');
    if (!opt.noRebuild && (rebuildList || applied || stale)) listRows = helperRebuild_(hs, s, db);
    out = { s: s, db: db };
  } finally { lock.releaseLock(); }
  // translating can take a minute: hourly only, and after the lock is free so app taps never wait for it
  if (!opt.quick && listRows) try { helperTranslate_(hs, listRows); } catch (e) { console.log('translate: ' + e); }
  return out;
}

/** Rebuilds the helpers' list right away from already-loaded data (no translating). */
function helperRebuildQuick_(s, db) {
  const hs = helperSS_(); if (!hs) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;   // the hourly job will do it
  try { helperRebuild_(hs, s, db); } finally { lock.releaseLock(); }
}

/** Rewrites the helpers' List (no translating here). Returns the rows written. */
function helperRebuild_(hs, s, db) {
  const dnc = dnc_();
  const plan = JSON.parse(PropertiesService.getScriptProperties().getProperty('plan_' + today_()) || '{"call":[],"wa":[]}');
  const skip = new Set(plan.call.concat(plan.wa));
  db.rows.forEach(c => { if ((c.LastContact || '').slice(0, 10) === today_() && !/^Helper/.test(c.LastChannel || '')) skip.add(c.ID); });
  const rows = helperPool_(db.rows, s, c => blocked_(c, dnc), skip, today_());
  const sh = hs.getSheetByName('List');
  const w = H_TABS.List.length;
  sh.getRange(1, 1, 1, w).setValues([H_TABS.List]);   // header can grow (new columns)
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(w, sh.getLastColumn())).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, w).setValues(rows);
  const at = hTime_();
  const np = normPhone_(String(s.MY_PHONE || '').trim()), ph = np ? np.local : String(s.MY_PHONE || '').trim();   // Israeli number (calls)
  const prof = (lang, label) => (s['PROFILE_' + lang] || '') + (s['PROFILE_' + lang] && ph ? '\n\n' + label + ph : '');
  const rs = hs.getSheetByName('Results'); rs.getRange(1, 1, 1, H_TABS.Results.length).setValues([H_TABS.Results]);   // header can grow
  const noCall = db.rows.filter(c => blocked_(c, dnc) || (c.Status || '') === 'Closed').map(c => c.ID).join(',');   // History hides Call again for these
  hSet_(hs, { NoCall: noCall, BuiltAt: at, PROFILE_HE: prof('HE', 'טלפון של אליהו: '), PROFILE_RU: prof('RU', 'Телефон Элияху: '), PROFILE_EN: prof('EN', "Eliyahu's phone: ") });
  PropertiesService.getScriptProperties().setProperty('helper_built', at);
  return rows;
}

/** Pure: the texts of List rows a helper may want translated (name, city, specialty, each why chip). */
function helperTexts_(rows) {
  const out = new Set();
  rows.forEach(r => { [r[1], r[2], r[11]].concat(String(r[12] || '').split(' · ')).forEach(x => { x = String(x || '').trim(); if (x) out.add(x); }); });
  return Array.from(out);
}

/** Machine translation to Russian + English, kept in the helpers' sheet tab "Tr" (each text translated once, max 150 per run). */
function helperTranslate_(hs, rows) {
  let sh = hs.getSheetByName('Tr');
  if (!sh) { sh = hs.insertSheet('Tr'); sh.getRange(1, 1, 1, 3).setValues([['Text', 'RU', 'EN']]); sh.setFrozenRows(1); sh.hideSheet(); }
  const have = new Set(sh.getDataRange().getValues().slice(1).map(r => String(r[0])));
  const todo = helperTexts_(rows).filter(x => !have.has(x)).slice(0, 150), add = [], t0 = Date.now();
  for (const x of todo) {
    if (Date.now() - t0 > 60e3) break;
    try { add.push([x, LanguageApp.translate(x, '', 'ru'), LanguageApp.translate(x, '', 'en')]); } catch (e) { break; }   // quota: try next run
  }
  if (add.length) { sh.getRange(sh.getLastRow() + 1, 1, add.length, 3).setNumberFormat('@').setValues(add); }
}

function hSet_(hs, map) {
  const sh = hs.getSheetByName('Config');
  const vals = sh.getDataRange().getValues();
  Object.keys(map).forEach(k => {
    const i = vals.findIndex(r => String(r[0]) === k);
    if (i > 0) sh.getRange(i + 1, 2).setValue(map[k]); else { sh.appendRow([k, map[k]]); vals.push([k, map[k]]); }
  });
}

/** You took care of someone yourself → hide them from helpers at once (if they were on the List). */
function helperHide_(id) {
  const plan = PropertiesService.getScriptProperties().getProperty('plan_' + today_()) || '';
  if (plan.indexOf('"' + id + '"') >= 0) return;   // today's people are never on the helpers' list
  const hs = helperSS_(); if (!hs) return;
  const sh = hs.getSheetByName('List');
  const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (let i = ids.length - 1; i >= 1; i--) if (String(ids[i][0]) === id) sh.deleteRow(i + 1);
}

const H_TEXTS = [
  ['SCRIPT_RU', 'Здравствуйте, меня зовут {helper}. Я звоню от имени Элияху Кахановича: ему 41 год, Хабад, живёт в Цфате, ищет шидух. Вы ещё занимаетесь шидухами? Как вам удобнее получить его данные?', 'What helpers say (Russian). {helper} = the helper\'s name.'],
  ['SCRIPT_HE', 'שלום, מדבר/ת {helper}. אני מתקשר/ת בשם אליהו כהנוביץ\' – בן 41, חב"ד, גר בצפת, מחפש שידוך. רציתי לשאול אם את/ה עדיין עוסק/ת בשידוכים, ואיך הכי נוח לשלוח לך את הפרטים שלו?', 'What helpers say (Hebrew).'],
  ['SCRIPT_EN', 'Hello, my name is {helper}. I\'m calling for Eliyahu Kahanovich: 41, Chabad, lives in Tzfat, looking for a shidduch. Are you still active as a shadchan? What is the best way to send you his details?', 'What helpers say (English).'],
  ['(any label)', '', 'To change any word on the helpers\' page, add a row with its key + _RU / _HE / _EN (e.g. res_spoke_RU). Ask Claude for the key.']
];

/** One-time: creates the helpers' sheet (its own file; the helper app can only see that file). */
function api_helpersSetup() {
  const props = PropertiesService.getScriptProperties();
  let hs = helperSS_();
  if (!hs) { hs = SpreadsheetApp.create('zugdeskcrm – Helpers'); props.setProperty('HELPER_SS_ID', hs.getId()); }
  Object.keys(H_TABS).forEach(n => {
    let sh = hs.getSheetByName(n);
    if (!sh) sh = hs.insertSheet(n);
    if (!sh.getRange(1, 1).getValue()) { sh.getRange(1, 1, 1, H_TABS[n].length).setValues([H_TABS[n]]); sh.setFrozenRows(1); }
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');
  });
  const first = hs.getSheetByName('Sheet1'); if (first && hs.getSheets().length > 1) hs.deleteSheet(first);
  const tx = hs.getSheetByName('Texts');
  const have = tx.getDataRange().getValues().map(r => String(r[0]));
  H_TEXTS.forEach(r => { if (have.indexOf(r[0]) < 0) tx.appendRow(r); });
  helperSync_(true);
  return api_helpers();
}

function api_helpers() {
  const hs = helperSS_();
  if (!hs) return { ready: false };
  const url = helperUrl_();
  const helpers = hs.getSheetByName('Helpers').getDataRange().getValues().slice(1).filter(r => r[0]).map((r, i) => ({
    row: i + 2, name: str_(r[0]), active: str_(r[2]) !== 'NO', show: str_(r[3]) || 'All', lang: str_(r[4]) || 'HE',
    link: url ? url + (/github\.io/.test(url) ? '#k=' : '?k=') + str_(r[1]) : ''
  }));
  const results = hs.getSheetByName('Results').getDataRange().getValues().slice(1).slice(-15).reverse()
    .map(r => ({ when: str_(r[0]).slice(0, 16), helper: str_(r[1]), id: str_(r[2]), name: str_(r[3]), result: str_(r[4]), notes: str_(r[6]) }));
  const busy = helperBusy_();
  return { ready: true, url: url, sheetUrl: hs.getUrl(), helpers: helpers, results: results, calling: busy.size,
    listSize: Math.max(0, hs.getSheetByName('List').getLastRow() - 1) };
}

/** Add a helper, or change one (matched by name). */
function api_saveHelper(h) {
  const hs = helperSS_(); if (!hs) throw new Error('Set up helpers first');
  const name = String(h.name || '').trim(); if (!name) throw new Error('Please type a name');
  const sh = hs.getSheetByName('Helpers');
  const vals = sh.getDataRange().getValues();
  const i = vals.findIndex((r, j) => j > 0 && String(r[0]).trim().toLowerCase() === name.toLowerCase());
  const show = ['All', 'Russian', 'English', 'Picked'].indexOf(h.show) >= 0 ? h.show : 'All';
  const lang = ['HE', 'RU', 'EN'].indexOf(h.lang) >= 0 ? h.lang : 'HE';
  const active = h.active === false ? 'NO' : 'YES';
  if (i > 0) sh.getRange(i + 1, 3, 1, 3).setValues([[active, show, lang]]);
  else sh.appendRow([name, Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8), active, show, lang, today_()]);
  return api_helpers();
}

/** New secret link for one helper (the old link stops working). */
function api_newHelperLink(name) {
  const hs = helperSS_(); const sh = hs.getSheetByName('Helpers');
  const vals = sh.getDataRange().getValues();
  const i = vals.findIndex((r, j) => j > 0 && String(r[0]) === name);
  if (i > 0) sh.getRange(i + 1, 2).setValue(Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8));
  return api_helpers();
}

/* for local testing with node */
if (typeof module !== 'undefined') module.exports = { emailStillDue_: emailStillDue_, oneEmailPerAddress_: oneEmailPerAddress_, hasAddr_: hasAddr_, mergeNotes_: mergeNotes_, replyKeepsClosed_: replyKeepsClosed_, resultDays_: resultDays_, mineList_: mineList_, settingsSections_: settingsSections_, settingsPatch_: settingsPatch_, toHtml_: toHtml_, emailCap_: emailCap_, mergePatch_: mergePatch_, isSeparate_: isSeparate_, helperPool_: helperPool_, helperNote_: helperNote_, helperTexts_: helperTexts_, srcGroup_: srcGroup_, emailOrder_: emailOrder_, sourceLine_: sourceLine_, HELPER_ACTIONS: HELPER_ACTIONS, scoreContact: scoreContact, normPhone_: normPhone_, extractPeople: extractPeople, isAutoReply_: isAutoReply_, sendBlock_: sendBlock_, restBlock_: restBlock_, scanDays_: scanDays_, yomTovDates_: yomTovDates_, yomTovNear_: yomTovNear_, emailChangePatch_: emailChangePatch_, pickTheirs_: pickTheirs_, addr_: addr_, isBounceFrom_: isBounceFrom_, isBounceMsg_: isBounceMsg_, bounceInfo_: bounceInfo_, oldEmails_: oldEmails_, ownText_: ownText_, planImport_: planImport_, csvRows_: csvRows_, parseCommand_: parseCommand_, nameMatches_: nameMatches_, fillFromReply_: fillFromReply_, threadHasReply_: threadHasReply_, nextProposalId_: nextProposalId_ };
