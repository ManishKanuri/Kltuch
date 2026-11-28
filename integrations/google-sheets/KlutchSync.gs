/**
 * KLUTCH dashboard -> this Google Sheet.
 *
 * Keeps the "Live …" tabs in step with the dashboard: sessions, weekly and
 * class summaries, coach attendance, coaches, and tournaments. The dashboard
 * pings this script after every change (deploy it as a web app), and a
 * timer re-syncs every 15 minutes as a safety net. Your own tabs are never
 * touched; build formulas on the Live tabs if you need them.
 *
 * Setup steps: integrations/google-sheets/README.md in the dashboard's code.
 */

var TAB_PREFIX = 'Live ';
var STATUS_TAB = 'Live Sync Status';

/** Run once after setting the script properties: checks them, adds the timer and syncs. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  ['EXPORT_URL', 'EXPORT_TOKEN', 'WEBHOOK_SECRET'].forEach(function (key) {
    if (!props.getProperty(key)) {
      throw new Error('Set the script property ' + key + ' first (Project Settings > Script properties).');
    }
  });
  props.setProperty('SHEET_ID', SpreadsheetApp.getActiveSpreadsheet().getId());
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'syncOnTimer') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncOnTimer').timeBased().everyMinutes(15).create();
  sync();
}

/** The dashboard's ping after a change. */
function doPost(e) {
  var body = {};
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    // not JSON: refused below
  }
  var secret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');
  if (!secret || body.secret !== secret) return ContentService.createTextOutput('refused');
  requestSync();
  return ContentService.createTextOutput('ok');
}

function syncOnTimer() {
  requestSync();
}

/**
 * Several changes in quick succession share one sync. A change that arrives
 * while a sync is running marks the sheet dirty, and the running sync goes
 * round once more.
 */
function requestSync() {
  var props = PropertiesService.getScriptProperties();
  props.setProperty('DIRTY', String(Date.now()));
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    for (var round = 0; round < 5 && props.getProperty('DIRTY'); round++) {
      props.deleteProperty('DIRTY');
      sync();
    }
  } finally {
    lock.releaseLock();
  }
}

/** Reloads every Live tab from the dashboard. */
function sync() {
  var props = PropertiesService.getScriptProperties();
  var response = UrlFetchApp.fetch(props.getProperty('EXPORT_URL'), {
    headers: { Authorization: 'Bearer ' + props.getProperty('EXPORT_TOKEN') },
    muteHttpExceptions: true,
  });
  var book = SpreadsheetApp.openById(props.getProperty('SHEET_ID') || SpreadsheetApp.getActiveSpreadsheet().getId());
  if (response.getResponseCode() !== 200) {
    writeStatus(book, 'Failed: HTTP ' + response.getResponseCode() + ' ' + response.getContentText().slice(0, 200));
    throw new Error('The dashboard refused the export (HTTP ' + response.getResponseCode() + ').');
  }
  var data = JSON.parse(response.getContentText());
  data.tabs.forEach(function (tab) {
    writeTab(book, TAB_PREFIX + tab.name, tab.rows);
  });
  writeStatus(book, 'Up to date. Dashboard data as of ' + data.updatedAt);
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

function writeStatus(book, message) {
  var sheet = book.getSheetByName(STATUS_TAB) || book.insertSheet(STATUS_TAB);
  sheet.getRange(1, 1, 2, 2).setValues([
    ['Last sync', new Date()],
    ['Result', message],
  ]);
  sheet.getRange(1, 1, 2, 1).setFontWeight('bold');
}
