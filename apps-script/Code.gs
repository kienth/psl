/**
 * PSL Cooperative MVP — Google Apps Script Backend
 *
 * Setup instructions:
 * 1. Create a new Google Sheet.
 * 2. Open Extensions -> Apps Script.
 * 3. Replace the default Code.gs content with this file and Save.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL and paste it into the Co-op App Settings page
 *    (or set NEXT_PUBLIC_APPS_SCRIPT_URL in your GitHub Actions repository variables).
 */

const SHEETS = {
  SETTINGS: "Settings",
  MEMBERS: "Members",
  SHARES: "Shares",
  LOANS: "Loans",
};

const DRIVE_FOLDER_NAME = "PSL Cooperative Attachments";

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || "getAll";
    if (action === "getAll") {
      const data = readAllData();
      return jsonResponse(data);
    }
    return jsonResponse({ status: "ok", message: "PSL Coop API is live." });
  } catch (err) {
    return jsonResponse({ error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || "{}");
    if (body.action === "syncAll" && body.payload) {
      writeAllData(body.payload);
      return jsonResponse({ status: "ok", syncedAt: new Date().toISOString() });
    }
    if (body.action === "uploadAttachment") {
      const uploaded = saveAttachmentToDrive(body);
      return jsonResponse(uploaded);
    }
    return jsonResponse({ error: "Unknown action" });
  } catch (err) {
    return jsonResponse({ error: String(err) });
  }
}

function getOrCreateAttachmentFolder() {
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(DRIVE_FOLDER_NAME);
}

/**
 * Run this function ONCE inside the Apps Script editor (Select 'authorizePermissions' -> Run)
 * to grant Google Sheets + Google Drive permissions and pre-create the attachments folder.
 */
function authorizePermissions() {
  SpreadsheetApp.getActiveSpreadsheet().getName();
  const folder = getOrCreateAttachmentFolder();
  Logger.log("Authorized! Folder ready: " + folder.getUrl());
}

function saveAttachmentToDrive(body) {
  const base64Data = String(body.base64Data || "");
  if (!base64Data) {
    throw new Error("Missing base64Data for attachment upload.");
  }
  const mimeType = String(body.mimeType || "image/jpeg");
  const memberCode = String(body.memberCode || "MEMBER").replace(/[^a-zA-Z0-9_-]/g, "");
  const rawName = String(body.fileName || "receipt.jpg").replace(/[^a-zA-Z0-9._-]/g, "_");
  const timestamp = Utilities.formatDate(new Date(), "Asia/Manila", "yyyyMMdd_HHmmss");
  const finalName = memberCode + "_" + timestamp + "_" + rawName;

  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(bytes, mimeType, finalName);
  const folder = getOrCreateAttachmentFolder();
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const fileId = file.getId();
  return {
    status: "ok",
    fileId: fileId,
    fileName: finalName,
    url: "https://drive.google.com/file/d/" + fileId + "/view",
  };
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getOrCreateSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  }
  return sheet;
}

function readSheetObjects(name, headers) {
  const sheet = getOrCreateSheet(name, headers);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const cols = values[0];
  return values.slice(1).map(function (row) {
    const obj = {};
    cols.forEach(function (col, i) {
      obj[col] = row[i];
    });
    return obj;
  });
}

function writeSheetObjects(name, headers, items) {
  const sheet = getOrCreateSheet(name, headers);
  sheet.clearContents();
  const rows = [headers];
  items.forEach(function (item) {
    rows.push(
      headers.map(function (h) {
        return item[h] !== undefined && item[h] !== null ? item[h] : "";
      })
    );
  });
  sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
}

function readAllData() {
  const settingsRows = readSheetObjects(SHEETS.SETTINGS, ["key", "value"]);
  const settings = {};
  settingsRows.forEach(function (r) {
    if (
      r.key === "shareValue" ||
      r.key === "maxLoanMultiplier" ||
      r.key === "fiscalYear" ||
      r.key === "monthlyInterestRate" ||
      r.key === "adminFeeRate"
    ) {
      settings[r.key] = Number(r.value);
    } else if (r.key) {
      settings[r.key] = String(r.value);
    }
  });

  const members = readSheetObjects(SHEETS.MEMBERS, [
    "id",
    "memberCode",
    "name",
    "email",
    "phone",
    "joinedDate",
    "status",
    "loanDueLabel",
  ]);

  const shares = readSheetObjects(SHEETS.SHARES, [
    "id",
    "memberId",
    "type",
    "shares",
    "unitValue",
    "date",
    "notes",
    "status",
    "attachmentUrl",
    "attachmentName",
  ]).map(function (s) {
    s.shares = Number(s.shares);
    s.unitValue = Number(s.unitValue);
    if (!s.status) s.status = "approved";
    return s;
  });

  const loans = readSheetObjects(SHEETS.LOANS, [
    "id",
    "memberId",
    "type",
    "amount",
    "status",
    "date",
    "dueDate",
    "purpose",
    "attachmentUrl",
    "attachmentName",
    "adminFeeNote",
  ]).map(function (l) {
    l.amount = Number(l.amount);
    return l;
  });

  return {
    settings: settings,
    members: members,
    shares: shares,
    loans: loans,
  };
}

function writeAllData(payload) {
  const settingsObj = payload.settings || {};
  const settingsItems = Object.keys(settingsObj)
    .filter(function (k) {
      return k !== "appsScriptUrl";
    })
    .map(function (k) {
      return { key: k, value: settingsObj[k] };
    });

  writeSheetObjects(SHEETS.SETTINGS, ["key", "value"], settingsItems);
  writeSheetObjects(
    SHEETS.MEMBERS,
    ["id", "memberCode", "name", "email", "phone", "joinedDate", "status", "loanDueLabel"],
    payload.members || []
  );
  writeSheetObjects(
    SHEETS.SHARES,
    [
      "id",
      "memberId",
      "type",
      "shares",
      "unitValue",
      "date",
      "notes",
      "status",
      "attachmentUrl",
      "attachmentName",
    ],
    payload.shares || []
  );
  writeSheetObjects(
    SHEETS.LOANS,
    [
      "id",
      "memberId",
      "type",
      "amount",
      "status",
      "date",
      "dueDate",
      "purpose",
      "attachmentUrl",
      "attachmentName",
      "adminFeeNote",
    ],
    payload.loans || []
  );
}
