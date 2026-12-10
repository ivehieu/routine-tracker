/**
 * Backend đồng bộ cho Routine Tracker (Lía & Híu).
 * Cách dùng: tạo 1 Google Sheet mới → Extensions → Apps Script → dán file này →
 * Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone) →
 * copy URL /exec dán vào hằng số API trong app.js.
 */
const SHEET_ROUTINES = 'Routines';
const SHEET_RECORDS = 'Records';
const HEAD_ROUTINES = ['id', 'name', 'archived', 'updatedAt', 'json'];
const HEAD_RECORDS = ['id', 'date', 'user', 'routine', 'values', 'note', 'updatedAt', 'json'];

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); }
  return sh;
}
function readAll_(name, head) {
  const sh = sheet_(name, head);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const jsonCol = head.indexOf('json') + 1;
  return sh.getRange(2, jsonCol, last - 1, 1).getValues()
    .map(r => { try { return JSON.parse(r[0]); } catch (e) { return null; } })
    .filter(Boolean);
}
function findRow_(sh, id) {
  const last = sh.getLastRow();
  if (last < 2) return -1;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}
function upsert_(name, head, row) {
  const sh = sheet_(name, head);
  const r = findRow_(sh, row[0]);
  if (r > 0) sh.getRange(r, 1, 1, row.length).setValues([row]);
  else sh.appendRow(row);
}
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return out_({ ok: true, routines: readAll_(SHEET_ROUTINES, HEAD_ROUTINES), records: readAll_(SHEET_RECORDS, HEAD_RECORDS) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const op = JSON.parse(e.postData.contents);
    if (op.action === 'upsertRecord') {
      const r = op.item;
      const values = Object.keys(r.values || {}).map(k => k + '=' + (r.values[k] == null ? '' : r.values[k])).join('; ');
      upsert_(SHEET_RECORDS, HEAD_RECORDS, [r.id, r.date, r.userId, r.routineId, values, r.note || '', r.updatedAt, JSON.stringify(r)]);
    } else if (op.action === 'deleteRecord') {
      const sh = sheet_(SHEET_RECORDS, HEAD_RECORDS);
      const row = findRow_(sh, op.id);
      if (row > 0) sh.deleteRow(row);
    } else if (op.action === 'upsertRoutine') {
      const r = op.item;
      upsert_(SHEET_ROUTINES, HEAD_ROUTINES, [r.id, r.name, !!r.archived, r.updatedAt, JSON.stringify(r)]);
    } else {
      return out_({ ok: false, error: 'unknown action' });
    }
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
