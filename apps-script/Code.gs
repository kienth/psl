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
    if (body.action === "requestMemberPin") {
      const result = handleRequestMemberPin(body);
      return jsonResponse(result);
    }
    if (body.action === "verifyMemberPin") {
      const result = handleVerifyMemberPin(body);
      return jsonResponse(result);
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
 * to grant Google Sheets + Google Drive + Mail permissions and pre-create the attachments folder.
 */
function authorizePermissions() {
  SpreadsheetApp.getActiveSpreadsheet().getName();
  const folder = getOrCreateAttachmentFolder();
  const mailQuota = MailApp.getRemainingDailyQuota();
  Logger.log(
    "Authorized! Folder ready: " +
      folder.getUrl() +
      " | Remaining daily email quota: " +
      mailQuota
  );
}

const PIN_TTL_SECONDS = 600; // 10 minutes
const PIN_COOLDOWN_SECONDS = 45; // resend cooldown
const PIN_MAX_ATTEMPTS = 5;

function sha256Hex(input) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(input),
    Utilities.Charset.UTF_8
  );
  return digest
    .map(function (b) {
      const v = b < 0 ? b + 256 : b;
      return (v < 16 ? "0" : "") + v.toString(16);
    })
    .join("");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function maskEmailAddress(email) {
  const parts = String(email).split("@");
  if (parts.length !== 2) return email;
  const local = parts[0];
  const domain = parts[1];
  const visible =
    local.length <= 2
      ? local.charAt(0) + "*"
      : local.charAt(0) +
        "*".repeat(Math.min(4, Math.max(2, local.length - 2))) +
        local.charAt(local.length - 1);
  return visible + "@" + domain;
}

function findMemberByEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return null;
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
  for (var i = 0; i < members.length; i++) {
    const m = members[i];
    if (String(m.email || "").trim().toLowerCase() === normalized) {
      return m;
    }
  }
  return null;
}

function getCoopNameFromSettings() {
  const settingsRows = readSheetObjects(SHEETS.SETTINGS, ["key", "value"]);
  for (var i = 0; i < settingsRows.length; i++) {
    if (settingsRows[i].key === "coopName" && settingsRows[i].value) {
      return String(settingsRows[i].value);
    }
  }
  return "PSL Cooperative";
}

function handleRequestMemberPin(body) {
  const email = String(body.email || "").trim().toLowerCase();
  if (!email || email.indexOf("@") === -1) {
    return { error: "Please enter a valid email address." };
  }

  const member = findMemberByEmail(email);
  if (!member) {
    return {
      error:
        "No member account is assigned to this email address. Please contact a cooperative officer.",
    };
  }
  if (String(member.status || "active").toLowerCase() === "inactive") {
    return {
      error:
        "This member account is currently inactive. Please contact a cooperative officer.",
    };
  }

  const cache = CacheService.getScriptCache();
  const cooldownKey = "pin_cd_" + sha256Hex(email).slice(0, 24);
  const existingCooldown = cache.get(cooldownKey);
  if (existingCooldown) {
    const remaining = Math.max(
      1,
      Math.ceil((Number(existingCooldown) - Date.now()) / 1000)
    );
    return {
      error:
        "A PIN was recently sent. Please wait " +
        remaining +
        "s before requesting another code.",
      retryAfterSeconds: remaining,
    };
  }

  const pin = String(Math.floor(100000 + Math.random() * 900000));
  const otpKey = "pin_otp_" + sha256Hex(email).slice(0, 24);
  const expiresAt = Date.now() + PIN_TTL_SECONDS * 1000;
  const record = {
    hash: sha256Hex(email + ":" + pin),
    memberId: String(member.id),
    attempts: 0,
    expiresAt: expiresAt,
  };

  const coopName = getCoopNameFromSettings();
  const memberName = String(member.name || "Member");
  const subject = coopName + " — Your Login Verification PIN: " + pin;
  const plainBody =
    "Hello " +
    memberName +
    ",\n\n" +
    "Your one-time Member Portal verification PIN is: " +
    pin +
    "\n\n" +
    "This PIN expires in 10 minutes. Do not share this code with anyone.\n" +
    "If you did not try to sign in, you can safely ignore this email.\n\n" +
    "— " +
    coopName;

  const safeCoopName = escapeHtml(coopName);
  const safeMemberName = escapeHtml(memberName);
  const htmlBody =
    '<div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:16px;">' +
    '<div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:28px;box-shadow:0 2px 8px rgba(15,23,42,0.04);">' +
    '<div style="font-size:13px;font-weight:700;color:#0f766e;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:6px;">' +
    safeCoopName +
    "</div>" +
    '<h2 style="margin:0 0 10px;font-size:20px;color:#0f172a;">Member Portal Verification PIN</h2>' +
    '<p style="margin:0 0 18px;font-size:14px;color:#475569;line-height:1.5;">Hello <strong>' +
    safeMemberName +
    "</strong>, enter the 6-digit PIN below to complete your sign-in:</p>" +
    '<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:18px;text-align:center;margin:0 0 18px;">' +
    '<span style="font-family:monospace;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#0f766e;">' +
    pin +
    "</span>" +
    "</div>" +
    '<p style="margin:0 0 8px;font-size:12px;color:#64748b;">This code expires in <strong>10 minutes</strong> and can only be used once.</p>' +
    '<p style="margin:0;font-size:12px;color:#94a3b8;">If you did not request this PIN, you can safely ignore this email.</p>' +
    "</div></div>";

  MailApp.sendEmail({
    to: email,
    subject: subject,
    body: plainBody,
    htmlBody: htmlBody,
    name: coopName,
  });

  cache.put(otpKey, JSON.stringify(record), PIN_TTL_SECONDS);
  cache.put(
    cooldownKey,
    String(Date.now() + PIN_COOLDOWN_SECONDS * 1000),
    PIN_COOLDOWN_SECONDS
  );

  return {
    status: "ok",
    expiresInSeconds: PIN_TTL_SECONDS,
    cooldownSeconds: PIN_COOLDOWN_SECONDS,
    maskedEmail: maskEmailAddress(email),
  };
}

function handleVerifyMemberPin(body) {
  const email = String(body.email || "").trim().toLowerCase();
  const pin = String(body.pin || "").replace(/\D/g, "");

  if (!email || pin.length !== 6) {
    return { error: "Please enter the complete 6-digit PIN code." };
  }

  const cache = CacheService.getScriptCache();
  const otpKey = "pin_otp_" + sha256Hex(email).slice(0, 24);
  const raw = cache.get(otpKey);
  if (!raw) {
    return {
      error:
        "Your PIN code has expired or was not found. Please request a new PIN.",
    };
  }

  const record = JSON.parse(raw);
  if (Date.now() > Number(record.expiresAt || 0)) {
    cache.remove(otpKey);
    return {
      error: "Your PIN code has expired. Please request a new PIN.",
    };
  }

  const expectedHash = sha256Hex(email + ":" + pin);
  if (expectedHash !== record.hash) {
    const nextAttempts = Number(record.attempts || 0) + 1;
    if (nextAttempts >= PIN_MAX_ATTEMPTS) {
      cache.remove(otpKey);
      return {
        error:
          "Too many incorrect attempts. Please request a new PIN code.",
      };
    }
    record.attempts = nextAttempts;
    const remainingTtl = Math.max(
      10,
      Math.ceil((Number(record.expiresAt) - Date.now()) / 1000)
    );
    cache.put(otpKey, JSON.stringify(record), remainingTtl);
    const left = PIN_MAX_ATTEMPTS - nextAttempts;
    return {
      error:
        "Incorrect PIN code. " +
        left +
        " attempt" +
        (left === 1 ? "" : "s") +
        " remaining.",
    };
  }

  cache.remove(otpKey);

  const member = findMemberByEmail(email);
  if (!member || String(member.status || "active").toLowerCase() === "inactive") {
    return {
      error:
        "This member account is no longer active. Please contact a cooperative officer.",
    };
  }

  return {
    status: "ok",
    memberId: String(member.id),
    email: email,
  };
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
