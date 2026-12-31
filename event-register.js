/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   event-register.js
   Event Registration & Verification Logic for 4th District Championship 2026
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

const getEvtEnv = () => window.ENV_CONFIG || {
  sheetUrl: "https://script.google.com/macros/s/AKfycbyrxUIvQMXOzaBFNKwle-kOC0xMlc0ezufhIRXSyyid3Zx6Rhk9SKMZhNIoBBB290Xw/exec",
  backendUrl: "http://localhost:3001",
  openwaServerUrl: "http://localhost:3001/send-registration",
  razorpayKey: "rzp_test_TZa1vfjhrPJobv"
};
const SHEET_URL = getEvtEnv().sheetUrl;
const BACKEND_DOMAIN = getEvtEnv().backendUrl;
const OPENWA_SERVER_URL = getEvtEnv().openwaServerUrl;
const OPENWA_API_KEY    = "rsam_whatsapp_secret_key_2026";
const RAZORPAY_KEY_ID   = getEvtEnv().razorpayKey;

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

function parseDeadlineDate(deadline, dateText, startDT) {
  let target = deadline || startDT || dateText;
  if (!target) return null;
  target = String(target).trim();

  let d = new Date(target);
  if (!isNaN(d.getTime())) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(target)) {
      d.setHours(23, 59, 59, 999);
    }
    return d;
  }

  let cleaned = target.replace(/(\d+)(st|nd|rd|th)/gi, '$1');
  if (cleaned.includes('-')) {
    const parts = cleaned.split('-');
    cleaned = parts[parts.length - 1].trim();
  }

  d = new Date(cleaned);
  if (!isNaN(d.getTime())) {
    d.setHours(23, 59, 59, 999);
    return d;
  }
  return null;
}

function formatDeadlineForDisplay(deadlineStr, fallbackStr) {
  const val = deadlineStr || fallbackStr;
  if (!val) return 'Event Date';
  const parsed = parseDeadlineDate(val);
  if (parsed) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dayNum = parsed.getDate();
    let suffix = 'th';
    if (dayNum % 10 === 1 && dayNum !== 11) suffix = 'st';
    else if (dayNum % 10 === 2 && dayNum !== 12) suffix = 'nd';
    else if (dayNum % 10 === 3 && dayNum !== 13) suffix = 'rd';
    const monthStr = months[parsed.getMonth()];
    const year = parsed.getFullYear();
    
    const hasExplicitTime = typeof deadlineStr === 'string' && (deadlineStr.includes('T') || deadlineStr.includes(':'));
    if (hasExplicitTime) {
      let hours = parsed.getHours();
      const mins = String(parsed.getMinutes()).padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      return `${dayNum}${suffix} ${monthStr} ${year}, ${hours}:${mins} ${ampm}`;
    }
    return `${dayNum}${suffix} ${monthStr} ${year}`;
  }
  return String(val);
}

function resolveCurrentEvent() {
  const urlParams = new URLSearchParams(window.location.search);
  const targetId = urlParams.get("eventId");

  if (!targetId || !targetId.trim()) {
    return { isDirectAccessBlocked: true };
  }

  const cleanTargetId = targetId.trim();
  let events = [];
  if (window.LIVE_SITE_CONFIG && Array.isArray(window.LIVE_SITE_CONFIG.events) && window.LIVE_SITE_CONFIG.events.length > 0) {
    events = window.LIVE_SITE_CONFIG.events;
  } else {
    const savedEvents = localStorage.getItem("RSAM_ADMIN_EVENTS");
    if (savedEvents) {
      try { events = JSON.parse(savedEvents); } catch (e) {}
    }
  }

  if (Array.isArray(events) && events.length > 0) {
    const matched = events.find(e => e.id === cleanTargetId);
    if (matched) return matched;
  }

  if (cleanTargetId === "evt_district_2026") {
    const saved = localStorage.getItem("RSAM_ADMIN_EVENT");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return (window.ADMIN_CONFIG && window.ADMIN_CONFIG.activeEvent) || {
      id: "evt_district_2026",
      title: "4th District Championship cum State Trial 2026",
      year: "2026",
      baseFee: 500.00,
      gatewayPercent: 2.0,
      gstPercent: 18.0,
      isRegistrationActive: false
    };
  }

  return { isNotFound: true, targetId: cleanTargetId };
}

function getActiveEventConfig() {
  return resolveCurrentEvent();
}

function formatDateDDMMMYY(dateStr) {
  if (!dateStr) return 'N/A';
  const str = String(dateStr).trim();
  if (/^\d{2}-[A-Za-z]{3}-\d{2,4}$/.test(str)) {
    const parts = str.split('-');
    const day = parts[0].padStart(2, '0');
    const m = parts[1];
    const yearStr = parts[2];
    const yy = yearStr.length === 4 ? yearStr.slice(2) : yearStr;
    return `${day}-${m}-${yy}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthIndex = parseInt(m, 10) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${d.padStart(2, '0')}-${months[monthIndex]}-${y.slice(2)}`;
    }
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const yy = String(d.getFullYear()).slice(-2);
    return `${day}-${month}-${yy}`;
  }
  return str;
}

function cleanDob(dobStr) {
  return formatDateDDMMMYY(dobStr);
}

function formatDriveImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const match = url.match(/\/file\/d\/([^\/]+)/) || url.match(/id=([^&]+)/) || url.match(/\/d\/([^\/]+)/);
  if (match && match[1]) {
    return `https://lh3.googleusercontent.com/d/${match[1]}`;
  }
  return url;
}

let activeEvConfig     = { title: "Championship Event", baseFee: 500, gatewayPercent: 2, gstPercent: 18 };
let BASE_FEE           = 500.00;
let GATEWAY_CHARGE     = 10.00;
let GST_CHARGE         = 1.80;
let TOTAL_AMOUNT       = 511.80;
let TOTAL_AMOUNT_PAISE = 51180;

let verifiedSkater = null;

function updateEvtFeeDisplayUI(selectedPayMethod = 'upi_qr') {
  const isRazorpayEnabled = !!(window.ENV_CONFIG && window.ENV_CONFIG.enableRazorpay);
  const isDirectUpi = !isRazorpayEnabled || selectedPayMethod === 'upi_qr';
  const isOrganizerPaid = activeEvConfig && (activeEvConfig.feeType === 'organizer' || activeEvConfig.payToOrganizer);
  const isFreeFee = BASE_FEE === 0;

  const displayAmount = isDirectUpi ? BASE_FEE.toFixed(2) : TOTAL_AMOUNT.toFixed(2);

  const feeBanner = document.querySelector(".reg-fee-banner");
  if (feeBanner) {
    if (isOrganizerPaid) {
      feeBanner.innerHTML = `ℹ️ Entry Fee: <strong>Paid Directly to Organizer on Spot</strong> <small>(No online payment required on this portal)</small>`;
      feeBanner.style.background = "rgba(245, 158, 11, 0.15)";
      feeBanner.style.borderColor = "rgba(245, 158, 11, 0.4)";
      feeBanner.style.color = "#fef08a";
    } else if (isFreeFee) {
      feeBanner.innerHTML = `🎉 Championship Entry Fee: <strong>Free (₹0.00)</strong> <small>(Fee waived for this event)</small>`;
      feeBanner.style.background = "rgba(52, 211, 153, 0.15)";
      feeBanner.style.borderColor = "rgba(52, 211, 153, 0.4)";
      feeBanner.style.color = "#6ee7b7";
    } else if (isDirectUpi) {
      feeBanner.innerHTML = `💳 Championship Entry Fee: <strong>₹${BASE_FEE.toFixed(2)}</strong> <small>(⚡ 0% Gateway Fee · Direct UPI QR Transfer)</small>`;
      feeBanner.style.background = "rgba(16, 185, 129, 0.15)";
      feeBanner.style.borderColor = "rgba(16, 185, 129, 0.4)";
      feeBanner.style.color = "#6ee7b7";
    } else {
      const gwPct = activeEvConfig ? parseFloat(activeEvConfig.gatewayPercent || 2.0) : 2.0;
      const gstPct = activeEvConfig ? parseFloat(activeEvConfig.gstPercent || 18.0) : 18.0;
      feeBanner.innerHTML = `💳 Championship Entry Fee: <strong>₹${BASE_FEE.toFixed(2)}</strong> <small>(+ ${gwPct}% gateway charge &amp; ${gstPct}% GST = ₹${TOTAL_AMOUNT.toFixed(2)} Total)</small>`;
      feeBanner.style.background = "rgba(245, 158, 11, 0.15)";
      feeBanner.style.borderColor = "rgba(245, 158, 11, 0.4)";
      feeBanner.style.color = "#fef08a";
    }
  }

  const submitText = document.querySelector("#evtSubmitBtn .submit-text");
  if (submitText) {
    if (isOrganizerPaid || isFreeFee) {
      submitText.textContent = `Submit Event Registration`;
    } else {
      submitText.textContent = `Confirm & Pay ₹${displayAmount}`;
    }
  }

  const confirmProceedBtn = document.getElementById("confirmProceedBtn");
  if (confirmProceedBtn) {
    if (isOrganizerPaid || isFreeFee) {
      confirmProceedBtn.textContent = `✓ Submit Event Registration`;
    } else {
      confirmProceedBtn.textContent = `💳 Pay ₹${displayAmount} & Register`;
    }
  }
}

async function fetchSiteConfigEvent() {
  try {
    const cacheBust = `?v=${Date.now()}`;
    const localRes = await fetch(`data/site-config.json${cacheBust}`);
    if (localRes.ok) {
      const localData = await localRes.json();
      if (localData) {
        window.LIVE_SITE_CONFIG = localData;
      }
    }
    const baseUrl = getEvtEnv().backendUrl;
    const res = await fetch(`${baseUrl}/api/site-config${cacheBust}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.config) {
        window.LIVE_SITE_CONFIG = data.config;
      }
    }
  } catch(e) {}
}

document.addEventListener("DOMContentLoaded", async () => {
  await fetchSiteConfigEvent();

  const currentEvent = resolveCurrentEvent();

  // 1. Direct link protection (No eventId query param in URL)
  if (!currentEvent || currentEvent.isDirectAccessBlocked) {
    const lookupCard = document.getElementById("lookupCard");
    const evtForm = document.getElementById("evtForm");
    if (evtForm) evtForm.style.display = "none";
    if (lookupCard) {
      lookupCard.innerHTML = `
        <div class="lookup-header" style="text-align:center; padding: 2.5rem 1rem;">
          <div style="font-size:3.5rem; margin-bottom:0.5rem;">🔒</div>
          <h3 style="color:#ef4444; font-size:1.6rem; margin-bottom:0.4rem;">Direct Access Not Allowed</h3>
          <p style="color:#d1d5db; font-size:1.05rem; max-width:540px; margin:0.5rem auto 1.5rem auto;">
            Directly opening this registration link is not permitted. Please select a specific event from the website to proceed with registration.
          </p>
          <a href="index.html#events" class="btn-primary" style="display:inline-block; margin-top:0.5rem; padding:0.7rem 1.8rem;">&larr; View Events &amp; Register</a>
        </div>
      `;
    }
    return;
  }

  // 2. Invalid or non-existent eventId
  if (currentEvent.isNotFound) {
    const lookupCard = document.getElementById("lookupCard");
    const evtForm = document.getElementById("evtForm");
    if (evtForm) evtForm.style.display = "none";
    if (lookupCard) {
      lookupCard.innerHTML = `
        <div class="lookup-header" style="text-align:center; padding: 2.5rem 1rem;">
          <div style="font-size:3.5rem; margin-bottom:0.5rem;">❓</div>
          <h3 style="color:#ef4444; font-size:1.6rem; margin-bottom:0.4rem;">Event Not Found</h3>
          <p style="color:#d1d5db; font-size:1.05rem; max-width:540px; margin:0.5rem auto 1.5rem auto;">
            The requested event (ID: <strong>${escapeHTML(currentEvent.targetId || '')}</strong>) could not be found or has been removed.
          </p>
          <a href="index.html#events" class="btn-primary" style="display:inline-block; margin-top:0.5rem; padding:0.7rem 1.8rem;">&larr; View Upcoming Events</a>
        </div>
      `;
    }
    return;
  }

  activeEvConfig = currentEvent;

  // 3. Check if registration is active for this specific event
  const isRegActive = currentEvent.isRegistrationActive && !currentEvent.archived && currentEvent.enabled !== false;
  
  // Check event deadline if specified or defaulted to event date
  let isDeadlinePassed = false;
  const deadlineObj = parseDeadlineDate(currentEvent.deadline, currentEvent.date, currentEvent.startDateTime);
  if (deadlineObj && new Date() > deadlineObj) {
    isDeadlinePassed = true;
  }

  // Update page header and section description with dynamic event details & deadline
  const evtHeader = document.getElementById("evtPageHeader");
  if (evtHeader && currentEvent.title) {
    evtHeader.innerHTML = `${escapeHTML(currentEvent.title)} <span class="accent">Registration</span>`;
  }
  const sectionDesc = document.querySelector(".evt-main .section-desc");
  if (sectionDesc) {
    const deadlineText = formatDeadlineForDisplay(currentEvent.deadline, currentEvent.date);
    sectionDesc.innerHTML = `📅 <strong>Date:</strong> ${escapeHTML(currentEvent.date || 'TBD')} &nbsp;·&nbsp; 📍 <strong>Venue:</strong> ${escapeHTML(currentEvent.location || 'Moradabad')} &nbsp;·&nbsp; ⏰ <strong>Deadline:</strong> ${escapeHTML(deadlineText)}`;
  }

  // If registration is NOT active or deadline passed -> Block registration page!
  if (!isRegActive || isDeadlinePassed) {
    const lookupCard = document.getElementById("lookupCard");
    const evtForm = document.getElementById("evtForm");
    if (evtForm) evtForm.style.display = "none";
    if (lookupCard) {
      const reasonText = isDeadlinePassed
        ? `Registrations for <strong>${escapeHTML(currentEvent.title || 'this event')}</strong> closed after the deadline.`
        : `Registrations for <strong>${escapeHTML(currentEvent.title || 'this event')}</strong> are currently disabled or not open.`;
      
      lookupCard.innerHTML = `
        <div class="lookup-header" style="text-align:center; padding: 2.5rem 1rem;">
          <div style="font-size:3.5rem; margin-bottom:0.5rem;">⛔</div>
          <h3 style="color:#ef4444; font-size:1.6rem; margin-bottom:0.4rem;">Event Registration Closed</h3>
          <p style="color:#d1d5db; font-size:1.05rem; max-width:540px; margin:0.5rem auto 1.5rem auto;">
            ${reasonText}
          </p>
          <a href="index.html#events" class="btn-primary" style="display:inline-block; margin-top:0.5rem; padding:0.7rem 1.8rem;">&larr; Back to Website Events</a>
        </div>
      `;
    }
    return;
  }

  BASE_FEE           = currentEvent.baseFee !== undefined ? parseFloat(currentEvent.baseFee) : 500.00;
  GATEWAY_CHARGE     = parseFloat(((BASE_FEE * (parseFloat(currentEvent.gatewayPercent) || 2.0)) / 100).toFixed(2));
  GST_CHARGE         = parseFloat(((GATEWAY_CHARGE * (parseFloat(currentEvent.gstPercent) || 18.0)) / 100).toFixed(2));
  TOTAL_AMOUNT       = parseFloat((BASE_FEE + GATEWAY_CHARGE + GST_CHARGE).toFixed(2));
  TOTAL_AMOUNT_PAISE = Math.round(TOTAL_AMOUNT * 100);

  const isOrganizerPaid = currentEvent.feeType === 'organizer' || currentEvent.payToOrganizer;
  const isFreeFee = BASE_FEE === 0;

  updateEvtFeeDisplayUI('upi_qr');

  // Ticker banner is hidden specifically on championship registration page
  document.body.classList.remove("has-ticker");
  const topTicker = document.querySelector(".top-ticker-bar");
  if (topTicker) topTicker.style.display = "none";

  if (isOrganizerPaid) {
    const lookupCard = document.getElementById("lookupCard");
    if (lookupCard) {
      lookupCard.innerHTML = `
        <div class="lookup-header" style="text-align:center; padding: 2rem 1rem;">
          <div style="font-size:3.5rem; margin-bottom:0.5rem;">📋</div>
          <h3 style="color:#60a5fa; font-size:1.6rem; margin-bottom:0.5rem;">${escapeHTML(currentEvent.title)}</h3>
          <p style="color:#d1d5db; font-size:1.05rem; max-width:560px; margin:0.5rem auto 1.5rem auto;">
            ${escapeHTML(currentEvent.body || currentEvent.description || 'This event is open for participation. Entry fees are payable directly to the event organizer at the venue.')}
          </p>
          <div style="background:rgba(59,130,246,0.1); border:1px solid rgba(59,130,246,0.3); border-radius:12px; padding:1.2rem; max-width:540px; margin:0 auto 1.5rem auto; text-align:left;">
            <div style="font-weight:600; color:#93c5fd; margin-bottom:0.4rem;">📌 Event Information:</div>
            <div style="color:#e5e7eb; font-size:0.95rem;">📅 <strong>Date:</strong> ${escapeHTML(currentEvent.date)}</div>
            <div style="color:#e5e7eb; font-size:0.95rem; margin-top:0.3rem;">📍 <strong>Venue:</strong> ${escapeHTML(currentEvent.location)}</div>
            <div style="color:#e5e7eb; font-size:0.95rem; margin-top:0.3rem;">💳 <strong>Fee Mode:</strong> Paid directly to Organizer on spot (No online payment required)</div>
          </div>
          <a href="index.html#events" class="btn-primary">&larr; Back to Website Events</a>
        </div>
      `;
    }
    const evtForm = document.getElementById("evtForm");
    if (evtForm) evtForm.style.display = "none";
    return;
  }

  const lookupRegNo     = document.getElementById("lookupRegNo");
  if (lookupRegNo) {
    lookupRegNo.addEventListener("input", () => {
      lookupRegNo.value = lookupRegNo.value.toUpperCase();
    });
  }
  const verifyBtn       = document.getElementById("verifyBtn");
  const lookupSpinner   = document.getElementById("lookupSpinner");
  const lookupError     = document.getElementById("lookupError");

  const evtForm         = document.getElementById("evtForm");
  const evtSubmitBtn    = document.getElementById("evtSubmitBtn");
  const discError       = document.getElementById("discError");

  const unregisteredModal  = document.getElementById("unregisteredModal");
  const unregModalMessage  = document.getElementById("unregModalMessage");
  const unregCloseBtn      = document.getElementById("unregCloseBtn");

  const confirmModal      = document.getElementById("confirmModal");
  const confirmSummaryBody = document.getElementById("confirmSummaryBody");
  const confirmEditBtn    = document.getElementById("confirmEditBtn");
  const confirmProceedBtn = document.getElementById("confirmProceedBtn");

  const evtSuccess        = document.getElementById("evtSuccess");

  // 1. Verify RSAM Registration Number Lookup
  async function performLookup() {
    const rawNo = (lookupRegNo.value || "").trim().toUpperCase();
    lookupError.hidden = true;
    lookupError.textContent = "";

    if (!rawNo) {
      lookupError.textContent = "Please enter your RSAM Registration Number (e.g. R260908001).";
      lookupError.hidden = false;
      return;
    }

    verifyBtn.disabled = true;
    lookupSpinner.hidden = false;
    verifyBtn.querySelector(".lookup-btn-text").hidden = true;

    try {
      const apiPort = window.location.port === '8080' || window.location.hostname === 'localhost' ? '3001' : '';
      const baseUrl = apiPort ? `http://${window.location.hostname}:${apiPort}` : '';
      const targetUrl = baseUrl 
        ? `${baseUrl}/api/lookup-skater?regNumber=${encodeURIComponent(rawNo)}`
        : `${SHEET_URL}?action=lookup&regNumber=${encodeURIComponent(rawNo)}`;

      const res = await fetch(targetUrl);
      const text = await res.text();

      let data = null;
      try {
        data = JSON.parse(text);
      } catch (jsonErr) {
        console.warn("[Lookup] Server returned non-JSON format:", text.slice(0, 100));
      }

      if (data && data.status === "found" && data.skater) {
        verifiedSkater = data.skater;
        populateSkaterCard(data.skater);
        evtForm.hidden = false;
        evtForm.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        // Unregistered skater or past year registration -> Show Unregistered Skater Modal cleanly!
        verifiedSkater = null;
        evtForm.hidden = true;
        unregModalMessage.textContent = (data && data.message) ? data.message : `RSAM Registration Number ${rawNo} was not found for 2026.`;
        
        const unregActionBtn = document.getElementById("unregActionBtn") || document.querySelector(".unreg-actions .btn-modal-primary");
        if (unregActionBtn) {
          if (data && data.isPastYear) {
            unregActionBtn.href = `register.html?mode=renew&query=${encodeURIComponent(rawNo)}`;
            unregActionBtn.innerHTML = "🔄 Renew Annual Registration for 2026";
          } else {
            unregActionBtn.href = "register.html";
            unregActionBtn.innerHTML = "📝 Complete RSAM Registration First";
          }
        }
        unregisteredModal.hidden = false;
      }
    } catch (err) {
      console.error("[Event Lookup Error]", err);
      verifiedSkater = null;
      evtForm.hidden = true;
      unregModalMessage.textContent = `RSAM Registration Number ${rawNo} was not found for 2026.`;
      unregisteredModal.hidden = false;
    } finally {
      verifyBtn.disabled = false;
      lookupSpinner.hidden = true;
      verifyBtn.querySelector(".lookup-btn-text").hidden = false;
    }
  }

  if (verifyBtn) verifyBtn.addEventListener("click", performLookup);
  if (lookupRegNo) {
    lookupRegNo.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        performLookup();
      }
    });
  }

  if (unregCloseBtn) {
    unregCloseBtn.addEventListener("click", () => {
      unregisteredModal.hidden = true;
      lookupRegNo.focus();
    });
  }

  function calculateAgeGroup(age) {
    if (age === null || age === undefined || age === "" || isNaN(age)) return "6-8";
    const num = Number(age);
    if (num < 6) return "Under 6";
    if (num < 8) return "6-8";
    if (num < 10) return "8-10";
    if (num < 12) return "10-12";
    if (num < 15) return "12-15";
    if (num < 18) return "15-18";
    return "Above-18";
  }

  function getCleanAgeGroup(skater) {
    if (!skater) return "6-8";
    let grp = skater.ageGroup || "";
    if (typeof grp === "string" && grp.trim() !== "" && !grp.includes("GMT") && !grp.includes("Standard Time") && grp.length <= 20 && !/^\w{3} \w{3}/.test(grp)) {
      return grp.trim();
    }
    return calculateAgeGroup(skater.age);
  }

  function populateSkaterCard(skater) {
    document.getElementById("displaySkaterName").textContent = skater.skaterName || "N/A";
    document.getElementById("displayRegNo").textContent      = skater.regNumber || "N/A";
    document.getElementById("displayDob").textContent        = formatDateDDMMMYY(skater.dob);
    document.getElementById("displayAge").textContent        = skater.age || "N/A";
    const ageGrp = getCleanAgeGroup(skater);
    document.getElementById("displayAgeGroup").textContent   = ageGrp || "N/A";
    document.getElementById("displaySchoolClub").textContent = skater.schoolClub || "N/A";
    document.getElementById("displayFather").textContent     = skater.fatherName || "N/A";
    document.getElementById("displayMother").textContent     = skater.motherName || "N/A";
    const displayCoachName = document.getElementById("displayCoachName");
    const displayCoachMobile = document.getElementById("displayCoachMobile");
    if (displayCoachName) displayCoachName.textContent = skater.coachName || "N/A";
    if (displayCoachMobile) displayCoachMobile.textContent = skater.coachMobile || "N/A";
    document.getElementById("displayMobile").textContent     = skater.mobile || "N/A";
    document.getElementById("displayEmail").textContent      = skater.email || "N/A";

    const rawAadhaar = String(skater.aadhaar || '').replace(/\D/g, '').slice(0, 12);
    document.getElementById("displayAadhaar").textContent    = rawAadhaar ? rawAadhaar.replace(/(\d{4})(?=\d)/g, "$1 ") : (skater.aadhaar || "N/A");

    const photoImg = document.getElementById("evtSkaterPhoto");
    const photoPlaceholder = document.getElementById("evtPhotoPlaceholder");

    const photoSrc = skater.photoUrl || skater.photo || skater.skaterPhoto || skater.photoFile || '';

    if (photoSrc && typeof photoSrc === 'string' && photoSrc.trim() !== '') {
      photoImg.src = formatDriveImageUrl(photoSrc);
      photoImg.onerror = () => {
        photoImg.hidden = true;
        photoPlaceholder.hidden = false;
      };
      photoImg.hidden = false;
      photoPlaceholder.hidden = true;
    } else {
      photoImg.hidden = true;
      photoPlaceholder.hidden = false;
    }

    const proofsContainer = document.getElementById("displayDocumentProofs");
    if (proofsContainer) {
      let badgesHTML = `<span class="confirm-file-badge" style="background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.3); padding:4px 10px; border-radius:6px; font-size:0.82rem;">✓ Passport Photo</span>`;
      if (skater.aadhaarProof || skater.aadhaar) {
        badgesHTML += `<span class="confirm-file-badge" style="background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.3); padding:4px 10px; border-radius:6px; font-size:0.82rem;">✓ Address Proof (Aadhaar Card)</span>`;
      }
      if (skater.dobProof || skater.dob) {
        badgesHTML += `<span class="confirm-file-badge" style="background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.3); padding:4px 10px; border-radius:6px; font-size:0.82rem;">✓ Date of Birth Proof</span>`;
      }
      proofsContainer.innerHTML = badgesHTML;
    }

    // Auto-select existing discipline if valid
    if (skater.discipline) {
      const radio = evtForm.querySelector(`input[name="discipline"][value="${skater.discipline}"]`);
      if (radio) radio.checked = true;
    }
  }

  // Global ESC key listener to dismiss open modals
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key === "Esc") {
      const confirmModal = document.getElementById("confirmModal");
      const unregisteredModal = document.getElementById("unregisteredModal");
      const evtSuccess = document.getElementById("evtSuccess");
      if (confirmModal && !confirmModal.hidden) confirmModal.hidden = true;
      if (unregisteredModal && !unregisteredModal.hidden) unregisteredModal.hidden = true;
      if (evtSuccess && !evtSuccess.hidden) evtSuccess.hidden = true;
    }
  });

  const decConsentChk = document.getElementById("declarationConsentCheckbox");

  function syncEvtSubmitBtnState() {
    if (!evtSubmitBtn) return;
    const isChecked = !!(decConsentChk && decConsentChk.checked);
    evtSubmitBtn.disabled = !isChecked;
    evtSubmitBtn.style.opacity = isChecked ? "1" : "0.5";
    evtSubmitBtn.style.cursor = isChecked ? "pointer" : "not-allowed";
    evtSubmitBtn.title = isChecked ? "" : "Please read and check the Terms & Conditions declaration to proceed";
  }

  if (decConsentChk) {
    decConsentChk.addEventListener("change", syncEvtSubmitBtnState);
  }
  syncEvtSubmitBtnState();

  function showEventDuplicateModal({ eventName, regNumber, eventRegNo, message }) {
    let modal = document.getElementById("evtDupNoticeModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "evtDupNoticeModal";
      modal.className = "reg-modal-overlay";
      modal.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.82); z-index:999999; display:flex; align-items:center; justify-content:center; padding:1rem;";
      document.body.appendChild(modal);
    }
    const safeReg = escapeHTML(regNumber || "Existing");
    const safeChest = eventRegNo ? escapeHTML(eventRegNo) : "";
    const safeEvent = escapeHTML(eventName || "this event");
    const safeMsg = escapeHTML(message || `Only one entry per RSAM Registration Number is allowed for ${eventName || 'this event'}.`);
    modal.innerHTML = `
      <div class="reg-modal" style="max-width:460px; width:100%; background:#14151f; border:1px solid rgba(245,158,11,0.45); border-radius:16px; padding:1.6rem; text-align:center; color:#f8fafc; box-shadow:0 24px 60px rgba(0,0,0,0.65);">
        <div style="width:54px; height:54px; border-radius:50%; background:rgba(245,158,11,0.16); border:1px solid rgba(245,158,11,0.4); color:#fbbf24; font-size:1.6rem; display:flex; align-items:center; justify-content:center; margin:0 auto 0.9rem;">⚠️</div>
        <h3 style="margin:0 0 0.5rem; font-size:1.3rem; color:#fff;">Already Registered for ${safeEvent}</h3>
        <p style="margin:0 0 1rem; font-size:0.9rem; color:#cbd5e1; line-height:1.55;">${safeMsg}</p>
        <div style="background:rgba(245,158,11,0.1); border:1px dashed rgba(245,158,11,0.5); border-radius:10px; padding:0.85rem; margin-bottom:1.1rem;">
          <div style="font-size:0.75rem; text-transform:uppercase; letter-spacing:0.08em; color:#fbbf24; margin-bottom:0.25rem;">RSAM Registration Number</div>
          <div style="display:flex; align-items:center; justify-content:center; gap:0.6rem; flex-wrap:wrap;">
            <strong style="font-size:1.35rem; color:#fff; letter-spacing:0.05em;">${safeReg}</strong>
            <button type="button" id="evtDupCopyBtn" style="background:rgba(255,255,255,0.12); border:1px solid rgba(255,255,255,0.2); color:#fff; padding:0.25rem 0.65rem; border-radius:6px; cursor:pointer; font-size:0.78rem; font-weight:600;">Copy</button>
          </div>
          ${safeChest ? `<div style="margin-top:0.45rem; font-size:0.85rem; color:#34d399;">Event Reg / Chest No: <strong>${safeChest}</strong></div>` : ''}
        </div>
        <button type="button" id="evtDupCloseBtn" class="btn-modal-secondary" style="padding:0.55rem 1.4rem; font-size:0.88rem;">Close</button>
      </div>
    `;
    modal.hidden = false;
    modal.style.display = "flex";
    const closeFn = () => { modal.hidden = true; modal.style.display = "none"; };
    const closeBtn = modal.querySelector("#evtDupCloseBtn");
    if (closeBtn) closeBtn.onclick = closeFn;
    modal.onclick = (ev) => { if (ev.target === modal) closeFn(); };
    const copyBtn = modal.querySelector("#evtDupCopyBtn");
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

  // 2. Handle Event Registration Form Submission
  evtForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!verifiedSkater) {
      alert("Please verify your RSAM Registration Number first.");
      return;
    }

    if (!decConsentChk || !decConsentChk.checked) {
      alert("Please read and agree to the RSAM Terms & Conditions declaration box to proceed.");
      if (decConsentChk) decConsentChk.scrollIntoView({ behavior: "smooth", block: "center" });
      syncEvtSubmitBtnState();
      return;
    }

    const selectedDiscipline = evtForm.querySelector('input[name="discipline"]:checked');
    if (!selectedDiscipline) {
      discError.hidden = false;
      discError.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    discError.hidden = true;

    const targetEventName = activeEvConfig.title || activeEvConfig.name || "Championship Event";

    // Pre-check strictly inside this event's Google Sheet: 1 entry per RSAM Reg No
    if (SHEET_URL && verifiedSkater.regNumber) {
      try {
        evtSubmitBtn.disabled = true;
        const dupUrl = `${SHEET_URL}?action=check_duplicate&type=event_registration&eventName=${encodeURIComponent(targetEventName)}&regNumber=${encodeURIComponent(verifiedSkater.regNumber)}`;
        const dupRes = await fetch(dupUrl);
        if (dupRes.ok) {
          const dupData = await dupRes.json();
          if (dupData && (dupData.exists || dupData.status === "duplicate")) {
            showEventDuplicateModal({
              eventName: targetEventName,
              regNumber: dupData.regNumber || verifiedSkater.regNumber,
              eventRegNo: dupData.eventRegNo || (dupData.skater && dupData.skater.eventRegNo) || "",
              message: `This RSAM Registration Number is already registered for ${targetEventName}. Only one entry per RSAM Registration Number is allowed per event/championship.`
            });
            syncEvtSubmitBtnState();
            return;
          }
        }
      } catch (dupErr) {
        console.warn("[Event Duplicate Pre-check Warning]", dupErr);
      } finally {
        syncEvtSubmitBtnState();
      }
    }

    // Build event payload
    const eventPayload = {
      type: "event_registration",
      eventId: activeEvConfig.id || "evt_district_2026",
      eventName: targetEventName,
      year: activeEvConfig.year || "2026",
      regNumber: verifiedSkater.regNumber,
      skaterName: verifiedSkater.skaterName,
      dob: formatDateDDMMMYY(verifiedSkater.dob),
      age: verifiedSkater.age,
      ageGroup: getCleanAgeGroup(verifiedSkater),
      schoolClub: verifiedSkater.schoolClub || "N/A",
      fatherName: verifiedSkater.fatherName,
      motherName: verifiedSkater.motherName,
      coachName: verifiedSkater.coachName || "N/A",
      coachMobile: verifiedSkater.coachMobile || "N/A",
      address: verifiedSkater.address,
      mobile: verifiedSkater.mobile,
      email: verifiedSkater.email,
      aadhaar: verifiedSkater.aadhaar,
      discipline: selectedDiscipline.value,
      declarationAgreed: true,
      declarationTimestamp: new Date().toISOString(),
      photoUrl: verifiedSkater.photoUrl || verifiedSkater.photo || verifiedSkater.skaterPhoto || ""
    };

    openConfirmationModal(eventPayload);
  });

  // 3. Pre-Submission Confirmation Modal
  function openConfirmationModal(payload) {
    const photoSrc = payload.photoUrl ? formatDriveImageUrl(payload.photoUrl) : '';

    confirmSummaryBody.innerHTML = `
      <div class="confirm-photo-header">
        ${photoSrc ? `<img src="${photoSrc}" class="confirm-photo-thumb" alt="Skater Photo" onerror="this.onerror=null; this.parentElement.innerHTML='<div style=\\'font-size:30px;\\'>📸</div>';"/>` : `<div style="font-size:30px;">📸</div>`}
        <div class="confirm-photo-info">
          <h4>${escapeHTML(payload.skaterName)}</h4>
          <p>RSAM Reg No: <strong style="color:#f59e0b;">${escapeHTML(payload.regNumber)}</strong></p>
          <p>Event: <strong>${escapeHTML(payload.eventName)}</strong></p>
        </div>
      </div>
      <div class="confirm-grid">
        <div class="confirm-item">
          <span class="confirm-label">Championship Discipline</span>
          <span class="confirm-value" style="color:#007BA7; font-weight:700;">${escapeHTML(payload.discipline)}</span>
        </div>
        <div class="confirm-item">
          <span class="confirm-label">Mobile Number</span>
          <span class="confirm-value">${escapeHTML(payload.mobile)}</span>
        </div>
        <div class="confirm-item">
          <span class="confirm-label">Coach Name &amp; Contact</span>
          <span class="confirm-value">${escapeHTML(payload.coachName || 'N/A')} (${escapeHTML(payload.coachMobile || 'N/A')})</span>
        </div>
        <div class="confirm-item">
          <span class="confirm-label">Email Address</span>
          <span class="confirm-value">${escapeHTML(payload.email)}</span>
        </div>
        <div class="confirm-item">
          <span class="confirm-label">Aadhaar Number</span>
          <span class="confirm-value">${escapeHTML(payload.aadhaar)}</span>
        </div>

        <div class="confirm-fee-breakdown" style="grid-column: span 2; background: ${BASE_FEE === 0 ? 'rgba(52, 211, 153, 0.08)' : 'rgba(31, 41, 55, 0.6)'}; border: 1px solid ${BASE_FEE === 0 ? 'rgba(52, 211, 153, 0.25)' : 'rgba(75, 85, 99, 0.4)'}; border-radius: 10px; padding: 1rem; margin-top: 0.5rem;">
          ${BASE_FEE === 0 ? `
            <div style="display: flex; justify-content: space-between; font-size: 1.05rem; font-weight: 700; color: #34d399;">
              <span>Entry Fee Status:</span>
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
                  <div style="font-size: 0.8rem; color: #d1d5db;">0% Gateway Fee · Direct Transfer to RSAM Account · Pay <strong>₹${BASE_FEE.toFixed(2)}</strong></div>
                </div>
              </label>
              ${(window.ENV_CONFIG && window.ENV_CONFIG.enableRazorpay) ? `
              <label style="display: flex; align-items: center; gap: 0.6rem; background: rgba(245, 158, 11, 0.1); padding: 0.65rem 0.85rem; border-radius: 8px; cursor: pointer; border: 1.5px solid rgba(245, 158, 11, 0.4);">
                <input type="radio" name="payMethodOpt" value="razorpay" style="accent-color: #f59e0b; transform: scale(1.2);" />
                <div>
                  <strong style="color: #f59e0b; font-size: 0.95rem;">💳 Credit / Debit Card &amp; Netbanking (Razorpay)</strong>
                  <div style="font-size: 0.8rem; color: #d1d5db;">+ 2% Fee &amp; GST · Pay <strong>₹${TOTAL_AMOUNT.toFixed(2)}</strong> Total</div>
                </div>
              </label>
              ` : ''}
            </div>
          `}
        </div>
      </div>
    `;

    confirmModal.hidden = false;
    updateEvtFeeDisplayUI('upi_qr');

    confirmSummaryBody.querySelectorAll('input[name="payMethodOpt"]').forEach(radio => {
      radio.onchange = () => {
        updateEvtFeeDisplayUI(radio.value);
      };
    });

    confirmEditBtn.onclick = () => { confirmModal.hidden = true; };

    confirmProceedBtn.onclick = () => {
      confirmModal.hidden = true;
      if (BASE_FEE === 0 || activeEvConfig.feeType === 'organizer' || activeEvConfig.payToOrganizer) {
        payload.paymentId = "WAIVED_FREE";
        payload.paymentStatus = "WAIVED";
        payload.amountPaid = "0.00";
        submitEventRegistration(payload);
        return;
      }

      const selectedOpt = confirmSummaryBody.querySelector('input[name="payMethodOpt"]:checked');
      const payMethod = selectedOpt ? selectedOpt.value : 'upi_qr';

      if (payMethod === 'upi_qr') {
        launchUpiQrCheckout(payload, BASE_FEE, (updPayload) => {
          submitEventRegistration(updPayload);
        }, () => {
          evtSubmitBtn.disabled = false;
          evtSubmitBtn.querySelector(".submit-text").hidden = false;
          evtSubmitBtn.querySelector(".submit-spinner").hidden = true;
        });
      } else {
        launchRazorpayCheckout(payload);
      }
    };
  }

  // Helper for Direct UPI QR Payment Gateway Modal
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
    const noteStr = `RSAM ${payload.regNumber || payload.skaterName || 'Reg'}`.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 30);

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
      <div style="background:#111827; border:2px solid #007BA7; border-radius:16px; width:100%; max-width:520px; padding:1.5rem; color:#fff; box-shadow:0 20px 25px -5px rgba(0,0,0,0.6); font-family:sans-serif; text-align:center; position:relative; margin:auto;">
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
          const baseUrl = apiPort ? `http://${window.location.hostname}:${apiPort}` : (getEvtEnv().backendUrl || '');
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

  // 4. Launch Razorpay Checkout Payment Gate
  function launchRazorpayCheckout(payload) {
    const rzpOptions = {
      key: window.RAZORPAY_KEY_ID || RAZORPAY_KEY_ID,
      amount: TOTAL_AMOUNT_PAISE,
      currency: "INR",
      payment_capture: 1, // Auto-capture payment immediately
      name: "Roller Sports Association Moradabad",
      description: `${payload.eventName} Entry – ${payload.skaterName}`,
      image: "https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png",
      prefill: {
        name: payload.skaterName,
        email: payload.email,
        contact: payload.mobile
      },
      notes: {
        rsamRegNo: payload.regNumber,
        eventName: payload.eventName,
        discipline: payload.discipline
      },
      theme: { color: "#007BA7" },
      handler: async function (response) {
        console.log("[Razorpay Event] Success! Payment ID:", response.razorpay_payment_id);
        payload.paymentId = response.razorpay_payment_id || ("pay_evt_test_" + Date.now());
        payload.paymentStatus = "SUCCESS";
        payload.amountPaid = TOTAL_AMOUNT.toFixed(2);

        await submitEventRegistration(payload);
      },
      modal: {
        ondismiss: function () {
          alert(`⚠️ Payment Cancelled: Event registration requires a successful payment of ₹${TOTAL_AMOUNT.toFixed(2)}.\n\nYour event registration was not submitted.`);
          evtSubmitBtn.disabled = false;
          evtSubmitBtn.querySelector(".submit-text").hidden = false;
          evtSubmitBtn.querySelector(".submit-spinner").hidden = true;
        }
      }
    };

    if (typeof Razorpay !== "undefined") {
      const rzp = new Razorpay(rzpOptions);
      rzp.open();
    } else {
      console.warn("Razorpay SDK script not found. Proceeding in test mode.");
      payload.paymentId = "pay_evt_test_" + Date.now();
      payload.paymentStatus = "SUCCESS";
      payload.amountPaid = TOTAL_AMOUNT.toFixed(2);
      submitEventRegistration(payload);
    }
  }

  // 5. Post Event Payload to Apps Script & Backend Server
  async function submitEventRegistration(payload) {
    evtSubmitBtn.disabled = true;
    evtSubmitBtn.querySelector(".submit-text").hidden = true;
    evtSubmitBtn.querySelector(".submit-spinner").hidden = false;

    let isRecordedInSheet = false;

    try {
      // 1. POST to Google Apps Script first & AWAIT verification that event entry is appended to sheet
      const sheetRes = await fetch(SHEET_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload),
        redirect: "follow"
      });

      if (sheetRes && sheetRes.ok) {
        try {
          const resText = await sheetRes.text();
          const resData = JSON.parse(resText);
          if (resData && (resData.status === "ok" || resData.eventRegNo || resData.regNumber) && resData.status !== "duplicate" && resData.errorType !== "duplicate") {
            isRecordedInSheet = true;
            if (resData.eventRegNo) payload.eventRegNo = resData.eventRegNo;
            if (resData.regNumber) payload.regNumber = resData.regNumber;
          } else if (resData && (resData.status === "duplicate" || resData.errorType === "duplicate")) {
            showEventDuplicateModal({
              eventName: payload.eventName,
              regNumber: resData.regNumber || payload.regNumber,
              eventRegNo: resData.eventRegNo || "",
              message: resData.message || `This RSAM Registration Number is already registered for ${payload.eventName}. Only one entry per RSAM Registration Number is allowed.`
            });
            evtSubmitBtn.disabled = false;
            evtSubmitBtn.querySelector(".submit-text").hidden = false;
            evtSubmitBtn.querySelector(".submit-spinner").hidden = true;
            return;
          } else if (resData && resData.status === "error") {
            console.error("[Google Sheet Event Post Return Error]", resData);
            alert(resData.message || "⚠️ Event Registration Error: Could not record entry in Google Sheet.");
          }
        } catch (jsonErr) {
          isRecordedInSheet = true;
        }
      }
    } catch (e) {
      console.error("[Google Sheet Event Post Error]", e);
    }

    // 2. Dispatch WhatsApp notification ONLY AFTER Google Sheet entry is recorded & verified!
    if (isRecordedInSheet && OPENWA_SERVER_URL) {
      try {
        await fetch(OPENWA_SERVER_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": OPENWA_API_KEY
          },
          body: JSON.stringify(payload)
        });
      } catch (e) {
        console.warn("[Backend Event Webhook Warning]", e);
      }
    } else if (!isRecordedInSheet) {
      console.warn("WhatsApp notification skipped: Event entry was NOT recorded in Google Sheet.");
      alert("⚠️ Event Registration Error: Details could not be saved to Google Sheet. No WhatsApp pass was sent. Please retry or contact RSAM support.");
      evtSubmitBtn.disabled = false;
      evtSubmitBtn.querySelector(".submit-text").hidden = false;
      evtSubmitBtn.querySelector(".submit-spinner").hidden = true;
      return;
    }

    const evtSuccess = document.getElementById("evtSuccess");
    if (evtSuccess) {
      const regNoEl = document.getElementById("evtSuccessRegNoText");
      const chestNoEl = document.getElementById("evtSuccessChestNoText");
      const payIdEl = document.getElementById("evtSuccessPaymentIdText");
      const subtitleEl = document.getElementById("evtSuccessSubtitle");

      const rsamRegNo = payload.regNumber || 'R260918611';
      const chestNo = payload.eventRegNo || payload.chestNo || (rsamRegNo ? String(100 + (Number(String(rsamRegNo).replace(/\D/g, "").slice(-3)) % 900)) : '100');

      const rawSt = String(payload.paymentStatus || payload.status || '').toUpperCase();
      const isApproved = rawSt === 'VERIFIED' || rawSt === 'PAID' || rawSt === 'APPROVED' || rawSt === 'SUCCESS' || rawSt === 'WAIVED';

      if (regNoEl) regNoEl.textContent = rsamRegNo;
      if (chestNoEl) {
        if (isApproved) {
          chestNoEl.textContent = chestNo;
          chestNoEl.style.fontSize = "2.2rem";
          chestNoEl.style.color = "#10b981";
        } else {
          chestNoEl.textContent = "Under Review (Issued upon payment approval)";
          chestNoEl.style.fontSize = "1.05rem";
          chestNoEl.style.color = "#fbbf24";
        }
      }
      if (payIdEl) payIdEl.textContent = `(Ref / UTR: ${payload.upiUtr || payload.paymentId || 'Pending'})`;
      if (subtitleEl && payload.eventName) subtitleEl.textContent = `${payload.eventName} Entry Submitted`;

      const payTagEl = evtSuccess.querySelector(".pay-tag");
      if (payTagEl) {
        if (isApproved) {
          payTagEl.textContent = "✓ Championship Fee Paid";
          payTagEl.style.background = "rgba(16,185,129,0.2)";
          payTagEl.style.color = "#34d399";
        } else {
          payTagEl.textContent = "⏳ Payment Under Review by Admin";
          payTagEl.style.background = "rgba(245,158,11,0.2)";
          payTagEl.style.color = "#fbbf24";
        }
      }

      const dlBtn = document.getElementById("evtDownloadPdfBtn");
      if (dlBtn) {
        dlBtn.onclick = () => downloadEventPdfInvoice(payload);
      }
      evtSuccess.hidden = false;
    }
    let secondsLeft = 12;
    const countdownEl = document.getElementById("countdownNum");
    const interval = setInterval(() => {
      secondsLeft--;
      if (countdownEl) countdownEl.textContent = secondsLeft;
      if (secondsLeft <= 0) {
        clearInterval(interval);
        window.location.href = "index.html#events";
      }
    }, 1000);
  }

  function downloadEventPdfInvoice(payload) {
    const regNumber = payload.regNumber || "EVT26_001";
    const skaterName = payload.skaterName || "Athlete";
    const eventName = payload.eventName || activeEvConfig.title || activeEvConfig.name || "Championship Event";
    const discipline = payload.discipline || "Roller Skating";
    const ageGroup = payload.ageGroup || "N/A";
    const age = payload.age || "N/A";
    const amountPaid = payload.amountPaid || BASE_FEE.toFixed(2);
    const paymentId = payload.paymentId || "Verified";
    const dob = cleanDob(payload.dob);
    const schoolClub = payload.schoolClub || "N/A";
    const fatherName = payload.fatherName || "N/A";
    const motherName = payload.motherName || "N/A";
    const address = payload.address || "N/A";
    const mobile = payload.mobile || "N/A";
    const email = payload.email || "N/A";
    const aadhaar = payload.aadhaar ? String(payload.aadhaar).replace(/(\d{4})(?=\d)/g, "$1 ") : "N/A";
    const coachName = payload.coachName || "N/A";
    const coachMobile = payload.coachMobile || "N/A";
    const timestamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Please allow pop-ups in your browser to download the Event Entry Pass & PDF Invoice.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>RSAM_Event_Entry_Invoice_${regNumber}</title>
        <style>
          body { font-family: 'Arial', sans-serif; color: #111827; background: #fff; margin: 0; padding: 20px; }
          .invoice-box { border: 2px solid #007BA7; border-radius: 12px; padding: 24px; max-width: 750px; margin: auto; }
          .header { text-align: center; border-bottom: 2px solid #e5e7eb; padding-bottom: 16px; margin-bottom: 20px; }
          .title { color: #007BA7; font-size: 22px; font-weight: bold; margin: 0; }
          .subtitle { color: #4b5563; font-size: 12px; margin-top: 4px; text-transform: uppercase; letter-spacing: 1px; }
          .badge-box { background: #eff6ff; border: 1.5px solid #3b82f6; border-radius: 8px; text-align: center; padding: 12px; margin-bottom: 20px; }
          .badge-label { color: #1d4ed8; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; display: block; }
          .badge-num { color: #1e40af; font-size: 24px; font-weight: bold; margin-top: 2px; display: block; }
          .section-title { font-size: 13px; font-weight: bold; color: #374151; border-bottom: 1.5px solid #e5e7eb; padding-bottom: 4px; margin-top: 18px; margin-bottom: 10px; text-transform: uppercase; }
          table.details-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
          table.details-table td { padding: 6px 8px; font-size: 12px; border-bottom: 1px solid #f3f4f6; }
          table.details-table td.lbl { color: #6b7280; font-weight: bold; width: 35%; }
          table.details-table td.val { color: #111827; font-weight: 500; }
          table.invoice-table { width: 100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 15px; }
          table.invoice-table th { background: #f9fafb; color: #4b5563; font-size: 11px; text-transform: uppercase; padding: 8px; text-align: left; border-bottom: 1.5px solid #e5e7eb; }
          table.invoice-table td { padding: 8px; font-size: 12px; border-bottom: 1px solid #f3f4f6; }
          .total-row td { font-weight: bold; color: #007BA7; font-size: 14px; border-top: 2px solid #007BA7; }
          .seal-box { margin-top: 25px; text-align: right; font-size: 11px; color: #4b5563; }
          .footer-note { font-size: 10px; color: #6b7280; text-align: center; margin-top: 25px; border-top: 1px solid #e5e7eb; padding-top: 10px; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="invoice-box">
          <div class="header">
            <div class="title">ROLLER SPORTS ASSOCIATION MORADABAD</div>
            <div class="subtitle">Official Championship Event Entry Pass &amp; Fee Invoice</div>
          </div>
          <div class="badge-box">
            <span class="badge-label">${eventName.toUpperCase()}</span>
            <span class="badge-num">REG NO: ${regNumber}</span>
          </div>
          <div class="section-title">Athlete Profile &amp; Event Entry</div>
          <table class="details-table">
            <tr><td class="lbl">Athlete Name:</td><td class="val">${skaterName}</td><td class="lbl">RSAM Reg No:</td><td class="val">${regNumber}</td></tr>
            <tr><td class="lbl">Event Name:</td><td class="val" colspan="3"><strong>${eventName}</strong></td></tr>
            <tr><td class="lbl">Age &amp; Age Group:</td><td class="val">${age} yrs (${ageGroup})</td><td class="lbl">Discipline:</td><td class="val">${discipline}</td></tr>
            <tr><td class="lbl">School / Club:</td><td class="val">${schoolClub}</td><td class="lbl">Aadhaar Card:</td><td class="val">${aadhaar}</td></tr>
            <tr><td class="lbl">Father's Name:</td><td class="val">${fatherName}</td><td class="lbl">Mother's Name:</td><td class="val">${motherName}</td></tr>
            <tr><td class="lbl">Mobile Number:</td><td class="val">${mobile}</td><td class="lbl">Email Address:</td><td class="val">${email}</td></tr>
            <tr><td class="lbl">Coach Details:</td><td class="val" colspan="3">${coachName} (${coachMobile})</td></tr>
          </table>
          <div class="section-title">Championship Entry Fee Invoice</div>
          <table class="invoice-table">
            <thead>
              <tr><th>Description</th><th>Gateway Rate</th><th style="text-align:right;">Amount (INR)</th></tr>
            </thead>
            <tbody>
              ${(paymentId === "WAIVED_FREE" || BASE_FEE === 0) ? `
                <tr><td>Championship Event Registration Fee</td><td>Waived / Free</td><td style="text-align:right;">₹0.00</td></tr>
                <tr class="total-row"><td>Total Entry Fee Paid</td><td>Status: WAIVED</td><td style="text-align:right;">₹0.00</td></tr>
              ` : `
                <tr><td>Championship Event Registration Fee</td><td>Direct UPI Transfer</td><td style="text-align:right;">₹${parseFloat(amountPaid).toFixed(2)}</td></tr>
                <tr class="total-row"><td>Total Entry Fee Paid (Direct UPI)</td><td>Status: ${payload.paymentStatus || 'PENDING_APPROVAL'}</td><td style="text-align:right;">₹${parseFloat(amountPaid).toFixed(2)}</td></tr>
              `}
            </tbody>
          </table>
          <table class="details-table" style="margin-top:10px;">
            <tr><td class="lbl">Razorpay Payment ID:</td><td class="val">${paymentId}</td><td class="lbl">Entry Date:</td><td class="val">${timestamp}</td></tr>
          </table>
          <div class="seal-box">
            <strong>Roller Sports Association Moradabad</strong><br/>
            <em>Official Event Organizing Committee</em>
          </div>
          <div class="footer-note">
            Moradabad Sports Complex, Kanth Road, Moradabad, UP · Contact: +91-8057781350 · Email: contact@rsam.in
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

});
