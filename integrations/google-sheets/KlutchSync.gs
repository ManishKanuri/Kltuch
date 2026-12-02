/**
 * KLUTCH dashboard <-> this Google Sheet, both ways.
 *
 * The "Session Management" tab and the dashboard hold the same sessions:
 *   - change or add a row here, and the dashboard follows within seconds;
 *   - record or change a session in the dashboard, and its row here follows.
 * Each row is linked to its session by the hidden SESSION ID column (J).
 * To delete a session, delete its row (or clear it).
 *
 * The script also adds new coaches, statuses and activities to the Dropdown
 * Options tab, and writes summary tabs whose names start with "Live".
 * Rows the dashboard can't read stay as typed, turn pink and get a note
 * saying why; the Live Sync Status tab lists them.
 *
 * Setup: integrations/google-sheets/README.md in the dashboard's code.
 */

var TAB = 'Session Management';
var OPTIONS_TAB = 'Dropdown Options';
var STATUS_TAB = 'Live Sync Status';
var LIVE_PREFIX = 'Live ';
var DATA_COLS = 9; // DATE … REMARKS
var ID_COL = 10; // SESSION ID (hidden)
var FP_COL = 11; // SYNC: what the row held at the last sync (hidden)
var WIDTH = 11;
var NOTE_PREFIX = 'Dashboard: ';
var ERROR_FILL = '#FDE8E8';
var MAX_ROWS = 3000;

// ---------------------------------------------------------------- set up

/** Run once after setting the script properties: prepares the tab, adds the triggers and syncs. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  ['EXPORT_URL', 'EXPORT_TOKEN', 'WEBHOOK_SECRET'].forEach(function (key) {
    if (!props.getProperty(key)) {
      throw new Error('Set the script property ' + key + ' first (Project Settings > Script properties).');
    }
  });
  var book = SpreadsheetApp.getActiveSpreadsheet();
  props.setProperty('SHEET_ID', book.getId());
  var sheet = book.getSheetByName(TAB);
  if (!sheet) throw new Error('This spreadsheet needs a tab called "' + TAB + '".');

  sheet.getRange(1, ID_COL, 1, 2).setValues([['SESSION ID', 'SYNC']]);
  sheet.hideColumns(ID_COL, 2);
  if (sheet.getMaxRows() < MAX_ROWS) sheet.insertRowsAfter(sheet.getMaxRows(), MAX_ROWS - sheet.getMaxRows());
  // Dropdowns and formats reach every row the sync may write. SECTION to
  // REMARKS are plain text, so "1-2" or "10/11" stay as typed instead of
  // turning into dates.
  for (var c = 1; c <= DATA_COLS; c++) {
    var first = sheet.getRange(2, c);
    var rule = first.getDataValidation();
    var column = sheet.getRange(2, c, MAX_ROWS - 1, 1);
    if (rule) column.setDataValidation(rule);
    column.setNumberFormat(c <= 2 ? first.getNumberFormat() : '@');
  }
  if (!sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE).some(function (p) { return p.getDescription() === 'Dashboard links'; })) {
    sheet.getRange(1, ID_COL, MAX_ROWS, 2).protect().setDescription('Dashboard links').setWarningOnly(true);
  }

  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['syncOnTimer', 'onSheetEdit', 'onSheetChange'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onSheetEdit').forSpreadsheet(book).onEdit().create();
  ScriptApp.newTrigger('onSheetChange').forSpreadsheet(book).onChange().create();
  ScriptApp.newTrigger('syncOnTimer').timeBased().everyMinutes(15).create();
  requestSync();
}

// ---------------------------------------------------------------- triggers

/** Someone edited a cell (or pasted) in this sheet. */
function onSheetEdit(e) {
  if (e && e.range && e.range.getSheet().getName() !== TAB) return;
  requestSync();
}

/** Rows were deleted or inserted. */
function onSheetChange(e) {
  if (e && ['REMOVE_ROW', 'INSERT_ROW', 'OTHER'].indexOf(e.changeType) < 0) return;
  requestSync();
}

/**
 * The dashboard's ping after a change there, or one attendance mark to write
 * into the Coach Attendance tab ({ mark: { coachNames, date, code, at } }).
 */
function doPost(e) {
  var body = {};
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    // not JSON: refused below
  }
  var secret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');
  if (!secret || body.secret !== secret) return ContentService.createTextOutput('refused');
  if (body.mark) {
    var result;
    try {
      result = writeMark(body.mark);
    } catch (err) {
      result = { ok: false, error: String(err && err.message ? err.message : err) };
    }
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  }
  requestSync();
  return ContentService.createTextOutput('ok');
}

// ---------------------------------------------------------------- coach attendance

var ATTENDANCE_TAB = 'Coach Attendance';
var MARK_CODES = ['', 'P', 'A', 'L', 'HD', 'H', 'LT'];
var MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * Writes one coach's mark for one day into the Coach Attendance tab: the row
 * whose COACH NAME matches, the column whose heading is that date. Only that
 * cell changes. A mark older than the last one written to that cell is
 * skipped, so two quick changes can't land in the wrong order.
 */
function writeMark(mark) {
  if (!mark || !/^\d{4}-\d{2}-\d{2}$/.test(mark.date || '')) return { ok: false, error: 'The dashboard sent no date.' };
  var code = String(mark.code || '').toUpperCase();
  if (MARK_CODES.indexOf(code) < 0) return { ok: false, error: '"' + code + '" is not a mark (P, A, L, HD or H).' };
  var names = (mark.coachNames || []).map(function (n) { return String(n).trim().toLowerCase(); }).filter(String);
  if (!names.length) return { ok: false, error: 'The dashboard sent no coach.' };

  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'The sheet was busy. Try the mark again.' };
  try {
    var props = PropertiesService.getScriptProperties();
    var key = 'MARK_AT ' + names[0] + ' ' + mark.date;
    var at = Number(mark.at) || 0;
    if (at && Number(props.getProperty(key) || 0) > at) return { ok: true, skipped: true, cell: '', error: '' };

    var book = SpreadsheetApp.openById(props.getProperty('SHEET_ID') || SpreadsheetApp.getActiveSpreadsheet().getId());
    var sheet = book.getSheetByName(ATTENDANCE_TAB);
    if (!sheet) return { ok: false, error: 'The sheet has no "' + ATTENDANCE_TAB + '" tab.' };
    var tz = book.getSpreadsheetTimeZone();
    var values = sheet.getDataRange().getValues();
    var shown = sheet.getDataRange().getDisplayValues();

    var head = -1;
    for (var r = 0; r < shown.length; r++) {
      if (String(shown[r][0]).trim().toUpperCase().indexOf('COACH') === 0) {
        head = r;
        break;
      }
    }
    if (head < 0) return { ok: false, error: 'The ' + ATTENDANCE_TAB + ' tab has lost its COACH NAME heading.' };

    var col = -1;
    for (var c = 1; c < shown[head].length; c++) {
      if (sameDay(values[head][c], shown[head][c], mark.date, tz)) {
        col = c;
        break;
      }
    }
    if (col < 0) return { ok: false, error: 'The ' + ATTENDANCE_TAB + ' tab has no column for ' + mark.date + '.' };

    var row = -1;
    for (r = head + 1; r < shown.length; r++) {
      if (names.indexOf(String(shown[r][0]).trim().toLowerCase()) >= 0) {
        row = r;
        break;
      }
    }
    if (row < 0) return { ok: false, error: 'The ' + ATTENDANCE_TAB + ' tab has no row for ' + mark.coachNames[0] + '.' };

    var cell = sheet.getRange(row + 1, col + 1);
    cell.setValue(code);
    SpreadsheetApp.flush();
    if (at) props.setProperty(key, String(at));
    return { ok: true, cell: cell.getA1Notation(), before: shown[row][col], after: code };
  } finally {
    lock.releaseLock();
  }
}

/** True when a heading cell (a date, or text such as "02 Nov") is the given yyyy-mm-dd. */
function sameDay(value, text, iso, tz) {
  var parts = iso.split('-');
  var year = Number(parts[0]);
  var month = Number(parts[1]);
  var day = Number(parts[2]);
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value)) {
    return Utilities.formatDate(value, tz, 'yyyy-MM-dd') === iso;
  }
  var t = String(text).trim().replace(/^[A-Za-z]{3,9},?\s+(?=\d)/, ''); // a leading weekday
  var m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return Number(m[1]) === year && Number(m[2]) === month && Number(m[3]) === day;
  m = t.match(/^(\d{1,2})[\s\-\/.]+([A-Za-z]{3,9})\.?(?:[\s\-\/,]+(\d{4}|\d{2}))?$/);
  if (m) {
    var y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : year;
    return Number(m[1]) === day && MONTH_NAMES.indexOf(m[2].slice(0, 3).toLowerCase()) + 1 === month && y === year;
  }
  m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})$/);
  if (m) return Number(m[1]) === day && Number(m[2]) === month && (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) === year;
  return false;
}

function syncOnTimer() {
  requestSync();
}

/**
 * One sync at a time. A request that waited while another sync ran is skipped
 * when that sync started after the request: it already read this change.
 */
function requestSync() {
  var requestedAt = Date.now();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(28000)) return; // the timer catches up
  try {
    var props = PropertiesService.getScriptProperties();
    if (Number(props.getProperty('LAST_SYNC_START') || 0) > requestedAt) return;
    props.setProperty('LAST_SYNC_START', String(Date.now()));
    sync();
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------- the sync

/** Sends this sheet's changes to the dashboard, then brings the dashboard's sessions back. */
function sync() {
  var props = PropertiesService.getScriptProperties();
  var book = SpreadsheetApp.openById(props.getProperty('SHEET_ID') || SpreadsheetApp.getActiveSpreadsheet().getId());
  var sheet = book.getSheetByName(TAB);
  var tz = book.getSpreadsheetTimeZone();
  var exportUrl = props.getProperty('EXPORT_URL');
  var importUrl = exportUrl.replace(/sheet-export\/?$/, 'sheet-import');
  var rows = readRows(sheet, tz);

  // 1. This sheet's changes go first, so nothing typed here is overwritten.
  var seen = {};
  rows.forEach(function (r) {
    if (!r.id) return;
    if (r.blank) {
      r.removed = true; // a cleared row is a deleted session
      return;
    }
    if (seen[r.id]) {
      // The same ID on two rows (a copied row): the row still matching the
      // last sync keeps it; the other becomes a new session.
      var other = seen[r.id];
      var keep = other.fp === other.now || r.fp !== r.now ? other : r;
      var copy = keep === other ? r : other;
      copy.id = '';
      seen[r.id] = keep;
      return;
    }
    seen[r.id] = r;
  });
  var presentIds = Object.keys(seen);
  var changed = rows.filter(function (r) {
    return !r.blank && (!r.id || r.fp !== r.now);
  });
  var pushed;
  try {
    pushed = call('post', importUrl, {
      rows: changed.map(function (r) {
        var d = r.data;
        return { row: r.row, id: r.id, date: d[0], grade: d[1], section: d[2], sport: d[3], activity: d[4], coach1: d[5], coach2: d[6], status: d[7], remarks: d[8] };
      }),
      presentIds: presentIds,
      lastSyncedAt: props.getProperty('LAST_SYNCED_AT') || null,
    });
  } catch (err) {
    writeStatus(book, 'Not synced: the dashboard didn\'t take this sheet\'s changes (' + err.message + '). Nothing here was changed; the next sync tries again.', []);
    throw err;
  }
  var byRow = {};
  rows.forEach(function (r) {
    byRow[r.row] = r;
  });
  var errors = {};
  pushed.errors.forEach(function (e) {
    errors[e.row] = e.message;
  });
  pushed.created.forEach(function (c) {
    if (byRow[c.row]) byRow[c.row].id = c.id;
  });

  // 2. The dashboard's sessions come back.
  var data = call('get', exportUrl);
  addOptions(book, data.lists);

  var fromDashboard = {};
  data.sessions.forEach(function (s) {
    fromDashboard[s.id] = s;
  });
  var writes = []; // [row, values]
  var deletions = [];
  var placed = {};
  rows.forEach(function (r) {
    if (errors[r.row]) {
      if (r.id) placed[r.id] = true; // kept as typed until it's fixed
      return;
    }
    if (!r.id) return; // a new row not filled in enough yet: left alone
    var s = fromDashboard[r.id];
    if (!s) {
      deletions.push(r.row); // deleted in the dashboard, or cleared here
      return;
    }
    placed[r.id] = true;
    var values = rowValues(s, tz);
    if (r.idCell !== s.id || r.fp !== values[FP_COL - 1] || r.now !== values[FP_COL - 1]) writes.push([r.row, values]);
  });
  var added = data.sessions.filter(function (s) {
    return !placed[s.id];
  });

  writeRuns(sheet, writes);
  markErrors(sheet, rows, errors);
  deletions
    .sort(function (a, b) {
      return b - a;
    })
    .forEach(function (row) {
      sheet.deleteRow(row);
    });
  if (added.length) {
    var start = lastDataRow(sheet) + 1;
    if (start + added.length - 1 > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), start + added.length - 1 - sheet.getMaxRows());
    sheet.getRange(start, 1, added.length, WIDTH).setValues(added.map(function (s) {
      return rowValues(s, tz);
    }));
  }
  props.setProperty('LAST_SYNCED_AT', data.asOf);

  (data.tabs || []).forEach(function (tab) {
    writeTab(book, LIVE_PREFIX + tab.name, tab.rows);
  });

  var problems = pushed.errors.map(function (e) {
    return ['Row ' + e.row, e.message];
  });
  pushed.warnings.forEach(function (w) {
    problems.push(['Warning', w]);
  });
  var parts = [];
  if (pushed.updated || pushed.created.length || pushed.deleted) {
    parts.push('From this sheet: ' + pushed.updated + ' updated, ' + pushed.created.length + ' added or linked, ' + pushed.deleted + ' deleted.');
  }
  if (writes.length || added.length || deletions.length) {
    parts.push('From the dashboard: ' + writes.length + ' rows updated, ' + added.length + ' added, ' + deletions.length + ' removed.');
  }
  if (pushed.waiting.length) parts.push(pushed.waiting.length + ' new rows waiting for DATE, CLASS, SECTION and SPORT TAUGHT.');
  writeStatus(book, (problems.length ? 'Synced, with rows to fix. ' : 'Up to date. ') + (parts.join(' ') || 'No changes.'), problems);
}

// ---------------------------------------------------------------- reading and writing rows

/** Every row below the header, with its cells read the way the dashboard compares them. */
function readRows(sheet, tz) {
  var last = lastDataRow(sheet);
  if (last < 2) return [];
  var values = sheet.getRange(2, 1, last - 1, WIDTH).getValues();
  return values.map(function (v, i) {
    var data = [];
    for (var c = 0; c < DATA_COLS; c++) data.push(cellText(v[c], c, tz));
    var id = String(v[ID_COL - 1] || '').trim();
    return {
      row: i + 2,
      data: data,
      id: id,
      idCell: id,
      fp: String(v[FP_COL - 1] || ''),
      now: fingerprint(data),
      blank: data.every(function (x) {
        return x === '';
      }),
    };
  });
}

/** The last row with anything in it, in the data or the link columns. */
function lastDataRow(sheet) {
  var last = sheet.getLastRow();
  if (last < 2) return last;
  var values = sheet.getRange(2, 1, last - 1, WIDTH).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    if (values[i].some(function (x) { return String(x).trim() !== ''; })) return i + 2;
  }
  return 1;
}

function cellText(value, col, tz) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return Utilities.formatDate(value, tz, 'yyyy-MM-dd');
  if (col === 1 && typeof value === 'number') return String(Math.round(value)); // CLASS 8.0 -> "8"
  return String(value).trim();
}

/** A session from the dashboard as the eleven cells of its row. */
function rowValues(s, tz) {
  var data = [s.date, s.grade === null ? '' : String(s.grade), s.section, s.sport, s.activity, s.coach1, s.coach2, s.status, s.remarks];
  var cells = [
    Utilities.parseDate(s.date, tz, 'yyyy-MM-dd'),
    s.grade === null ? '' : s.grade,
    safe(s.section),
    safe(s.sport),
    safe(s.activity),
    safe(s.coach1),
    safe(s.coach2),
    safe(s.status),
    safe(s.remarks),
    s.id,
    fingerprint(data.map(function (x) { return String(x === null || x === undefined ? '' : x).trim(); })),
  ];
  return cells;
}

function fingerprint(data) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, data.join('␟'), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(digest);
}

/** Writes changed rows, grouping neighbours into one call. */
function writeRuns(sheet, writes) {
  writes.sort(function (a, b) {
    return a[0] - b[0];
  });
  for (var i = 0; i < writes.length; ) {
    var j = i;
    while (j + 1 < writes.length && writes[j + 1][0] === writes[j][0] + 1) j++;
    var block = writes.slice(i, j + 1).map(function (w) {
      return w[1];
    });
    sheet.getRange(writes[i][0], 1, block.length, WIDTH).setValues(block);
    i = j + 1;
  }
}

/** Pink rows with a note for what the dashboard couldn't read; clears marks that are fixed. */
function markErrors(sheet, rows, errors) {
  if (!rows.length) return;
  var notes = sheet.getRange(2, 1, rows.length, 1).getNotes();
  rows.forEach(function (r, i) {
    var message = errors[r.row];
    var had = String(notes[i][0] || '').indexOf(NOTE_PREFIX) === 0;
    if (message) {
      sheet.getRange(r.row, 1).setNote(NOTE_PREFIX + message);
      sheet.getRange(r.row, 1, 1, DATA_COLS).setBackground(ERROR_FILL);
    } else if (had) {
      sheet.getRange(r.row, 1).clearNote();
      sheet.getRange(r.row, 1, 1, DATA_COLS).setBackground(null);
    }
  });
}

/** New coaches, statuses, sports and activities join the Dropdown Options lists. */
function addOptions(book, lists) {
  var sheet = book.getSheetByName(OPTIONS_TAB);
  if (!sheet || !lists) return;
  var columns = { 3: lists.sports, 4: lists.activities, 5: lists.coaches, 6: lists.statuses };
  Object.keys(columns).forEach(function (key) {
    var col = Number(key);
    var wanted = columns[key] || [];
    var have = sheet.getRange(2, col, 99, 1).getValues().map(function (r) {
      return String(r[0]).trim();
    });
    var known = have.map(function (x) {
      return x.toLowerCase();
    });
    var next = have.filter(function (x) { return x !== ''; }).length + 2;
    wanted.forEach(function (value) {
      if (!value || known.indexOf(String(value).toLowerCase()) >= 0 || next > 100) return;
      sheet.getRange(next, col).setValue(safe(value));
      known.push(String(value).toLowerCase());
      next++;
    });
  });
}

function writeTab(book, name, rows) {
  var sheet = book.getSheetByName(name) || book.insertSheet(name);
  sheet.clearContents();
  if (!rows.length) return;
  var width = rows[0].length;
  var values = rows.map(function (row) {
    var out = [];
    for (var i = 0; i < width; i++) out.push(safe(row[i]));
    return out;
  });
  sheet.getRange(1, 1, values.length, width).setValues(values);
  sheet.getRange(1, 1, 1, width).setFontWeight('bold').setBackground('#0B2550').setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
}

// Text that starts like a formula is written as plain text.
function safe(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' && /^[=+\-@]/.test(value)) return "'" + value;
  return value;
}

function writeStatus(book, message, problems) {
  var sheet = book.getSheetByName(STATUS_TAB) || book.insertSheet(STATUS_TAB);
  sheet.clearContents();
  var rows = [
    ['Last sync', new Date()],
    ['Result', message],
  ];
  if (problems.length) rows.push(['', ''], ['To fix', 'Why']);
  rows = rows.concat(problems);
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  sheet.getRange(1, 1, 2, 1).setFontWeight('bold');
  if (problems.length) sheet.getRange(4, 1, 1, 2).setFontWeight('bold');
}

/** Calls the dashboard with the sheet's token; throws on anything but 200. */
function call(method, url, body) {
  var props = PropertiesService.getScriptProperties();
  var options = {
    method: method,
    headers: { Authorization: 'Bearer ' + props.getProperty('EXPORT_TOKEN') },
    muteHttpExceptions: true,
  };
  if (body) {
    options.contentType = 'application/json';
    options.payload = JSON.stringify(body);
  }
  var response = UrlFetchApp.fetch(url, options);
  var code = response.getResponseCode();
  if (code !== 200) throw new Error('HTTP ' + code + ' ' + response.getContentText().slice(0, 200));
  return JSON.parse(response.getContentText());
}
