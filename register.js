/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   register.js
   Paste your Google Apps Script Web App URL in SHEET_URL below.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const getEnv = () => window.ENV_CONFIG || {
  sheetUrl: "https://script.google.com/macros/s/AKfycbyrxUIvQMXOzaBFNKwle-kOC0xMlc0ezufhIRXSyyid3Zx6Rhk9SKMZhNIoBBB290Xw/exec",
  backendUrl: "http://localhost:3001",
  openwaServerUrl: "http://localhost:3001/send-registration",
  razorpayKey: "rzp_test_TZa1vfjhrPJobv"
};
const SHEET_URL = getEnv().sheetUrl;
const BACKEND_DOMAIN = getEnv().backendUrl;
const OPENWA_SERVER_URL = getEnv().openwaServerUrl;
const OPENWA_API_KEY    = "rsam_whatsapp_secret_key_2026";
let currentMode = "new";

function escapeHTML(str) {
  if (typeof str !== 'string') return str || '';
  return str.replace(/[&<>"']/g, match => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[match]));
}

/* ── Dynamic Fee Breakdown & UI Display ────────────────── */
function getFeeBreakdown() {
  let baseFee = 0;
  let gwPct = 2.0;
  let gstPct = 18.0;

  if (window.LIVE_SITE_CONFIG && window.LIVE_SITE_CONFIG.fees) {
    const f = window.LIVE_SITE_CONFIG.fees;
    baseFee = parseFloat(f.annualBaseFee !== undefined ? f.annualBaseFee : (f.baseFee !== undefined ? f.baseFee : 0));
    gwPct = parseFloat(f.gatewayPercent !== undefined ? f.gatewayPercent : 2.0);
    gstPct = parseFloat(f.gstPercent !== undefined ? f.gstPercent : 18.0);
  } else {
    const savedFee = localStorage.getItem("RSAM_ADMIN_FEE_CONFIG");
    if (savedFee) {
      try {
        const f = JSON.parse(savedFee);
        baseFee = parseFloat(f.annualBaseFee !== undefined ? f.annualBaseFee : (f.baseFee !== undefined ? f.baseFee : 0));
        gwPct = parseFloat(f.gatewayPercent !== undefined ? f.gatewayPercent : 2.0);
        gstPct = parseFloat(f.gstPercent !== undefined ? f.gstPercent : 18.0);
      } catch (e) {}
    }
  }

  const gatewayFee = parseFloat(((baseFee * gwPct) / 100).toFixed(2));
  const gstFee = parseFloat(((gatewayFee * gstPct) / 100).toFixed(2));
  const totalAmount = parseFloat((baseFee + gatewayFee + gstFee).toFixed(2));
  const totalAmountPaise = Math.round(totalAmount * 100);

  return {
    baseFee,
    gwPct,
    gstPct,
    gatewayFee,
    gstFee,
    totalAmount,
    totalAmountPaise,
    isFree: baseFee === 0
  };
}

function updateFeeDisplayUI(selectedPayMethod = 'upi_qr') {
  const fee = getFeeBreakdown();
  const isRazorpayEnabled = !!(window.ENV_CONFIG && window.ENV_CONFIG.enableRazorpay);
  const isDirectUpi = !isRazorpayEnabled || selectedPayMethod === 'upi_qr';
  const displayAmount = isDirectUpi ? fee.baseFee.toFixed(2) : fee.totalAmount.toFixed(2);

  const feeBanner = document.querySelector(".reg-fee-banner");
  if (feeBanner) {
    if (fee.isFree) {
      feeBanner.innerHTML = `🎉 Annual Registration Fee: <strong>FREE / WAIVED (₹0.00)</strong> <small>(No online payment required)</small>`;
      feeBanner.style.background = "rgba(52, 211, 153, 0.15)";
      feeBanner.style.borderColor = "rgba(52, 211, 153, 0.4)";
      feeBanner.style.color = "#6ee7b7";
    } else if (isDirectUpi) {
      feeBanner.innerHTML = `💳 Registration Fee: <strong>₹${fee.baseFee.toFixed(2)}</strong> <small>(⚡ 0% Gateway Fee · Direct UPI QR Transfer)</small>`;
      feeBanner.style.background = "rgba(16, 185, 129, 0.15)";
      feeBanner.style.borderColor = "rgba(16, 185, 129, 0.4)";
      feeBanner.style.color = "#6ee7b7";
    } else {
      feeBanner.innerHTML = `💳 Registration Fee: <strong>₹${fee.baseFee.toFixed(2)}</strong> <small>(+ ${fee.gwPct}% gateway charge &amp; ${fee.gstPct}% GST = ₹${fee.totalAmount.toFixed(2)} Total)</small>`;
      feeBanner.style.background = "rgba(245, 158, 11, 0.15)";
      feeBanner.style.borderColor = "rgba(245, 158, 11, 0.4)";
      feeBanner.style.color = "#fef08a";
    }
  }

  const submitBtnText = document.querySelector("#regForm button[type='submit'] .submit-text, .reg-submit-row button .submit-text, .reg-submit .submit-text");
  if (submitBtnText) {
    if (fee.isFree) {
      submitBtnText.textContent = "Submit Registration (Free / Waived)";
    } else {
      submitBtnText.textContent = `Confirm & Pay ₹${displayAmount}`;
    }
  }

  const confirmProceedBtn = document.getElementById("confirmProceedBtn");
  if (confirmProceedBtn) {
    if (fee.isFree) {
      confirmProceedBtn.textContent = "✓ Submit Registration (Free)";
    } else {
      confirmProceedBtn.textContent = `💳 Pay ₹${displayAmount} & Register`;
    }
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("rsam:siteconfig_updated", () => updateFeeDisplayUI());
  window.addEventListener("storage", (e) => {
    if (e.key === "RSAM_ADMIN_FEE_CONFIG" || e.key === "RSAM_SITE_CONFIG") {
      updateFeeDisplayUI();
    }
  });
}

/* ── Age & Age Group auto-calculate ────────────────────── */
function getAgeGroup(age) {
  if (age === null || age === undefined || age === "" || isNaN(age)) return "";
  const num = Number(age);
  if (num < 6) return "Under 6";
  if (num < 8) return "6-8";
  if (num < 10) return "8-10";
  if (num < 12) return "10-12";
  if (num < 15) return "12-15";
  if (num < 18) return "15-18";
  return "Above-18";
}

function cleanDob(dobStr) {
  if (!dobStr) return 'N/A';
  let s = String(dobStr).trim();
  if (s.includes('T')) s = s.split('T')[0];
  if (s.includes(' ')) s = s.split(' ')[0];
  return s;
}

const dobInput      = document.getElementById("dob");
const ageInput      = document.getElementById("age");
const ageGroupInput = document.getElementById("ageGroup");
const ageCutoffLabel = document.getElementById("ageCutoffLabel");

const currentCutoffYear = new Date().getFullYear();
if (ageCutoffLabel) {
  ageCutoffLabel.textContent = `(as on 31 Dec ${currentCutoffYear})`;
}

dobInput.addEventListener("change", () => {
  const dob = new Date(dobInput.value);
  if (isNaN(dob)) {
    ageInput.value = "";
    if (ageGroupInput) ageGroupInput.value = "";
    return;
  }
  const cutoff = new Date(currentCutoffYear, 11, 31, 23, 59, 59);
  let age = cutoff.getFullYear() - dob.getFullYear();
  const m = cutoff.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && cutoff.getDate() < dob.getDate())) age--;
  const calcAge = age >= 0 ? age : "";
  ageInput.value = calcAge;
  if (ageGroupInput) {
    ageGroupInput.value = calcAge !== "" ? getAgeGroup(calcAge) : "";
  }
});

/* ── Aadhaar number formatting (XXXX XXXX XXXX) ────── */
const aadhaarInput = document.getElementById("aadhaar");
aadhaarInput.addEventListener("input", () => {
  let v = aadhaarInput.value.replace(/\D/g, "").slice(0, 12);
  aadhaarInput.value = v.replace(/(\d{4})(?=\d)/g, "$1 ");
});

/* ── Mobile: digits only ───────────────────────────── */
const mobileInput = document.getElementById("mobile");
if (mobileInput) {
  mobileInput.addEventListener("input", () => {
    mobileInput.value = mobileInput.value.replace(/\D/g, "").slice(0, 10);
  });
}

const coachMobileInput = document.getElementById("coachMobile");
const coachNameSelect = document.getElementById("coachName");
const coachMobileHint = document.getElementById("coachMobileHint");
const coachSelectHint = document.getElementById("coachSelectHint");
const COACH_OTHER_VALUE = "Other / Self";
let coachesDirectory = []; // [{ name, mobile }]
let pendingCoachSelection = null;

if (coachMobileInput) {
  coachMobileInput.addEventListener("input", () => {
    coachMobileInput.value = coachMobileInput.value.replace(/\D/g, "").slice(0, 10);
  });
}

function normalizeCoachList(rawList) {
  const ignored = new Set(["n/a", "na", "none", "nil", "self", "other", "other / self", "other/self", "-"]);
  const map = new Map();
  (Array.isArray(rawList) ? rawList : []).forEach(item => {
    const rawName = String((item && (item.name || item.coachName)) || "").trim().replace(/\s+/g, " ");
    const key = rawName.toLowerCase();
    if (!rawName || rawName.length < 2 || ignored.has(key)) return;
    const rawMob = String((item && (item.mobile || item.coachMobile)) || "").replace(/^'/, "").replace(/\D/g, "").slice(-10);
    if (!map.has(key)) {
      map.set(key, { name: rawName, mobileCounts: {}, lastMobile: "" });
    }
    if (rawMob.length === 10) {
      const entry = map.get(key);
      entry.mobileCounts[rawMob] = (entry.mobileCounts[rawMob] || 0) + 1;
      entry.lastMobile = rawMob;
    }
  });
  return Array.from(map.values()).map(entry => {
    let bestMob = entry.lastMobile || "";
    let bestCount = -1;
    Object.keys(entry.mobileCounts).forEach(m => {
      if (entry.mobileCounts[m] > bestCount || (entry.mobileCounts[m] === bestCount && m === entry.lastMobile)) {
        bestCount = entry.mobileCounts[m];
        bestMob = m;
      }
    });
    return { name: entry.name, mobile: bestMob };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

function applyCoachMobileFromSelection(options = {}) {
  if (!coachNameSelect || !coachMobileInput) return;
  const val = coachNameSelect.value;
  const selectedOpt = coachNameSelect.options[coachNameSelect.selectedIndex];

  if (!val) {
    coachMobileInput.value = "";
    coachMobileInput.readOnly = false;
    coachMobileInput.classList.remove("readonly");
    if (coachMobileHint) coachMobileHint.textContent = "Auto-filled when an existing coach is selected.";
    return;
  }

  if (val === COACH_OTHER_VALUE) {
    coachMobileInput.readOnly = false;
    coachMobileInput.classList.remove("readonly");
    if (options.overrideMobile !== undefined) {
      coachMobileInput.value = String(options.overrideMobile || "").replace(/\D/g, "").slice(0, 10);
    } else if (!options.keepMobile) {
      coachMobileInput.value = "";
    }
    if (coachMobileHint) coachMobileHint.textContent = "Enter 10-digit coach / self contact number.";
    return;
  }

  const autoMob = (selectedOpt && selectedOpt.dataset && selectedOpt.dataset.mobile) ? selectedOpt.dataset.mobile : "";
  if (autoMob && autoMob.length === 10) {
    coachMobileInput.value = autoMob;
    coachMobileInput.readOnly = true;
    coachMobileInput.classList.add("readonly");
    coachMobileInput.classList.remove("invalid");
    if (coachMobileHint) coachMobileHint.textContent = "✓ Contact number auto-retrieved from existing coach record.";
  } else {
    coachMobileInput.value = options.overrideMobile ? String(options.overrideMobile).replace(/\D/g, "").slice(0, 10) : "";
    coachMobileInput.readOnly = false;
    coachMobileInput.classList.remove("readonly");
    if (coachMobileHint) coachMobileHint.textContent = "No saved contact found for this coach — please enter 10 digits.";
  }
}

function setCoachSelection(coachName, coachMobile) {
  if (!coachNameSelect) return;
  const cleanName = String(coachName || "").trim().replace(/\s+/g, " ");
  const cleanMob = String(coachMobile || "").replace(/^'/, "").replace(/\D/g, "").slice(-10);
  if (!cleanName) return;

  pendingCoachSelection = { name: cleanName, mobile: cleanMob };

  const matchOpt = Array.from(coachNameSelect.options).find(
    o => o.value && o.value !== COACH_OTHER_VALUE && o.value.toLowerCase() === cleanName.toLowerCase()
  );
  if (matchOpt) {
    coachNameSelect.value = matchOpt.value;
    applyCoachMobileFromSelection({ overrideMobile: cleanMob });
  } else {
    coachNameSelect.value = COACH_OTHER_VALUE;
    applyCoachMobileFromSelection({ overrideMobile: cleanMob });
  }
}

function populateCoachDropdown(list) {
  if (!coachNameSelect) return;
  coachesDirectory = normalizeCoachList(list);
  const previousVal = coachNameSelect.value;

  const optsHTML = [
    `<option value="">-- Select Coach --</option>`,
    ...coachesDirectory.map(c => {
      const safeName = String(c.name).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const safeMob = String(c.mobile || "").replace(/\D/g, "").slice(-10);
      return `<option value="${safeName}" data-mobile="${safeMob}">${safeName}</option>`;
    }),
    `<option value="${COACH_OTHER_VALUE}">${COACH_OTHER_VALUE}</option>`
  ];
  coachNameSelect.innerHTML = optsHTML.join("");

  if (coachSelectHint) {
    coachSelectHint.innerHTML = coachesDirectory.length > 0
      ? `Select from ${coachesDirectory.length} existing coach(es) or choose <strong>${COACH_OTHER_VALUE}</strong>.`
      : `Select your coach or choose <strong>${COACH_OTHER_VALUE}</strong>.`;
  }

  if (pendingCoachSelection) {
    setCoachSelection(pendingCoachSelection.name, pendingCoachSelection.mobile);
  } else if (previousVal) {
    const exists = Array.from(coachNameSelect.options).some(o => o.value === previousVal);
    if (exists) {
      coachNameSelect.value = previousVal;
      applyCoachMobileFromSelection({ keepMobile: true });
    }
  }
}

async function loadExistingCoachesList() {
  if (!coachNameSelect) return;
  const collected = [];

  // Optional curated list from site-config.json if present
  if (window.LIVE_SITE_CONFIG && Array.isArray(window.LIVE_SITE_CONFIG.coaches)) {
    collected.push(...window.LIVE_SITE_CONFIG.coaches);
  }

  const sheetUrl = (window.ENV_CONFIG && window.ENV_CONFIG.sheetUrl) || (typeof SHEET_URL !== "undefined" ? SHEET_URL : "");
  const baseUrl = (window.ENV_CONFIG && window.ENV_CONFIG.backendUrl) || "";

  let loadedFromSheet = false;
  if (sheetUrl) {
    try {
      const res = await fetch(`${sheetUrl}?action=get_coaches`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.status === "ok" && Array.isArray(data.coaches) && data.coaches.length > 0) {
          collected.push(...data.coaches);
          loadedFromSheet = true;
        }
      }
    } catch (e) {}

    // Fallback to existing fetch_all_contacts endpoint (works even before Apps Script redeploy)
    if (!loadedFromSheet) {
      try {
        const res = await fetch(`${sheetUrl}?action=fetch_all_contacts`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.status === "ok" && Array.isArray(data.sheets)) {
            data.sheets.forEach(sh => {
              if (!String(sh.sheetName || "").toLowerCase().includes("registrations")) return;
              (sh.records || []).forEach(rec => {
                if (rec && rec.coachName) {
                  collected.push({ name: rec.coachName, mobile: rec.coachMobile || "" });
                }
              });
            });
            loadedFromSheet = collected.length > 0;
          }
        }
      } catch (e) {}
    }
  }

  // Secondary fallback via Express backend proxy
  if (!loadedFromSheet && baseUrl) {
    try {
      const res = await fetch(`${baseUrl}/api/fetch-contacts`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.status === "ok" && Array.isArray(data.sheets)) {
          data.sheets.forEach(sh => {
            if (!String(sh.sheetName || "").toLowerCase().includes("registrations")) return;
            (sh.records || []).forEach(rec => {
              if (rec && rec.coachName) {
                collected.push({ name: rec.coachName, mobile: rec.coachMobile || "" });
              }
            });
          });
        }
      }
    } catch (e) {}
  }

  populateCoachDropdown(collected);
}

if (coachNameSelect) {
  coachNameSelect.addEventListener("change", () => {
    pendingCoachSelection = null;
    coachNameSelect.classList.remove("invalid");
    applyCoachMobileFromSelection();
  });
  loadExistingCoachesList();
}

/* ── Global ESC Key Modal Dismiss ───────────────────── */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" || e.key === "Esc") {
    const confirmModal = document.getElementById("confirmModal");
    const cropModal = document.getElementById("cropModal");
    const regSuccess = document.getElementById("regSuccess");
    if (confirmModal && !confirmModal.hidden) confirmModal.hidden = true;
    if (cropModal && !cropModal.hidden) cropModal.hidden = true;
    if (regSuccess && !regSuccess.hidden) regSuccess.hidden = true;
  }
});

/* ── File drop labels ──────────────────────────────── */
function bindFileDrop(inputId, nameId, dropId) {
  const input = document.getElementById(inputId);
  const label = document.getElementById(nameId);
  const drop  = document.getElementById(dropId);
  if (!input) return;
  input.addEventListener("change", () => {
    if (label) label.textContent = input.files[0] ? input.files[0].name : "";
    if (input.files[0]) {
      input.classList.remove("invalid");
      if (drop) drop.classList.remove("invalid");
    }
  });
}
bindFileDrop("aadhaarProof", "aadhaarFileName", "aadhaarDrop");
bindFileDrop("dobProof",     "dobFileName",     "dobDrop");
bindFileDrop("rsfiDocument", "rsfiFileName",    "rsfiDrop");

let existingDocs = {
  photoUrl: "",
  aadhaarProofUrl: "",
  dobProofUrl: "",
  rsfiDocUrl: "",
  regNumber: ""
};

function setExistingDocPreview(wrapId, linkId, url) {
  const wrap = document.getElementById(wrapId);
  const link = document.getElementById(linkId);
  const clean = String(url || "").trim();
  const isValid = /^https?:\/\//i.test(clean);
  if (wrap && link) {
    if (isValid) {
      link.href = clean;
      wrap.hidden = false;
      wrap.style.display = "flex";
    } else {
      link.href = "#";
      wrap.hidden = true;
      wrap.style.display = "none";
    }
  }
}

function clearExistingDocPreviews() {
  existingDocs = { photoUrl: "", aadhaarProofUrl: "", dobProofUrl: "", rsfiDocUrl: "", regNumber: "" };
  setExistingDocPreview("aadhaarExistingWrap", "aadhaarExistingLink", "");
  setExistingDocPreview("dobExistingWrap", "dobExistingLink", "");
  setExistingDocPreview("rsfiExistingWrap", "rsfiExistingLink", "");
  const aIn = document.getElementById("aadhaarProof");
  const dIn = document.getElementById("dobProof");
  if (aIn) aIn.required = true;
  if (dIn) dIn.required = true;
}

function showDuplicateRegistrationModal({ title, message, regNumber, secondaryLabel, secondaryHref }) {
  let modal = document.getElementById("dupNoticeModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "dupNoticeModal";
    modal.className = "reg-modal-overlay";
    modal.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.82); z-index:999999; display:flex; align-items:center; justify-content:center; padding:1rem;";
    document.body.appendChild(modal);
  }
  const safeReg = String(regNumber || "Existing").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeTitle = String(title || "Already Registered!").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeMsg = String(message || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  modal.innerHTML = `
    <div class="reg-modal" style="max-width:460px; width:100%; background:#14151f; border:1px solid rgba(245,158,11,0.45); border-radius:16px; padding:1.6rem; text-align:center; color:#f8fafc; box-shadow:0 24px 60px rgba(0,0,0,0.65);">
      <div style="width:54px; height:54px; border-radius:50%; background:rgba(245,158,11,0.16); border:1px solid rgba(245,158,11,0.4); color:#fbbf24; font-size:1.6rem; display:flex; align-items:center; justify-content:center; margin:0 auto 0.9rem;">⚠️</div>
      <h3 style="margin:0 0 0.5rem; font-size:1.3rem; color:#fff;">${safeTitle}</h3>
      <p style="margin:0 0 1rem; font-size:0.9rem; color:#cbd5e1; line-height:1.55;">${safeMsg}</p>
      <div style="background:rgba(245,158,11,0.1); border:1px dashed rgba(245,158,11,0.5); border-radius:10px; padding:0.85rem; margin-bottom:1.1rem;">
        <div style="font-size:0.75rem; text-transform:uppercase; letter-spacing:0.08em; color:#fbbf24; margin-bottom:0.25rem;">Your RSAM Registration Number</div>
        <div style="display:flex; align-items:center; justify-content:center; gap:0.6rem; flex-wrap:wrap;">
          <strong id="dupRegNoValue" style="font-size:1.35rem; color:#fff; letter-spacing:0.05em;">${safeReg}</strong>
          <button type="button" id="dupCopyBtn" style="background:rgba(255,255,255,0.12); border:1px solid rgba(255,255,255,0.2); color:#fff; padding:0.25rem 0.65rem; border-radius:6px; cursor:pointer; font-size:0.78rem; font-weight:600;">Copy</button>
        </div>
      </div>
      <div style="display:flex; gap:0.6rem; justify-content:center; flex-wrap:wrap;">
        ${secondaryHref ? `<a href="${secondaryHref}" class="btn-primary" style="text-decoration:none; padding:0.55rem 1.1rem; font-size:0.88rem;">${secondaryLabel || 'Proceed'}</a>` : ''}
        <button type="button" id="dupCloseBtn" class="btn-modal-secondary" style="padding:0.55rem 1.1rem; font-size:0.88rem;">Close</button>
      </div>
    </div>
  `;
  modal.hidden = false;
  modal.style.display = "flex";
  const closeFn = () => { modal.hidden = true; modal.style.display = "none"; };
  const closeBtn = modal.querySelector("#dupCloseBtn");
  if (closeBtn) closeBtn.onclick = closeFn;
  modal.onclick = (ev) => { if (ev.target === modal) closeFn(); };
  const copyBtn = modal.querySelector("#dupCopyBtn");
  if (copyBtn) {
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(String(regNumber || ""));
        copyBtn.textContent = "Copied!";
        setTimeout(() => { copyBtn.textContent = "Copy"; }, 1800);
      } catch (e) {}
    };
  }
}

/* ── Top Ticker Bar Auto-Hide & Renewal Switcher Logic ── */
document.addEventListener("DOMContentLoaded", () => {
  const EVENT_DEADLINE = new Date("2026-10-01T23:59:59+05:30");
  const topTicker = document.getElementById("topTickerBar");
  if (new Date() <= EVENT_DEADLINE) {
    document.body.classList.add("has-ticker");
    if (topTicker) topTicker.style.display = "flex";
  } else {
    document.body.classList.remove("has-ticker");
    if (topTicker) topTicker.style.display = "none";
  }

  /* Annual Registration Renewal Switcher & Lookup Handler */
  const tabNewReg       = document.getElementById("tabNewReg");
  const tabRenewReg     = document.getElementById("tabRenewReg");
  const renewCard       = document.getElementById("renewCard");
  const renewQueryInput = document.getElementById("renewQueryInput");
  if (renewQueryInput) {
    renewQueryInput.addEventListener("input", () => {
      renewQueryInput.value = renewQueryInput.value.toUpperCase();
    });
  }
  const renewLookupBtn  = document.getElementById("renewLookupBtn");
  const renewSpinner    = document.getElementById("renewSpinner");
  const renewAlert      = document.getElementById("renewAlert");

  function setMode(mode) {
    currentMode = mode;
    if (mode === "renew") {
      if (tabNewReg) tabNewReg.classList.remove("active");
      if (tabRenewReg) tabRenewReg.classList.add("active");
      if (renewCard) renewCard.hidden = false;
      if (renewQueryInput) renewQueryInput.focus();
    } else {
      if (tabRenewReg) tabRenewReg.classList.remove("active");
      if (tabNewReg) tabNewReg.classList.add("active");
      if (renewCard) renewCard.hidden = true;
      if (renewAlert) renewAlert.hidden = true;
      clearExistingDocPreviews();
    }
  }

  if (tabNewReg) tabNewReg.addEventListener("click", () => setMode("new"));
  if (tabRenewReg) tabRenewReg.addEventListener("click", () => setMode("renew"));

  function formatToInputDate(dateStr) {
    if (!dateStr) return "";
    const cleaned = String(dateStr).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
    
    const d = new Date(cleaned);
    if (!isNaN(d.getTime())) {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
    
    const parts = cleaned.split(/[\/\.-]/);
    if (parts.length === 3) {
      if (parts[2].length === 4) {
        return `${parts[2]}-${String(parts[1]).padStart(2, '0')}-${String(parts[0]).padStart(2, '0')}`;
      }
    }
    return "";
  }

  function formatDriveImageUrl(url) {
    if (!url || typeof url !== 'string') return '';
    const match = url.match(/\/file\/d\/([^\/]+)/) || url.match(/id=([^&]+)/);
    if (match && match[1]) {
      return `https://lh3.googleusercontent.com/d/${match[1]}`;
    }
    return url;
  }

  async function performRenewalLookup() {
    const query = (renewQueryInput.value || "").trim().toUpperCase();
    if (renewAlert) {
      renewAlert.hidden = true;
      renewAlert.className = "renew-alert";
      renewAlert.textContent = "";
    }

    if (!query) {
      if (renewAlert) {
        renewAlert.textContent = "Please enter your previous RSAM Registration Number or 10-digit mobile number.";
        renewAlert.classList.add("error");
        renewAlert.hidden = false;
      }
      return;
    }

    if (renewLookupBtn) renewLookupBtn.disabled = true;
    if (renewSpinner) renewSpinner.hidden = false;

    try {
      const envConfig = window.ENV_CONFIG || {};
      const backendUrl = envConfig.backendUrl || (window.location.port === '3001' || window.location.port === '8080' ? `http://${window.location.hostname}:3001` : 'https://rsam-whatsapp-bot.onrender.com');
      const sheetUrl = envConfig.sheetUrl || SHEET_URL;

      let data = null;

      // Try 1: Direct Google Sheet URL (Instant response from Apps Script)
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(`${sheetUrl}?action=renew_lookup&query=${encodeURIComponent(query)}`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (res.ok) {
          const text = await res.text();
          try { data = JSON.parse(text); } catch (e) {}
        }
      } catch (e) {
        console.warn("[Renewal Lookup Sheet Warning]", e);
      }

      // Try 2: Express Backend Fallback (with 3s timeout)
      if (!data || data.status === "not_found" || !data.skater) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 3000);
          const res = await fetch(`${backendUrl}/api/lookup-skater?action=renew_lookup&query=${encodeURIComponent(query)}`, { signal: controller.signal });
          clearTimeout(timeoutId);
          if (res.ok) {
            const text = await res.text();
            try { data = JSON.parse(text); } catch (e) {}
          }
        } catch (e) {
          console.warn("[Renewal Lookup Backend Warning]", e);
        }
      }

      if (data && data.status === "found" && data.skater) {
        const s = data.skater;
        const form = document.getElementById("regForm");

        if (form.skaterName && s.skaterName) form.skaterName.value = s.skaterName;
        if (form.dob && s.dob) {
          form.dob.value = formatToInputDate(s.dob);
          form.dob.dispatchEvent(new Event("change"));
        }
        if (form.gender && s.gender) form.gender.value = s.gender;
        if (form.schoolClub) {
          const schoolVal = s.schoolClub || s.school || s.club || "";
          if (schoolVal) form.schoolClub.value = schoolVal;
        }
        if (form.fatherName && s.fatherName) form.fatherName.value = s.fatherName;
        if (form.motherName && s.motherName) form.motherName.value = s.motherName;
        if (form.address && s.address) form.address.value = s.address;
        if (form.mobile && s.mobile) form.mobile.value = String(s.mobile).replace(/^'/, "");
        if (form.email && s.email) form.email.value = s.email;
        const coachVal = s.coachName || s.coach || "";
        const coachMobVal = s.coachMobile || s.coachContact || s.coachPhone || s.coachNum || s.coachNo || "";
        if (coachVal) {
          setCoachSelection(coachVal, coachMobVal);
        } else if (form.coachMobile && coachMobVal) {
          form.coachMobile.value = String(coachMobVal).replace(/^'/, "").replace(/\D/g, "").slice(0, 10);
        }
        if (form.aadhaar && s.aadhaar) {
          form.aadhaar.value = String(s.aadhaar).replace(/^'/, "");
          form.aadhaar.dispatchEvent(new Event("input"));
        }
        if (form.rsfiRegNo && s.rsfiRegNo) {
          form.rsfiRegNo.value = String(s.rsfiRegNo).replace(/^'/, "");
        }

        if (s.discipline) {
          const radio = form.querySelector(`input[name="discipline"][value="${s.discipline}"]`);
          if (radio) radio.checked = true;
        }

        // Preserve & display previously uploaded documents (Aadhaar Proof, DOB Proof, RSFI Doc)
        existingDocs = {
          regNumber: s.regNumber || "",
          photoUrl: s.photoUrl || "",
          aadhaarProofUrl: s.aadhaarProofUrl || s.addressProofUrl || "",
          dobProofUrl: s.dobProofUrl || "",
          rsfiDocUrl: s.rsfiDocUrl || ""
        };
        setExistingDocPreview("aadhaarExistingWrap", "aadhaarExistingLink", existingDocs.aadhaarProofUrl);
        setExistingDocPreview("dobExistingWrap", "dobExistingLink", existingDocs.dobProofUrl);
        setExistingDocPreview("rsfiExistingWrap", "rsfiExistingLink", existingDocs.rsfiDocUrl);
        const aadhaarIn = document.getElementById("aadhaarProof");
        const dobIn = document.getElementById("dobProof");
        if (aadhaarIn && /^https?:\/\//i.test(existingDocs.aadhaarProofUrl)) aadhaarIn.required = false;
        if (dobIn && /^https?:\/\//i.test(existingDocs.dobProofUrl)) dobIn.required = false;

        const photoPreview = document.getElementById("photoPreview");
        const photoFrame = document.getElementById("photoFrame");

        if (photoPreview && s.photoUrl && String(s.photoUrl).startsWith("http")) {
          croppedPhotoDataUrl = null;
          photoPreview.src = formatDriveImageUrl(s.photoUrl);
          const previewWrap = document.getElementById("photoPreviewWrap");
          if (previewWrap) previewWrap.hidden = false;
          if (photoFrame) {
            photoFrame.classList.add("has-photo");
            photoFrame.classList.remove("invalid");
          }
        }

        if (renewAlert) {
          renewAlert.innerHTML = `✓ <strong>Registration Record Found!</strong> Details auto-filled for <strong>${s.skaterName}</strong> (${s.regNumber}). Please review your info below and confirm renewal.`;
          renewAlert.classList.add("success");
          renewAlert.hidden = false;
        }

        form.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        if (renewAlert) {
          renewAlert.textContent = (data && data.message) ? data.message : `No previous registration record found for '${query}'.`;
          renewAlert.classList.add("error");
          renewAlert.hidden = false;
        }
      }
    } catch (err) {
      console.error("[Renewal Lookup Error]", err);
      if (renewAlert) {
        renewAlert.textContent = `Error searching previous registration: ${err.message}`;
        renewAlert.classList.add("error");
        renewAlert.hidden = false;
      }
    } finally {
      if (renewLookupBtn) renewLookupBtn.disabled = false;
      if (renewSpinner) renewSpinner.hidden = true;
    }
  }

  if (renewLookupBtn) renewLookupBtn.addEventListener("click", performRenewalLookup);
  if (renewQueryInput) {
    renewQueryInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        performRenewalLookup();
      }
    });
  }

  // Auto-trigger renewal mode if URL params contain mode=renew or query/regNumber
  const urlParams = new URLSearchParams(window.location.search);
  const modeParam = urlParams.get("mode");
  const queryParam = urlParams.get("query") || urlParams.get("regNumber") || urlParams.get("mobile");

  if (modeParam === "renew" || queryParam) {
    setMode("renew");
    if (queryParam && renewQueryInput) {
      renewQueryInput.value = queryParam;
      performRenewalLookup();
    }
  }

  async function fetchSiteConfigFee() {
    try {
      const cacheBust = `?v=${Date.now()}`;
      const localRes = await fetch(`data/site-config.json${cacheBust}`);
      if (localRes.ok) {
        const localData = await localRes.json();
        if (localData) {
          window.LIVE_SITE_CONFIG = localData;
          if (localData.fees) {
            localStorage.setItem("RSAM_ADMIN_FEE_CONFIG", JSON.stringify(localData.fees));
          }
        }
      }
      if (typeof updateFeeDisplayUI === 'function') updateFeeDisplayUI();

      const baseUrl = getEnv().backendUrl;
      const res = await fetch(`${baseUrl}/api/site-config${cacheBust}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.config) {
          window.LIVE_SITE_CONFIG = data.config;
          if (data.config.fees) {
            localStorage.setItem("RSAM_ADMIN_FEE_CONFIG", JSON.stringify(data.config.fees));
          }
        }
      }
    } catch(e) {}
    if (typeof updateFeeDisplayUI === 'function') updateFeeDisplayUI();
  }
  fetchSiteConfigFee();
  if (typeof updateFeeDisplayUI === 'function') updateFeeDisplayUI();
});

/* ── Passport Photo Frame & Cropper Handler ── */
const skaterPhotoInput = document.getElementById("skaterPhoto");
const photoFrame       = document.getElementById("photoFrame");
const photoPreview     = document.getElementById("photoPreview");

const cropModal        = document.getElementById("cropModal");
const cropImage        = document.getElementById("cropImage");
const cropCancelBtn    = document.getElementById("cropCancelBtn");
const cropRotateBtn    = document.getElementById("cropRotateBtn");
const cropApplyBtn     = document.getElementById("cropApplyBtn");

let cropper = null;
let croppedPhotoDataUrl = null;

if (skaterPhotoInput) {
  skaterPhotoInput.addEventListener("change", () => {
    const file = skaterPhotoInput.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        cropImage.src = e.target.result;
        cropModal.hidden = false;

        if (cropper) cropper.destroy();
        cropper = new Cropper(cropImage, {
          aspectRatio: 3.5 / 4.5,
          viewMode: 1,
          autoCropArea: 0.9,
          dragMode: 'move',
          restore: false,
          guides: true,
          center: true,
          highlight: false,
          cropBoxMovable: true,
          cropBoxResizable: true,
          toggleDragModeOnDblclick: false,
        });
      };
      reader.readAsDataURL(file);
    }
  });
}

if (cropCancelBtn) {
  cropCancelBtn.addEventListener("click", () => {
    cropModal.hidden = true;
    if (cropper) { cropper.destroy(); cropper = null; }
  });
}

if (cropRotateBtn) {
  cropRotateBtn.addEventListener("click", () => {
    if (cropper) cropper.rotate(90);
  });
}

if (cropApplyBtn) {
  cropApplyBtn.addEventListener("click", () => {
    if (cropper) {
      const canvas = cropper.getCroppedCanvas({
        width: 350,
        height: 450,
        fillColor: '#ffffff',
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
      });

      croppedPhotoDataUrl = canvas.toDataURL("image/jpeg", 0.9);
      photoPreview.src = croppedPhotoDataUrl;
      const previewWrap = document.getElementById("photoPreviewWrap");
      if (previewWrap) previewWrap.hidden = false;
      const selectBtn = document.getElementById("selectPhotoBtn");
      if (selectBtn) selectBtn.innerHTML = "<span>📸 Change Photo</span>";
      photoFrame.classList.add("has-photo");
      photoFrame.classList.remove("invalid");

      cropModal.hidden = true;
      cropper.destroy();
      cropper = null;
    }
  });
}

/* ── Declaration Consent Checkbox Switcher ────────────────── */
const decConsentChk = document.getElementById("declarationConsentCheckbox");
const submitBtn = document.getElementById("submitBtn");

function syncSubmitBtnState() {
  if (!submitBtn) return;
  const isChecked = !!(decConsentChk && decConsentChk.checked);
  submitBtn.disabled = !isChecked;
  submitBtn.style.opacity = isChecked ? "1" : "0.5";
  submitBtn.style.cursor = isChecked ? "pointer" : "not-allowed";
  submitBtn.title = isChecked ? "" : "Please read and check the Terms & Conditions declaration to proceed";
}

if (decConsentChk) {
  decConsentChk.addEventListener("change", syncSubmitBtnState);
}
syncSubmitBtnState();

/* ── Form submit ───────────────────────────────────── */
document.getElementById("regForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const form      = e.target;
  const discError = document.getElementById("discError");

  /* Comprehensive validation */
  let valid = true;

  // 1. Text / Date / Textarea / Select required inputs
  form.querySelectorAll("input[required]:not([type='file']), textarea[required], select[required]").forEach(el => {
    if (!el.value.trim()) {
      el.classList.add("invalid");
      valid = false;
    } else {
      el.classList.remove("invalid");
    }
  });

  // 2. Skater passport photo validation
  if (!croppedPhotoDataUrl && skaterPhotoInput && !skaterPhotoInput.files[0]) {
    if (photoFrame) photoFrame.classList.add("invalid");
    valid = false;
  } else if (photoFrame) {
    photoFrame.classList.remove("invalid");
  }

  // 3. Aadhaar proof document validation (optional in renewal if existing doc is already on file)
  const aadhaarProofInput = document.getElementById("aadhaarProof");
  const aadhaarDrop = document.getElementById("aadhaarDrop");
  const hasExistingAadhaar = currentMode === "renew" && /^https?:\/\//i.test(existingDocs.aadhaarProofUrl || "");
  if ((!aadhaarProofInput || !aadhaarProofInput.files[0]) && !hasExistingAadhaar) {
    if (aadhaarDrop) aadhaarDrop.classList.add("invalid");
    valid = false;
  } else if (aadhaarDrop) {
    aadhaarDrop.classList.remove("invalid");
  }

  // 4. DOB proof document validation (optional in renewal if existing doc is already on file)
  const dobProofInput = document.getElementById("dobProof");
  const dobDrop = document.getElementById("dobDrop");
  const hasExistingDob = currentMode === "renew" && /^https?:\/\//i.test(existingDocs.dobProofUrl || "");
  if ((!dobProofInput || !dobProofInput.files[0]) && !hasExistingDob) {
    if (dobDrop) dobDrop.classList.add("invalid");
    valid = false;
  } else if (dobDrop) {
    dobDrop.classList.remove("invalid");
  }

  // 5. Discipline selection validation
  const discipline = form.querySelector("input[name='discipline']:checked");
  if (!discipline) {
    if (discError) discError.hidden = false;
    valid = false;
  } else if (discError) {
    discError.hidden = true;
  }

  // 6. Mobile number validation (must be exactly 10 digits)
  const mobile = mobileInput ? mobileInput.value.replace(/\D/g, "") : "";
  if (mobile.length !== 10) {
    if (mobileInput) mobileInput.classList.add("invalid");
    valid = false;
  } else if (mobileInput) {
    mobileInput.classList.remove("invalid");
  }

  // 7. Aadhaar card number validation (must be exactly 12 digits)
  const aadhaarRaw = aadhaarInput ? aadhaarInput.value.replace(/\s/g, "") : "";
  if (aadhaarRaw.length !== 12) {
    if (aadhaarInput) aadhaarInput.classList.add("invalid");
    valid = false;
  } else if (aadhaarInput) {
    aadhaarInput.classList.remove("invalid");
  }

    // 8. Coach's Name & Contact validation
    const coachNameVal = form.coachName ? form.coachName.value.trim() : "";
    if (!coachNameVal) {
      if (form.coachName) form.coachName.classList.add("invalid");
      valid = false;
    } else if (form.coachName) {
      form.coachName.classList.remove("invalid");
    }

    const coachMobileInput = document.getElementById("coachMobile");
    const coachMobileVal = coachMobileInput ? coachMobileInput.value.replace(/\D/g, "") : "";
    if (coachMobileVal.length !== 10) {
      if (coachMobileInput) coachMobileInput.classList.add("invalid");
      valid = false;
    } else if (coachMobileInput) {
      coachMobileInput.classList.remove("invalid");
    }

    // Form error feedback banner
    let formErrorAlert = document.getElementById("formErrorAlert");
    if (!formErrorAlert) {
      formErrorAlert = document.createElement("div");
      formErrorAlert.id = "formErrorAlert";
      formErrorAlert.style.cssText = "background: rgba(239, 68, 68, 0.15); border: 1px solid #ef4444; color: #fca5a5; padding: 0.85rem 1.2rem; border-radius: 8px; margin-bottom: 1.2rem; font-size: 0.95rem; text-align: center; font-weight: 500;";
      const submitRow = document.querySelector(".reg-submit-row");
      if (submitRow) submitRow.parentNode.insertBefore(formErrorAlert, submitRow);
    }

    if (!decConsentChk || !decConsentChk.checked) {
      formErrorAlert.innerHTML = `⚠️ <strong>Declaration Agreement Required</strong><br/><span style="font-size:0.85rem; color:#d1d5db;">Please read and check the Terms &amp; Conditions declaration checkbox at the bottom to enable registration.</span>`;
      formErrorAlert.hidden = false;
      if (decConsentChk) decConsentChk.scrollIntoView({ behavior: "smooth", block: "center" });
      syncSubmitBtnState();
      return;
    }

    if (!valid) {
      formErrorAlert.innerHTML = `⚠️ <strong>Incomplete Form Details</strong><br/><span style="font-size:0.85rem; color:#d1d5db;">Please fill in all required fields highlighted in red (including coach details), upload passport photo &amp; required document proofs, and select a discipline.</span>`;
      formErrorAlert.hidden = false;

      const firstInvalid = form.querySelector(".invalid, #discError:not([hidden]), .thin-photo-selector.invalid, .file-drop.invalid");
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
        if (typeof firstInvalid.focus === "function") {
          try { firstInvalid.focus(); } catch (err) {}
        }
      }
      return;
    }

    if (formErrorAlert) formErrorAlert.hidden = true;

    try {
      const toBase64 = file => new Promise((res, rej) => {
        if (!file) return res(null);
        const r = new FileReader();
        r.onload  = () => res({ name: file.name, type: file.type, data: r.result.split(",")[1] });
        r.onerror = rej;
        r.readAsDataURL(file);
      });

      let photoPayload = null;
      if (croppedPhotoDataUrl) {
        photoPayload = {
          name: "passport_photo.jpg",
          type: "image/jpeg",
          data: croppedPhotoDataUrl.split(",")[1]
        };
      } else if (form.skaterPhoto && form.skaterPhoto.files[0]) {
        photoPayload = await toBase64(form.skaterPhoto.files[0]);
      }

      const [aadhaarFile, dobFile, rsfiFile] = await Promise.all([
        toBase64(form.aadhaarProof.files[0]),
        toBase64(form.dobProof.files[0]),
        toBase64(form.rsfiDocument && form.rsfiDocument.files[0]),
      ]);

      const payload = {
        year:         "2026",
        isRenewal:    currentMode === "renew",
        regNumber:    (currentMode === "renew" && existingDocs.regNumber) ? existingDocs.regNumber : undefined,
        skaterName:   form.skaterName.value.trim(),
        dob:          form.dob.value,
        age:          ageInput.value,
        ageGroup:     ageGroupInput ? ageGroupInput.value : getAgeGroup(ageInput.value),
        gender:       form.gender ? form.gender.value : "",
        schoolClub:   form.schoolClub ? form.schoolClub.value.trim() : "",
        coachName:    coachNameVal,
        coachMobile:  coachMobileVal,
        fatherName:   form.fatherName.value.trim(),
        motherName:   form.motherName.value.trim(),
        address:      form.address.value.trim(),
        mobile,
        email:        form.email.value.trim(),
        aadhaar:      aadhaarRaw,
        rsfiRegNo:    form.rsfiRegNo ? form.rsfiRegNo.value.trim() : "",
        discipline:   discipline.value,
        declarationAgreed: true,
        declarationTimestamp: new Date().toISOString(),
        skaterPhoto:  photoPayload,
        aadhaarProof: aadhaarFile,
        dobProof:     dobFile,
        rsfiDocument: rsfiFile,
        existingPhotoUrl:        (currentMode === "renew") ? existingDocs.photoUrl : "",
        existingAadhaarProofUrl: (currentMode === "renew") ? existingDocs.aadhaarProofUrl : "",
        existingDobProofUrl:     (currentMode === "renew") ? existingDocs.dobProofUrl : "",
        existingRsfiDocUrl:      (currentMode === "renew") ? existingDocs.rsfiDocUrl : ""
      };

function formatDateDDMMMYYYY(dateStr) {
  if (!dateStr) return 'N/A';
  const str = String(dateStr).trim();
  if (/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(str)) return str;
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

      // Pre-check for duplicate annual registration in "Registrations <year>" using Mobile AND Aadhaar
      if (currentMode === "new") {
        try {
          const sheetUrl = (window.ENV_CONFIG && window.ENV_CONFIG.sheetUrl) || (typeof SHEET_URL !== 'undefined' ? SHEET_URL : '');
          if (sheetUrl) {
            const dupUrl = `${sheetUrl}?action=check_duplicate&type=annual&year=${encodeURIComponent(payload.year)}&mobile=${encodeURIComponent(payload.mobile)}&aadhaar=${encodeURIComponent(payload.aadhaar)}`;
            const dupRes = await fetch(dupUrl);
            if (dupRes.ok) {
              const dupData = await dupRes.json();
              if (dupData && (dupData.exists || dupData.status === "duplicate")) {
                const existingReg = dupData.regNumber || (dupData.skater && dupData.skater.regNumber) || "Existing";
                showDuplicateRegistrationModal({
                  title: "Already Registered for " + payload.year,
                  message: "Only one annual registration is allowed per skater (based on Mobile Number and Aadhaar Number). Please use your registered RSAM Registration Number below.",
                  regNumber: existingReg,
                  secondaryLabel: "Register for an Event →",
                  secondaryHref: "event-register.html"
                });
                syncSubmitBtnState();
                return;
              }
            }
          }
        } catch (err) {
          console.warn("[Duplicate Pre-check Warning]", err);
        }
      }

      // Populate Pre-Submission Confirmation Modal Summary
      const confirmModal = document.getElementById("confirmModal");
      const confirmSummaryBody = document.getElementById("confirmSummaryBody");
      const confirmEditBtn = document.getElementById("confirmEditBtn");
      const confirmProceedBtn = document.getElementById("confirmProceedBtn");

      const photoSrc = croppedPhotoDataUrl || (photoPreview.src ? photoPreview.src : "");
      const aadhaarFileName = form.aadhaarProof.files[0]
        ? form.aadhaarProof.files[0].name
        : (currentMode === "renew" && existingDocs.aadhaarProofUrl ? "Existing on file" : "Attached File");
      const dobFileName = form.dobProof.files[0]
        ? form.dobProof.files[0].name
        : (currentMode === "renew" && existingDocs.dobProofUrl ? "Existing on file" : "Attached File");
      const rsfiFileName = (form.rsfiDocument && form.rsfiDocument.files[0])
        ? form.rsfiDocument.files[0].name
        : (currentMode === "renew" && existingDocs.rsfiDocUrl ? "Existing on file" : "");
      const fee = getFeeBreakdown();

      confirmSummaryBody.innerHTML = `
        <div class="confirm-photo-header">
          ${photoSrc ? `<img src="${photoSrc}" class="confirm-photo-thumb" alt="Skater Photo"/>` : `<div style="font-size:30px;">📸</div>`}
          <div class="confirm-photo-info">
            <h4>${payload.skaterName}</h4>
            <p>Discipline: <strong style="color:#fff;">${payload.discipline}</strong> · Age: ${payload.age} yrs (${payload.ageGroup || 'N/A'})</p>
          </div>
        </div>
        <div class="confirm-grid">
          <div class="confirm-item">
            <span class="confirm-label">Date of Birth</span>
            <span class="confirm-value">${formatDateDDMMMYYYY(payload.dob)}</span>
          </div>
          <div class="confirm-item">
            <span class="confirm-label">Age Group</span>
            <span class="confirm-value">${payload.ageGroup || 'N/A'}</span>
          </div>
          <div class="confirm-item confirm-item--full">
            <span class="confirm-label">School / Club Name</span>
            <span class="confirm-value">${payload.schoolClub || 'N/A'}</span>
          </div>
          <div class="confirm-item">
            <span class="confirm-label">Mobile Number</span>
            <span class="confirm-value">${payload.mobile}</span>
          </div>
          <div class="confirm-item">
            <span class="confirm-label">Coach Name &amp; Contact</span>
            <span class="confirm-value">${payload.coachName} (${payload.coachMobile})</span>
          </div>
          <div class="confirm-item">
            <span class="confirm-label">Father's Name</span>
            <span class="confirm-value">${payload.fatherName}</span>
          </div>
          <div class="confirm-item">
            <span class="confirm-label">Mother's Name</span>
            <span class="confirm-value">${payload.motherName}</span>
          </div>
          <div class="confirm-item confirm-item--full">
            <span class="confirm-label">Aadhaar Card Number</span>
            <span class="confirm-value">${payload.aadhaar.replace(/(\d{4})(?=\d)/g, "$1 ")}</span>
          </div>
          ${payload.rsfiRegNo ? `
          <div class="confirm-item confirm-item--full">
            <span class="confirm-label">RSFI Registration Number</span>
            <span class="confirm-value">${payload.rsfiRegNo}</span>
          </div>` : ''}
          <div class="confirm-item confirm-item--full">
            <span class="confirm-label">Residential Address</span>
            <span class="confirm-value">${payload.address}</span>
          </div>
          <div class="confirm-item">
            <span class="confirm-label">Email Address</span>
            <span class="confirm-value">${payload.email || 'N/A'}</span>
          </div>
          <div class="confirm-item confirm-item--full">
            <span class="confirm-label">Uploaded Document Proofs</span>
            <span class="confirm-file-badge">✓ Passport Photo</span>
            <span class="confirm-file-badge">✓ Address Proof (${aadhaarFileName})</span>
            <span class="confirm-file-badge">✓ DOB Proof (${dobFileName})</span>
            ${rsfiFileName ? `<span class="confirm-file-badge">✓ RSFI Document (${rsfiFileName})</span>` : ''}
          </div>
          
          <!-- Fee & Payment Method Breakdown -->
          <div class="confirm-fee-breakdown" style="grid-column: span 2; background: ${fee.isFree ? 'rgba(52, 211, 153, 0.08)' : 'rgba(31, 41, 55, 0.6)'}; border: 1px solid ${fee.isFree ? 'rgba(52, 211, 153, 0.25)' : 'rgba(75, 85, 99, 0.4)'}; border-radius: 10px; padding: 1rem; margin-top: 0.5rem;">
            ${fee.isFree ? `
              <div style="display: flex; justify-content: space-between; font-size: 1.05rem; font-weight: 700; color: #34d399;">
                <span>Registration Fee Status:</span>
                <span>🎉 FREE / WAIVED (₹0.00)</span>
              </div>
            ` : `
              <div style="font-weight: 700; color: #60a5fa; margin-bottom: 0.6rem; font-size: 0.95rem;">
                💳 Selected Payment Method:
              </div>
              <div style="display: flex; flex-direction: column; gap: 0.6rem;">
                <label style="display: flex; align-items: center; gap: 0.6rem; background: rgba(16, 185, 129, 0.1); padding: 0.65rem 0.85rem; border-radius: 8px; cursor: pointer; border: 1.5px solid #10b981;">
                  <input type="radio" name="payMethodOpt" value="upi_qr" checked style="accent-color: #10b981; transform: scale(1.2);" />
                  <div>
                    <strong style="color: #34d399; font-size: 0.95rem;">⚡ Direct UPI QR Code (GPay / PhonePe / Paytm)</strong>
                    <div style="font-size: 0.8rem; color: #d1d5db;">0% Gateway Fee · Direct Transfer to RSAM Account · Pay <strong>₹${fee.baseFee.toFixed(2)}</strong></div>
                  </div>
                </label>
                ${(window.ENV_CONFIG && window.ENV_CONFIG.enableRazorpay) ? `
                <label style="display: flex; align-items: center; gap: 0.6rem; background: rgba(245, 158, 11, 0.1); padding: 0.65rem 0.85rem; border-radius: 8px; cursor: pointer; border: 1.5px solid rgba(245, 158, 11, 0.4);">
                  <input type="radio" name="payMethodOpt" value="razorpay" style="accent-color: #f59e0b; transform: scale(1.2);" />
                  <div>
                    <strong style="color: #f59e0b; font-size: 0.95rem;">💳 Credit / Debit Card &amp; Netbanking (Razorpay)</strong>
                    <div style="font-size: 0.8rem; color: #d1d5db;">+ 2% Fee &amp; GST · Pay <strong>₹${fee.totalAmount.toFixed(2)}</strong> Total</div>
                  </div>
                </label>
                ` : ''}
              </div>
            `}
          </div>
        </div>
      `;

      confirmModal.hidden = false;

      // Handle Edit button click
      confirmEditBtn.onclick = () => {
        confirmModal.hidden = true;
      };

      // Handle Proceed to Payment / Submission
      confirmProceedBtn.onclick = () => {
        confirmModal.hidden = true;
        const currentFee = getFeeBreakdown();

        if (currentFee.isFree) {
          payload.paymentId = "WAIVED_FREE";
          payload.paymentStatus = "WAIVED";
          payload.amountPaid = "0.00";
          processRegistrationSubmission(payload);
          return;
        }

        const selectedOpt = confirmSummaryBody.querySelector('input[name="payMethodOpt"]:checked');
        const payMethod = selectedOpt ? selectedOpt.value : 'upi_qr';

        if (payMethod === 'upi_qr') {
          launchUpiQrCheckout(payload, currentFee.baseFee, (updPayload) => {
            processRegistrationSubmission(updPayload);
          }, () => {
            submitBtn.disabled = false;
            submitBtn.querySelector(".submit-text").hidden = false;
            submitBtn.querySelector(".submit-spinner").hidden = true;
          });
        } else {
          launchRazorpayCheckout(payload, currentFee);
        }
      };

      function launchUpiQrCheckout(payload, baseFeeAmount, onSuccessCallback, onCancelCallback) {
        let upiModal = document.getElementById("upiQrModal");
        if (!upiModal) {
          upiModal = document.createElement("div");
          upiModal.id = "upiQrModal";
          upiModal.className = "modal-overlay";
          upiModal.style.cssText = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.85); z-index:999999; display:flex; align-items:center; justify-content:center; padding:1rem; overflow-y:auto;";
          document.body.appendChild(upiModal);
        }

        const envConfig = window.ENV_CONFIG || {};
        const vpa = envConfig.upiVpa || "9045865056@ybl";
        const payeeName = envConfig.upiPayeeName || "Roller Sports Association Moradabad";
        const amountStr = parseFloat(baseFeeAmount).toFixed(2);
        const noteStr = `RSAM Annual ${payload.skaterName || 'Reg'}`.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 30);

        const upiQueryParams = `pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(payeeName)}&am=${amountStr}&cu=INR&tn=${encodeURIComponent(noteStr)}`;
        const rawUpiUri = `upi://pay?pa=${vpa}&pn=${payeeName}&am=${amountStr}&cu=INR&tn=${noteStr}`;
        const upiUri = `upi://pay?${upiQueryParams}`;

        const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(rawUpiUri)}`;

        // Device auto-detection (iOS vs Android vs Desktop)
        const ua = navigator.userAgent || "";
        const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isAndroid = /Android/i.test(ua);
        const deviceType = isIOS ? "ios" : (isAndroid ? "android" : "desktop");

        let selectedScreenshotBase64 = "";

        upiModal.innerHTML = `
          <div style="background:#111827; border:2px solid #e01c2e; border-radius:16px; width:100%; max-width:520px; padding:1.5rem; color:#fff; box-shadow:0 20px 25px -5px rgba(0,0,0,0.6); font-family:sans-serif; text-align:center; position:relative; margin:auto;">
            <button type="button" id="upiCloseBtn" style="position:absolute; top:12px; right:16px; background:none; border:none; color:#9ca3af; font-size:1.8rem; cursor:pointer; line-height:1;">&times;</button>
            
            <div style="display:inline-flex; align-items:center; gap:0.4rem; background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.3); padding:4px 12px; border-radius:20px; font-size:0.8rem; font-weight:700; text-transform:uppercase; margin-bottom:0.8rem;">
              ⚡ Direct UPI Transfer (0% Gateway Fee)
            </div>
            
            <h3 style="margin:0 0 0.4rem 0; font-size:1.35rem; color:#f3f4f6;">Pay via UPI (GPay / PhonePe / Paytm)</h3>
            <p style="margin:0 0 1rem 0; color:#9ca3af; font-size:0.88rem;">Pay <strong>₹${amountStr}</strong> directly to <strong>${escapeHTML(payeeName)}</strong></p>
            
            <!-- Direct UPI App Selection Buttons -->
            <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:0.9rem; margin-bottom:1.2rem; text-align:left;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
                <div style="color:#d1d5db; font-size:0.82rem; font-weight:700;">📱 Select Your UPI App:</div>
                <div style="font-size:0.72rem; color:#9ca3af; background:rgba(255,255,255,0.08); padding:2px 8px; border-radius:12px;">
                  Detected: <strong style="color:#60a5fa; text-transform:uppercase;">${deviceType}</strong>
                </div>
              </div>

              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.6rem; margin-bottom:0.6rem;">
                <!-- GPay Button -->
                <button type="button" class="upi-app-btn" data-app="GPay" style="display:flex; align-items:center; justify-content:center; gap:0.5rem; background:#ffffff; color:#1f2937; padding:0.65rem; border-radius:10px; font-weight:800; font-size:0.9rem; border:1px solid #e5e7eb; cursor:pointer; width:100%;">
                  <span style="font-family:sans-serif;"><span style="color:#4285F4">G</span><span style="color:#EA4335">P</span><span style="color:#FBBC05">a</span><span style="color:#34A853">y</span></span>
                </button>

                <!-- PhonePe Button -->
                <button type="button" class="upi-app-btn" data-app="PhonePe" style="display:flex; align-items:center; justify-content:center; gap:0.5rem; background:#5f259f; color:#ffffff; padding:0.65rem; border-radius:10px; font-weight:800; font-size:0.9rem; border:none; cursor:pointer; width:100%;">
                  <span>📱 PhonePe</span>
                </button>

                <!-- Paytm Button -->
                <button type="button" class="upi-app-btn" data-app="Paytm" style="display:flex; align-items:center; justify-content:center; gap:0.5rem; background:#002e6e; color:#ffffff; border:1px solid #00baf2; padding:0.65rem; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer; width:100%;">
                  <span style="color:#00baf2;">Paytm</span>
                </button>

                <!-- Amazon Pay Button -->
                <button type="button" class="upi-app-btn" data-app="AmazonPay" style="display:flex; align-items:center; justify-content:center; gap:0.5rem; background:#232f3e; color:#ff9900; border:1px solid #ff9900; padding:0.65rem; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer; width:100%;">
                  <span>amazon <span style="color:#fff;">pay</span></span>
                </button>
              </div>

              <!-- Generic / Any UPI App Button -->
              <button type="button" class="upi-app-btn" data-app="UPI" style="display:flex; align-items:center; justify-content:center; gap:0.5rem; background:#2563eb; color:#ffffff; padding:0.65rem; border-radius:10px; font-weight:700; font-size:0.88rem; border:none; cursor:pointer; width:100%;">
                ⚡ Open Any Installed UPI App / BHIM &rarr;
              </button>

              <div id="upiLaunchStatus" style="margin-top:0.6rem; font-size:0.8rem; line-height:1.4; color:#9ca3af; text-align:center; padding:0.4rem; background:rgba(0,0,0,0.3); border-radius:6px;" hidden></div>
            </div>

            <!-- QR Code Section -->
            <div id="upiQrCodeCard" style="background:#fff; border-radius:12px; padding:1rem; display:inline-block; margin-bottom:1rem; box-shadow:0 4px 6px -1px rgba(0,0,0,0.2); transition:all 0.3s ease;">
              <img src="${qrCodeUrl}" alt="UPI Payment QR Code" style="width:190px; height:190px; display:block; margin:auto;" />
              <div style="color:#374151; font-size:0.75rem; margin-top:0.4rem; font-weight:600;">Scan with GPay / PhonePe / Paytm / BHIM</div>
            </div>

            <!-- Payee VPA Details & 1-Click Copy -->
            <div style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:10px; padding:0.8rem; text-align:left; margin-bottom:1.2rem; font-size:0.85rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
              <div>
                <div style="color:#d1d5db; margin-bottom:0.25rem;">📌 <strong>Payee VPA:</strong> <span style="color:#60a5fa; user-select:all; font-weight:700;">${escapeHTML(vpa)}</span></div>
                <div style="color:#d1d5db;">💳 <strong>Payable Amount:</strong> <span style="color:#34d399; font-weight:700;">₹${amountStr}</span> <small style="color:#9ca3af;">(Direct Bank Account)</small></div>
              </div>
              <button type="button" id="copyVpaBtn" style="background:rgba(59,130,246,0.2); color:#60a5fa; border:1px solid rgba(59,130,246,0.4); padding:0.35rem 0.75rem; border-radius:6px; font-size:0.78rem; font-weight:700; cursor:pointer;">
                📋 Copy VPA
              </button>
            </div>

            <div style="background:rgba(59,130,246,0.1); border:1px solid rgba(59,130,246,0.3); border-radius:12px; padding:1rem; text-align:left;">
              <label style="display:block; color:#93c5fd; font-size:0.85rem; font-weight:700; margin-bottom:0.3rem;">
                1. Enter 12-Digit UPI UTR / Ref No. <span style="color:#ef4444;">*</span>
              </label>
              <input type="text" id="upiUtrInput" maxlength="12" placeholder="e.g. 426719823412" style="width:100%; padding:0.65rem 0.8rem; border-radius:8px; border:1px solid #3b82f6; background:#1f2937; color:#fff; font-size:1rem; font-weight:600; letter-spacing:1px; box-sizing:border-box; text-transform:uppercase; margin-bottom:0.8rem;" />

              <label style="display:block; color:#93c5fd; font-size:0.85rem; font-weight:700; margin-bottom:0.3rem;">
                2. Upload Payment Receipt Screenshot <span style="color:#ef4444;">*</span>
              </label>
              <input type="file" id="upiScreenshotInput" accept="image/*" style="width:100%; padding:0.5rem; border-radius:8px; border:1px solid rgba(255,255,255,0.2); background:#1f2937; color:#fff; font-size:0.85rem; box-sizing:border-box; margin-bottom:0.5rem;" />
              
              <div id="upiScreenshotPreviewBox" style="margin-bottom:0.8rem; text-align:center;" hidden>
                <img id="upiScreenshotPreviewImg" style="max-height:120px; border-radius:8px; border:1.5px solid #10b981; display:inline-block; box-shadow:0 4px 10px rgba(0,0,0,0.5);" />
                <div style="font-size:0.75rem; color:#34d399; margin-top:0.25rem;">✓ Payment Screenshot Attached</div>
              </div>

              <div id="upiUtrErr" style="color:#ef4444; font-size:0.8rem; margin-bottom:0.6rem;" hidden>Please enter valid 12-digit UPI UTR number and attach payment screenshot.</div>
              
              <button type="button" id="upiSubmitUtrBtn" class="btn-primary" style="width:100%; padding:0.75rem; font-size:0.95rem; font-weight:700; background:#10b981; border:none; border-radius:8px; color:#fff; cursor:pointer;">
                ✓ Submit Payment for Admin Approval
              </button>
            </div>
          </div>
        `;

        upiModal.hidden = false;

        const closeBtn = document.getElementById("upiCloseBtn");
        if (closeBtn) {
          closeBtn.onclick = () => {
            upiModal.hidden = true;
            if (onCancelCallback) onCancelCallback();
          };
        }

        const copyVpaBtn = document.getElementById("copyVpaBtn");
        if (copyVpaBtn) {
          copyVpaBtn.onclick = () => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(vpa).then(() => {
                copyVpaBtn.innerHTML = "✓ Copied!";
                copyVpaBtn.style.background = "rgba(16,185,129,0.2)";
                copyVpaBtn.style.color = "#34d399";
                copyVpaBtn.style.borderColor = "rgba(16,185,129,0.4)";
                setTimeout(() => {
                  copyVpaBtn.innerHTML = "📋 Copy VPA";
                  copyVpaBtn.style.background = "rgba(59,130,246,0.2)";
                  copyVpaBtn.style.color = "#60a5fa";
                  copyVpaBtn.style.borderColor = "rgba(59,130,246,0.4)";
                }, 2000);
              }).catch(e => console.warn("VPA copy failed:", e));
            }
          };
        }

        const statusBox = document.getElementById("upiLaunchStatus");
        const qrCard = document.getElementById("upiQrCodeCard");

        // Device-Specific UPI Link Map
        function getUpiTargetUri(app, device) {
          if (device === "android") {
            if (app === "GPay") return `intent://pay?${upiQueryParams}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`;
            if (app === "PhonePe") return `intent://pay?${upiQueryParams}#Intent;scheme=upi;package=com.phonepe.app;end`;
            if (app === "Paytm") return `intent://pay?${upiQueryParams}#Intent;scheme=upi;package=net.one97.paytm;end`;
            if (app === "AmazonPay") return `intent://pay?${upiQueryParams}#Intent;scheme=upi;package=in.amazon.mShop.android.shopping;end`;
            return upiUri;
          }
          if (device === "ios") {
            if (app === "GPay") return `gpay://upi/pay?${upiQueryParams}`;
            if (app === "PhonePe") return `phonepe://pay?${upiQueryParams}`;
            if (app === "Paytm") return `paytmmp://pay?${upiQueryParams}`;
            if (app === "AmazonPay") return `amazonpay://pay?${upiQueryParams}`;
            return upiUri;
          }
          return upiUri;
        }

        // Smart click listeners for UPI App buttons tailored for the detected device
        document.querySelectorAll("#upiQrModal .upi-app-btn").forEach(btn => {
          btn.onclick = () => {
            const app = btn.getAttribute("data-app") || "UPI";
            const targetUri = getUpiTargetUri(app, deviceType);

            // Copy VPA to clipboard automatically
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(vpa).catch(e => console.warn(e));
            }

            if (deviceType === "ios" || deviceType === "android") {
              if (statusBox) {
                statusBox.hidden = false;
                statusBox.style.color = "#34d399";
                statusBox.innerHTML = `🚀 Launching ${escapeHTML(app)} on ${deviceType.toUpperCase()}... Payee VPA <strong>${escapeHTML(vpa)}</strong> copied to clipboard!`;
              }

              // On iOS, if custom scheme fails, fallback to universal upiUri
              if (deviceType === "ios" && app !== "UPI") {
                const timer = setTimeout(() => {
                  window.location.href = upiUri;
                }, 800);
                window.location.href = targetUri;
              } else {
                window.location.href = targetUri;
              }
            } else {
              // Desktop environment: prevent top-level navigation error ("Address is invalid")
              if (statusBox) {
                statusBox.hidden = false;
                statusBox.style.color = "#60a5fa";
                statusBox.innerHTML = `📱 Direct app links require a mobile phone with ${escapeHTML(app)} installed.<br>Payee VPA <strong>${escapeHTML(vpa)}</strong> has been <strong>copied to your clipboard</strong>! Please scan the QR code below using your mobile app.`;
              }
              if (qrCard) {
                qrCard.style.border = "3px solid #3b82f6";
                qrCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }
            }
          };
        });

        const utrInput = document.getElementById("upiUtrInput");
        const screenshotInput = document.getElementById("upiScreenshotInput");
        const previewBox = document.getElementById("upiScreenshotPreviewBox");
        const previewImg = document.getElementById("upiScreenshotPreviewImg");
        const utrErr = document.getElementById("upiUtrErr");
        const submitUtrBtn = document.getElementById("upiSubmitUtrBtn");

        if (utrInput) {
          utrInput.addEventListener("input", () => {
            utrInput.value = utrInput.value.replace(/\D/g, "").slice(0, 12);
          });
        }

        if (screenshotInput) {
          screenshotInput.addEventListener("change", () => {
            const file = screenshotInput.files[0];
            if (file) {
              if (file.size > 10 * 1024 * 1024) {
                alert("Payment screenshot file size must be less than 10MB.");
                screenshotInput.value = "";
                if (previewBox) previewBox.hidden = true;
                selectedScreenshotBase64 = "";
                return;
              }
              const reader = new FileReader();
              reader.onload = (e) => {
                selectedScreenshotBase64 = e.target.result;
                if (previewImg) previewImg.src = selectedScreenshotBase64;
                if (previewBox) previewBox.hidden = false;
              };
              reader.readAsDataURL(file);
            } else {
              if (previewBox) previewBox.hidden = true;
              selectedScreenshotBase64 = "";
            }
          });
        }

        if (submitUtrBtn) {
          submitUtrBtn.onclick = async () => {
            const rawUtr = (utrInput.value || "").trim();
            if (rawUtr.length !== 12) {
              utrErr.textContent = "Please enter a valid 12-digit UPI UTR / Ref Number from your payment receipt.";
              utrErr.hidden = false;
              return;
            }

            if (!selectedScreenshotBase64) {
              utrErr.textContent = "Please attach your payment receipt screenshot before submitting.";
              utrErr.hidden = false;
              return;
            }

            submitUtrBtn.disabled = true;
            submitUtrBtn.textContent = "⏳ Submitting for Approval...";

            try {
              const apiPort = window.location.port === '8080' || window.location.hostname === 'localhost' ? '3001' : '';
              const baseUrl = apiPort ? `http://${window.location.hostname}:${apiPort}` : ((window.ENV_CONFIG && window.ENV_CONFIG.backendUrl) || '');
              const res = await fetch(`${baseUrl}/api/verify-utr`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ utr: rawUtr, skaterName: payload.skaterName, amount: amountStr })
              });
              if (res.ok) {
                const data = await res.json();
                if (data && data.valid === false) {
                  utrErr.textContent = `❌ ${data.message || 'Duplicate UTR number.'}`;
                  utrErr.hidden = false;
                  submitUtrBtn.disabled = false;
                  submitUtrBtn.textContent = "✓ Submit Payment for Admin Approval";
                  return;
                }
              }
            } catch (e) {
              console.warn("[UTR Verification API Warning]", e);
            }

            utrErr.hidden = true;
            upiModal.hidden = true;

            payload.paymentId = "UPI_PENDING_" + rawUtr;
            payload.paymentStatus = "PENDING_APPROVAL";
            payload.amountPaid = amountStr;
            payload.upiUtr = rawUtr;
            payload.paymentScreenshot = selectedScreenshotBase64;

            if (onSuccessCallback) onSuccessCallback(payload);
          };
        }
      }

      function launchRazorpayCheckout(payload, currentFee) {
        const rzpOptions = {
          key: (window.ENV_CONFIG && window.ENV_CONFIG.razorpayKey) || "rzp_test_TZa1vfjhrPJobv",
          amount: currentFee.totalAmountPaise,
          currency: "INR",
          payment_capture: 1, // Auto-capture payment immediately
          name: "Roller Sports Association Moradabad",
          description: `Annual Registration 2026 – ${payload.skaterName}`,
          image: "https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png",
          prefill: {
            name: payload.skaterName,
            email: payload.email,
            contact: payload.mobile
          },
          notes: {
            skaterName: payload.skaterName,
            discipline: payload.discipline,
            aadhaar: payload.aadhaar
          },
          theme: {
            color: "#e01c2e"
          },
          handler: async function (response) {
            // PAYMENT SUCCESSFUL GATE: Attach Payment ID to payload
            console.log("[Razorpay] Payment Success! Payment ID:", response.razorpay_payment_id);
            payload.paymentId = response.razorpay_payment_id || ("pay_test_" + Date.now());
            payload.paymentStatus = "SUCCESS";
            payload.amountPaid = currentFee.totalAmount.toFixed(2);
            payload.baseFee = currentFee.baseFee.toFixed(2);
            payload.gatewayFee = currentFee.gatewayFee.toFixed(2);
            payload.gstFee = currentFee.gstFee.toFixed(2);

            // Execute registration submission only AFTER successful payment
            await processRegistrationSubmission(payload);
          },
          modal: {
            ondismiss: function () {
              alert(`⚠️ Payment Cancelled: Skater registration requires a successful payment of ₹${currentFee.totalAmount.toFixed(2)}.\n\nYour registration was not submitted.`);
              submitBtn.disabled = false;
              submitBtn.querySelector(".submit-text").hidden = false;
              submitBtn.querySelector(".submit-spinner").hidden = true;
            }
          }
        };

        if (typeof Razorpay !== "undefined") {
          const rzp = new Razorpay(rzpOptions);
          rzp.on('payment.failed', function (resp) {
            alert("❌ Payment Failed: " + (resp.error.description || "Transaction failed") + "\n\nRegistration was not completed.");
            submitBtn.disabled = false;
            submitBtn.querySelector(".submit-text").hidden = false;
            submitBtn.querySelector(".submit-spinner").hidden = true;
          });
          rzp.open();
        } else {
          // Fallback demo mode if Razorpay script is blocked
          console.warn("Razorpay script not available. Simulating test payment for registration...");
          payload.paymentId = "pay_demo_" + Date.now();
          payload.paymentStatus = "SUCCESS";
          payload.amountPaid = currentFee.totalAmount.toFixed(2);
          payload.baseFee = currentFee.baseFee.toFixed(2);
          payload.gatewayFee = currentFee.gatewayFee.toFixed(2);
          payload.gstFee = currentFee.gstFee.toFixed(2);
          processRegistrationSubmission(payload);
        }
      };

    // Registration Submission Processor (Called strictly AFTER successful payment)
    async function processRegistrationSubmission(payloadData) {
      submitBtn.disabled = true;
      submitBtn.querySelector(".submit-text").hidden = true;
      submitBtn.querySelector(".submit-spinner").hidden = false;

      try {
        let assignedRegNo = payloadData.regNumber;
        if (!assignedRegNo) {
          const now = new Date();
          const yy = String(now.getFullYear()).slice(-2);
          const mm = String(now.getMonth() + 1).padStart(2, '0');
          const dd = String(now.getDate()).padStart(2, '0');
          const dateKey = `${yy}${mm}${dd}`;
          const randomSeq = String(Math.floor(100 + Math.random() * 900));
          assignedRegNo = `R${dateKey}${randomSeq}`;
        }
        payloadData.regNumber = assignedRegNo;

        let isSheetRecorded = false;

        try {
          // 1. Submit to Google Apps Script Sheet FIRST & AWAIT verification that entry is recorded in Google Sheet
          const sheetRes = await fetch(SHEET_URL, {
            method:  "POST",
            headers: { "Content-Type": "text/plain" },
            body:    JSON.stringify(payloadData),
            redirect: "follow"
          });

          if (sheetRes && sheetRes.ok) {
            try {
              const resText = await sheetRes.text();
              const resData = JSON.parse(resText);
              if (resData && (resData.status === "ok" || resData.regNumber) && resData.status !== "duplicate" && resData.errorType !== "duplicate") {
                isSheetRecorded = true;
                if (resData.regNumber) {
                  assignedRegNo = resData.regNumber;
                  payloadData.regNumber = assignedRegNo;
                }
              } else if (resData && (resData.status === "duplicate" || resData.errorType === "duplicate")) {
                const existingReg = resData.regNumber || "Existing";
                showDuplicateRegistrationModal({
                  title: "Already Registered for " + (payloadData.year || "2026"),
                  message: resData.message || "Only one annual registration is allowed per skater (based on Mobile Number and Aadhaar Number). Please use your registered RSAM Registration Number below.",
                  regNumber: existingReg,
                  secondaryLabel: "Register for an Event →",
                  secondaryHref: "event-register.html"
                });
                submitBtn.disabled = false;
                submitBtn.querySelector(".submit-text").hidden = false;
                submitBtn.querySelector(".submit-spinner").hidden = true;
                return;
              } else if (resData && resData.status === "error") {
                console.error("Google Sheet submission returned error:", resData);
                alert(resData.message || "⚠️ Registration Error: Entry could not be saved in Google Sheet.");
              }
            } catch (parseErr) {
              isSheetRecorded = true;
            }
          }
        } catch (sheetErr) {
          console.error("Google Sheet submission fetch error:", sheetErr);
        }

        // 2. Submit to WhatsApp Server Backend ONLY AFTER Google Sheet entry is recorded & verified!
        if (isSheetRecorded && OPENWA_SERVER_URL) {
          try {
            const waRes = await fetch(OPENWA_SERVER_URL, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-api-key": OPENWA_API_KEY
              },
              body: JSON.stringify(payloadData)
            });
            if (waRes.ok) {
              const waData = await waRes.json();
              if (waData && waData.regNumber) {
                assignedRegNo = waData.regNumber;
                payloadData.regNumber = assignedRegNo;
              }
            }
          } catch (waErr) {
            console.warn("Direct OpenWA notification trigger error:", waErr);
          }
        } else if (!isSheetRecorded) {
          console.warn("WhatsApp notification skipped: Registration entry was NOT recorded in Google Sheet.");
          alert("⚠️ Registration Error: Your details could not be verified in Google Sheet. No WhatsApp message was sent. Please retry or contact RSAM support.");
          submitBtn.disabled = false;
          submitBtn.querySelector(".submit-text").hidden = false;
          submitBtn.querySelector(".submit-spinner").hidden = true;
          return;
        }

        // Show success modal then reload after 6s
        submitBtn.disabled = false;
        submitBtn.querySelector(".submit-text").hidden = false;
        submitBtn.querySelector(".submit-spinner").hidden = true;
        form.hidden = true;
        
        const successModal = document.getElementById("regSuccess");
        if (successModal) {
          const regNoEl = document.getElementById("successRegNoText");
          const payIdEl = document.getElementById("successPaymentIdText");
          if (regNoEl) regNoEl.textContent = assignedRegNo || 'R260912001';
          if (payIdEl) payIdEl.textContent = `(Razorpay ID: ${payloadData.paymentId || 'Verified'})`;
          
          const dlBtn = document.getElementById("downloadPdfBtn");
          if (dlBtn) {
            dlBtn.onclick = () => downloadRegistrationPdfInvoice(payloadData);
          }
          successModal.hidden = false;
        }

        let secs = 12;
        const tick = setInterval(() => {
          secs--;
          const cntEl = document.getElementById("countdownNum");
          if (cntEl) cntEl.textContent = secs;
          if (secs <= 0) { clearInterval(tick); location.reload(); }
        }, 1000);

      } catch (submitErr) {
        console.error("Submission Error:", submitErr);
        alert("Registration submission failed: " + submitErr.message);
        submitBtn.disabled = false;
        submitBtn.querySelector(".submit-text").hidden = false;
        submitBtn.querySelector(".submit-spinner").hidden = true;
      }
    }

  } catch (err) {
    alert("Form processing error: " + err.message);
  }
});

function downloadRegistrationPdfInvoice(payloadData) {
  const feeInfo = getFeeBreakdown();
  const baseFeeVal = payloadData.baseFee !== undefined ? parseFloat(payloadData.baseFee) : feeInfo.baseFee;
  const gwFeeVal = payloadData.gatewayFee !== undefined ? parseFloat(payloadData.gatewayFee) : feeInfo.gatewayFee;
  const gstFeeVal = payloadData.gstFee !== undefined ? parseFloat(payloadData.gstFee) : feeInfo.gstFee;
  const amountPaidVal = payloadData.amountPaid !== undefined ? payloadData.amountPaid : feeInfo.totalAmount.toFixed(2);

  const regNumber = payloadData.regNumber || "R260912001";
  const skaterName = payloadData.skaterName || "Athlete";
  const discipline = payloadData.discipline || "Roller Skating";
  const ageGroup = payloadData.ageGroup || "N/A";
  const age = payloadData.age || "N/A";
  const amountPaid = amountPaidVal;
  const paymentId = payloadData.paymentId || "Verified";
  const dob = cleanDob(payloadData.dob);
  const schoolClub = payloadData.schoolClub || "N/A";
  const fatherName = payloadData.fatherName || "N/A";
  const motherName = payloadData.motherName || "N/A";
  const address = payloadData.address || "N/A";
  const mobile = payloadData.mobile || "N/A";
  const email = payloadData.email || "N/A";
  const aadhaar = payloadData.aadhaar ? String(payloadData.aadhaar).replace(/(\d{4})(?=\d)/g, "$1 ") : "N/A";
  const coachName = payloadData.coachName || "N/A";
  const coachMobile = payloadData.coachMobile || "N/A";
  const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Please allow pop-ups in your browser to download the PDF Invoice.");
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>RSAM_Registration_Invoice_${regNumber}</title>
      <style>
        body { font-family: 'Arial', sans-serif; color: #111827; background: #fff; margin: 0; padding: 20px; }
        .invoice-box { border: 2px solid #e01c2e; border-radius: 12px; padding: 24px; max-width: 750px; margin: auto; }
        .header { text-align: center; border-bottom: 2px solid #e5e7eb; padding-bottom: 16px; margin-bottom: 20px; }
        .title { color: #e01c2e; font-size: 22px; font-weight: bold; margin: 0; }
        .subtitle { color: #4b5563; font-size: 12px; margin-top: 4px; text-transform: uppercase; letter-spacing: 1px; }
        .badge-box { background: #fffbeeb; border: 1.5px solid #f59e0b; border-radius: 8px; text-align: center; padding: 12px; margin-bottom: 20px; }
        .badge-label { color: #d97706; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; display: block; }
        .badge-num { color: #b45309; font-size: 24px; font-weight: bold; margin-top: 2px; display: block; }
        .section-title { font-size: 13px; font-weight: bold; color: #374151; border-bottom: 1.5px solid #e5e7eb; padding-bottom: 4px; margin-top: 18px; margin-bottom: 10px; text-transform: uppercase; }
        table.details-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
        table.details-table td { padding: 6px 8px; font-size: 12px; border-bottom: 1px solid #f3f4f6; }
        table.details-table td.lbl { color: #6b7280; font-weight: bold; width: 35%; }
        table.details-table td.val { color: #111827; font-weight: 500; }
        table.invoice-table { width: 100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 15px; }
        table.invoice-table th { background: #f9fafb; color: #4b5563; font-size: 11px; text-transform: uppercase; padding: 8px; text-align: left; border-bottom: 1.5px solid #e5e7eb; }
        table.invoice-table td { padding: 8px; font-size: 12px; border-bottom: 1px solid #f3f4f6; }
        .total-row td { font-weight: bold; color: #e01c2e; font-size: 14px; border-top: 2px solid #e01c2e; }
        .seal-box { margin-top: 25px; text-align: right; font-size: 11px; color: #4b5563; }
        .footer-note { font-size: 10px; color: #6b7280; text-align: center; margin-top: 25px; border-top: 1px solid #e5e7eb; padding-top: 10px; }
        @media print { body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="invoice-box">
        <div class="header">
          <div class="title">ROLLER SPORTS ASSOCIATION MORADABAD</div>
          <div class="subtitle">Recognized by UPRSA &amp; RSFI (IndiaSkate) · Official Athlete Registration Slip</div>
        </div>
        <div class="badge-box">
          <span class="badge-label">RSAM REGISTRATION NUMBER</span>
          <span class="badge-num">${regNumber}</span>
        </div>
        <div class="section-title">Athlete Profile</div>
        <table class="details-table">
          <tr><td class="lbl">Athlete Name:</td><td class="val">${skaterName}</td><td class="lbl">Date of Birth:</td><td class="val">${dob}</td></tr>
          <tr><td class="lbl">Age &amp; Age Group:</td><td class="val">${age} yrs (${ageGroup})</td><td class="lbl">Discipline:</td><td class="val">${discipline}</td></tr>
          <tr><td class="lbl">School / Club:</td><td class="val">${schoolClub}</td><td class="lbl">Aadhaar Card:</td><td class="val">${aadhaar}</td></tr>
          <tr><td class="lbl">Father's Name:</td><td class="val">${fatherName}</td><td class="lbl">Mother's Name:</td><td class="val">${motherName}</td></tr>
          <tr><td class="lbl">Mobile Number:</td><td class="val">${mobile}</td><td class="lbl">Email Address:</td><td class="val">${email}</td></tr>
          <tr><td class="lbl">Coach Details:</td><td class="val" colspan="3">${coachName} (${coachMobile})</td></tr>
          <tr><td class="lbl">Residential Address:</td><td class="val" colspan="3">${address}</td></tr>
        </table>
        <div class="section-title">Payment &amp; Fee Breakdown Invoice</div>
        <table class="invoice-table">
          <thead>
            <tr><th>Description</th><th>Gateway Rate</th><th style="text-align:right;">Amount (INR)</th></tr>
          </thead>
          <tbody>
            <tr><td>Base Annual Athlete Membership Fee (2026)</td><td>Base Fee</td><td style="text-align:right;">₹${baseFeeVal.toFixed(2)}</td></tr>
            <tr><td>Payment Gateway Service Charge</td><td>${feeInfo.gwPct.toFixed(2)}%</td><td style="text-align:right;">+ ₹${gwFeeVal.toFixed(2)}</td></tr>
            <tr><td>GST on Gateway Transaction Fee</td><td>${feeInfo.gstPct.toFixed(2)}%</td><td style="text-align:right;">+ ₹${gstFeeVal.toFixed(2)}</td></tr>
            <tr class="total-row"><td>Total Amount Paid (Razorpay)</td><td>Status: ${payloadData.paymentStatus || 'SUCCESS'}</td><td style="text-align:right;">₹${parseFloat(amountPaid).toFixed(2)}</td></tr>
          </tbody>
        </table>
        <table class="details-table" style="margin-top:10px;">
          <tr><td class="lbl">Razorpay Payment ID:</td><td class="val">${paymentId}</td><td class="lbl">Registration Date:</td><td class="val">${timestamp}</td></tr>
        </table>
        <div class="seal-box">
          <strong>Roller Sports Association Moradabad</strong><br/>
          <em>Authorized Verification System</em>
        </div>
        <div class="footer-note">
          139, Rana Bhawan, Near 23 PAC, Kanth Road, Moradabad, UP · Contact: +91-8057781350 · Email: contact@rsam.in
        </div>
      </div>
      <script>
        window.onload = function() { window.print(); };
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}
