// سكريبت المزامنة: يلصق في Google Sheet من Extensions > Apps Script
const WEEKS  = {name: 'الأسابيع', id: /^20\d\d-\d\d-\d\d$/, head: 'بداية الأسبوع',
  fields: {food: 'المصاريف الأسبوعية', pocket: 'جيب الزوج', pocketW: 'جيب الزوجة'}};
const MONTHS = {name: 'الأشهر', id: /^20\d\d-\d\d$/, head: 'الشهر',
  fields: {gas: 'الغازوال', bills: 'الفواتير', help: 'المساعدة المنزلية', carx: 'مصاريف السيارة الأخرى', other: 'العيد والعلاج والملابس', saved: 'المحول للادخار'}};
const SETTINGS = {name: 'الإعدادات', fields: {income: 'دخل الأسرة', car: 'قرض السيارة', carEnd: 'آخر قسط للسيارة', loan: 'القرض الثاني', loanEnd: 'آخر قسط للقرض الثاني',
  family: 'مساعدة العائلة', help: 'المساعدة المنزلية', pocket: 'جيب الزوج', pocketW: 'جيب الزوجة', limit: 'الحد الأسبوعي', gas: 'الغازوال', bills: 'الفواتير',
  carFund: 'صندوق السيارة', otherFund: 'صندوق المناسبات', start: 'الادخار عند البداية', emergency: 'رصيد الطوارئ'}};
const TEXT = ['carEnd', 'loanEnd'];

function doGet() { return out({ok: true}); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const q = JSON.parse(e.postData.contents);
    if (typeof q.code !== 'string' || q.code.length < 8) return out({error: 'code'});
    lock.waitLock(20000);
    if (!allowed(q.code)) return out({error: 'code'});
    (q.changes || []).slice(0, 5000).forEach(apply);
    SpreadsheetApp.flush();
    return out({weeks: table(WEEKS), months: table(MONTHS), settings: settings()});
  } catch (err) {
    return out({error: String(err && err.message || err)});
  } finally { lock.releaseLock(); }
}

// أول رمز يصل يصبح رمز الجدول. لتغييره: شغلوا resetCode ثم اربطوا الهاتف من جديد.
function allowed(code) {
  const h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, code, Utilities.Charset.UTF_8));
  const p = PropertiesService.getScriptProperties(), saved = p.getProperty('code');
  if (!saved) { p.setProperty('code', h); return true; }
  return saved === h;
}
function resetCode() { PropertiesService.getScriptProperties().deleteProperty('code'); }

function sheet(t) {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(t.name);
  if (s) return s;
  s = ss.insertSheet(t.name);
  s.setRightToLeft(true);
  if (t === SETTINGS) {
    const k = Object.keys(t.fields);
    s.getRange(1, 1, 1, 3).setValues([['البند', 'القيمة', 'المفتاح']]);
    k.forEach((f, i) => { if (TEXT.indexOf(f) >= 0) s.getRange(i + 2, 2).setNumberFormat('@'); });
    s.getRange(2, 1, k.length, 1).setValues(k.map(f => [t.fields[f]]));
    s.getRange(2, 3, k.length, 1).setValues(k.map(f => [f]));
  } else {
    s.getRange('A:A').setNumberFormat('@');
    s.getRange(1, 1, 1, 1 + Object.keys(t.fields).length).setValues([[t.head].concat(Object.values(t.fields))]);
  }
  s.setFrozenRows(1);
  return s;
}

function apply(c) {
  const t = {weeks: WEEKS, months: MONTHS, settings: SETTINGS}[c[0]], id = String(c[1]), f = c[2], v = c[3];
  if (!t || !Object.prototype.hasOwnProperty.call(t.fields, f)) return;
  const text = t === SETTINGS && TEXT.indexOf(f) >= 0;
  if (v !== null && !(text ? /^20\d\d-\d\d$/.test(v) : typeof v === 'number' && isFinite(v) && v >= 0)) return;
  const s = sheet(t), col = Object.keys(t.fields).indexOf(f);
  if (t === SETTINGS) {
    const i = s.getRange(1, 3, s.getLastRow(), 1).getDisplayValues().findIndex(r => r[0] === f);
    if (i > 0) put(s.getRange(i + 1, 2), v);
    return;
  }
  if (!t.id.test(id)) return;
  let row = s.getRange(1, 1, s.getLastRow(), 1).getDisplayValues().findIndex(r => r[0] === id) + 1;
  if (!row) { if (v === null) return; row = s.getLastRow() + 1; s.getRange(row, 1).setNumberFormat('@').setValue(id); }
  put(s.getRange(row, col + 2), v);
}
function put(cell, v) { v === null ? cell.clearContent() : cell.setValue(v); }

function table(t) {
  const s = sheet(t), n = s.getLastRow() - 1, k = Object.keys(t.fields), o = {};
  if (n < 1) return o;
  const ids = s.getRange(2, 1, n, 1).getDisplayValues(), vals = s.getRange(2, 2, n, k.length).getValues();
  ids.forEach((r, i) => {
    if (!t.id.test(r[0])) return;
    const d = o[r[0]] = {};
    k.forEach((f, j) => { if (typeof vals[i][j] === 'number') d[f] = vals[i][j]; });
  });
  return o;
}
function settings() {
  const s = sheet(SETTINGS), n = s.getLastRow() - 1, o = {};
  if (n < 1) return o;
  const g = s.getRange(2, 2, n, 2), vals = g.getValues(), shown = g.getDisplayValues();
  shown.forEach((r, i) => {
    const f = r[1];
    if (!Object.prototype.hasOwnProperty.call(SETTINGS.fields, f)) return;
    if (TEXT.indexOf(f) >= 0) { if (/^20\d\d-\d\d$/.test(r[0])) o[f] = r[0]; }
    else if (typeof vals[i][0] === 'number') o[f] = vals[i][0];
  });
  return o;
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
