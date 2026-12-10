// Run: node tests/test.js   (checks the pure functions in Code.gs; nothing here touches Google)
const assert = require('assert');
const A = require('../Code.gs');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('normPhone_ Israeli mobile', () => assert.deepStrictEqual(A.normPhone_('+972 50-123-4567'), { local: '050-1234567', intl: '972501234567', mobile: true }));
t('normPhone_ Israeli landline', () => assert.strictEqual(A.normPhone_('04-6971234').mobile, false));
t('normPhone_ US number', () => assert.strictEqual(A.normPhone_('(718) 555-1234').intl, '17185551234'));
t('normPhone_ junk is null', () => assert.strictEqual(A.normPhone_('12345'), null));

const S = { MY_AGE: '41', MY_CITY: 'צפת', W_CHABAD: '5', W_RUSSIAN: '4', W_AGE_FIT: '4', W_AGE_MISMATCH: '8', W_MY_CITY: '3', W_REFERRED: '5' };
t('scoreContact: Chabad + Russian + Tzfat ranks high with chips', () => {
  const r = A.scoreContact({ Specialty: 'חב"ד, דוברי רוסית', Languages: 'ע,ר', City: 'צפת' }, S);
  assert.ok(r.score >= 12); assert.ok(r.why.includes('Chabad')); assert.ok(r.why.includes('In צפת'));
});
t('scoreContact: Litvish-only is asked last, but Litvish + Russian/Chabad is not demoted', () => {
  const lit = A.scoreContact({ Specialty: 'ליטאי', City: 'ירושלים' }, S).score;
  assert.ok(lit < A.scoreContact({ Specialty: '', City: 'ירושלים' }, S).score);
  assert.ok(lit < A.scoreContact({ Specialty: '', Phone1: '+14155550123', Country: 'USA' }, S).score);   // below someone outside Israel
  assert.ok(A.scoreContact({ Specialty: 'ליטאי וחב"ד' }, S).score > lit);
  assert.ok(A.scoreContact({ Specialty: 'ליטאי', Languages: 'ר' }, S).score > lit);
  assert.ok(A.scoreContact({ Specialty: 'ליטאי', CrossedOut: 'YES' }, S).score < lit);
});
t('scoreContact: age limit below 41 ranks lower', () => assert.ok(A.scoreContact({ Specialty: 'גילאי 20-30' }, S).score < A.scoreContact({ Specialty: '' }, S).score));
t('scoreContact: Russian speaker above Chabad (not Russian), even with Tzfat + age fit', () => {
  const ru = A.scoreContact({ Languages: 'ע,ר' }, S).score;
  const ch = A.scoreContact({ Specialty: 'חב"ד גילאי 35-50', City: 'צפת', Languages: 'ע' }, S).score;
  assert.ok(ru > ch);
});
t('scoreContact: Israel above outside Israel', () => {
  const il = A.scoreContact({ Phone1: '04-6971234' }, S).score;
  const us = A.scoreContact({ Phone1: '(718) 555-1234', Specialty: 'חב"ד', Languages: 'ר' }, S).score;
  const us2 = A.scoreContact({ Country: 'USA', Languages: 'ר' }, S).score;
  assert.ok(il > us); assert.ok(il > us2);
});
t('scoreContact: crossed out always last', () => assert.ok(A.scoreContact({ CrossedOut: 'YES', Languages: 'ר' }, S).score < A.scoreContact({ Country: 'USA' }, S).score));

t('extractPeople: name + phone, excludes sender phone', () => {
  const ex = { phones: new Set(['972521111111']), emails: new Set() };
  const p = A.extractPeople('תנסה את רחל כהן 050-7654321\nאני 052-1111111', ex);
  assert.strictEqual(p.length, 1); assert.strictEqual(p[0].phone, '050-7654321'); assert.ok(p[0].name.includes('רחל כהן'));
});
t('extractPeople: email on next line joins same person', () => {
  const p = A.extractPeople('Sarah Levi 054-2223333\nsarah@example.com', { phones: new Set(), emails: new Set() });
  assert.strictEqual(p.length, 1); assert.strictEqual(p[0].email, 'sarah@example.com');
});

t('ownText_ cuts quoted history and our own template lines', () => {
  const s = { EMAIL_BODY_HE: 'שלום, אני מחפש שדכנית טובה' };
  const out = A.ownText_('תודה, אחזור אליך\n\nשלום, אני מחפש שדכנית טובה\nOn Mon, 1 Jan 2026 someone wrote:\n> old', s);
  assert.strictEqual(out, 'תודה, אחזור אליך');
});

t('isAutoReply_: header or subject', () => {
  assert.ok(A.isAutoReply_('auto-replied', 'Re: hello'));
  assert.ok(A.isAutoReply_('', 'Out of Office: Re: שדכנות'));
  assert.ok(A.isAutoReply_('', 'מענה אוטומטי'));
  assert.ok(!A.isAutoReply_('no', 'Re: שלום'));
});
t('addr_ pulls the address out of a From line', () => assert.strictEqual(A.addr_('Rivka <Rivka@Example.com>'), 'rivka@example.com'));


t('planImport_: matches only by exact phone/email, respects do-not-contact, skips no-contact and repeats', () => {
  const ex = [{ ID: 'C0001', Name: 'רחל', Phone1: '050-1234567', Email: 'a@x.com' }];
  const dnc = { emails: new Set(['stop@x.com']), phones: new Set() };
  const p = A.planImport_([
    { name: 'Rachel K', phone: '+972 50 123 4567' },     // same phone → known
    { name: 'רחל', phone: '052-9999999' },               // same name, other phone → new (never merge by name)
    { name: 'B', email: 'A@X.com ' },                    // same email → known
    { name: 'Stop', email: 'stop@x.com' },               // blocked
    { name: 'NoContact', city: 'צפת' },                  // skipped
    { name: 'Dup', phone: '0529999999' },                // twice in this list
  ], ex, dnc);
  assert.strictEqual(p.known.length, 2); assert.strictEqual(p.add.length, 1); assert.strictEqual(p.add[0].Phone1, '052-9999999');
  assert.strictEqual(p.blocked.length, 1); assert.strictEqual(p.skipped.length, 2);
});
t('csvRows_ + planImport_: quoted commas, BOM, Lang kept only if HE/RU/EN', () => {
  const r = A.csvRows_('﻿name,email,lang,notes\r\n"Cohen, R",r@x.com,EN,"a ""b"""\nX,x@x.com,yi,\n');
  assert.strictEqual(r.length, 2); assert.strictEqual(r[0].name, 'Cohen, R'); assert.strictEqual(r[0].notes, 'a "b"');
  const p = A.planImport_(r, [], { emails: new Set(), phones: new Set() });
  assert.strictEqual(p.add[0].Lang, 'EN'); assert.strictEqual(p.add[1].Lang, '');
});

// ---------- helpers ----------
const H = require('../helper/Code.gs');
t('myOpen_: old calls stay in After call until a result (not a note) or give-back', () => {
  const res = [['C1','Mom','2026-11-30 20:00','Active'],['C2','Mom','2026-11-30 20:05','Active'],['C2','Mom','2026-11-30 20:06','Released'],['C3','Mom','2026-11-30 20:07','Active'],['C4','Ann','2026-11-30 20:07','Active']];
  const rs = [['2026-11-30 20:10','Mom','C3','x','spoke'],['2026-11-30 20:11','Mom','C1','x','note']];
  assert.deepStrictEqual([...H.myOpen_(res, rs, 'Mom')], ['C1']);
});
t('helperPool_: only shadchanim with a phone, not "Only me", not blocked, not handled today', () => {
  const rows = [
    { ID: 'C1', Name: 'A', Type: 'Shadchan', Status: 'New', Phone1: '050-1234567', Languages: 'ר' },
    { ID: 'C2', Name: 'B', Type: 'Shadchan', Status: 'New', Phone1: '050-1234568', Helpers: 'Only me' },
    { ID: 'C3', Name: 'C', Type: 'Other', Status: 'New', Phone1: '050-1234569' },
    { ID: 'C4', Name: 'D', Type: 'Shadchan', Status: 'New', Phone1: '' },
    { ID: 'C5', Name: 'E', Type: 'Shadchan', Status: 'New', Phone1: '050-1234570' },
    { ID: 'C6', Name: 'F', Type: 'Shadchan', Status: 'Talking', Phone1: '050-1234571' },
    { ID: 'C7', Name: 'G', Type: 'Shadchan', Status: 'Contacted', LastChannel: 'Helper: Mom', NextDate: '2026-11-10', Phone1: '02-6234567' },
    { ID: 'C8', Name: 'H', Type: 'Shadchan', Status: 'Contacted', LastChannel: 'Helper: Mom', NextDate: '2026-11-20', Phone1: '02-6234568' },
    { ID: 'C9', Name: 'I', Type: 'Shadchan', Status: 'New', Phone1: '050-1234572', Helpers: 'Mom' }
  ];
  const out = A.helperPool_(rows, S, c => c.ID === 'C5', new Set(['C6']), '2026-11-13');
  assert.deepStrictEqual(out.map(r => r[0]).sort(), ['C1', 'C7', 'C9']);
  const c1 = out.find(r => r[0] === 'C1');
  assert.strictEqual(c1[6], '+972501234567'); assert.strictEqual(c1[7], 'YES'); assert.strictEqual(out.find(r => r[0] === 'C9')[13], 'Mom'); assert.strictEqual(c1.length, 16);
});
t('helperTexts_: name, city, specialty and each why chip, once', () => {
  const r = ['C1', 'קיי אסתר', 'צפת', '', '', '', '', '', '', '', '', 'רוסים', 'Chabad · Tzfat', ''];
  assert.deepStrictEqual(A.helperTexts_([r, r]), ['קיי אסתר', 'צפת', 'רוסים', 'Chabad', 'Tzfat']);
});
t('emailOrder_: book contacts get the first emails, then best leads', () => {
  const o = A.emailOrder_([{ ID: 'w', Source: 'Web search', Languages: 'ר' }, { ID: 'b1', Source: 'Book p.12' }, { ID: 'b2', Source: 'Book p.40', Languages: 'ר' }], S).map(c => c.ID);
  assert.deepStrictEqual(o, ['b2', 'b1', 'w']);
});
t('srcGroup_: book pages and the insert sheet are Book', () => {
  assert.strictEqual(A.srcGroup_('Book p. 45'), 'Book'); assert.strictEqual(A.srcGroup_('Insert – שדכנים חדשים'), 'Book');
  assert.strictEqual(A.srcGroup_('Gmail'), 'Gmail'); assert.strictEqual(A.srcGroup_(''), 'Other');
});
t('helperNote_: name, notes, next step, names', () => {
  assert.strictEqual(A.helperNote_({ helper: 'Mom', notes: 'nice lady', next: 'call', names: 'Rivka 050-1112223' }),
    "[Mom] nice lady → wants Eliyahu to call Names given: Rivka 050-1112223");
  assert.strictEqual(A.HELPER_ACTIONS.noanswer, 'noreach');
});
t('canSee_: picked people only for them; Russian filter; Picked shows nothing else', () => {
  const mom = { name: 'Mom', show: 'Russian' }, dina = { name: 'Dina', show: 'All' }, pick = { name: 'Moshe', show: 'Picked' };
  assert.ok(H.canSee_(mom, { Languages: 'ע,ר' })); assert.ok(!H.canSee_(mom, { Languages: 'ע' }));
  assert.ok(H.canSee_(dina, { Languages: 'ע' })); assert.ok(!H.canSee_(dina, { For: 'Mom' }));
  assert.ok(H.canSee_(mom, { For: 'mom, Dina', Languages: 'ע' })); assert.ok(!H.canSee_(pick, {})); assert.ok(H.canSee_(pick, { For: 'Moshe' }));
});
t('holds_: active 24h, given back or done ends it, newer helper wins after release', () => {
  const now = Date.parse('2026-11-13T10:00:00Z');   // 12:00 in Jerusalem
  const r = [['C1', 'Mom', '2026-11-13 09:00:00', 'Active'], ['C2', 'Dina', '2026-11-11 09:00:00', 'Active'],
    ['C3', 'Mom', '2026-11-13 08:00:00', 'Active'], ['C3', 'Mom', '2026-11-13 08:30:00', 'Done'],
    ['C4', 'Mom', '2026-11-13 08:00:00', 'Active'], ['C4', 'Mom', '2026-11-13 08:10:00', 'Released'], ['C4', 'Dina', '2026-11-13 08:20:00', 'Active']];
  global.Utilities = { formatDate: (d, tz, f) => new Date(d.getTime() + 2 * 3600e3).toISOString().replace('T', ' ').slice(0, 19) };
  const h = H.holds_(r, now);
  assert.deepStrictEqual(Object.keys(h).sort(), ['C1', 'C4']); assert.strictEqual(h.C4.helper, 'Dina');
});

t('mergePatch_: appends notes once, fills only empty fields, never overwrites', () => {
  const c = { ID: 'C1', Notes: 'old note', Email: '', Phone1: '02-6234567', Phone2: '', Country: 'Israel', Lang: '' };
  const ph = [A.normPhone_('02-6234567'), A.normPhone_('050-7654321')];
  const p = A.mergePatch_(c, { notes: 'Gmail: spoke in 2020', country: 'USA', lang: 'en' }, ph, 'a@b.com');
  assert.strictEqual(p.Notes, 'old note\nGmail: spoke in 2020'); assert.strictEqual(p.Email, 'a@b.com');
  assert.strictEqual(p.Phone2, '050-7654321'); assert.strictEqual(p.Phone1, undefined);
  assert.strictEqual(p.Country, undefined); assert.strictEqual(p.Lang, 'EN');
  assert.deepStrictEqual(A.mergePatch_(Object.assign({}, c, { Notes: 'old note\nGmail: spoke in 2020', Email: 'x@y.com', Phone2: '050-7654321', Lang: 'HE' }),
    { notes: 'Gmail: spoke in 2020' }, ph, 'a@b.com'), {});
});
t('isSeparate_: organizations and Other stay out of Contacts', () => {
  assert.ok(A.isSeparate_({ Type: 'Organization' })); assert.ok(A.isSeparate_({ Type: 'Other' }));
  assert.ok(!A.isSeparate_({ Type: 'Shadchan' })); assert.ok(!A.isSeparate_({ Type: 'Connector' }));
});

t('import history: new rows keep status/dates; merge moves status forward only', () => {
  const ex = [{ ID: 'C1', Name: 'Old', Phone1: '050-1112223', Status: 'Talking', LastContact: '2026-01-01' },
              { ID: 'C2', Name: 'Book', Phone1: '050-1112224', Status: 'New', LastContact: '' }];
  const dnc = { emails: new Set(), phones: new Set() };
  const rows = [
    { name: 'A', phone: '050-1112223', status: 'Contacted', lastcontact: '2020-05-01', notes: 'n1' },
    { name: 'B', phone: '050-1112224', status: 'Contacted', lastcontact: '2021-02-03', lastchannel: 'Email', nextdate: '2026-11-14', notes: 'n2' },
    { name: 'C', email: 'c@x.com', status: 'Talking', needsreply: 'YES', lastcontact: '2026-08-01', sourceref: 'Gmail emails 2025–2026' },
    { name: 'D', email: 'd@x.com', status: 'Closed' }];
  const out = A.planImport_(rows, ex, dnc);
  assert.strictEqual(out.known.length, 2); assert.strictEqual(out.add.length, 2);
  assert.strictEqual(out.known[0].merge.Status, undefined); assert.strictEqual(out.known[0].merge.LastContact, undefined);   // Talking stays, older date ignored
  assert.deepStrictEqual([out.known[1].merge.Status, out.known[1].merge.LastContact, out.known[1].merge.NextDate], ['Contacted', '2021-02-03', '2026-11-14']);
  assert.deepStrictEqual([out.add[0].Status, out.add[0].NeedsReply, out.add[0].SourceRef], ['Talking', 'YES', 'Gmail emails 2025–2026']);
  assert.strictEqual(out.add[1].Status, undefined);   // 'Closed' is not accepted from a file → stays New
});

t('emailCap_: 10 → 20 → 30 → 40 by week, never above max; off = fixed', () => {
  assert.strictEqual(A.emailCap_(10, 40, true, '2026-11-15', '2026-11-15'), 10);
  assert.strictEqual(A.emailCap_(10, 40, true, '2026-11-15', '2026-11-21'), 10);
  assert.strictEqual(A.emailCap_(10, 40, true, '2026-11-15', '2026-11-22'), 20);
  assert.strictEqual(A.emailCap_(10, 40, true, '2026-11-15', '2026-12-06'), 40);
  assert.strictEqual(A.emailCap_(10, 40, true, '2026-11-15', '2027-03-01'), 40);
  assert.strictEqual(A.emailCap_(10, 40, false, '2026-11-15', '2027-03-01'), 10);
  assert.strictEqual(A.emailCap_(10, 40, true, '', '2027-03-01'), 10);
});

t('csvRows_ keeps multi-line quoted texts (profile settings file)', () => {
  const r = A.csvRows_('key,value\nPROFILE_EN,"*Eliyahu*\n41 • Kohen\n\n*Work:*"\nSENDER_NAME,Eliyahu\n');
  assert.strictEqual(r.length, 2); assert.strictEqual(r[0].value, '*Eliyahu*\n41 • Kohen\n\n*Work:*');
});

t('toHtml_: only your WhatsApp number opens WhatsApp; the Israeli number opens the dialer', () => {
  const h = A.toHtml_('call 052-796-3273 or WhatsApp 1-612-888-5778', 'EN', '16128885778');
  assert.ok(h.includes('href="tel:+972527963273"')); assert.ok(h.includes('href="https://wa.me/16128885778"'));
  assert.ok(A.toHtml_('052-7963273', 'HE').includes('wa.me/972527963273'));   // default unchanged
});
const SETROWS = [['Key', 'Value', 'Explanation'], ['— AUTOPILOT —', '', ''], ['AUTO_EMAIL', 'OFF', 'on/off'], ['EMAILS_PER_DAY', '10', 'Max per day'],
  ['— TODAY PLAN —', '', ''], ['WA_PER_DAY', '10', ''], ['EMAIL_BODY_HE', 'שלום', ''], ['MY_PHONE', '050-111-2233', '']];
t('settingsSections_: groups rows under their headers, with explanations', () => {
  const s = A.settingsSections_(SETROWS);
  assert.deepStrictEqual(s.map(x => x.title), ['Autopilot', 'Today plan']);
  assert.strictEqual(s[0].items[1].key, 'EMAILS_PER_DAY'); assert.strictEqual(s[0].items[1].help, 'Max per day');
  assert.strictEqual(s[1].items.length, 3);
});
t('settingsPatch_: changes only what differs; AUTO_EMAIL, headers and unknown keys are refused', () => {
  const p = A.settingsPatch_(SETROWS, { EMAILS_PER_DAY: '20', WA_PER_DAY: '10', AUTO_EMAIL: 'ON', '— X —': 'y', NOPE: '1', EMAIL_BODY_HE: 'a\r\nb' });
  assert.deepStrictEqual(p.writes.map(w => [w.key, w.row, w.old, w.value]), [['EMAILS_PER_DAY', 4, '10', '20'], ['EMAIL_BODY_HE', 7, 'שלום', 'a\nb']]);
  assert.deepStrictEqual(p.skipped.sort(), ['AUTO_EMAIL', 'NOPE', '— X —'].sort());
});
t('settingsPatch_: a new message text key is appended, an unknown plain key is not', () => {
  const p = A.settingsPatch_(SETROWS, { CONTACT_LINE_EN: 'Reply here', SOMETHING_ELSE: 'x' });
  assert.deepStrictEqual(p.appends.map(w => w.key), ['CONTACT_LINE_EN']); assert.deepStrictEqual(p.skipped, ['SOMETHING_ELSE']);
});
t('settingsPatch_: MY_PHONE keeps its leading zero as text', () => {
  const p = A.settingsPatch_(SETROWS, { MY_PHONE: '050-1234567' });
  assert.strictEqual(p.writes[0].value, '050-1234567');
});
t('customs_: her own What-next words, newest first, unique, max 4, not the fixed ones', () => {
  const r = (who, next) => ['2026-11-14 10:00:00', who, 'C1', 'N', 'spoke', next, '', ''];
  const res = [r('Mom', 'a'), r('Mom', 'profile'), r('Mom', 'b'), r('Ann', 'z'), r('Mom', 'c'), r('Mom', 'd'), r('Mom', 'e'), r('Mom', 'b'), r('Mom', '')];
  assert.deepStrictEqual(H.customs_(res, 'Mom'), ['b', 'e', 'd', 'c']);
});
t('helperNote_: a custom What-next text is shown as is', () => {
  assert.strictEqual(A.helperNote_({ helper: 'Mom', notes: 'hi', next: 'send photo', names: '' }), '[Mom] hi → send photo');
  assert.strictEqual(A.helperNote_({ helper: 'Mom', notes: '', next: 'call', names: '' }), "[Mom] → wants Eliyahu to call");
});
t('past_: her finished people, newest first, notes kept, no phone after stop/wrong/inactive or when closed', () => {
  const R = (when, who, id, res, notes, tel) => [when, who, id, 'Name ' + id, res, '', notes || '', '', tel ? '050' : '', tel || '', 'Tzfat'];
  const res = [
    R('2026-11-10 10:00:00', 'Mom', 'C1', 'spoke', 'nice', '+97250'),
    R('2026-11-11 10:00:00', 'Mom', 'C2', 'noanswer', '', '+97251'),
    R('2026-11-12 10:00:00', 'Ann', 'C2', 'stop', '', ''),
    R('2026-11-12 11:00:00', 'Mom', 'C3', 'note', 'only a note', '+97252'),
    R('2026-11-13 10:00:00', 'Mom', 'C4', 'spoke', '', '+97253'),
    R('2026-11-13 12:00:00', 'Mom', 'C1', 'note', 'later note', ''),
    R('2026-11-14 09:00:00', 'Mom', 'C5', 'spoke', '', '+97254')
  ];
  const out = H.past_(res, 'Mom', new Set(['C5']), new Set(['C4']), new Set(['C1']));
  assert.deepStrictEqual(out.map(p => p.id), ['C1', 'C4', 'C2']);   // C3 only a note, C5 held now
  const c1 = out[0];
  assert.deepStrictEqual(c1.notes.map(n => n.text), ['nice', 'later note']);
  assert.strictEqual(c1.tel, '+97250'); assert.strictEqual(c1.inList, true); assert.strictEqual(c1.result, 'spoke');
  assert.strictEqual(out[1].tel, '');   // closed in the main app
  assert.strictEqual(out[2].tel, '');   // someone got "stop"
});
t('helperPool_: "Set aside: <helper>" leaves every helper\'s list', () => {
  const rows = [
    { ID: 'C1', Name: 'A', Type: 'Shadchan', Status: 'New', Phone1: '050-1234567', Helpers: 'Set aside: Mom' },
    { ID: 'C2', Name: 'B', Type: 'Shadchan', Status: 'New', Phone1: '050-1234568' }
  ];
  assert.deepStrictEqual(A.helperPool_(rows, S, () => false, new Set(), '2026-11-14').map(r => r[0]), ['C2']);
});
t('parseCommand_: valid close / note / set', () => {
  assert.ok(A.parseCommand_({ id: 'c0012', name: 'רחל', action: 'Close' }).ok);
  assert.strictEqual(A.parseCommand_({ id: 'C0012', name: 'x', action: 'set', field: 'nextdate', value: '2026-12-01' }).cmd.field, 'NextDate');
  assert.ok(A.parseCommand_({ id: 'C0012', name: 'x', action: 'note', value: 'spoke Sunday' }).ok);
});
t('parseCommand_: suggestion needs the person name in field', () => {
  const r = A.parseCommand_({ id: 'C0012', name: 'רחל כהן', action: 'suggestion', field: 'Chana L.', value: 'Jerusalem, 38' });
  assert.ok(r.ok); assert.strictEqual(r.cmd.field, 'Chana L.'); assert.strictEqual(r.cmd.value, 'Jerusalem, 38');
  assert.ok(!A.parseCommand_({ id: 'C0012', name: 'x', action: 'suggestion', value: 'no name' }).ok);
});
t('nextProposalId_: P0001 first, then max+1', () => {
  assert.strictEqual(A.nextProposalId_([]), 'P0001');
  assert.strictEqual(A.nextProposalId_(['P0001', 'P0007', '']), 'P0008');
});
t('parseCommand_: refuses bad id, no name, unknown action, unsafe field, bad values', () => {
  assert.ok(!A.parseCommand_({ id: '12', name: 'x', action: 'close' }).ok);
  assert.ok(!A.parseCommand_({ id: 'C0012', name: '', action: 'close' }).ok);
  assert.ok(!A.parseCommand_({ id: 'C0012', name: 'x', action: 'wipe' }).ok);
  assert.ok(!A.parseCommand_({ id: 'C0012', name: 'x', action: 'set', field: 'ID', value: 'C0001' }).ok);
  assert.ok(!A.parseCommand_({ id: 'C0012', name: 'x', action: 'set', field: 'Status', value: 'Gone' }).ok);
  assert.ok(!A.parseCommand_({ id: 'C0012', name: 'x', action: 'set', field: 'NextDate', value: '1/12' }).ok);
  assert.ok(!A.parseCommand_({ id: 'C0012', name: 'x', action: 'note', value: '' }).ok);
  assert.ok(!A.parseCommand_({ id: 'C0012', name: 'x', action: 'set', field: 'Name', value: '' }).ok);
});
t('nameMatches_: same words any order, refuses other names', () => {
  assert.ok(!A.nameMatches_('Larisa', 'Larisa Ivanova'));   // one shared word is not enough for a 2-word name
  assert.ok(A.nameMatches_('Ivanova Larisa', 'Larisa Ivanova'));
  assert.ok(A.nameMatches_('"דורש"', '"דורש"'));
  assert.ok(A.nameMatches_('רחל יולפסאן', 'יולפסאן רחל'));
  assert.ok(!A.nameMatches_('Rivka', 'Larisa Ivanova'));
  assert.ok(!A.nameMatches_('', 'Larisa'));
});
t('resultDays_: hot shadchan gets a sooner check-in, others unchanged', () => {
  const spoke = { days: 21 }, s = { HOT_CHECKIN_DAYS: '10' };
  assert.strictEqual(A.resultDays_(spoke, { Hot: 'YES' }, s), 10);
  assert.strictEqual(A.resultDays_(spoke, {}, s), 21);
  assert.strictEqual(A.resultDays_({ days: 4 }, { Hot: 'YES' }, s), 4);
  assert.strictEqual(A.resultDays_({}, { Hot: 'YES' }, s), undefined);
});
t('mineList_: Talking + hot shadchanim, hot first, no closed/connectors', () => {
  const L = A.mineList_([
    { ID: 'a', Type: 'Shadchan', Status: 'Talking', LastContact: '2026-11-20' },
    { ID: 'b', Type: 'Shadchan', Status: 'Talking', LastContact: '2026-11-25' },
    { ID: 'c', Type: 'Shadchan', Status: 'Contacted', Hot: 'YES', LastContact: '2026-10-01' },
    { ID: 'd', Type: 'Shadchan', Status: 'Closed', Hot: 'YES' },
    { ID: 'e', Type: 'Connector', Status: 'Talking' },
    { ID: 'f', Type: 'Shadchan', Status: 'New' }]);
  assert.deepStrictEqual(L.map(c => c.ID), ['c', 'b', 'a']);
});

t('threadHasReply_: real reply counts; me, bounces and auto-replies do not', () => {
  const me = 'me@gmail.com';
  assert.strictEqual(A.threadHasReply_([{ from: 'Eli <me@gmail.com>', subject: 'Shidduch' }], me), false);
  assert.strictEqual(A.threadHasReply_([{ from: 'me@gmail.com', subject: 'x' }, { from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', subject: 'Delivery Status Notification (Failure)' }], me), false);
  assert.strictEqual(A.threadHasReply_([{ from: 'me@gmail.com', subject: 'x' }, { from: 'Rivka <r@x.com>', subject: 'Automatic reply: Shidduch' }], me), false);
  assert.strictEqual(A.threadHasReply_([{ from: 'me@gmail.com', subject: 'x' }, { from: 'Rivka <r@x.com>', subject: 'Re: Shidduch' }], me), true);
});
t('Yom Tov: dates match the Hebrew calendar; day before / of / after blocked', () => {
  const f = new Intl.DateTimeFormat('en-u-ca-hebrew', { timeZone: 'UTC', month: 'long', day: 'numeric' });
  const want = ['Nisan 15', 'Nisan 21', 'Sivan 6', 'Tishri 1', 'Tishri 2', 'Tishri 10', 'Tishri 15', 'Tishri 22'];
  const norm = x => x.split(' ').sort().join(' ');
  for (let y = 2000; y <= 2100; y++) A.yomTovDates_(y).forEach((d, i) => assert.strictEqual(norm(f.format(new Date(d.date + 'T12:00:00Z'))), norm(want[i]), y + ' ' + d.name));
  assert.strictEqual(A.yomTovDates_(2027)[0].date, '2027-04-22');        // Pesach 2027
  assert.ok(A.yomTovNear_('2027-04-21'));                               // day before
  assert.ok(A.yomTovNear_('2027-04-23'));                               // day after
  assert.strictEqual(A.yomTovNear_('2027-04-25'), '');                 // Chol HaMoed, not next to Yom Tov
  assert.ok(A.yomTovNear_('2027-01-01') === '');
  assert.ok(A.sendBlock_(3, 10, '2027-06-10', {}));                      // Erev Shavuot
  assert.ok(A.yomTovNear_('2026-12-31') === '' && A.yomTovNear_('2027-09-30') === '');
});
t('fillFromReply_: name from From, her own phone only, never overwrite', () => {
  const mine = ['972501112233', '12125550100'];
  const c = { Name: 'sara.levi@example.com', Phone1: '', Phone2: '', Country: '' };
  let p = A.fillFromReply_(c, '"Moshe and Sara Levi" <sara.levi@example.com>', 'Hi,\nCould you send me photos, please?', mine);
  assert.deepStrictEqual(p, { Name: 'Moshe and Sara Levi' });
  p = A.fillFromReply_(c, 'Sara Levi <m@x.com>', 'Thanks!\nSara Levi 054-123-4567', mine);
  assert.strictEqual(p.Phone1, '054-1234567'); assert.strictEqual(p.Country, 'Israel');
  p = A.fillFromReply_(c, 'Sara <m@x.com>', 'You can call me at 050-765-4321', mine);
  assert.strictEqual(p.Phone1, '050-7654321');
  p = A.fillFromReply_(c, 'Sara <m@x.com>', 'Try Rivka Cohen 052-111-2222, she is good', mine);
  assert.ok(!p.Phone1);                                                   // a referral, not her
  p = A.fillFromReply_(c, 'Sara <m@x.com>', '050-111-2233', mine);
  assert.ok(!p.Phone1);                                                   // our own number
  p = A.fillFromReply_({ Name: 'Sara Levi', Phone1: '054-1234567', Phone2: '', Country: 'Israel' }, 'Other Name <m@x.com>', '054-123-4567', mine);
  assert.deepStrictEqual(p, {});                                          // real name kept, known phone skipped
  p = A.fillFromReply_(c, 'sara.levi@example.com', '', mine);
  assert.deepStrictEqual(p, {});                                          // no display name
});
t('restBlock_ / scanDays_: whole app rests on Shabbat and Yom Tov, catches up after', () => {
  assert.ok(A.restBlock_(5, 12, '2027-01-01') && A.restBlock_(6, 22, '2027-01-02'));
  assert.ok(!A.restBlock_(5, 11, '2027-01-01') && !A.restBlock_(7, 9, '2027-01-03'));
  assert.ok(A.restBlock_(3, 10, '2027-06-10'));                          // Erev Shavuot
  assert.strictEqual(A.scanDays_(0, 1e12), 3);
  assert.strictEqual(A.scanDays_(1e12 - 3600e3, 1e12), 3);
  assert.strictEqual(A.scanDays_(1e12 - 5 * 864e5, 1e12), 6);
  assert.strictEqual(A.scanDays_(1e12 - 40 * 864e5, 1e12), 14);
});
console.log(n + ' checks passed');

// source line: book contacts only (referral wins)
{
  const s = { SOURCE_DIRECTORY_EN: 'BOOK. ', SOURCE_REFERRAL_EN: '{by} suggested. ' };
  const t = (c, want) => { const got = A.sourceLine_(c, s, 'EN'); if (got !== want) { console.error('sourceLine_ FAIL', c, got); process.exit(1); } };
  t({ Source: 'Book p.12' }, 'BOOK. ');
  t({ Source: 'Insert שדכנים חדשים' }, 'BOOK. ');
  t({ Source: 'Gmail' }, '');
  t({ Source: 'Web search' }, '');
  t({ Source: 'Book', ReferredBy: 'Rivka' }, 'Rivka suggested. ');
  console.log('sourceLine_ ok');
}

t('sendBlock_: Shabbat, Friday afternoon, SKIP_DATES', () => {
  const s = { SKIP_DATES: '2026-12-25, 2027-03-23' };
  assert.ok(A.sendBlock_(6, 10, '2026-11-28', s));          // Saturday
  assert.ok(A.sendBlock_(5, 13, '2026-11-27', s));          // Friday 13:00
  assert.strictEqual(A.sendBlock_(5, 10, '2026-11-27', s), ''); // Friday morning OK
  assert.strictEqual(A.sendBlock_(7, 10, '2026-11-29', s), ''); // Sunday OK
  assert.ok(A.sendBlock_(3, 10, '2026-12-25', s));          // skip date
});
t('pickTheirs_: skips bounces, auto-replies, drafts, own mail; prefers their address', () => {
  const me = 'me@gmail.com';
  const msgs = [
    { from: 'Me <me@gmail.com>' },
    { from: 'Rivka <rivka@x.com>' },
    { from: 'Other <other@y.com>' },
    { from: 'Mail Delivery <mailer-daemon@googlemail.com>' },
    { from: 'Rivka <rivka@x.com>', auto: true },
    { from: 'Me <me@gmail.com>', draft: true },
  ];
  assert.strictEqual(A.pickTheirs_(msgs, me, 'rivka@x.com'), 1);
  assert.strictEqual(A.pickTheirs_(msgs, me, 'new@z.com'), 2);   // falls back to another real person
  assert.strictEqual(A.pickTheirs_([{ from: 'me@gmail.com' }, { from: 'postmaster@x.com' }], me, 'a@b.c'), -1);
});
t('emailChangePatch_: new address resets status and keeps the old one in Notes', () => {
  const c = { Email: 'old@x.com', EmailStatus: 'Bounced', Notes: 'hi' };
  const p = A.emailChangePatch_(c, ' new@x.com ', '2026-11-25');
  assert.strictEqual(p.Email, 'new@x.com'); assert.strictEqual(p.EmailStatus, ''); assert.strictEqual(p.EmailSentAt, '');
  assert.ok(p.Notes.startsWith('hi\n2026-11-25: old email old@x.com (did not arrive)'));
  assert.deepStrictEqual(A.emailChangePatch_(c, 'OLD@x.com', 'd'), {});   // same address = no change
  assert.throws(() => A.emailChangePatch_(c, 'not an email', 'd'));
});
t('isBounceFrom_: mailer-daemon, postmaster, Exchange; not real people', () => {
  assert.ok(A.isBounceFrom_('Mail Delivery Subsystem <mailer-daemon@googlemail.com>'));
  assert.ok(A.isBounceFrom_('postmaster@outlook.com'));
  assert.ok(A.isBounceFrom_('Microsoft Outlook <MicrosoftExchange329e71ec88ae4615bbc36ab6ce41109e@shul.org>'));
  assert.ok(!A.isBounceFrom_('Rivka <rivka@x.com>'));
  assert.ok(!A.isBounceFrom_('Ask the postmaster <rivka@x.com>'));
});
t('bounceInfo_: hard vs temporary bounces', () => {
  const nf = A.bounceInfo_('Delivery Status Notification (Failure)', "Address not found\nYour message wasn't delivered to a@b.com because the address couldn't be found.\n550 5.1.1 The email account that you tried to reach does not exist.");
  assert.strictEqual(nf.temp, false); assert.strictEqual(nf.reason, 'Address not found'); assert.strictEqual(nf.code, '5.1.1');
  assert.strictEqual(A.bounceInfo_('Delivery Status Notification (Delay)', 'There was a temporary problem delivering your message').temp, true);
  const full = A.bounceInfo_('Delivery Status Notification (Failure)', 'The recipient\'s inbox is full. 452 4.2.2 The email account that you tried to reach is over quota.');
  assert.strictEqual(full.temp, false); assert.ok(/Mailbox full/.test(full.reason));
  assert.strictEqual(A.bounceInfo_('Undeliverable: hello', '550 5.7.1 Message rejected as spam').temp, true);
  assert.strictEqual(A.bounceInfo_('Delivery Status Notification (Failure)', 'DNS Error: Domain name not found').reason, 'Domain not found');
  // words in our quoted original email must not change the verdict
  assert.strictEqual(A.bounceInfo_('Failure', "address couldn't be found 550 5.1.1\n----- Original message -----\nplease check spam folder").temp, false);
});
t('isBounceMsg_: bounce subjects from other senders; real replies are not bounces', () => {
  assert.ok(A.isBounceMsg_('MAILER-DAEMON', 'x'));
  assert.ok(A.isBounceMsg_('bounce@mx.example.org', 'Undeliverable: שלום'));
  assert.ok(!A.isBounceMsg_('Rivka <rivka@x.com>', 'Re: שלום'));
});
t('emailChangePatch_: keeps Replied; Contacted by email goes back to New', () => {
  assert.strictEqual(A.emailChangePatch_({ Email: 'a@x.com', EmailStatus: 'Replied' }, 'b@x.com', 'd').EmailStatus, undefined);
  assert.strictEqual(A.emailChangePatch_({ Email: 'a@x.com', EmailStatus: 'Sent', Status: 'Contacted', LastChannel: 'Email' }, 'b@x.com', 'd').Status, 'New');
  assert.strictEqual(A.emailChangePatch_({ Email: 'a@x.com', EmailStatus: 'Sent', Status: 'Talking', LastChannel: 'Email' }, 'b@x.com', 'd').Status, undefined);
});
t('pickTheirs_ never answers an old address; oldEmails_ reads Notes', () => {
  const old = A.oldEmails_({ Notes: 'x\n2026-11-25: old email a@x.com (did not arrive)' });
  assert.deepStrictEqual(old, ['a@x.com']);
  assert.strictEqual(A.pickTheirs_([{ from: 'a@x.com' }], 'me@g.com', 'b@x.com', old), -1);
});
t('bounceInfo_: real Gmail notices (Nov 2026)', () => {
  const full = "** Recipient inbox full **\n\nYour message couldn't be delivered to x@gmail.com. Their inbox is full, or it's getting too much mail right now.\n\n452 4.2.2 The recipient's inbox is out of storage space.\nAction: failed\nStatus: 4.2.2";
  assert.deepStrictEqual([A.bounceInfo_('Delivery Status Notification (Failure)', full).temp, A.bounceInfo_('Delivery Status Notification (Failure)', full).code], [false, '4.2.2']);
  const delay = "** Delivery incomplete **\n\nThere was a temporary problem delivering your message to x@gmail.com. Gmail will retry for 46 more hours.\n452 4.2.2 The recipient's inbox is out of storage space.";
  assert.strictEqual(A.bounceInfo_('Delivery Status Notification (Delay)', delay).temp, true);
  const nf = "** Address not found **\n\nYour message wasn't delivered to x@gmail.com because the address couldn't be found, or is unable to receive mail.\n550 5.1.1 The email account that you tried to reach does not exist.\nStatus: 5.1.1";
  assert.strictEqual(A.bounceInfo_('Delivery Status Notification (Failure)', nf).reason, 'Address not found');
});

t('hasAddr_: whole address only', () => {
  assert.strictEqual(A.hasAddr_('550 5.1.1 <jordan@gmail.com> not found', 'dan@gmail.com'), false);
  assert.strictEqual(A.hasAddr_('550 5.1.1 <dan@gmail.com> not found', 'dan@gmail.com'), true);
  assert.strictEqual(A.hasAddr_('to dan@gmail.com.', 'dan@gmail.com'), true);
  assert.strictEqual(A.hasAddr_('dan@gmail.com.il', 'dan@gmail.com'), false);
  assert.strictEqual(A.hasAddr_('x.dan@gmail.com', 'dan@gmail.com'), false);
});
t('mergeNotes_: keeps lines added while the card was open', () => {
  assert.strictEqual(A.mergeNotes_('a', 'a', 'a\nb'), 'a\nb');
  assert.strictEqual(A.mergeNotes_('a\nhelper note', 'a', 'a\nmine'), 'a\nmine\nhelper note');
  assert.strictEqual(A.mergeNotes_('a\nhelper note', 'a', 'a fixed'), 'a fixed\nhelper note');
  assert.strictEqual(A.mergeNotes_('a\nx', 'a', 'a\nx'), 'a\nx');
});
t('emailStillDue_: skips people changed in the app', () => {
  assert.strictEqual(A.emailStillDue_({ Status: 'New', EmailStatus: '' }, false), true);
  assert.strictEqual(A.emailStillDue_({ Status: 'Talking', EmailStatus: '' }, false), false);
  assert.strictEqual(A.emailStillDue_({ Status: 'Contacted', EmailStatus: 'Sent', LastChannel: 'Email' }, true), true);
  assert.strictEqual(A.emailStillDue_({ Status: 'Contacted', EmailStatus: 'Sent', LastChannel: 'WhatsApp' }, true), false);
});
t('oneEmailPerAddress_: one email per inbox', () => {
  const L = [{ ID: 'a', Email: 'X@y.com' }, { ID: 'b', Email: 'x@y.com ' }, { ID: 'c', Email: 'z@y.com' }, { ID: 'd', Email: 'old@y.com' }];
  const rows = L.concat([{ ID: 'e', Email: 'old@y.com', EmailStatus: 'Sent' }]);
  assert.deepStrictEqual(A.oneEmailPerAddress_(L, rows).map(c => c.ID), ['a', 'c']);
});
t('replyKeepsClosed_: do-not-contact / not a fit stay closed; not reached reopens', () => {
  assert.strictEqual(A.replyKeepsClosed_({ Status: 'Closed', CloseReason: 'Do not contact' }, false), true);
  assert.strictEqual(A.replyKeepsClosed_({ Status: 'Closed', CloseReason: 'Not a fit' }, false), true);
  assert.strictEqual(A.replyKeepsClosed_({ Status: 'Closed', CloseReason: 'Not reached' }, false), false);
  assert.strictEqual(A.replyKeepsClosed_({ Status: 'Closed', CloseReason: 'Not reached' }, true), true);
  assert.strictEqual(A.replyKeepsClosed_({ Status: 'Talking' }, true), false);
});
t('mineList_: leaves out Do-not-contact', () => {
  const L = A.mineList_([{ ID: 'a', Type: 'Shadchan', Status: 'Talking' }, { ID: 'b', Type: 'Shadchan', Status: 'Talking' }], c => c.ID === 'b');
  assert.deepStrictEqual(L.map(c => c.ID), ['a']);
});
t('threadHasReply_: real reply counts; me, bounces and auto-replies do not', () => {
  const me = 'me@gmail.com';
  assert.strictEqual(A.threadHasReply_([{ from: 'Eli <me@gmail.com>', subject: 'Shidduch' }], me), false);
  assert.strictEqual(A.threadHasReply_([{ from: 'me@gmail.com', subject: 'x' }, { from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', subject: 'Delivery Status Notification (Failure)' }], me), false);
  assert.strictEqual(A.threadHasReply_([{ from: 'me@gmail.com', subject: 'x' }, { from: 'Rivka <r@x.com>', subject: 'Automatic reply: Shidduch' }], me), false);
  assert.strictEqual(A.threadHasReply_([{ from: 'me@gmail.com', subject: 'x' }, { from: 'Rivka <r@x.com>', subject: 'Re: Shidduch' }], me), true);
});
t('Yom Tov: dates match the Hebrew calendar; day before / of / after blocked', () => {
  const f = new Intl.DateTimeFormat('en-u-ca-hebrew', { timeZone: 'UTC', month: 'long', day: 'numeric' });
  const want = ['Nisan 15', 'Nisan 21', 'Sivan 6', 'Tishri 1', 'Tishri 2', 'Tishri 10', 'Tishri 15', 'Tishri 22'];
  const norm = x => x.split(' ').sort().join(' ');
  for (let y = 2000; y <= 2100; y++) A.yomTovDates_(y).forEach((d, i) => assert.strictEqual(norm(f.format(new Date(d.date + 'T12:00:00Z'))), norm(want[i]), y + ' ' + d.name));
  assert.strictEqual(A.yomTovDates_(2027)[0].date, '2027-04-22');        // Pesach 2027
  assert.ok(A.yomTovNear_('2027-04-21'));                               // day before
  assert.ok(A.yomTovNear_('2027-04-23'));                               // day after
  assert.strictEqual(A.yomTovNear_('2027-04-25'), '');                 // Chol HaMoed, not next to Yom Tov
  assert.ok(A.yomTovNear_('2027-01-01') === '');
  assert.ok(A.sendBlock_(3, 10, '2027-06-10', {}));                      // Erev Shavuot
  assert.ok(A.yomTovNear_('2026-12-31') === '' && A.yomTovNear_('2027-09-30') === '');
});
t('fillFromReply_: name from From, her own phone only, never overwrite', () => {
  const mine = ['972501112233', '12125550100'];
  const c = { Name: 'sara.levi@example.com', Phone1: '', Phone2: '', Country: '' };
  let p = A.fillFromReply_(c, '"Moshe and Sara Levi" <sara.levi@example.com>', 'Hi,\nCould you send me photos, please?', mine);
  assert.deepStrictEqual(p, { Name: 'Moshe and Sara Levi' });
  p = A.fillFromReply_(c, 'Sara Levi <m@x.com>', 'Thanks!\nSara Levi 054-123-4567', mine);
  assert.strictEqual(p.Phone1, '054-1234567'); assert.strictEqual(p.Country, 'Israel');
  p = A.fillFromReply_(c, 'Sara <m@x.com>', 'You can call me at 050-765-4321', mine);
  assert.strictEqual(p.Phone1, '050-7654321');
  p = A.fillFromReply_(c, 'Sara <m@x.com>', 'Try Rivka Cohen 052-111-2222, she is good', mine);
  assert.ok(!p.Phone1);                                                   // a referral, not her
  p = A.fillFromReply_(c, 'Sara <m@x.com>', '050-111-2233', mine);
  assert.ok(!p.Phone1);                                                   // our own number
  p = A.fillFromReply_({ Name: 'Sara Levi', Phone1: '054-1234567', Phone2: '', Country: 'Israel' }, 'Other Name <m@x.com>', '054-123-4567', mine);
  assert.deepStrictEqual(p, {});                                          // real name kept, known phone skipped
  p = A.fillFromReply_(c, 'sara.levi@example.com', '', mine);
  assert.deepStrictEqual(p, {});                                          // no display name
});
t('restBlock_ / scanDays_: whole app rests on Shabbat and Yom Tov, catches up after', () => {
  assert.ok(A.restBlock_(5, 12, '2027-01-01') && A.restBlock_(6, 22, '2027-01-02'));
  assert.ok(!A.restBlock_(5, 11, '2027-01-01') && !A.restBlock_(7, 9, '2027-01-03'));
  assert.ok(A.restBlock_(3, 10, '2027-06-10'));                          // Erev Shavuot
  assert.strictEqual(A.scanDays_(0, 1e12), 3);
  assert.strictEqual(A.scanDays_(1e12 - 3600e3, 1e12), 3);
  assert.strictEqual(A.scanDays_(1e12 - 5 * 864e5, 1e12), 6);
  assert.strictEqual(A.scanDays_(1e12 - 40 * 864e5, 1e12), 14);
});
console.log(n + ' checks passed');
