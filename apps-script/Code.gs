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
    const params = (e && e.parameter) || {};
    const action = params.action || "getAll";
    if (action === "getAll") {
      const data = readAllData();
      return jsonResponse(data);
    }
    if (action === "emailAction") {
      return handleEmailActionGet(params);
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
      const props = PropertiesService.getScriptProperties();
      if (body.webAppUrl) {
        props.setProperty("WEB_APP_URL", String(body.webAppUrl).trim());
      }
      if (body.frontendUrl) {
        const incomingFront = String(body.frontendUrl).trim().replace(/\/+$/, "");
        const existingFront = props.getProperty("FRONTEND_URL") || "";
        // Prefer saving HTTPS production URL so local dev does not overwrite live site URL
        if (
          incomingFront.indexOf("https://") === 0 ||
          !existingFront ||
          existingFront.indexOf("https://") !== 0
        ) {
          props.setProperty("FRONTEND_URL", incomingFront);
        }
      }
      var prevData = null;
      try {
        prevData = readAllData();
      } catch (readErr) {
        Logger.log("Pre-sync read skipped: " + readErr);
      }
      writeAllData(body.payload);
      if (prevData) {
        try {
          sendDiffEmailNotifications(
            prevData,
            body.payload,
            body.webAppUrl,
            body.frontendUrl
          );
        } catch (mailErr) {
          Logger.log("Email notification error: " + mailErr);
        }
      }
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
    "isAdmin",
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
    "isAdmin",
  ]).map(function (m) {
    m.isAdmin =
      m.isAdmin === true ||
      String(m.isAdmin || "").trim().toLowerCase() === "true";
    return m;
  });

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
    [
      "id",
      "memberCode",
      "name",
      "email",
      "phone",
      "joinedDate",
      "status",
      "loanDueLabel",
      "isAdmin",
    ],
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

/* =========================================================
   Email Notifications & One-Click Admin Approval Links
   ========================================================= */

function getEmailActionSecret() {
  const props = PropertiesService.getScriptProperties();
  var secret = props.getProperty("EMAIL_ACTION_SECRET");
  if (!secret) {
    secret = Utilities.getUuid() + "-" + Utilities.getUuid();
    props.setProperty("EMAIL_ACTION_SECRET", secret);
  }
  return secret;
}

function signEmailActionToken(kind, id, decision) {
  const secret = getEmailActionSecret();
  return sha256Hex(
    secret + ":" + String(kind) + ":" + String(id) + ":" + String(decision)
  ).slice(0, 32);
}

function verifyEmailActionToken(kind, id, decision, token) {
  if (!token) return false;
  return signEmailActionToken(kind, id, decision) === String(token);
}

function getWebAppBaseUrl(overrideUrl) {
  if (overrideUrl && String(overrideUrl).trim()) {
    return String(overrideUrl).trim();
  }
  const saved = PropertiesService.getScriptProperties().getProperty("WEB_APP_URL");
  if (saved && saved.trim()) return saved.trim();
  try {
    return ScriptApp.getService().getUrl() || "";
  } catch (e) {
    return "";
  }
}

function getFrontendBaseUrl(overrideUrl) {
  const saved = (
    PropertiesService.getScriptProperties().getProperty("FRONTEND_URL") || ""
  )
    .trim()
    .replace(/\/+$/, "");
  const candidate = String(overrideUrl || "")
    .trim()
    .replace(/\/+$/, "");
  if (candidate && candidate.indexOf("https://") === 0) return candidate;
  if (saved && saved.indexOf("https://") === 0) return saved;
  if (candidate) return candidate;
  if (saved) return saved;
  return "https://kienth.github.io/psl";
}

function getAdminNotificationEmails(settings, members) {
  const seen = {};
  const list = [];
  function addEmail(raw) {
    const clean = String(raw || "").trim().toLowerCase();
    if (clean && clean.indexOf("@") !== -1 && !seen[clean]) {
      seen[clean] = true;
      list.push(clean);
    }
  }

  const configured =
    settings && settings.adminEmail ? String(settings.adminEmail).trim() : "";
  if (configured) {
    addEmail(configured);
  } else {
    try {
      addEmail(Session.getEffectiveUser().getEmail());
    } catch (e) {
      // ignore
    }
  }

  // Also include every active member assigned as Admin
  (members || []).forEach(function (m) {
    const isAdmin =
      m.isAdmin === true ||
      String(m.isAdmin || "").trim().toLowerCase() === "true";
    const isActive =
      String(m.status || "active").trim().toLowerCase() !== "inactive";
    if (isAdmin && isActive && m.email) {
      addEmail(m.email);
    }
  });

  return list;
}

function todayManilaYmd() {
  return Utilities.formatDate(new Date(), "Asia/Manila", "yyyy-MM-dd");
}

function formatMoneyGas(amount, sym) {
  const n = Number(amount) || 0;
  const fixed = Math.abs(n).toFixed(2);
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (n < 0 ? "-" : "") + (sym || "₱") + parts.join(".");
}

function buildEmailActionUrl(baseUrl, kind, id, decision) {
  const sep = baseUrl.indexOf("?") === -1 ? "?" : "&";
  const token = signEmailActionToken(kind, id, decision);
  return (
    baseUrl +
    sep +
    "action=emailAction" +
    "&kind=" +
    encodeURIComponent(kind) +
    "&id=" +
    encodeURIComponent(id) +
    "&decision=" +
    encodeURIComponent(decision) +
    "&token=" +
    encodeURIComponent(token)
  );
}

function sendAdminRequestEmail(opts) {
  const adminEmails = getAdminNotificationEmails(opts.settings, opts.members);
  if (!adminEmails || adminEmails.length === 0) return;

  const coopName = String(
    (opts.settings && opts.settings.coopName) || "PSL Cooperative"
  );
  const safeCoop = escapeHtml(coopName);
  const safeMember = escapeHtml(opts.memberName);
  const safeCode = escapeHtml(opts.memberCode || "");
  const safeType = escapeHtml(opts.typeLabel);
  const safeAmount = escapeHtml(opts.amountLabel);
  const safeNotes = escapeHtml(opts.notes || "—");
  const safeDate = escapeHtml(opts.date || todayManilaYmd());

  const baseUrl = getWebAppBaseUrl(opts.webAppUrl);
  const approveUrl = baseUrl
    ? buildEmailActionUrl(baseUrl, opts.kind, opts.id, "approve")
    : "";
  const rejectUrl = baseUrl
    ? buildEmailActionUrl(baseUrl, opts.kind, opts.id, "reject")
    : "";

  const approveLabel =
    opts.kind === "loan"
      ? "Approve Loan"
      : opts.kind === "share"
      ? "Confirm Share"
      : "Confirm Repayment";

  const viewAppUrl = opts.viewUrl || "";
  const viewAppLabel =
    opts.kind === "loan"
      ? "Open Loan in App"
      : opts.kind === "share"
      ? "Open in Shares Tab"
      : "Open in Loans Tab";

  const receiptHtml = opts.attachmentUrl
    ? '<p style="margin:12px 0 0;font-size:13px;"><a href="' +
      escapeHtml(opts.attachmentUrl) +
      '" style="color:#0f766e;font-weight:600;text-decoration:underline;">View Uploaded Receipt Attachment</a></p>'
    : "";

  const buttonsHtml =
    approveUrl && rejectUrl
      ? '<div style="margin:22px 0 12px;">' +
        '<a href="' +
        approveUrl +
        '" style="display:inline-block;background:#059669;color:#ffffff;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px;text-decoration:none;margin:0 8px 8px 0;">' +
        escapeHtml(approveLabel) +
        "</a>" +
        '<a href="' +
        rejectUrl +
        '" style="display:inline-block;background:#ffffff;color:#dc2626;border:1px solid #fecaca;font-weight:700;font-size:14px;padding:11px 18px;border-radius:10px;text-decoration:none;margin:0 8px 8px 0;">Reject</a>' +
        (viewAppUrl
          ? '<a href="' +
            escapeHtml(viewAppUrl) +
            '" style="display:inline-block;background:#f0fdfa;color:#0f766e;border:1px solid #99f6e4;font-weight:700;font-size:13px;padding:11px 16px;border-radius:10px;text-decoration:none;margin:0 0 8px 0;">' +
            escapeHtml(viewAppLabel) +
            " &rarr;</a>"
          : "") +
        "</div>" +
        '<p style="margin:0;font-size:11px;color:#64748b;">Clicking Approve/Confirm or Reject updates Google Sheets immediately and automatically emails the member — or open directly in the app.</p>'
      : "";

  const htmlBody =
    '<div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:16px;">' +
    '<div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:26px;box-shadow:0 2px 8px rgba(15,23,42,0.04);">' +
    '<div style="font-size:12px;font-weight:700;color:#0f766e;letter-spacing:0.05em;text-transform:uppercase;margin-bottom:6px;">' +
    safeCoop +
    " • Action Required</div>" +
    '<h2 style="margin:0 0 14px;font-size:20px;color:#0f172a;">New ' +
    safeType +
    "</h2>" +
    '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:14px;">' +
    '<div style="font-size:13px;color:#475569;margin-bottom:6px;"><strong>Member:</strong> ' +
    safeMember +
    (safeCode ? " (" + safeCode + ")" : "") +
    "</div>" +
    '<div style="font-size:13px;color:#475569;margin-bottom:6px;"><strong>Amount:</strong> <span style="font-size:16px;font-weight:700;color:#0f172a;">' +
    safeAmount +
    "</span></div>" +
    '<div style="font-size:13px;color:#475569;margin-bottom:6px;"><strong>Date Filed:</strong> ' +
    safeDate +
    "</div>" +
    '<div style="font-size:13px;color:#475569;"><strong>Notes / Purpose:</strong> ' +
    safeNotes +
    "</div>" +
    receiptHtml +
    "</div>" +
    buttonsHtml +
    "</div></div>";

  const plainBody =
    coopName +
    " — New " +
    opts.typeLabel +
    "\n\n" +
    "Member: " +
    opts.memberName +
    (opts.memberCode ? " (" + opts.memberCode + ")" : "") +
    "\nAmount: " +
    opts.amountLabel +
    "\nDate: " +
    (opts.date || todayManilaYmd()) +
    "\nNotes: " +
    (opts.notes || "—") +
    (opts.attachmentUrl ? "\nReceipt: " + opts.attachmentUrl : "") +
    (approveUrl ? "\n\n" + approveLabel + ": " + approveUrl : "") +
    (rejectUrl ? "\nReject: " + rejectUrl : "") +
    (viewAppUrl ? "\n" + viewAppLabel + ": " + viewAppUrl : "");

  MailApp.sendEmail({
    to: adminEmails.join(","),
    subject:
      "[" +
      coopName +
      "] New " +
      opts.typeLabel +
      " — " +
      opts.memberName +
      " (" +
      opts.amountLabel +
      ")",
    body: plainBody,
    htmlBody: htmlBody,
    name: coopName,
  });
}

function sendMemberStatusEmail(opts) {
  const memberEmail = String(opts.memberEmail || "").trim();
  if (!memberEmail || memberEmail.indexOf("@") === -1) return;

  const coopName = String(
    (opts.settings && opts.settings.coopName) || "PSL Cooperative"
  );
  const safeCoop = escapeHtml(coopName);
  const safeMember = escapeHtml(opts.memberName || "Member");
  const safeTitle = escapeHtml(opts.title);
  const safeMessage = escapeHtml(opts.message);
  const safeAmount = escapeHtml(opts.amountLabel || "");
  const safeExtra = opts.extraLine ? escapeHtml(opts.extraLine) : "";

  const accentBg =
    opts.tone === "success"
      ? "#ecfdf5"
      : opts.tone === "error"
      ? "#fef2f2"
      : "#f0f9ff";
  const accentBorder =
    opts.tone === "success"
      ? "#a7f3d0"
      : opts.tone === "error"
      ? "#fecaca"
      : "#bae6fd";
  const accentText =
    opts.tone === "success"
      ? "#047857"
      : opts.tone === "error"
      ? "#b91c1c"
      : "#0369a1";

  const viewUrl = opts.viewUrl || "";
  const viewLabel = opts.viewLabel || "Open Member Portal";

  const htmlBody =
    '<div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:500px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:16px;">' +
    '<div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:26px;box-shadow:0 2px 8px rgba(15,23,42,0.04);">' +
    '<div style="font-size:12px;font-weight:700;color:#0f766e;letter-spacing:0.05em;text-transform:uppercase;margin-bottom:6px;">' +
    safeCoop +
    "</div>" +
    '<h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">' +
    safeTitle +
    "</h2>" +
    '<p style="margin:0 0 14px;font-size:14px;color:#475569;line-height:1.5;">Hello <strong>' +
    safeMember +
    "</strong>,</p>" +
    '<div style="background:' +
    accentBg +
    ";border:1px solid " +
    accentBorder +
    ';border-radius:12px;padding:16px;margin-bottom:18px;">' +
    '<div style="font-size:14px;font-weight:600;color:' +
    accentText +
    ';margin-bottom:6px;">' +
    safeMessage +
    "</div>" +
    (safeAmount
      ? '<div style="font-size:18px;font-weight:800;color:#0f172a;">' +
        safeAmount +
        "</div>"
      : "") +
    (safeExtra
      ? '<div style="font-size:13px;color:#334155;margin-top:6px;">' +
        safeExtra +
        "</div>"
      : "") +
    "</div>" +
    (viewUrl
      ? '<div style="margin:0 0 14px;">' +
        '<a href="' +
        escapeHtml(viewUrl) +
        '" style="display:inline-block;background:#0f766e;color:#ffffff;font-weight:700;font-size:14px;padding:11px 20px;border-radius:10px;text-decoration:none;">' +
        escapeHtml(viewLabel) +
        " &rarr;</a></div>"
      : "") +
    '<p style="margin:0;font-size:12px;color:#94a3b8;">Opens directly to this section in your Member Portal.</p>' +
    "</div></div>";

  const plainBody =
    "Hello " +
    (opts.memberName || "Member") +
    ",\n\n" +
    opts.title +
    "\n" +
    opts.message +
    (opts.amountLabel ? "\nAmount: " + opts.amountLabel : "") +
    (opts.extraLine ? "\n" + opts.extraLine : "") +
    (viewUrl ? "\n\n" + viewLabel + ": " + viewUrl : "") +
    "\n\n— " +
    coopName;

  MailApp.sendEmail({
    to: memberEmail,
    subject: "[" + coopName + "] " + opts.title,
    body: plainBody,
    htmlBody: htmlBody,
    name: coopName,
  });
}

function sendDiffEmailNotifications(prevData, nextData, webAppUrl, frontendUrl) {
  const settings = nextData.settings || prevData.settings || {};
  const sym = settings.currencySymbol || "₱";
  const shareValue = Number(settings.shareValue) || 500;
  const frontBase = getFrontendBaseUrl(frontendUrl);

  const memberById = {};
  (prevData.members || []).forEach(function (m) {
    memberById[String(m.id)] = m;
  });
  (nextData.members || []).forEach(function (m) {
    memberById[String(m.id)] = m;
  });

  // --- Diff Shares ---
  const prevSharesById = {};
  (prevData.shares || []).forEach(function (s) {
    prevSharesById[String(s.id)] = s;
  });

  (nextData.shares || []).forEach(function (sh) {
    const id = String(sh.id);
    const before = prevSharesById[id];
    const member = memberById[String(sh.memberId)] || {};
    const memberName = String(member.name || "Member");
    const memberCode = String(member.memberCode || "");
    const memberEmail = String(member.email || "");
    const amountLabel =
      "+" +
      Number(sh.shares || 0) +
      " share(s) (" +
      formatMoneyGas(Number(sh.shares || 0) * shareValue, sym) +
      ")";

    if (!before && sh.status === "pending") {
      sendAdminRequestEmail({
        settings: settings,
        members: nextData.members || [],
        webAppUrl: webAppUrl,
        viewUrl:
          frontBase +
          "/?tab=shares&member=" +
          encodeURIComponent(String(sh.memberId)) +
          "&type=" +
          encodeURIComponent(String(sh.type || "in")),
        kind: "share",
        id: id,
        typeLabel: "Share Deposit Request",
        memberName: memberName,
        memberCode: memberCode,
        amountLabel: amountLabel,
        date: String(sh.date || ""),
        notes: String(sh.notes || ""),
        attachmentUrl: sh.attachmentUrl ? String(sh.attachmentUrl) : "",
      });
    } else if (before && before.status !== sh.status) {
      if (sh.status === "approved") {
        sendMemberStatusEmail({
          settings: settings,
          memberEmail: memberEmail,
          memberName: memberName,
          title: "Share Deposit Confirmed",
          message: "Your share deposit has been verified and confirmed.",
          amountLabel: amountLabel,
          viewUrl: frontBase + "/member/?history=shares",
          viewLabel: "View My Shares",
          tone: "success",
        });
      } else if (sh.status === "rejected") {
        sendMemberStatusEmail({
          settings: settings,
          memberEmail: memberEmail,
          memberName: memberName,
          title: "Share Deposit Not Approved",
          message:
            "Your recent share deposit request was not approved. Please contact a cooperative officer for details.",
          amountLabel: amountLabel,
          viewUrl: frontBase + "/member/?history=shares",
          viewLabel: "View My Shares",
          tone: "error",
        });
      }
    }
  });

  // --- Diff Loans & Repayments ---
  const prevLoansById = {};
  (prevData.loans || []).forEach(function (l) {
    prevLoansById[String(l.id)] = l;
  });

  (nextData.loans || []).forEach(function (ln) {
    if (ln.type === "interest") return;
    const id = String(ln.id);
    const before = prevLoansById[id];
    const member = memberById[String(ln.memberId)] || {};
    const memberName = String(member.name || "Member");
    const memberCode = String(member.memberCode || "");
    const memberEmail = String(member.email || "");
    const amountLabel = formatMoneyGas(ln.amount, sym);

    if (!before && ln.status === "pending") {
      const adminDeepLink =
        ln.type === "repayment"
          ? frontBase +
            "/?tab=loans&subtab=pending&member=" +
            encodeURIComponent(String(ln.memberId))
          : frontBase +
            "/?tab=loans&subtab=pending&member=" +
            encodeURIComponent(String(ln.memberId)) +
            "&loanId=" +
            encodeURIComponent(id);
      sendAdminRequestEmail({
        settings: settings,
        members: nextData.members || [],
        webAppUrl: webAppUrl,
        viewUrl: adminDeepLink,
        kind: ln.type === "repayment" ? "repayment" : "loan",
        id: id,
        typeLabel:
          ln.type === "repayment" ? "Loan Repayment Proof" : "Loan Request",
        memberName: memberName,
        memberCode: memberCode,
        amountLabel: amountLabel,
        date: String(ln.date || ""),
        notes: String(ln.purpose || ""),
        attachmentUrl: ln.attachmentUrl ? String(ln.attachmentUrl) : "",
      });
    } else if (before && before.status !== ln.status) {
      if (ln.type === "loan") {
        if (ln.status === "approved") {
          sendMemberStatusEmail({
            settings: settings,
            memberEmail: memberEmail,
            memberName: memberName,
            title: "Loan Request Approved",
            message: "Your loan request has been approved.",
            amountLabel: amountLabel,
            extraLine: ln.dueDate ? "Loan Due Date: " + String(ln.dueDate) : "",
            viewUrl: frontBase + "/member/?history=loans",
            viewLabel: "View My Loans",
            tone: "success",
          });
        } else if (ln.status === "rejected") {
          sendMemberStatusEmail({
            settings: settings,
            memberEmail: memberEmail,
            memberName: memberName,
            title: "Loan Request Declined",
            message:
              "Your loan request was declined. Please contact a cooperative officer for details.",
            amountLabel: amountLabel,
            viewUrl: frontBase + "/member/?history=loans",
            viewLabel: "View My Loans",
            tone: "error",
          });
        }
      } else if (ln.type === "repayment") {
        if (ln.status === "paid" || ln.status === "approved") {
          sendMemberStatusEmail({
            settings: settings,
            memberEmail: memberEmail,
            memberName: memberName,
            title: "Loan Repayment Confirmed",
            message:
              "Your loan repayment has been confirmed and applied to your balance.",
            amountLabel: amountLabel,
            viewUrl: frontBase + "/member/?history=repayments",
            viewLabel: "View My Repayments",
            tone: "success",
          });
        } else if (ln.status === "rejected") {
          sendMemberStatusEmail({
            settings: settings,
            memberEmail: memberEmail,
            memberName: memberName,
            title: "Loan Repayment Not Confirmed",
            message:
              "Your loan repayment proof could not be confirmed. Please contact a cooperative officer.",
            amountLabel: amountLabel,
            viewUrl: frontBase + "/member/?history=repayments",
            viewLabel: "View My Repayments",
            tone: "error",
          });
        }
      }
    }
  });
}

function renderActionHtmlPage(title, heading, message, tone, extraHtml) {
  const color =
    tone === "success" ? "#059669" : tone === "error" ? "#dc2626" : "#0f766e";
  const bg =
    tone === "success" ? "#ecfdf5" : tone === "error" ? "#fef2f2" : "#f0fdfa";
  const html =
    '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<title>" +
    escapeHtml(title) +
    "</title></head>" +
    '<body style="margin:0;padding:24px;background:#f5f7fa;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:90vh;">' +
    '<div style="max-width:460px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;box-shadow:0 10px 30px rgba(15,23,42,0.07);text-align:center;">' +
    '<div style="display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:14px;background:' +
    bg +
    ";color:" +
    color +
    ';font-size:26px;font-weight:800;margin-bottom:14px;">' +
    (tone === "success" ? "&#10003;" : tone === "error" ? "&#10005;" : "&#8505;") +
    "</div>" +
    '<h1 style="margin:0 0 8px;font-size:21px;font-weight:800;color:#0f172a;">' +
    escapeHtml(heading) +
    "</h1>" +
    '<p style="margin:0 0 16px;font-size:14px;color:#475569;line-height:1.55;">' +
    escapeHtml(message) +
    "</p>" +
    (extraHtml || "") +
    '<p style="margin:18px 0 0;font-size:12px;color:#94a3b8;">You may close this tab now.</p>' +
    "</div></body></html>";

  return HtmlService.createHtmlOutput(html)
    .setTitle(title)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function handleEmailActionGet(params) {
  const kind = String(params.kind || "");
  const id = String(params.id || "");
  const decision = String(params.decision || "");
  const token = String(params.token || "");

  if (
    !kind ||
    !id ||
    !decision ||
    !verifyEmailActionToken(kind, id, decision, token)
  ) {
    return renderActionHtmlPage(
      "Invalid Link",
      "Invalid or Expired Link",
      "This approval link could not be verified. Please check your latest email or review the request in the Admin Dashboard.",
      "error"
    );
  }

  const data = readAllData();
  const settings = data.settings || {};
  const coopName = String(settings.coopName || "PSL Cooperative");
  const sym = settings.currencySymbol || "₱";
  const shareValue = Number(settings.shareValue) || 500;
  const frontBase = getFrontendBaseUrl();

  const memberById = {};
  (data.members || []).forEach(function (m) {
    memberById[String(m.id)] = m;
  });

  if (kind === "share") {
    var shareTarget = null;
    for (var i = 0; i < data.shares.length; i++) {
      if (String(data.shares[i].id) === id) {
        shareTarget = data.shares[i];
        break;
      }
    }
    if (!shareTarget) {
      return renderActionHtmlPage(
        coopName,
        "Request Not Found",
        "This share deposit record no longer exists in Google Sheets.",
        "error"
      );
    }
    if (shareTarget.status !== "pending") {
      return renderActionHtmlPage(
        coopName,
        "Already Processed",
        "This share deposit request was already marked as " +
          String(shareTarget.status).toUpperCase() +
          ".",
        "info"
      );
    }

    const nextStatus = decision === "approve" ? "approved" : "rejected";
    shareTarget.status = nextStatus;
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
      data.shares
    );

    const member = memberById[String(shareTarget.memberId)] || {};
    const amountLabel =
      "+" +
      Number(shareTarget.shares || 0) +
      " share(s) (" +
      formatMoneyGas(Number(shareTarget.shares || 0) * shareValue, sym) +
      ")";

    try {
      sendMemberStatusEmail({
        settings: settings,
        memberEmail: member.email,
        memberName: member.name,
        title:
          nextStatus === "approved"
            ? "Share Deposit Confirmed"
            : "Share Deposit Not Approved",
        message:
          nextStatus === "approved"
            ? "Your share deposit has been verified and confirmed."
            : "Your share deposit request was not approved. Please contact a cooperative officer.",
        amountLabel: amountLabel,
        viewUrl: frontBase + "/member/?history=shares",
        viewLabel: "View My Shares",
        tone: nextStatus === "approved" ? "success" : "error",
      });
    } catch (mailErr) {
      Logger.log("Member email failed: " + mailErr);
    }

    const shareDeepLink =
      frontBase +
      "/?tab=shares&member=" +
      encodeURIComponent(String(shareTarget.memberId));
    return renderActionHtmlPage(
      coopName,
      nextStatus === "approved"
        ? "Share Deposit Confirmed"
        : "Share Deposit Rejected",
      (member.name || "Member") +
        " — " +
        amountLabel +
        " has been updated in Google Sheets" +
        (member.email ? " and the member has been notified via email." : "."),
      nextStatus === "approved" ? "success" : "error",
      '<div style="margin-top:12px;"><a href="' +
        escapeHtml(shareDeepLink) +
        '" style="display:inline-block;background:#0f766e;color:#ffffff;font-weight:700;font-size:13px;padding:10px 18px;border-radius:10px;text-decoration:none;">Open in Shares Tab &rarr;</a></div>'
    );
  }

  if (kind === "loan" || kind === "repayment") {
    var loanTarget = null;
    for (var j = 0; j < data.loans.length; j++) {
      if (String(data.loans[j].id) === id) {
        loanTarget = data.loans[j];
        break;
      }
    }
    if (!loanTarget) {
      return renderActionHtmlPage(
        coopName,
        "Request Not Found",
        "This loan/repayment record no longer exists in Google Sheets.",
        "error"
      );
    }

    const member = memberById[String(loanTarget.memberId)] || {};
    const amountLabel = formatMoneyGas(loanTarget.amount, sym);

    // Optional due date update right after 1-click approval
    if (kind === "loan" && decision === "updateDue") {
      const newDue = String(params.dueDate || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(newDue)) {
        return renderActionHtmlPage(
          coopName,
          "Invalid Due Date",
          "Please select a valid date (YYYY-MM-DD).",
          "error"
        );
      }
      loanTarget.dueDate = newDue;
      if (member && member.id) {
        member.loanDueLabel = newDue;
        writeSheetObjects(
          SHEETS.MEMBERS,
          [
            "id",
            "memberCode",
            "name",
            "email",
            "phone",
            "joinedDate",
            "status",
            "loanDueLabel",
            "isAdmin",
          ],
          data.members
        );
      }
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
        data.loans
      );

      try {
        sendMemberStatusEmail({
          settings: settings,
          memberEmail: member.email,
          memberName: member.name,
          title: "Loan Due Date Updated",
          message: "Your approved loan due date has been updated.",
          amountLabel: amountLabel,
          extraLine: "Updated Due Date: " + newDue,
          viewUrl: frontBase + "/member/?history=loans",
          viewLabel: "View My Loans",
          tone: "info",
        });
      } catch (mailErr) {
        Logger.log("Member due update email failed: " + mailErr);
      }

      const updatedLoanUrl =
        frontBase +
        "/?tab=loans&subtab=loans&member=" +
        encodeURIComponent(String(loanTarget.memberId)) +
        "&loanId=" +
        encodeURIComponent(id);
      return renderActionHtmlPage(
        coopName,
        "Due Date Updated",
        (member.name || "Member") +
          "'s " +
          amountLabel +
          " loan due date is now set to " +
          newDue +
          ".",
        "success",
        '<div style="margin-top:12px;"><a href="' +
          escapeHtml(updatedLoanUrl) +
          '" style="display:inline-block;background:#0f766e;color:#ffffff;font-weight:700;font-size:13px;padding:10px 18px;border-radius:10px;text-decoration:none;">View Loan Details &rarr;</a></div>'
      );
    }

    if (loanTarget.status !== "pending") {
      return renderActionHtmlPage(
        coopName,
        "Already Processed",
        "This request was already marked as " +
          String(loanTarget.status).toUpperCase() +
          ".",
        "info"
      );
    }

    const isApprove = decision === "approve";
    const nextLoanStatus =
      kind === "repayment"
        ? isApprove
          ? "paid"
          : "rejected"
        : isApprove
        ? "approved"
        : "rejected";

    loanTarget.status = nextLoanStatus;

    var assignedDue = "";
    if (kind === "loan" && isApprove) {
      assignedDue =
        loanTarget.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(String(loanTarget.dueDate))
          ? String(loanTarget.dueDate)
          : todayManilaYmd();
      loanTarget.dueDate = assignedDue;
      if (member && member.id) {
        member.loanDueLabel = assignedDue;
        writeSheetObjects(
          SHEETS.MEMBERS,
          [
            "id",
            "memberCode",
            "name",
            "email",
            "phone",
            "joinedDate",
            "status",
            "loanDueLabel",
            "isAdmin",
          ],
          data.members
        );
      }
    }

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
      data.loans
    );

    try {
      sendMemberStatusEmail({
        settings: settings,
        memberEmail: member.email,
        memberName: member.name,
        title:
          kind === "repayment"
            ? isApprove
              ? "Loan Repayment Confirmed"
              : "Loan Repayment Not Confirmed"
            : isApprove
            ? "Loan Request Approved"
            : "Loan Request Declined",
        message:
          kind === "repayment"
            ? isApprove
              ? "Your loan repayment has been confirmed and applied to your balance."
              : "Your loan repayment proof could not be confirmed."
            : isApprove
            ? "Your loan request has been approved."
            : "Your loan request was declined.",
        amountLabel: amountLabel,
        extraLine: assignedDue ? "Loan Due Date: " + assignedDue : "",
        viewUrl:
          frontBase +
          (kind === "repayment"
            ? "/member/?history=repayments"
            : "/member/?history=loans"),
        viewLabel:
          kind === "repayment" ? "View My Repayments" : "View My Loans",
        tone: isApprove ? "success" : "error",
      });
    } catch (mailErr) {
      Logger.log("Member email failed: " + mailErr);
    }

    const adminViewLink =
      kind === "repayment"
        ? frontBase +
          "/?tab=loans&subtab=repayments&member=" +
          encodeURIComponent(String(loanTarget.memberId))
        : frontBase +
          "/?tab=loans&subtab=loans&member=" +
          encodeURIComponent(String(loanTarget.memberId)) +
          "&loanId=" +
          encodeURIComponent(id);

    var extraDueForm =
      '<div style="margin-top:12px;"><a href="' +
      escapeHtml(adminViewLink) +
      '" style="display:inline-block;background:#0f766e;color:#ffffff;font-weight:700;font-size:13px;padding:10px 18px;border-radius:10px;text-decoration:none;">' +
      (kind === "repayment" ? "Open Repayments Tab" : "View Loan Details") +
      " &rarr;</a></div>";
    if (kind === "loan" && isApprove) {
      const baseUrl = getWebAppBaseUrl();
      const updateToken = signEmailActionToken("loan", id, "updateDue");
      if (baseUrl) {
        extraDueForm +=
          '<form method="GET" action="' +
          escapeHtml(baseUrl) +
          '" style="margin-top:16px;padding-top:16px;border-top:1px solid #e2e8f0;text-align:left;">' +
          '<input type="hidden" name="action" value="emailAction">' +
          '<input type="hidden" name="kind" value="loan">' +
          '<input type="hidden" name="id" value="' +
          escapeHtml(id) +
          '">' +
          '<input type="hidden" name="decision" value="updateDue">' +
          '<input type="hidden" name="token" value="' +
          escapeHtml(updateToken) +
          '">' +
          '<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">Need a different due date? (Optional)</label>' +
          '<div style="display:flex;gap:8px;">' +
          '<input type="date" name="dueDate" value="' +
          escapeHtml(assignedDue) +
          '" required style="flex:1;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;">' +
          '<button type="submit" style="background:#0f766e;color:#ffffff;border:none;border-radius:8px;padding:8px 14px;font-size:13px;font-weight:600;cursor:pointer;">Update</button>' +
          "</div></form>";
      }
    }

    return renderActionHtmlPage(
      coopName,
      kind === "repayment"
        ? isApprove
          ? "Repayment Confirmed"
          : "Repayment Rejected"
        : isApprove
        ? "Loan Approved"
        : "Loan Rejected",
      (member.name || "Member") +
        " — " +
        amountLabel +
        (assignedDue ? " (Due " + assignedDue + ")" : "") +
        " has been saved to Google Sheets" +
        (member.email ? " and the member has been emailed." : "."),
      isApprove ? "success" : "error",
      extraDueForm
    );
  }

  return renderActionHtmlPage(
    coopName,
    "Unsupported Request",
    "Unknown action type.",
    "error"
  );
}
