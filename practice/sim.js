/* Practice mode: the whole team backend runs inside this phone with made-up kids.
   Nothing here reaches the real team sheet, Drive or email. Built by tools/mkpractice.py. */
(function () {
  var PAPI = 'https://practice.f2c/api';
  var RAW = { get: Storage.prototype.getItem, set: Storage.prototype.setItem, del: Storage.prototype.removeItem };
  // keep practice keys apart from the real app's keys (same website)
  Storage.prototype.getItem = function (k) { return RAW.get.call(this, 'p:' + k); };
  Storage.prototype.setItem = function (k, v) { return RAW.set.call(this, 'p:' + k, v); };
  Storage.prototype.removeItem = function (k) { return RAW.del.call(this, 'p:' + k); };
  function rget(k) { return RAW.get.call(localStorage, k); }
  function rset(k, v) { try { RAW.set.call(localStorage, k, v); } catch (e) {} }

  /* ---- stand-ins for the Google services the backend uses ---- */
  function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
  Range.prototype.getValues = function () { var o = []; for (var i = 0; i < this.nr; i++) { var row = []; for (var j = 0; j < this.nc; j++) { var v = (this.sh.d[this.r - 1 + i] || [])[this.c - 1 + j]; row.push(v === undefined || v === null ? '' : v); } o.push(row); } return o; };
  Range.prototype.setValues = function (v) { for (var i = 0; i < this.nr; i++) { var ri = this.r - 1 + i; while (this.sh.d.length <= ri) this.sh.d.push([]); for (var j = 0; j < this.nc; j++) this.sh.d[ri][this.c - 1 + j] = v[i][j]; } return this; };
  Range.prototype.setValue = function (v) { return this.setValues([[v]]); };
  Range.prototype.clearContent = function () { var e = []; for (var i = 0; i < this.nr; i++) { e.push(new Array(this.nc).fill('')); } return this.setValues(e); };
  ['setFontWeight', 'setBackground', 'setFontColor', 'setNumberFormat'].forEach(function (f) { Range.prototype[f] = function () { return this; }; });
  function Sheet(n, d) { this.n = n; this.d = d || []; }
  Sheet.prototype.getLastRow = function () { var n = this.d.length; while (n && !(this.d[n - 1] || []).some(function (v) { return v !== '' && v != null; })) n--; return n; };
  Sheet.prototype.getRange = function (r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); };
  Sheet.prototype.getDataRange = function () { var n = Math.max(1, this.getLastRow()), w = 1; this.d.forEach(function (r) { if (r && r.length > w) w = r.length; }); return new Range(this, 1, 1, n, w); };
  Sheet.prototype.appendRow = function (row) { this.d.length = this.getLastRow(); this.d.push(row.slice()); };
  Sheet.prototype.deleteRow = function (r) { this.d.splice(r - 1, 1); };
  Sheet.prototype.getMaxColumns = function () { return 26; }; Sheet.prototype.getMaxRows = function () { return 1000; };
  Sheet.prototype.insertColumnsAfter = function () {}; Sheet.prototype.setFrozenRows = function () {};

  var DB = null; try { DB = JSON.parse(rget('f2cp-db') || 'null'); } catch (e) {}
  var fresh = !DB; if (!DB) DB = { sheets: {}, props: {} };
  var SS = { sheets: {}, getId: function () { return 'practice'; }, getSheetByName: function (n) { return this.sheets[n] || null; },
    insertSheet: function (n) { return this.sheets[n] = new Sheet(n); }, getSheets: function () { var s = this.sheets; return Object.keys(s).map(function (k) { return s[k]; }); },
    deleteSheet: function (s) { delete this.sheets[s.n]; } };
  Object.keys(DB.sheets).forEach(function (n) { SS.sheets[n] = new Sheet(n, DB.sheets[n]); });
  var props = DB.props, cache = {}, MAIL = [];
  function save() { var o = { sheets: {}, props: props }; Object.keys(SS.sheets).forEach(function (n) { o.sheets[n] = SS.sheets[n].d; }); rset('f2cp-db', JSON.stringify(o)); }
  function hash(s) {   // stands in for SHA-256: same text in, same long code out
    var out = ''; for (var k = 0; k < 4; k++) { var h1 = 0xdeadbeef ^ k, h2 = 0x41c6ce57 ^ k; for (var i = 0; i < s.length; i++) { var ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      out += (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36); } return out;
  }
  function uuid() { var h = ''; for (var i = 0; i < 32; i++) h += Math.floor(Math.random() * 16).toString(16); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32); }
  /* Shared test data: every change runs on each coach's phone with the same clock and the same random numbers, so all test phones hold the same data. */
  var RDate = Date, RRand = Math.random;
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function withDet(det, f) {
    var fix = det.now, rnd = mulberry(det.seed);
    function FD(a, b, c, d, e, g, h) { if (!(this instanceof FD)) return new RDate(fix).toString(); var n = arguments.length; return n === 0 ? new RDate(fix) : n === 1 ? new RDate(a) : new RDate(a, b, c === undefined ? 1 : c, d || 0, e || 0, g || 0, h || 0); }
    FD.now = function () { return fix; }; FD.UTC = RDate.UTC; FD.parse = RDate.parse; FD.prototype = RDate.prototype;
    window.Date = FD; Math.random = rnd;
    try { return f(); } finally { window.Date = RDate; Math.random = RRand; }
  }
  var folder = { getId: function () { return 'practice-folder'; }, createFolder: function () { return folder; }, createFile: function () { return { getId: function () { return 'practice-video'; } }; } };
  var G = {
    SpreadsheetApp: { getActiveSpreadsheet: function () { return SS; }, openById: function () { return SS; } },
    PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return props[k] == null ? null : props[k]; }, setProperty: function (k, v) { props[k] = v; }, deleteProperty: function (k) { delete props[k]; } }; } },
    CacheService: { getScriptCache: function () { return { get: function (k) { return cache[k] == null ? null : cache[k]; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; } }; } },
    MailApp: { sendEmail: function (o) { MAIL.push(o); }, getRemainingDailyQuota: function () { return 1500; } },
    UrlFetchApp: { fetch: function () { return { getContentText: function () { return '{"ok":false,"error":"F2C:signed_out:x"}'; } }; } },
    LockService: { getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; } },
    Session: { getEffectiveUser: function () { return { getEmail: function () { return 'nruffin@theruffingroup.com'; } }; }, getScriptTimeZone: function () { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago'; } },
    Utilities: { getUuid: uuid, DigestAlgorithm: { SHA_256: 'sha256' }, computeDigest: function (a, s) { return hash(s); }, base64EncodeWebSafe: function (b) { return String(b); },
      base64Decode: function () { return []; }, newBlob: function () { return {}; },
      formatDate: function (d, tz) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } },
    DriveApp: { createFolder: function () { return folder; }, getFolderById: function () { return folder; } },
    ScriptApp: { getProjectTriggers: function () { return []; }, deleteTrigger: function () {}, newTrigger: function () { var t = { timeBased: function () { return t; }, everyMinutes: function () { return t; }, everyHours: function () { return t; }, create: function () { return t; } }; return t; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: function (t) { return { t: t, setMimeType: function () { return this; } }; } },
    HtmlService: { createHtmlOutput: function () { return { setTitle: function () { return this; } }; } }
  };
  var B = (function (SpreadsheetApp, PropertiesService, CacheService, MailApp, UrlFetchApp, LockService, Session, Utilities, DriveApp, ScriptApp, ContentService, HtmlService) {
/**
 * Fit 2 Compete Track: Google Apps Script backend
 * A Ruffin Group sponsored training group. Coaches: Nicholas and Deidra Ruffin.
 *
 * Runs under nruffin@theruffingroup.com. Storage is the Sheet this script is bound to.
 * Screens: static page on GitHub Pages (setgrowtrain-stack/f2c-track), calling doPost with {fn, args}.
 * Sign-in: 6-digit code emailed to the address. Only people a coach adds can sign in.
 * Roles: coach, athlete, parent (parent sees only their own kids, view only).
 */

var APP_NAME = 'Fit 2 Compete Track Training';
var APP_URL = 'https://setgrowtrain-stack.github.io/f2c-track/';
var SESSION_DAYS = 365;
var CODE_MINUTES = 10;
var CONSENT_VERSION = '1';
var VERSION = '1.1.1';
var REPLY_TO = 'nruffin@theruffingroup.com';

var GROUPS = ['Sprints', 'Hurdles', 'Distance', 'Jumps', 'Throws', 'Multi'];

var TABS = {
  Users:      ['Email', 'Name', 'Role', 'Group', 'Parent of', 'Active', 'Added', 'Grad year', 'Also athlete', 'Events', 'Notes'],
  Sessions:   ['Token hash', 'Email', 'Created', 'Expires'],
  Consents:   ['Email', 'Typed name', 'Role', 'For athletes', 'When', 'Version'],
  Updates:    ['Id', 'When', 'Title', 'Body', 'By', 'Emailed', 'Active'],
  Seen:       ['Update Id', 'Email', 'When'],
  Workouts:   ['Id', 'Date', 'Group', 'Title', 'Items', 'Notes', 'By', 'Updated'],
  Results:    ['Key', 'Workout Id', 'Athlete', 'Item', 'Values', 'Done', 'Note', 'Logged by', 'When'],
  Warmups:    ['Order', 'Block', 'Name', 'Dose', 'Cues', 'Video', 'Active'],
  WarmupLog:  ['Date', 'Athlete', 'Where', 'Done', 'Total', 'Minutes', 'When'],
  Times:      ['Id', 'Date', 'Athlete', 'Event', 'Mark', 'Timing', 'Meet', 'By', 'When'],
  Attendance: ['Date', 'Athlete', 'Present', 'By', 'When'],
  Readiness:  ['Date', 'Athlete', 'Soreness', 'Sleep', 'Pain', 'Where', 'When'],
  Heats:      ['Id', 'Date', 'Event', 'Heat', 'Lane 1', 'Lane 2', 'Lane 3', 'Pulled up', 'Video', 'Status', 'Times', 'By', 'When'],
  Requests:   ['Id', 'Created', 'By', 'Date', 'Group', 'Minutes', 'Goal', 'Status', 'Answered', 'Workout Id', 'Note'],
  Log:        ['When', 'Email', 'Action', 'Detail']
};

/* Default doses: drills 20 m, swings 10 per side, until the coaches change them in the Warmups tab. */
var WARMUP_SEED = [
  ['Dynamic stretches', 'Knee hugs', '20 m', 'Pull one knee to your chest, rise up on the toes of the other foot, step, switch.'],
  ['Dynamic stretches', 'Sweeps', '20 m', 'Done the team way. Watch the team demo video.'],
  ['Dynamic stretches', 'Toy soldiers', '20 m', 'Straight leg kicks up toward the opposite hand. Tall chest, leg stays straight.'],
  ['Dynamic stretches', 'Walking hurdle stretch', '20 m', 'Lift the knee up and out to the side over an imaginary hurdle, then bring it through.'],
  ['Dynamic stretches', '3 way stretch', '10 per side', 'Done the team way. Watch the team demo video.'],
  ['Dynamic stretches', 'Trunk twists', '10 per side', 'Feet planted, hips still, rotate the upper body side to side.'],
  ['Dynamic stretches', 'Seated twist', '20 sec per side', 'Sit with legs straight out. Cross the left leg over the right and turn your body to the left. Switch sides.'],
  ['Dynamic stretches', 'Hip lifts', '10', 'Done the team way. Watch the team demo video.'],
  ['Dynamic stretches', 'Hip pull', '10 per side', 'Done the team way. Watch the team demo video.'],
  ['Dynamic stretches', 'Hurdle stretch', '20 sec per side', 'Seated, one leg straight and one bent behind or to the side. Reach toward the straight leg.'],
  ['Dynamic stretches', 'Forward/back/side hurdle stretch', '20 sec each way', 'From the hurdle position, reach forward, lean back, then reach to the side.'],
  ['Dynamic stretches', 'Arm swings', '10 each way', 'Big circles forward and back, then across the body.'],
  ['Dynamic stretches', 'Leg swings', '10 per side', 'Hold a fence or partner. Swing front to back, then side to side. Stay tall.'],
  ['Dynamic stretches', 'Hip sit', '20 sec per side', 'Done the team way. Watch the team demo video.'],
  ['Mechanics jog', '800 m jog', '800 m', 'Right after the dynamic stretches. An easy jog, not a race. Coaches watch form: tall posture, elbows bent about 90 degrees, hands relaxed swinging cheek to hip, knees driving forward, feet landing under the hips. Good form here carries into the drills and short runs.'],
  ['Foot and form drills', 'Toe walks', '20 m', 'Walk high on the balls of the feet. Heels never touch.'],
  ['Foot and form drills', 'Heel walks', '20 m', 'Walk on the heels, toes pulled up.'],
  ['Foot and form drills', 'Whole foot walk', '20 m', 'Roll heel to toe slowly through the whole foot.'],
  ['Foot and form drills', 'A stomps', '20 m', 'March with the knee up, toe up, and drive the foot down under the hip.'],
  ['Foot and form drills', 'A skips', '20 m', 'Skip with the knee to hip height, toe up, opposite arm drives. Land under the hip.'],
  ['Foot and form drills', 'B skips', '20 m', 'A skip, then extend the leg and paw it back down under the hip.'],
  ['Foot and form drills', 'C skips', '20 m', 'Done the team way. Watch the team demo video.'],
  ['Foot and form drills', 'High knees', '20 m', 'Quick feet, knees to hip height, tall posture, arms driving.'],
  ['Foot and form drills', 'Butt kicks', '20 m', 'Heels pull up under the glutes, quick ground contacts.'],
  ['Advanced drills', 'A switches', '20 m', 'From the A position, switch legs fast in place or moving. Stay tall.'],
  ['Advanced drills', 'Straight legs', '20 m', 'Legs stay straight, pull the ground back under you, quick contacts.'],
  ['Advanced drills', 'High skips', '20 m', 'Skip for height, drive the knee and the opposite arm up.'],
  ['Advanced drills', 'Cycles', '20 m', 'Done the team way. Watch the team demo video.'],
  ['Plyometrics', 'Pogos (forward and back)', '20 contacts each way', 'Stiff ankles, bounce off the balls of the feet. Grass or turf at home.'],
  ['Plyometrics', 'Bounds', '20 m', 'Long powerful strides, hang in the air, land under the hip. Grass or turf at home, fewer reps on non-practice days.']
];

/* Running events: lower mark is better. Field events: higher mark is better. */
var FIELD_EVENTS = ['Long jump', 'Triple jump', 'High jump', 'Pole vault', 'Shot put', 'Discus', 'Javelin'];

/* ---------------------------------------------------------------- web app */

function doGet() {
  return HtmlService.createHtmlOutput('<p style="font-family:Arial,sans-serif"><a href="' + APP_URL + '" target="_top">Open Fit 2 Compete Track Training</a></p>' +
    '<script>window.top.location.href=' + JSON.stringify(APP_URL) + ';</script>').setTitle(APP_NAME);
}

var API = {
  requestCode: requestCode, verifyCode: verifyCode, signOut: signOut, accessDecision: accessDecision,
  load: load, acceptConsent: acceptConsent,
  addPerson: addPerson, updatePerson: updatePerson,
  postUpdate: postUpdate, removeUpdate: removeUpdate, markSeen: markSeen,
  saveWorkout: saveWorkout, deleteWorkout: deleteWorkout, logResult: logResult,
  logWarmup: logWarmup, saveWarmups: saveWarmups,
  logTime: logTime, deleteTime: deleteTime,
  saveAttendance: saveAttendance, saveReadiness: saveReadiness, requestSession: requestSession, cancelRequest: cancelRequest, saveHeat: saveHeat,
  bridge: bridge, version: function () { return VERSION; }
};
var READS_ = /^(requestCode|verifyCode|load|version|bridge)$/;
var NOCACHE_ = false;

function doPost(e) {
  var out;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = API.hasOwnProperty(body.fn) ? API[body.fn] : null;
    if (!fn) throw err_('bad_request', 'Unknown request.');
    var lock = null, args = Array.isArray(body.args) ? body.args : [], write = !READS_.test(body.fn);
    if (write) { NOCACHE_ = true; if (body.fn !== 'accessDecision') { lock = LockService.getScriptLock(); lock.waitLock(20000); } }
    try { out = { ok: true, result: fn.apply(null, args) }; }
    finally { if (write) bumpGen_(); if (lock) lock.releaseLock(); }
    // saves send the fresh screen data back in the same trip, so the phone doesn't make a second call
    if (write && body.reload && args[0]) { try { NOCACHE_ = false; out.data = load(args[0]); } catch (x2) {} }
  } catch (x) {
    var m = String(x && x.message || x);
    out = { ok: false, error: /^F2C:/.test(m) ? m : 'F2C:server_error:' + m };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ setup */

/** Run once from the script editor. Safe to run again: it never deletes data. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  Object.keys(TABS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var head = TABS[name];
    if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#0b1f4d').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  });
  [['Workouts', 'Date'], ['WarmupLog', 'Date'], ['Times', 'Date'], ['Attendance', 'Date'], ['Readiness', 'Date']].forEach(function (x) {
    var sh = ss.getSheetByName(x[0]), col = TABS[x[0]].indexOf(x[1]) + 1;
    sh.getRange(2, col, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  });
  var d = ss.getSheetByName('Sheet1'); if (d && d.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(d);

  var users = ss.getSheetByName('Users');
  var owner = Session.getEffectiveUser().getEmail().toLowerCase();
  if (!findRow_(users, 1, owner)) users.appendRow([owner, 'Nicholas Ruffin', 'coach', '', '', true, new Date(), '']);

  var wu = ss.getSheetByName('Warmups');
  if (wu.getLastRow() < 2) {
    var rows = WARMUP_SEED.map(function (r, i) { return [i + 1, r[0], r[1], r[2], r[3], '', true]; });
    wu.getRange(2, 1, rows.length, 7).setValues(rows);
  }
  log_(owner, 'setup', 'v' + VERSION);
  return 'Setup done (v' + VERSION + ').';
}

/* ------------------------------------------------------------------ sign-in */

function requestCode(email) {
  email = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw err_('bad_email', 'That email address doesn\'t look right.');
  var cache = CacheService.getScriptCache();
  if (cache.get('wait:' + email)) throw err_('wait', 'A code was just sent. Use the newest code in your email, or ask again in 30 seconds.');
  cache.put('wait:' + email, '1', 30);
  var user = getUser_(email);
  if (!user) {   // like the main app: anyone can ask, a coach approves once by email
    log_(email, 'code_denied', 'not on roster');
    if (blocked_().indexOf(email) < 0) { try { notifyAccessRequest_(email); } catch (x) { log_(email, 'alert_failed', String(x)); } }
    return { sent: true, pending: true };
  }
  var code = String(Math.floor(100000 + Math.random() * 900000));
  cache.put('code:' + email, hash_(email + ':' + code), CODE_MINUTES * 60);
  cache.put('tries:' + email, '0', CODE_MINUTES * 60);
  var who = String(user.name || '').split(' ')[0] || 'there';
  MailApp.sendEmail({
    to: email, name: APP_NAME, replyTo: REPLY_TO,
    subject: 'Your ' + APP_NAME + ' sign-in code is ' + code,
    body: 'Hi ' + who + ',\n\nYour ' + APP_NAME + ' sign-in code is ' + code + '. It works for ' + CODE_MINUTES + ' minutes.\n\n' +
      'You asked for this code on the Fit 2 Compete Track Training app (' + APP_URL + '), the training app for the Fit 2 Compete track group run by Coach Nicholas and Coach Deidra Ruffin.\n\n' +
      'If you didn\'t ask for it, you can ignore this email.\n\nFit 2 Compete Track Training, sponsored by The Ruffin Group',
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><p>Hi ' + esc_(who) + ',</p><p>Your ' + APP_NAME + ' sign-in code is:</p>' +
      '<p style="font-size:28px;font-weight:bold;letter-spacing:4px">' + code + '</p>' +
      '<p>It works for ' + CODE_MINUTES + ' minutes. You asked for this code on the <a href="' + APP_URL + '">Fit 2 Compete Track Training app</a>, the training app for the Fit 2 Compete track group run by Coach Nicholas and Coach Deidra Ruffin.</p>' +
      '<p>If you didn\'t ask for it, you can ignore this email.</p><p style="color:#666">Fit 2 Compete Track Training, sponsored by The Ruffin Group</p></div>'
  });
  log_(email, 'code_sent', '');
  return { sent: true };
}

function verifyCode(email, code) {
  email = String(email || '').trim().toLowerCase();
  code = String(code || '').replace(/\D/g, '');
  var cache = CacheService.getScriptCache();
  var want = cache.get('code:' + email), tries = Number(cache.get('tries:' + email) || 0);
  if (!want) throw err_('expired', 'That code expired. Ask for a new one.');
  if (tries >= 5) { cache.remove('code:' + email); throw err_('locked', 'Too many tries. Ask for a new code.'); }
  if (hash_(email + ':' + code) !== want) { cache.put('tries:' + email, String(tries + 1), CODE_MINUTES * 60); throw err_('bad_code', 'That code didn\'t match. Check the email and try again.'); }
  cache.remove('code:' + email);
  if (!getUser_(email)) throw err_('denied', 'This email isn\'t on the team list.');
  var token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  var now = new Date();
  sheet_('Sessions').appendRow([hash_(token), email, now, new Date(now.getTime() + SESSION_DAYS * 864e5)]);
  log_(email, 'signed_in', '');
  return { token: token };
}

function signOut(token) {
  var sh = sheet_('Sessions'), h = hash_(token), r = findRow_(sh, 1, h);
  if (r) sh.deleteRow(r);
  CacheService.getScriptCache().remove('sess:' + h);
  return true;
}

function auth_(token) {
  if (!token) throw err_('signed_out', 'Please sign in.');
  var h = hash_(token), cache = CacheService.getScriptCache(), email = cache.get('sess:' + h);
  if (!email) {
    var sh = sheet_('Sessions'), r = findRow_(sh, 1, h);
    if (!r) throw err_('signed_out', 'Please sign in again.');
    var row = sh.getRange(r, 1, 1, 4).getValues()[0];
    if (new Date(row[3]).getTime() < Date.now()) { sh.deleteRow(r); throw err_('signed_out', 'Your sign-in expired. Please sign in again.'); }
    email = String(row[1]).toLowerCase();
    if (new Date(row[3]).getTime() - Date.now() < (SESSION_DAYS - 7) * 864e5) sh.getRange(r, 4).setValue(new Date(Date.now() + SESSION_DAYS * 864e5));
    cache.put('sess:' + h, email, 600);
  }
  var user = getUser_(email);
  if (!user) throw err_('signed_out', 'This email is no longer on the team list.');
  return user;
}

function coach_(token) { var u = auth_(token); if (u.role !== 'coach') throw err_('denied', 'Only coaches can do that.'); return u; }

/* ------------------------------------------------------------------ people */

function users_() {
  var v = vals_('Users'), out = [];
  for (var i = 1; i < v.length; i++) {
    var email = String(v[i][0]).trim().toLowerCase(); if (!email) continue;
    var role = String(v[i][2] || 'athlete').toLowerCase();
    out.push({
      email: email, name: String(v[i][1] || email), role: /^(coach|parent)$/.test(role) ? role : 'athlete',
      group: String(v[i][3] || ''), parentOf: String(v[i][4] || '').toLowerCase().split(/[,\s]+/).filter(String),
      active: !(v[i][5] === false || String(v[i][5]).toUpperCase() === 'FALSE'), grad: String(v[i][7] || ''), trains: v[i][8] === true || String(v[i][8]).toUpperCase() === 'TRUE', events: String(v[i][9] || ''), notes: String(v[i][10] || ''), pending: /@pending\.f2c$/.test(email), row: i + 1
    });
  }
  return out;
}

function getUser_(email) {
  var all = users_();
  for (var i = 0; i < all.length; i++) if (all[i].email === email && all[i].active) return all[i];
  return null;
}

/** Athlete emails this user may see. Coaches: everyone. Athletes: self. Parents: their kids. */
function visible_(u, all) {
  if (u.role === 'coach') return all.filter(function (x) { return x.role === 'athlete' || x.trains; }).map(function (x) { return x.email; });
  if (u.role === 'parent') return u.parentOf.slice();
  return [u.email];
}

function addPerson(token, p) {
  var me = coach_(token);
  p = p || {};
  var email = String(p.email || '').trim().toLowerCase();
  var role = /^(coach|parent)$/.test(p.role) ? p.role : 'athlete';
  if (!email && role === 'athlete') {   // name only for now; the real email gets added later in the app
    if (!String(p.name || '').trim()) throw err_('bad_name', 'Type their name.');
    email = String(p.name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') + '.' + Date.now().toString(36).slice(-4) + '@pending.f2c';
    p.invite = false;
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw err_('bad_email', 'That email address doesn\'t look right.');
  var sh = sheet_('Users'), r = findRow_(sh, 1, email);
  var row = [email, String(p.name || '').trim() || email, role, role === 'athlete' ? String(p.group || '') : '', role === 'parent' ? String(p.parentOf || '').toLowerCase() : '', true, new Date(), String(p.grad || ''), '', String(p.events || ''), String(p.notes || '')];
  if (r) {
    var old = sh.getRange(r, 1, 1, 11).getValues()[0];
    row[6] = old[6] || row[6];
    if (String(old[2]) === 'coach' && role !== 'coach') {   // a coach always stays a coach; adding them as a parent only links their kids
      role = 'coach'; row[2] = 'coach'; row[3] = old[3];
      var ck = String(old[4] || '').toLowerCase().split(/[,\s]+/).concat(String(p.parentOf || '').toLowerCase().split(/[,\s]+/)).filter(String);
      row[4] = ck.filter(function (k, i) { return ck.indexOf(k) === i; }).join(', ');
    }
    if (role === 'parent' && old[4]) {   // a parent added again for a second kid keeps the first
      var kids = String(old[4]).toLowerCase().split(/[,\s]+/).concat(row[4].split(/[,\s]+/)).filter(String);
      row[4] = kids.filter(function (k, i) { return kids.indexOf(k) === i; }).join(', ');
    }
    row[8] = old[8]; row[9] = row[9] || old[9]; row[10] = row[10] || old[10];
    sh.getRange(r, 1, 1, 11).setValues([row]);
  } else sh.appendRow(row);
  if (p.invite) {
    try {
      MailApp.sendEmail({ to: email, name: APP_NAME, subject: 'You\'re on the Fit 2 Compete Track Training app',
        htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px"><p>Hi ' + esc_(String(p.name || '').split(' ')[0] || 'there') + ',</p>' +
          '<p>' + esc_(me.name) + ' added you to the Fit 2 Compete Track Training app. You\'ll see workouts, warmups, your progress and team updates there.</p>' +
          '<p><a href="' + APP_URL + '">Open the app</a> and sign in with this email address. We\'ll email you a code.</p>' +
          '<p>On your phone, tap <b>Save to App</b> at the top so it opens like an app.</p>' +
          '<p>Sign-in codes come from nruffin@theruffingroup.com. If one lands in spam, mark it <b>Not spam</b> so the next ones arrive in your inbox.</p></div>' });
    } catch (x) { log_(me.email, 'invite_failed', String(x)); }
  }
  log_(me.email, 'add_person', email + ' ' + role);
  return true;
}

function updatePerson(token, email, f) {
  var me = coach_(token);
  email = String(email || '').toLowerCase();
  var sh = sheet_('Users'), r = findRow_(sh, 1, email);
  if (!r) throw err_('not_found', 'That person isn\'t on the list.');
  f = f || {};
  if (f.name !== undefined) sh.getRange(r, 2).setValue(String(f.name));
  if (f.group !== undefined) sh.getRange(r, 4).setValue(String(f.group));
  if (f.parentOf !== undefined) sh.getRange(r, 5).setValue(String(f.parentOf).toLowerCase());
  if (f.active !== undefined) sh.getRange(r, 6).setValue(!!f.active);
  if (f.grad !== undefined) sh.getRange(r, 8).setValue(String(f.grad));
  if (f.events !== undefined) sh.getRange(r, 10).setValue(String(f.events));
  if (f.notes !== undefined) sh.getRange(r, 11).setValue(String(f.notes));
  if (f.email !== undefined && String(f.email).trim().toLowerCase() !== email) changeEmail_(email, String(f.email).trim().toLowerCase(), r);
  log_(me.email, 'update_person', email + ' ' + JSON.stringify(f));
  return true;
}


/* ------------------------------------------------------- access requests */
/* Same as the main Fit 2 Compete app: an email that isn't on the list can ask; every coach gets an email
   with Approve buttons (athlete, parent or coach) and Deny. Approving adds them and emails them to sign in. */

function coaches_() { return users_().filter(function (c) { return c.active && c.role === 'coach'; }).map(function (c) { return c.email; }); }
function blocked_() { return String(prop_('BLOCKED') || '').split(',').filter(String); }
function sig_(act, email) { return hash_('access|' + act + '|' + email).slice(0, 24); }

function notifyAccessRequest_(email) {
  var cache = CacheService.getScriptCache();
  if (cache.get('asked:' + email)) return;
  cache.put('asked:' + email, '1', 21600);
  var link = function (act) { return APP_URL + '?access=' + act + '&e=' + encodeURIComponent(email) + '&s=' + sig_(act, email); };
  var btn = function (href, label, bg) { return '<a href="' + href + '" style="display:inline-block;padding:11px 18px;margin:5px 6px 5px 0;border-radius:10px;background:' + bg + ';color:#fff;font-weight:bold;text-decoration:none">' + label + '</a>'; };
  var when = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMM d, h:mm a');
  coaches_().forEach(function (a) {
    MailApp.sendEmail({ to: a, name: APP_NAME, subject: APP_NAME + ': ' + email + ' wants to sign in',
      body: email + ' asked to sign in to ' + APP_NAME + ' (' + when + '). Open this email in Gmail to use the Approve buttons, or add them in the app under Team.',
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;color:#0f172a"><p><b>' + esc_(email) + '</b> asked to sign in to ' + APP_NAME + ' (' + when + '). They aren\'t on the team list yet, so no code was sent.</p>' +
        '<p>' + btn(link('athlete'), 'Approve as athlete', '#15803d') + btn(link('parent'), 'Approve as parent', '#0e7490') + btn(link('coach'), 'Approve as coach', '#1d4ed8') + btn(link('deny'), 'Deny', '#b91c1c') + '</p>' +
        '<p style="color:#475569;font-size:13px">Approving adds them and emails them to sign in. You can set their event group or link a parent to their kid in the app under Team. Deny keeps them out and stops alerts about this email.</p></div>' });
  });
  log_(email, 'access_alert_sent', coaches_().join(', '));
}

function accessDecision(act, email, s) {
  email = String(email || '').trim().toLowerCase();
  if (['athlete', 'parent', 'coach', 'deny'].indexOf(act) < 0 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw err_('bad_request', 'That link is incomplete.');
  if (String(s || '') !== sig_(act, email)) throw err_('denied', 'This link isn\'t valid. Use the buttons in the newest alert email.');
  var props = PropertiesService.getScriptProperties();
  if (act === 'deny') {
    var b = blocked_(); if (b.indexOf(email) < 0) { b.push(email); props.setProperty('BLOCKED', b.join(',')); }
    log_(email, 'access_denied', 'by coach link');
    return { done: 'denied', email: email };
  }
  props.setProperty('BLOCKED', blocked_().filter(function (x) { return x !== email; }).join(','));
  var sh = sheet_('Users'), r = findRow_(sh, 1, email);
  if (r) { if (String(sh.getRange(r, 3).getValue()) !== 'coach') sh.getRange(r, 3).setValue(act); sh.getRange(r, 6).setValue(true); }
  else sh.appendRow([email, email.split('@')[0], act, '', '', true, new Date(), '']);
  MailApp.sendEmail({ to: email, name: APP_NAME, replyTo: REPLY_TO, subject: 'You\'re approved for ' + APP_NAME,
    body: 'You\'re all set. Go to ' + APP_URL + ', enter this email address and tap Email me a code. Check spam if you don\'t see it.',
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;color:#0f172a"><p>You\'re all set. Go to <a href="' + APP_URL + '">' + APP_URL + '</a>, enter this email address and tap <b>Email me a code</b>. The code arrives within a minute; check spam if you don\'t see it.</p><p>Tap <b>Save to App</b> at the top so it opens like an app.</p></div>' });
  log_(email, 'access_approved', act + ' by coach link; user emailed');
  return { done: 'approved', role: act, email: email };
}


/** Moves everything recorded under one email to another (used when a name-only athlete gets their real email). */
function changeEmail_(from, to, userRow) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) throw err_('bad_email', 'That email address doesn\'t look right.');
  if (findRow_(sheet_('Users'), 1, to)) throw err_('taken', to + ' is already on the team list.');
  sheet_('Users').getRange(userRow, 1).setValue(to);
  [['Times', 3], ['Attendance', 2], ['Readiness', 2], ['WarmupLog', 2], ['Results', 3], ['Heats', 5], ['Heats', 6], ['Heats', 7], ['Consents', 1], ['Seen', 2]].forEach(function (x) {
    var sh = sheet_(x[0]), n = sh.getLastRow(); if (n < 2) return;
    var rg = sh.getRange(2, x[1], n - 1, 1), v = rg.getValues(), hit = false;
    v.forEach(function (row) { if (String(row[0]).toLowerCase() === from) { row[0] = to; hit = true; } });
    if (hit) rg.setValues(v);
  });
  var res = sheet_('Results'), rn = res.getLastRow();
  if (rn > 1) { var kr = res.getRange(2, 1, rn - 1, 1), kv = kr.getValues(); kv.forEach(function (row) { row[0] = String(row[0]).split('|' + from + '|').join('|' + to + '|'); }); kr.setValues(kv); }
  var us = sheet_('Users'), un = us.getLastRow();
  if (un > 1) { var pr = us.getRange(2, 5, un - 1, 1), pv = pr.getValues(); pv.forEach(function (row) { row[0] = String(row[0]).split(from).join(to); }); pr.setValues(pv); }
  log_(to, 'email_changed', from + ' -> ' + to);
}

/* -------------------------------------------------------------- consent */

function consentsByEmail_() {
  var v = vals_('Consents'), out = {};
  for (var i = 1; i < v.length; i++) if (String(v[i][5]) === CONSENT_VERSION) out[String(v[i][0]).toLowerCase()] = { name: String(v[i][1]), when: v[i][4] };
  return out;
}

function acceptConsent(token, typedName) {
  var u = auth_(token);
  typedName = String(typedName || '').trim();
  if (typedName.length < 3) throw err_('bad_name', 'Type your full name to agree.');
  sheet_('Consents').appendRow([u.email, typedName, u.role, u.role === 'parent' ? u.parentOf.join(', ') : '', new Date(), CONSENT_VERSION]);
  log_(u.email, 'consent', typedName);
  return true;
}

/* ------------------------------------------------------------- one load */

function rows_(name) { var v = vals_(name).slice(); v.shift(); return v; }

/* ---------------------------------------------------------------- speed
   Every tab read goes through a short-lived cache. Any save bumps the generation number, so the next read is fresh.
   Edits made straight in the Sheet (by Claude or by hand) show up within 2 minutes. Saves always read the Sheet itself. */
var GEN_ = null, MEMO_ = {};
function gen_() { if (GEN_ === null) GEN_ = CacheService.getScriptCache().get('gen') || '0'; return GEN_; }
function bumpGen_() { GEN_ = String(Date.now()); MEMO_ = {}; try { CacheService.getScriptCache().put('gen', GEN_, 21600); } catch (e) {} }
function vals_(name) {
  if (NOCACHE_) return sheet_(name).getDataRange().getValues();
  if (MEMO_[name]) return MEMO_[name];
  var c = CacheService.getScriptCache(), k = 't:' + gen_() + ':' + name, s = c.get(k), v;
  if (s) { try { v = JSON.parse(s, function (kk, x) { return x && typeof x === 'object' && x.$d !== undefined ? new Date(x.$d) : x; }); } catch (e) { v = null; } }
  if (!v) {
    v = sheet_(name).getDataRange().getValues();
    try { var str = JSON.stringify(v, function (kk, x) { var o = this[kk]; return o instanceof Date ? { $d: o.getTime() } : x; }); if (str.length < 98000) c.put(k, str, 120); } catch (e) {}
  }
  return (MEMO_[name] = v);
}
/** Runs every 10 minutes (installWarm) so the first open of the day isn't a cold start. */
function warm() { ['Users', 'Consents', 'Workouts', 'Updates', 'Seen', 'Warmups', 'Times', 'Attendance', 'Readiness', 'Requests', 'WarmupLog', 'Results'].forEach(function (n) { try { vals_(n); } catch (e) {} }); }
function installWarm() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'warm') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('warm').timeBased().everyMinutes(10).create();
  UrlFetchApp.fetch(MAIN_API, { method: 'post', contentType: 'text/plain', payload: JSON.stringify({ fn: 'version', args: [] }), muteHttpExceptions: true });
  return 'ok';
}

/* --------------------------------------------------------- main app link
   Someone signed in to the standard Fit 2 Compete app (same phone, same web address) gets signed in here without a code,
   as long as their email (or a linked email) is on this team. The main app also uses this to show their track row. */
var MAIN_API = 'https://script.google.com/macros/s/AKfycbzE_G6pPiveBSk9HWIGFDXRP6Zp5IbcFPvHvIBAzidx6kjnKICLmrbkX1ZwfQrSlOPN/exec';
var LINKED_EMAILS = { 'setgrowtrain@gmail.com': 'nruffin@theruffingroup.com' };   // main app email -> track email
function bridge(mainToken, trackToken) {
  mainToken = String(mainToken || ''); if (mainToken.length < 20) throw err_('signed_out', 'Not signed in to Fit 2 Compete.');
  var c = CacheService.getScriptCache(), hk = 'br:' + hash_(mainToken), email = c.get(hk);
  if (!email) {
    var r = UrlFetchApp.fetch(MAIN_API, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ fn: 'whoami', args: [mainToken] }), muteHttpExceptions: true });
    var j = parseJ_(r.getContentText()) || {};
    if (!j.ok || !j.result || !j.result.email) throw err_('signed_out', 'Not signed in to Fit 2 Compete.');
    email = String(j.result.email).toLowerCase(); c.put(hk, email, 1800);
  }
  email = LINKED_EMAILS[email] || email;
  var u = getUser_(email);
  if (!u) return { linked: false };
  var token = null;
  if (trackToken) { try { if (auth_(trackToken).email === email) token = trackToken; } catch (e) {} }
  if (!token) {
    token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
    var now = new Date(); sheet_('Sessions').appendRow([hash_(token), email, now, new Date(now.getTime() + SESSION_DAYS * 864e5)]);
    log_(email, 'signed_in', 'from Fit 2 Compete');
  }
  // a small summary for the main app's Track Training row
  var t = day_(new Date()), grp = String(u.group || '').split(/\s*,\s*/), athlete = u.role === 'athlete' || u.trains;
  var wk = rows_('Workouts').filter(function (r) { return day_(r[1]) === t && (u.role === 'coach' || r[2] === 'All' || grp.indexOf(String(r[2])) >= 0); }).map(function (r) { return String(r[3]); });
  var best = {};
  if (athlete) rows_('Times').forEach(function (r) {
    if (String(r[2]).toLowerCase() !== email) return; var ev = String(r[3]), m = String(r[4]), sec = secs_(m); if (!sec || String(r[5]) === 'measured') return;
    if (!best[ev] || sec < best[ev].s) best[ev] = { s: sec, mark: m, date: day_(r[1]), timing: String(r[5] || '') };
  });
  var since = day_(new Date(Date.now() - 30 * 864e5)), here = 0;
  if (athlete) rows_('Attendance').forEach(function (r) { if (String(r[1]).toLowerCase() === email && day_(r[0]) >= since && (r[2] === true || String(r[2]).toUpperCase() === 'TRUE')) here++; });
  return { linked: true, token: token, email: email, name: u.name, role: u.role, athlete: athlete, today: wk, best: best, here30: here };
}
function secs_(m) { var x = String(m).trim().match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/); return x ? (Number(x[1] || 0) * 60 + Number(x[2])) : 0; }
function day_(d) { return d instanceof Date ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(d || ''); }
function iso_(d) { return d instanceof Date ? d.toISOString() : String(d || ''); }

function load(token) {
  var u = auth_(token), all = users_(), vis = visible_(u, all), isCoach = u.role === 'coach';
  var inVis = function (e) { return vis.indexOf(String(e).toLowerCase()) >= 0; };
  var consents = consentsByEmail_();
  var since = day_(new Date(Date.now() - 120 * 864e5));

  var people = all.filter(function (x) { return x.active && (isCoach || inVis(x.email) || x.email === u.email || x.role === 'coach'); })
    .map(function (x) {
      var o = { email: x.email, name: x.name, role: x.role, group: x.group, grad: x.grad, trains: x.trains, events: x.events, notes: x.notes, pending: x.pending };
      if (isCoach) {
        o.parentOf = x.parentOf;
        o.consent = !!consents[x.email];
        if (x.role === 'athlete') o.parentConsent = all.some(function (p) { return p.role !== 'athlete' && p.parentOf.indexOf(x.email) >= 0 && consents[p.email]; });
      }
      return o;
    });
  if (isCoach) people = people.concat(all.filter(function (x) { return !x.active; }).map(function (x) { return { email: x.email, name: x.name, role: x.role, group: x.group, inactive: true }; }));

  var groupsSeen = {};
  vis.forEach(function (e) { var p = all.filter(function (x) { return x.email === e; })[0]; if (p) String(p.group).split(/\s*,\s*/).forEach(function (g) { if (g) groupsSeen[g] = 1; }); });
  var wouts = rows_('Workouts').filter(function (r) {
    var d = day_(r[1]); if (d < since) return false;
    return isCoach || r[2] === 'All' || groupsSeen[r[2]];
  }).map(function (r) { return { id: String(r[0]), date: day_(r[1]), group: String(r[2]), title: String(r[3]), items: parseJ_(r[4]) || [], notes: String(r[5] || ''), by: String(r[6] || '') }; });
  var wids = {}; wouts.forEach(function (w) { wids[w.id] = 1; });

  var results = rows_('Results').filter(function (r) { return wids[r[1]] && inVis(r[2]); })
    .map(function (r) { return { workoutId: String(r[1]), athlete: String(r[2]), item: Number(r[3]), values: String(r[4] || ''), done: r[5] === true || String(r[5]).toUpperCase() === 'TRUE', note: String(r[6] || '') }; });

  var seenRows = rows_('Seen'), seenMine = {}, seenBy = {};
  seenRows.forEach(function (r) { var id = String(r[0]), e = String(r[1]).toLowerCase(); if (e === u.email) seenMine[id] = 1; (seenBy[id] = seenBy[id] || []).push(e); });
  var updates = rows_('Updates').filter(function (r) { return !(r[6] === false || String(r[6]).toUpperCase() === 'FALSE'); })
    .map(function (r) { var o = { id: String(r[0]), when: iso_(r[1]), title: String(r[2]), body: String(r[3]), by: String(r[4]), seen: !!seenMine[String(r[0])] }; if (isCoach) o.seenBy = seenBy[o.id] || []; return o; })
    .reverse().slice(0, 60);

  var warmups = rows_('Warmups').filter(function (r) { return !(r[6] === false || String(r[6]).toUpperCase() === 'FALSE') && r[2]; })
    .map(function (r) { return { order: Number(r[0]) || 0, block: String(r[1]), name: String(r[2]), dose: String(r[3] || ''), cues: String(r[4] || ''), video: String(r[5] || '') }; })
    .sort(function (a, b) { return a.order - b.order; });

  var wlog = rows_('WarmupLog').filter(function (r) { return day_(r[0]) >= since && inVis(r[1]); })
    .map(function (r) { return { date: day_(r[0]), athlete: String(r[1]), where: String(r[2]), done: Number(r[3]), total: Number(r[4]), minutes: Number(r[5]) || 0 }; });

  var times = rows_('Times').filter(function (r) { return inVis(r[2]); })
    .map(function (r) { return { id: String(r[0]), date: day_(r[1]), athlete: String(r[2]), event: String(r[3]), mark: String(r[4]), timing: String(r[5] || ''), meet: String(r[6] || '') }; });

  var att = rows_('Attendance').filter(function (r) { return day_(r[0]) >= since && inVis(r[1]); })
    .map(function (r) { return { date: day_(r[0]), athlete: String(r[1]), present: r[2] === true || String(r[2]).toUpperCase() === 'TRUE' }; });

  var ready = rows_('Readiness').filter(function (r) { return day_(r[0]) >= day_(new Date(Date.now() - 30 * 864e5)) && inVis(r[1]); })
    .map(function (r) { return { date: day_(r[0]), athlete: String(r[1]), soreness: Number(r[2]), sleep: Number(r[3]), pain: r[4] === true || String(r[4]).toUpperCase() === 'TRUE', where: String(r[5] || '') }; });

  var reqs = isCoach ? rows_('Requests').filter(function (r) { return r[0] && (String(r[7]) === 'open' || day_(r[8]) >= day_(new Date(Date.now() - 3 * 864e5))); })
    .map(function (r) { return { id: String(r[0]), date: day_(r[3]), group: String(r[4]), minutes: Number(r[5]), goal: String(r[6]), status: String(r[7]), workoutId: String(r[9] || ''), note: String(r[10] || '') }; }) : [];
  return {
    requests: reqs,
    me: { email: u.email, name: u.name, role: u.role, group: u.group, parentOf: u.parentOf, consent: !!consents[u.email] },
    groups: GROUPS, fieldEvents: FIELD_EVENTS, people: people, workouts: wouts, results: results, updates: updates,
    warmups: warmups, warmupLog: wlog, times: times, attendance: att, readiness: ready, today: day_(new Date()), version: VERSION
  };
}



/* ---------------------------------------------------------- trial heats */
/* The time trial screen records a video with the running clock drawn on every frame. Each heat is saved here with its
   lanes and video; Claude reads the finish times off the video and fills Times (Status "needs times" -> "timed"). */
function saveHeat(token, h, videoB64, mime) {
  var me = coach_(token);
  h = h || {};
  var id = 'h' + Date.now().toString(36), link = '';
  if (videoB64) {
    var root = folderByProp_('VIDEO_FOLDER_ID', 'Fit 2 Compete Track Videos', null);
    var ext = /mp4/.test(mime) ? 'mp4' : 'webm';
    var name = day_(new Date()) + ' ' + String(h.event || '') + ' heat ' + (h.heat || '') + ' ' + id + '.' + ext;
    var f = root.createFile(Utilities.newBlob(Utilities.base64Decode(videoB64), mime || 'video/webm', name));
    link = f.getId();
  }
  var lanes = (h.lanes || []).concat(['', '', '']).slice(0, 3);
  sheet_('Heats').appendRow([id, day_(new Date()), String(h.event || ''), Number(h.heat) || '', lanes[0] || '', lanes[1] || '', lanes[2] || '',
    (h.pulled || []).join(', '), link, videoB64 ? 'needs times' : 'no video', '', me.email, new Date()]);
  log_(me.email, 'save_heat', id + ' ' + h.event + (link ? ' video ' + link : ''));
  return { id: id, video: link };
}
function folderByProp_(prop, name, parent) {
  var props = PropertiesService.getScriptProperties(), fid = props.getProperty(prop);
  if (fid) { try { return DriveApp.getFolderById(fid); } catch (e) {} }
  var f = parent ? parent.createFolder(name) : DriveApp.createFolder(name);
  props.setProperty(prop, f.getId());
  return f;
}

/* ------------------------------------------------- Claude-built sessions */
/* A coach types the goal; the row waits in Requests with Status "open". Claude's scheduled task reads open rows,
   writes the session into Workouts and sets Status "done" with the Workout Id. */

function requestSession(token, x) {
  var me = coach_(token);
  x = x || {};
  var goal = String(x.goal || '').trim();
  if (goal.length < 5) throw err_('bad_goal', 'Type what you want the session to do.');
  var d = /^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) ? String(x.date) : day_(new Date());
  var id = 'r' + Date.now().toString(36);
  sheet_('Requests').appendRow([id, new Date(), me.email, d, String(x.group || 'All'), Number(x.minutes) || 90, goal, 'open', '', '', '']);
  log_(me.email, 'request_session', id + ' ' + d);
  return id;
}

function cancelRequest(token, id) {
  var me = coach_(token), sh = sheet_('Requests'), r = findRow_(sh, 1, id);
  if (r && String(sh.getRange(r, 8).getValue()) === 'open') sh.getRange(r, 8).setValue('cancelled');
  log_(me.email, 'cancel_request', id);
  return true;
}

/* ------------------------------------------------------------- updates */

function postUpdate(token, title, body, emailAll) {
  var me = coach_(token);
  title = String(title || '').trim(); body = String(body || '').trim();
  if (!title) throw err_('bad_update', 'Give the update a title.');
  var id = 'u' + Date.now().toString(36);
  var sent = 0;
  if (emailAll) {
    var to = users_().filter(function (x) { return x.active && x.email !== me.email; }).map(function (x) { return x.email; });
    var left = MailApp.getRemainingDailyQuota();
    if (to.length > left) throw err_('quota', 'Google only lets this account send ' + left + ' more emails today and the team has ' + to.length + ' people. Post it without email, or try tomorrow.');
    to.forEach(function (e) {
      MailApp.sendEmail({ to: e, name: APP_NAME, subject: 'Team update: ' + title,
        htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px"><p><b>' + esc_(title) + '</b></p><p>' + esc_(body).replace(/\n/g, '<br>') + '</p>' +
          '<p>From ' + esc_(me.name) + '. <a href="' + APP_URL + '">Open the app</a></p></div>' });
      sent++;
    });
  }
  sheet_('Updates').appendRow([id, new Date(), title, body, me.name, sent, true]);
  sheet_('Seen').appendRow([id, me.email, new Date()]);
  log_(me.email, 'post_update', title + (sent ? ' emailed ' + sent : ''));
  return { id: id, emailed: sent };
}

function removeUpdate(token, id) {
  var me = coach_(token), sh = sheet_('Updates'), r = findRow_(sh, 1, id);
  if (r) sh.getRange(r, 7).setValue(false);
  log_(me.email, 'remove_update', id);
  return true;
}

function markSeen(token, ids) {
  var u = auth_(token), sh = sheet_('Seen'), have = {};
  rows_('Seen').forEach(function (r) { if (String(r[1]).toLowerCase() === u.email) have[String(r[0])] = 1; });
  var now = new Date(), add = (ids || []).filter(function (id) { return id && !have[id]; }).map(function (id) { return [String(id), u.email, now]; });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 3).setValues(add);
  return add.length;
}

/* ------------------------------------------------------------ workouts */

function saveWorkout(token, w) {
  var me = coach_(token);
  w = w || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(w.date))) throw err_('bad_date', 'Pick a date.');
  if (!w.group) throw err_('bad_group', 'Pick a group.');
  var items = (w.items || []).filter(function (it) { return it && String(it.name || '').trim(); }).map(function (it) {
    return { name: String(it.name).trim(), reps: Math.max(1, Math.min(20, Number(it.reps) || 1)), target: String(it.target || '').trim(), rest: String(it.rest || '').trim() };
  });
  if (!items.length) throw err_('bad_items', 'Add at least one part to the workout.');
  var sh = sheet_('Workouts'), id = w.id || ('w' + Date.now().toString(36));
  var row = [id, String(w.date), String(w.group), String(w.title || 'Workout'), JSON.stringify(items), String(w.notes || ''), me.name, new Date()];
  var r = w.id ? findRow_(sh, 1, w.id) : 0;
  if (r) sh.getRange(r, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
  log_(me.email, 'save_workout', id + ' ' + w.date + ' ' + w.group);
  return id;
}

function deleteWorkout(token, id) {
  var me = coach_(token), sh = sheet_('Workouts'), r = findRow_(sh, 1, id);
  if (r) sh.deleteRow(r);
  log_(me.email, 'delete_workout', id);
  return true;
}

function logResult(token, x) {
  var u = auth_(token);
  x = x || {};
  var athlete = String(x.athlete || u.email).toLowerCase();
  if (u.role === 'parent') throw err_('denied', 'Parents can view but not log.');
  if (u.role === 'athlete' && athlete !== u.email) throw err_('denied', 'You can only log your own results.');
  var key = x.workoutId + '|' + athlete + '|' + Number(x.item);
  var sh = sheet_('Results'), r = findRow_(sh, 1, key);
  var row = [key, String(x.workoutId), athlete, Number(x.item), String(x.values || ''), !!x.done, String(x.note || ''), u.email, new Date()];
  if (r) sh.getRange(r, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
  return true;
}

/* ------------------------------------------------------------- warmups */

function logWarmup(token, x) {
  var u = auth_(token);
  if (u.role === 'parent') throw err_('denied', 'Parents can view but not log.');
  x = x || {};
  var athlete = u.role === 'coach' && x.athlete ? String(x.athlete).toLowerCase() : u.email;
  var d = /^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) ? String(x.date) : day_(new Date());
  sheet_('WarmupLog').appendRow([d, athlete, x.where === 'practice' ? 'practice' : 'home', Number(x.done) || 0, Number(x.total) || 0, Number(x.minutes) || 0, new Date()]);
  return true;
}

function saveWarmups(token, list) {
  var me = coach_(token);
  var rows = (list || []).filter(function (w) { return String(w.name || '').trim(); }).map(function (w, i) {
    return [i + 1, String(w.block || ''), String(w.name).trim(), String(w.dose || ''), String(w.cues || ''), String(w.video || ''), true];
  });
  var sh = sheet_('Warmups');
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 7).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, 7).setValues(rows);
  log_(me.email, 'save_warmups', rows.length + ' moves');
  return rows.length;
}

/* --------------------------------------------------------------- times */

function logTime(token, x) {
  var u = auth_(token);
  x = x || {};
  if (u.role === 'parent') throw err_('denied', 'Parents can view but not log.');
  var athlete = u.role === 'coach' && x.athlete ? String(x.athlete).toLowerCase() : u.email;
  if (!x.event || !String(x.mark || '').trim()) throw err_('bad_time', 'Pick the event and enter the time or mark.');
  var id = 't' + Date.now().toString(36) + Math.floor(Math.random() * 1e3);
  var d = /^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) ? String(x.date) : day_(new Date());
  sheet_('Times').appendRow([id, d, athlete, String(x.event), String(x.mark).trim(), x.timing === 'FAT' ? 'FAT' : (x.timing === 'measured' ? 'measured' : 'hand'), String(x.meet || ''), u.email, new Date()]);
  return id;
}

function deleteTime(token, id) {
  var u = auth_(token), sh = sheet_('Times'), r = findRow_(sh, 1, id);
  if (!r) return true;
  var row = sh.getRange(r, 1, 1, 8).getValues()[0];
  if (u.role !== 'coach' && String(row[7]).toLowerCase() !== u.email) throw err_('denied', 'Only a coach or the person who logged it can remove it.');
  sh.deleteRow(r);
  return true;
}

/* ---------------------------------------------- attendance and readiness */

function saveAttendance(token, date, present) {
  var me = coach_(token);
  date = /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? String(date) : day_(new Date());
  var sh = sheet_('Attendance'), v = sh.getDataRange().getValues(), head = v.shift();
  var keep = v.filter(function (r) { return day_(r[0]) !== date; }).map(function (r) { return r.slice(0, 5); });
  var now = new Date(), rows = Object.keys(present || {}).map(function (e) { return [date, e.toLowerCase(), !!present[e], me.email, now]; });
  var all = keep.concat(rows), had = v.length;
  if (all.length) sh.getRange(2, 1, all.length, 5).setValues(all);
  if (had > all.length) sh.getRange(2 + all.length, 1, had - all.length, Math.max(5, head.length)).clearContent();
  return rows.length;
}

function saveReadiness(token, x) {
  var u = auth_(token);
  if (u.role !== 'athlete') throw err_('denied', 'Only athletes fill this in.');
  x = x || {};
  var d = day_(new Date()), sh = sheet_('Readiness'), v = sh.getDataRange().getValues();
  for (var i = v.length - 1; i >= 1; i--) if (day_(v[i][0]) === d && String(v[i][1]).toLowerCase() === u.email) sh.deleteRow(i + 1);
  sh.appendRow([d, u.email, Number(x.soreness) || 0, Number(x.sleep) || 0, !!x.pain, String(x.where || ''), new Date()]);
  if (x.pain) {
    var coaches = users_().filter(function (c) { return c.active && c.role === 'coach'; }).map(function (c) { return c.email; });
    try {
      MailApp.sendEmail({ to: coaches.join(','), name: APP_NAME, subject: 'Pain flag: ' + u.name,
        htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px"><p><b>' + esc_(u.name) + '</b> reported pain today' + (x.where ? ': ' + esc_(x.where) : '') + '.</p>' +
          '<p>Soreness ' + (Number(x.soreness) || 0) + ' of 5, sleep ' + (Number(x.sleep) || 0) + ' hours.</p><p><a href="' + APP_URL + '">Open the app</a></p></div>' });
    } catch (e) { log_(u.email, 'pain_mail_failed', String(e)); }
  }
  return true;
}

/* ------------------------------------------------------------- helpers */

var SS_ = null;
function sheet_(name) {
  if (!SS_) { var id = prop_('SHEET_ID'); SS_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet(); }
  var sh = SS_.getSheetByName(name);
  if (!sh) throw err_('not_setup', 'The app isn\'t set up yet. Run setup() in the script editor.');
  return sh;
}
function parseJ_(t) { if (!t) return null; try { return JSON.parse(t); } catch (e) { return null; } }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function findRow_(sh, col, value) {
  var n = sh.getLastRow(); if (n < 2) return 0;
  var v = sh.getRange(2, col, n - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim().toLowerCase() === String(value).toLowerCase()) return i + 2;
  return 0;
}
function hash_(s) {
  var salt = prop_('SALT');
  if (!salt) { salt = Utilities.getUuid(); PropertiesService.getScriptProperties().setProperty('SALT', salt); }
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + s));
}
function esc_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function err_(code, msg) { return new Error('F2C:' + code + ':' + msg); }
function log_(email, action, detail) { try { sheet_('Log').appendRow([new Date(), email, action, String(detail || '').slice(0, 500)]); } catch (e) {} }

    return { doPost: doPost, setup: setup, requestCode: requestCode, verifyCode: verifyCode };
  })(G.SpreadsheetApp, G.PropertiesService, G.CacheService, G.MailApp, G.UrlFetchApp, G.LockService, G.Session, G.Utilities, G.DriveApp, G.ScriptApp, G.ContentService, G.HtmlService);

  /* ---- made-up team ---- */
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var KIDS = [['Ava', 13.2, 28.1, 9.1], ['Marcus', 12.1, 25.6, 8.3], ['Zoe', 14.0, 30.2, 9.6], ['Tyler', 12.6, 26.9, 8.7], ['Maya', 13.6, 29.0, 9.3],
    ['Elijah', 11.9, 25.1, 8.1], ['Chloe', 14.4, 31.0, 9.8], ['Isaiah', 12.4, 26.3, 8.5], ['Lily', 13.9, 29.8, 9.5], ['Jordan', 12.9, 27.4, 8.9]];
  var ITEMS = [{ name: '60 m build-ups', reps: 3, target: 'Rep 1 at 70%, rep 2 at 80%, rep 3 at 90%', rest: 'Walk back, then 60 s' },
    { name: '200 m repeats', reps: 6, target: '85% effort · smooth and relaxed', rest: '3 min between reps, 6 min after rep 3' },
    { name: 'Cooldown', reps: 1, target: '400 m walk or easy jog, then 5 min static stretch', rest: '' }];
  function seed() {
    B.setup();
    var u = SS.getSheetByName('Users'), now = new Date().toISOString();
    u.appendRow(['theruffinhome@gmail.com', 'Deidra Ruffin', 'coach', '', '', true, now, '']);
    KIDS.forEach(function (k) { u.appendRow([k[0].toLowerCase() + '.practice@pending.f2c', k[0], 'athlete', '', '', true, now, '']); });
    u.appendRow(['parent.practice@pending.f2c', 'Practice Parent', 'parent', '', KIDS.map(function (k) { return k[0].toLowerCase() + '.practice@pending.f2c'; }).join(','), true, now, '']);
    SS.getSheetByName('Consents').appendRow(['parent.practice@pending.f2c', 'Practice Parent', 'parent', '', now, '1']);
    var t = SS.getSheetByName('Times'), dd = new Date(Date.now() - 6 * 864e5), d = dd.getFullYear() + '-' + ('0' + (dd.getMonth() + 1)).slice(-2) + '-' + ('0' + dd.getDate()).slice(-2);
    KIDS.forEach(function (k, i) { var a = k[0].toLowerCase() + '.practice@pending.f2c';
      [['100m', k[1]], ['200m', k[2]], ['60m', k[3]]].forEach(function (e, j) { t.appendRow(['tp' + i + j, d, a, e[0], e[1].toFixed(2), 'hand', 'Practice trial', 'practice', now]); }); });
  }
  function dailyWorkout() {
    var w = SS.getSheetByName('Workouts'), d = today(), rows = w.getDataRange().getValues(), have = {};
    rows.forEach(function (r) { have[r[0]] = 1; });
    /* Test mode opened from the real app: today's real workouts (and the coaches' games) are copied in, so you can run today's plan on made-up kids. */
    var real = null; try { real = JSON.parse(rget('f2cp-real') || 'null'); } catch (e) {}
    if (real && real.d === d) {
      (real.ws || []).forEach(function (x, i) { var id = 'wreal' + i + d.replace(/-/g, ''); if (!have[id]) w.appendRow([id, d, 'All', x.title, JSON.stringify(x.items || []), x.notes || '', 'practice', new Date().toISOString()]); });
      (real.games || []).forEach(function (x) { if (!have[x.id]) w.appendRow([x.id, x.date, 'Games', x.title, JSON.stringify(x.items || []), x.notes || '', 'practice', new Date().toISOString()]); });
      if ((real.ws || []).length) return;
    }
    if (rows.some(function (r) { return r[1] === d; })) return;
    w.appendRow(['wprac' + d.replace(/-/g, ''), d, 'All', 'Practice 200s', JSON.stringify(ITEMS), 'Practice workout. Made-up kids, so try anything.', 'practice', new Date().toISOString()]);
  }
  function midnight() { var d = new RDate(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function reseed() { SS.sheets = {}; props = DB.props = {}; withDet({ now: midnight(), seed: 7 }, function () { seed(); }); }
  if (fresh) reseed();
  withDet({ now: midnight(), seed: 8 }, function () { dailyWorkout(); }); save();

  var SYNC = { topic: 'f2ct-test-sync-v1-q7x', st: null, ready: null, es: null, busy: Promise.resolve() };
  try { SYNC.st = JSON.parse(rget('f2cp-sync') || 'null'); } catch (e) {}
  if (!SYNC.st) SYNC.st = { epoch: '', applied: {} };
  function syncSave() { var ks = Object.keys(SYNC.st.applied); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(function (k) { delete SYNC.st.applied[k]; }); rset('f2cp-sync', JSON.stringify(SYNC.st)); }
  function exec(body, det, remote) {
    var o = {}; try { o = JSON.parse(body || '{}'); } catch (e) {}
    det = det || { now: RDate.now(), seed: Math.floor(RRand() * 2147483647) };
    var t = withDet(det, function () { return B.doPost({ postData: { contents: body || '{}' } }).t; }); save();
    if (!remote && o.fn && o.fn !== 'load' && body.length < 900000) {
      var id = 'c' + det.now.toString(36) + det.seed.toString(36); SYNC.st.applied[id] = 1; syncSave();
      realFetch('https://ntfy.sh/' + SYNC.topic, { method: 'POST', body: JSON.stringify({ k: 'call', id: id, body: body, det: det }) }).catch(function () {});
    }
    return t;
  }
  function call(fn, args) { var o = JSON.parse(exec(JSON.stringify({ fn: fn, args: args || [] }))); if (!o.ok) throw new Error(o.error); return o.result; }
  function msgOf(n) { if (!n || n.event !== 'message') return Promise.resolve(null); if (n.attachment && n.attachment.url) return realFetch(n.attachment.url).then(function (r) { return r.text(); }).then(function (t) { try { return JSON.parse(t); } catch (e) { return null; } }).catch(function () { return null; }); try { return Promise.resolve(JSON.parse(n.message)); } catch (e) { return Promise.resolve(null); } }
  function wipe(epoch) { reseed(); withDet({ now: midnight(), seed: 8 }, function () { dailyWorkout(); }); save(); SYNC.st = { epoch: epoch, applied: {} }; syncSave(); Object.keys(localStorage).forEach(function (k) { if (k.indexOf('p:') === 0 && k !== 'p:f2ct-token' && k !== 'p:f2ct-email') RAW.del.call(localStorage, k); }); }
  function applyMsg(n, m, live) {
    if (!m) return false;
    if (m.k === 'reset') { if (SYNC.st.epoch !== n.id) { wipe(n.id); if (live) { RAW.del.call(localStorage, 'p:f2ct-token'); location.reload(); } } return false; }
    if (m.k === 'call' && m.id && !SYNC.st.applied[m.id] && m.det) { SYNC.st.applied[m.id] = 1; syncSave(); SYNC.got = (SYNC.got || 0) + 1; try { exec(m.body, m.det, true); } catch (e) {} syncShow(); return true; }
    return false;
  }
  var realFetch = window.fetch.bind(window);
  SYNC.ready = new Promise(function (done) {
    var fin = function () { done(); live(); }, to = setTimeout(fin, 6000);
    realFetch('https://ntfy.sh/' + SYNC.topic + '/json?poll=1&since=12h').then(function (r) { return r.text(); }).then(function (t) {
      var ns = t.split('\n').filter(String).map(function (l) { try { return JSON.parse(l); } catch (e) { return null; } }).filter(function (n) { return n && n.event === 'message'; });
      return Promise.all(ns.map(msgOf)).then(function (ms) {
        var last = -1; ms.forEach(function (m, i) { if (m && m.k === 'reset') last = i; });
        var ep = last >= 0 ? ns[last].id : 'start';
        if (SYNC.st.epoch !== ep) { wipe(ep); if (localStorage.getItem('f2ct-token')) { RAW.del.call(localStorage, 'p:f2ct-token'); location.reload(); return; } }
        for (var i = last + 1; i < ns.length; i++) applyMsg(ns[i], ms[i], false);
        SYNC.lastId = ns.length ? ns[ns.length - 1].id : '';
      });
      SYNC.ok = true;
    }).catch(function () { SYNC.ok = false; }).then(function () { clearTimeout(to); fin(); });
  });
  function syncShow() {
    var x = document.getElementById('psync'); if (!x) return;
    var on = SYNC.es && SYNC.es.readyState === 1;
    x.textContent = on ? '· shared ✓' + (SYNC.got ? ' ' + SYNC.got : '') : SYNC.ok === false ? '· not shared (no signal)' : '· connecting…';
  }
  setInterval(syncShow, 2000);
  function live() {
    if (SYNC.es) return;
    try {
      SYNC.es = new EventSource('https://ntfy.sh/' + SYNC.topic + '/sse?since=' + (SYNC.lastId || Math.floor(RDate.now() / 1000)));
      SYNC.es.onmessage = function (ev) { var n; try { n = JSON.parse(ev.data); } catch (e) { return; }
        SYNC.busy = SYNC.busy.then(function () { return msgOf(n); }).then(function (m) { if (applyMsg(n, m, true)) setTimeout(function () { if (window.F2C_remoteChange) window.F2C_remoteChange(); }, 50); }); };
    } catch (e) {}
  }
  function signInAs(email) { SYNC.ready.then(function () { signInNow(email); }); }
  function signInNow(email) {
    call('requestCode', [email]);
    var m = MAIL[MAIL.length - 1], code = (String(m && m.subject).match(/\d{6}/) || [])[0];
    var tok = call('verifyCode', [email, code]).token;
    localStorage.setItem('f2ct-token', tok); localStorage.setItem('f2ct-email', email); location.reload();
  }

  window.fetch = function (url, opt) {
    if (String(url) !== PAPI) return realFetch(url, opt);
    return SYNC.ready.then(function () { return new Promise(function (res) { setTimeout(function () {
      var t = exec((opt && opt.body) || '{}');
      res(new Response(t, { headers: { 'Content-Type': 'application/json' } }));
    }, 60); }); });
  };
  /* Reset test wipes the test data on every coach's phone. */
  window.F2C_PRACTICE = { reset: function () {
    var go = function (ep) { wipe(ep || ('local' + RDate.now())); RAW.del.call(localStorage, 'p:f2ct-token'); location.reload(); };
    realFetch('https://ntfy.sh/' + SYNC.topic, { method: 'POST', body: JSON.stringify({ k: 'reset' }) }).then(function (r) { return r.json(); }).then(function (n) { go(n && n.id); }).catch(function () { go(); });
  } };

  document.addEventListener('DOMContentLoaded', function () {
    var s = document.createElement('style');
    s.textContent = '#pbar{position:fixed;left:0;right:0;bottom:0;z-index:60;height:24px;box-sizing:content-box;white-space:nowrap;background:#f97316;color:#111;font:600 12px system-ui,sans-serif;display:flex;justify-content:space-between;align-items:center;padding:0 10px env(safe-area-inset-bottom)}' +
      '#pbar button{background:#111;color:#fff;border:0;border-radius:5px;padding:2px 8px;font:600 11px system-ui}body{padding-bottom:24px}nav{bottom:calc(24px + env(safe-area-inset-bottom))!important;padding-bottom:0!important}' +
      '#pwho{position:fixed;inset:0;z-index:70;background:#0b1f4d;color:#fff;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:14px;font-family:system-ui,sans-serif;padding:24px;text-align:center}' +
      '#pwho button{width:240px;padding:16px;font:700 18px system-ui;border-radius:12px;border:0;background:#f97316;color:#111}';
    document.head.appendChild(s);
    var b = document.createElement('div'); b.id = 'pbar';
    b.innerHTML = '<span>TEST MODE <span id="psync">· connecting…</span></span><span><button id="preset">Reset test</button> <button id="pback">Real app</button></span>';
    document.body.appendChild(b);
    b.querySelector('#pback').onclick = function () { location.href = location.origin + location.pathname.replace(/practice\/.*$/, ''); };
    var n = 0; b.querySelector('#preset').onclick = function () { if (++n === 2) F2C_PRACTICE.reset(); else { this.textContent = 'Tap again to wipe'; var me = this; setTimeout(function () { n = 0; me.textContent = 'Reset test'; }, 3000); } };
    if (!localStorage.getItem('f2ct-token')) {
      var w = document.createElement('div'); w.id = 'pwho';
      w.innerHTML = '<div style="font-size:22px;font-weight:800">Test mode</div><div style="opacity:.85;max-width:320px">Ten made-up kids and today\'s workout. Try anything: times, heats, games, warmups, linking two phones. Nothing reaches the real team. Reset test wipes it and starts fresh.</div>' +
        '<button data-e="nruffin@theruffingroup.com">I\'m Nicholas</button><button data-e="theruffinhome@gmail.com">I\'m Deidra</button>';
      document.body.appendChild(w);
      [].forEach.call(w.querySelectorAll('button'), function (x) { x.onclick = function () { signInAs(x.getAttribute('data-e')); }; });
    }
  });
})();
