/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   render.js — reads config + data files, builds HTML
   You should never need to edit this file.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

/* ── Helpers ──────────────────────────────────────── */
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

function mount(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function photoFallback() {
  return `<div class="photo-fallback">
    <svg viewBox="0 0 60 60" width="48" height="48">
      <circle cx="30" cy="22" r="14" fill="rgba(0,123,167,0.4)"/>
      <path d="M6,60 Q6,40 30,40 Q54,40 54,60" fill="rgba(0,123,167,0.4)"/>
    </svg>
  </div>`;
}

function placeholderImg(classes = "") {
  return `<div class="placeholder-hl ${classes}">
    <svg viewBox="0 0 120 80" width="90" height="60">
      <rect x="5" y="5" width="110" height="70" rx="4" fill="none" stroke="rgba(0,123,167,0.4)" stroke-width="2"/>
      <circle cx="60" cy="40" r="20" fill="rgba(0,123,167,0.2)"/>
      <polygon points="53,32 53,48 72,40" fill="rgba(0,123,167,0.5)"/>
    </svg>
  </div>`;
}

function getLiveSiteConfig() {
  return window.LIVE_SITE_CONFIG || null;
}

function getActiveEventsList() {
  let eventsList = [];
  const live = getLiveSiteConfig();
  if (live && Array.isArray(live.events) && live.events.length > 0) {
    eventsList = live.events.filter(e => !e.archived && e.enabled !== false);
  }
  if (eventsList.length === 0) {
    const saved = localStorage.getItem("RSAM_ADMIN_EVENTS");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) eventsList = parsed.filter(e => !e.archived && e.enabled !== false);
      } catch (e) {}
    }
  }
  if (!eventsList || eventsList.length === 0) {
    eventsList = [
      {
        id: "evt_district_2026",
        title: "4th District Championship 2026",
        year: "2026",
        category: "District Championship",
        date: "15th - 16th October 2026",
        startDateTime: "2026-10-15T08:00",
        endDateTime: "2026-10-16T18:00",
        deadline: "2026-10-01T23:59:59+05:30",
        location: "Moradabad Sports Complex, Kanth Road",
        feeType: "online",
        baseFee: 500.00,
        gatewayPercent: 2.0,
        gstPercent: 18.0,
        image: "https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png",
        description: "Official 4th District Championship for all age groups & disciplines in Moradabad.",
        body: "Official 4th District Championship for all age groups & disciplines in Moradabad.",
        showOnTicker: true,
        isRegistrationActive: true
      },
      {
        id: "evt_up_state_2026",
        title: "7th UP Open State (Flat Track)",
        year: "2026",
        category: "State Championship",
        date: "July 19, 2026",
        startDateTime: "2026-05-10T04:30",
        endDateTime: "2026-05-10T10:30",
        location: "Central Academy, Lucknow, Uttar Pradesh",
        feeType: "organizer",
        baseFee: 0,
        image: "https://res.cloudinary.com/igjmhsju/image/upload/v1788797445/rsam_website/news/news_lko.jpg",
        description: "Moradabad speeders won 5 Gold, 8 Silver and 4+ Bronze Medals at 7th UP Open-state Championship at Central Academy, Lucknow. Organized by UPRSA and hosted by LRSA.",
        body: "Moradabad speeders won 5 Gold, 8 Silver and 4+ Bronze Medals at 7th UP Open-state Championship at Central Academy, Lucknow. Organized by UPRSA and hosted by LRSA.",
        showOnTicker: true,
        isRegistrationActive: false
      },
      {
        id: "evt_marathon_2026",
        title: "Run on Wheels 4.0 Skating Marathon",
        year: "2026",
        category: "Marathon Championship",
        date: "May 10, 2026",
        startDateTime: "2026-05-10T06:00",
        endDateTime: "2026-05-10T12:00",
        location: "Agra, Uttar Pradesh",
        feeType: "organizer",
        baseFee: 0,
        image: "https://res.cloudinary.com/igjmhsju/image/upload/v1788797458/rsam_website/gallery/felicitaion_ceremony_dmr_2026/row-event.jpg",
        description: "The Great Skating Marathon 2026 organized by Agra Roller Skating Welfare Association under the aegis of UPRSA.",
        body: "The Great Skating Marathon 2026 organized by Agra Roller Skating Welfare Association under the aegis of UPRSA.",
        showOnTicker: true,
        isRegistrationActive: false
      }
    ];
  }

  // Normalise all event fields to prevent 'undefined'
  return eventsList.map(ev => ({
    ...ev,
    id: ev.id || "evt_" + Math.random().toString(36).substr(2, 6),
    title: ev.title || ev.name || "RSAM Official Championship",
    category: ev.category || "Championship Event",
    date: ev.date || "2026",
    location: ev.location || "Moradabad, UP",
    description: ev.description || ev.body || "Official Roller Skating Event organized under the aegis of RSAM & UPRSA.",
    image: ev.image || "https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png"
  }));
}

function getEventStatus(ev) {
  const catLabel = ev.category || 'Championship Event';
  if (!ev.startDateTime && !ev.endDateTime) {
    return { label: catLabel, cls: 'status-default' };
  }
  /* IST = UTC + 5h 30m */
  const nowIST = new Date(Date.now() + (5.5 * 60 - new Date().getTimezoneOffset()) * 60000);
  const start  = ev.startDateTime ? new Date(ev.startDateTime) : null;
  const end    = ev.endDateTime   ? new Date(ev.endDateTime)   : null;

  if (end && nowIST > end)          return { label: 'Event Ended',    cls: 'status-ended' };
  if (start && nowIST < start)      return { label: 'Upcoming Event', cls: 'status-upcoming' };
  return                                   { label: 'Happening Now',  cls: 'status-live' };
}

function getActiveEventConfig() {
  const events = getActiveEventsList();
  const active = events.find(e => e.isRegistrationActive);
  if (active) return active;
  const saved = localStorage.getItem("RSAM_ADMIN_EVENT");
  if (saved) {
    try { return JSON.parse(saved); } catch (e) {}
  }
  return (window.ADMIN_CONFIG && window.ADMIN_CONFIG.activeEvent) || {
    title: "4th District Championship 2026",
    year: "2026",
    date: "15th - 16th October 2026",
    location: "Moradabad Sports Complex, Kanth Road",
    deadline: "2026-10-01T23:59:59+05:30",
    status: "active"
  };
}

function getAllNewsItems() {
  const live = getLiveSiteConfig();
  if (live) {
    if (Array.isArray(live.news)) return live.news;
    if (Array.isArray(live.newsItems)) return live.newsItems;
  }
  const saved = localStorage.getItem("RSAM_ADMIN_NEWS");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {}
  }
  const newsObj = (typeof NEWS !== 'undefined' && NEWS) ? NEWS : (window.NEWS || {});
  return Array.isArray(newsObj.items) ? newsObj.items : [];
}

function getActiveNewsItems() {
  return getAllNewsItems().filter(n => !n.archived);
}

function getActiveHighlights() {
  const live = getLiveSiteConfig();
  if (live && Array.isArray(live.highlights)) {
    return live.highlights;
  }
  const saved = localStorage.getItem("RSAM_ADMIN_HIGHLIGHTS");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {}
  }
  const hl = (typeof HIGHLIGHTS !== 'undefined' && HIGHLIGHTS) ? HIGHLIGHTS : (window.HIGHLIGHTS || []);
  return Array.isArray(hl) ? hl : [];
}

function getActiveDownloads() {
  const live = getLiveSiteConfig();
  if (live && Array.isArray(live.downloads)) {
    return live.downloads.filter(d => !d.archived && d.url);
  }
  const saved = localStorage.getItem("RSAM_ADMIN_DOWNLOADS");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed.filter(d => !d.archived && d.url);
    } catch (e) {}
  }
  return [];
}

function getActiveOfficials() {
  const live = getLiveSiteConfig();
  if (live && Array.isArray(live.officials) && live.officials.length > 0) {
    return live.officials;
  }
  const saved = localStorage.getItem("RSAM_ADMIN_OFFICIALS");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {}
  }
  const off = (typeof OFFICIALS !== 'undefined' && OFFICIALS) ? OFFICIALS : (window.OFFICIALS || {});
  const assoc = (off.association || []).map(o => ({
    ...o,
    category: o.category || 'executive',
    photo: o.photo || 'https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png'
  }));
  const comm = (off.committee && (Array.isArray(off.committee) ? off.committee : off.committee.members)) || [];
  const commFormatted = comm.map(o => ({
    ...o,
    category: o.category || 'referee',
    photo: o.photo || 'https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png'
  }));
  return [...assoc, ...commFormatted];
}

/* ── Navbar ───────────────────────────────────────── */
function renderNavbar() {
  const links = CONFIG.nav.map(l => {
    if (l.label.toLowerCase().includes('contact')) {
      return `<li><a href="javascript:void(0)" onclick="if(window.openConnect) window.openConnect(); else location.href='index.html#connect';" class="nav-contact-link">${l.label}</a></li>`;
    }
    return `<li><a href="${l.href}"${l.cta ? ' class="nav-cta"' : ""}>${l.label}</a></li>`;
  }).join("");

  const events = getActiveEventsList();
  const tickerEvents = events.filter(e => e.showOnTicker);

  let tickerHTML = "";
  if (tickerEvents.length > 0) {
    document.body.classList.add("has-ticker");
    const items = tickerEvents.map(ev => {
      const ctaLabel = ev.isRegistrationActive ? 'Register Online &rarr;' : 'View Event &rarr;';
      const evImgSrc = ev.image || 'https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png';
      const clickHandler = ev.isRegistrationActive
        ? `href="event-register.html?eventId=${ev.id}"`
        : `href="index.html#events" onclick="openImageLightbox('${evImgSrc}', '${escapeHTML(ev.title)}')"`;

      let deadlineStr = "";
      if (ev.showDeadlineOnTicker && ev.deadline) {
        let rawDl = String(ev.deadline);
        if (rawDl.includes("T")) {
          const dParts = rawDl.split("T")[0].split("-");
          if (dParts.length === 3) rawDl = `${dParts[2]}/${dParts[1]}/${dParts[0]}`;
        }
        deadlineStr = ` · <span style="color:#fbbf24; font-weight:800;">⏳ Deadline: ${rawDl}</span>`;
      }

      return `
        <a ${clickHandler} class="ticker-item">
          <span class="ticker-badge">⚡ ANNOUNCEMENT</span>
          <span><strong>${ev.title}</strong> — ${ev.date} · Venue: <strong>${ev.location}</strong>${deadlineStr}</span>
          <span class="ticker-link-btn">${ctaLabel}</span>
        </a>
      `;
    }).join("");

    tickerHTML = `
      <div class="top-ticker-bar" id="topTickerBar">
        <div class="ticker-track">
          ${items}
          ${items}
        </div>
      </div>`;
  } else {
    document.body.classList.remove("has-ticker");
  }

  mount("app-navbar", `
    ${tickerHTML}
    <div class="nav-backdrop" id="navBackdrop" style="display:none;"></div>
    <nav class="navbar spotlight-nav" id="navbar">
      <div class="nav-inner" style="display:flex; align-items:center; justify-content:space-between; width:100%;">
        <a href="index.html" class="nav-logo-link" style="text-decoration:none; color:inherit; display:flex; align-items:center; gap:0.8rem; cursor:pointer;">
          <div class="logo-img-wrap">
            <img src="https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png" alt="RSAM Logo" class="logo-img"/>
          </div>
          <div class="nav-logo-text">
            <span class="nav-logo-full">Roller Sports Association Moradabad</span>
          </div>
        </a>
        <div style="display:flex; align-items:center; gap:0.75rem; margin-left:auto;">
          <ul class="nav-links" id="navLinks">
            <li class="nav-mobile-header" style="display:none; align-items:center; justify-content:space-between; padding-bottom:1rem; margin-bottom:1rem; border-bottom:1px solid rgba(255,255,255,0.15); width:100%;">
              <span style="font-family:'Rajdhani',sans-serif; font-size:1.2rem; font-weight:700; color:#fff;">NAVIGATION</span>
              <button type="button" id="navMobileClose" style="background:rgba(255,255,255,0.1); border:1px solid rgba(255,255,255,0.2); color:#fff; width:36px; height:36px; border-radius:50%; font-size:1.2rem; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
            </li>
            ${links}
          </ul>
          <button class="nav-toggle" id="navToggle" aria-label="Toggle menu">
            <span></span><span></span><span></span>
          </button>
          <button type="button" class="theme-toggle-btn discourse-toggle-switch" aria-label="Toggle Theme" title="Toggle Light/Dark Theme">
            <span class="toggle-track">
              <span class="toggle-icon toggle-icon-moon"><i class="fa-solid fa-moon"></i></span>
              <span class="toggle-icon toggle-icon-sun"><i class="fa-solid fa-sun"></i></span>
              <span class="toggle-thumb"></span>
            </span>
          </button>
        </div>
      </div>
    </nav>
    <nav class="mobile-jump-bar" id="mobileJumpBar" aria-label="Quick section navigation">
      <a href="#about" class="mjump-pill">About</a>
      <a href="#officials" class="mjump-pill">Officials</a>
      <a href="#news" class="mjump-pill">News</a>
      <a href="#highlights" class="mjump-pill">Highlights</a>
      <a href="#gallery" class="mjump-pill">Gallery</a>
      <a href="#downloads" class="mjump-pill">Downloads</a>
      <a href="#certificate" class="mjump-pill">Proofs</a>
      <a href="#connect" class="mjump-pill">Contact</a>
    </nav>
  `);

}

/* ── Hero ─────────────────────────────────────────── */
function renderHero() {
  if (!CONFIG.sections.hero.enabled) return;

  const { hero } = CONFIG;
  const ctaButtons = hero.cta.map(b =>
    `<a href="${b.href}" class="btn-${b.style}">${b.label}</a>`
  ).join("");

  // Collect all images from highlights marked for homepage carousel
  const carouselImages = (window.HIGHLIGHTS || [])
    .filter(h => h.homepage_carousel)
    .flatMap(h => Array.isArray(h.images) ? h.images : [h.images])
    .filter(Boolean);

  const carouselHTML = carouselImages.length ? `
    <div class="hero-carousel" id="heroCarousel">
      <div class="hero-carousel-track" id="heroCarouselTrack">
        ${carouselImages.map((src, i) => `
          <div class="hero-carousel-slide${i === 0 ? ' active' : ''}">
            <img src="${src}" alt="Highlight" loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async"/>
          </div>`).join("")}
      </div>
      <div class="hero-carousel-dots">
        ${carouselImages.map((_, i) => `<button class="hc-dot${i === 0 ? ' active' : ''}" data-i="${i}" aria-label="Slide ${i+1}"></button>`).join("")}
      </div>
    </div>` : `
    <div class="hero-track-racers" id="heroSkateStage">
      <div class="hero-speed-streaks hero-speed-streaks--track" aria-hidden="true">
        <span class="streak streak--1"></span>
        <span class="streak streak--2"></span>
        <span class="streak streak--3"></span>
        <span class="streak streak--4"></span>
      </div>

      <!-- Outer Banked Lane: Quad Speed Skate racing along the curve -->
      <div class="track-racer track-racer--quad" aria-hidden="true">
        <div class="hero-skate-enter hero-skate-enter--quad">
          <div class="hero-skate-float hero-skate-float--quad">
            <div class="hero-skate-parallax hero-quad-parallax" id="heroQuadParallax">
              <picture>
                <source srcset="assets/branding/hero-quad-skate.webp" type="image/webp" />
                <img
                  src="assets/branding/hero-quad-skate.png"
                  alt="RSAM quad speed skate racing on banked track"
                  class="hero-skate-img hero-quad-img"
                  width="900"
                  height="584"
                  loading="eager"
                  decoding="async"
                />
              </picture>
              <svg class="hero-wheels-svg hero-wheels-svg--quad" viewBox="0 0 900 584" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <defs>
                  <linearGradient id="qWhlCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#28A3CE" stop-opacity="0.95"/>
                    <stop offset="55%" stop-color="#007BA7" stop-opacity="0.1"/>
                    <stop offset="100%" stop-color="#FF2D95" stop-opacity="0.9"/>
                  </linearGradient>
                  <linearGradient id="qWhlPink" x1="100%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#FF2D95" stop-opacity="0.92"/>
                    <stop offset="55%" stop-color="#28A3CE" stop-opacity="0.15"/>
                    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.7"/>
                  </linearGradient>
                </defs>
                <g transform="translate(148 446)">
                  <g class="whl-spin whl-spin--quad">
                    <circle r="118" fill="none" stroke="url(#qWhlCyan)" stroke-width="6.5" stroke-dasharray="90 56 38 50" stroke-linecap="round"/>
                    <circle r="84" fill="none" stroke="url(#qWhlPink)" stroke-width="3.5" stroke-dasharray="52 38" stroke-linecap="round" opacity="0.8"/>
                  </g>
                </g>
                <g transform="translate(762 444)">
                  <g class="whl-spin whl-spin--quad">
                    <circle r="118" fill="none" stroke="url(#qWhlCyan)" stroke-width="6.5" stroke-dasharray="90 56 38 50" stroke-linecap="round"/>
                    <circle r="84" fill="none" stroke="url(#qWhlPink)" stroke-width="3.5" stroke-dasharray="52 38" stroke-linecap="round" opacity="0.8"/>
                  </g>
                </g>
              </svg>
            </div>
          </div>
        </div>
        <div class="track-contact-shadow track-contact-shadow--quad"></div>
      </div>

      <!-- Inner Foreground Racing Lane: Inline Speed Skate racing along the same banked curve -->
      <div class="track-racer track-racer--inline" aria-hidden="true">
        <div class="hero-skate-enter hero-skate-enter--inline">
          <div class="hero-skate-float hero-skate-float--inline">
            <div class="hero-skate-parallax hero-inline-parallax" id="heroInlineParallax">
              <picture>
                <source srcset="assets/branding/hero-inline-skate.webp" type="image/webp" />
                <img
                  src="assets/branding/hero-inline-skate.png"
                  alt="RSAM inline speed skate racing on banked track"
                  class="hero-skate-img hero-inline-img"
                  width="980"
                  height="541"
                  loading="eager"
                  decoding="async"
                  onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${hero.skaterImage}';}"
                />
              </picture>
              <svg class="hero-wheels-svg hero-wheels-svg--inline" viewBox="0 0 980 541" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                <defs>
                  <linearGradient id="whlCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#28A3CE" stop-opacity="0.95"/>
                    <stop offset="50%" stop-color="#007BA7" stop-opacity="0.1"/>
                    <stop offset="100%" stop-color="#FF2D95" stop-opacity="0.88"/>
                  </linearGradient>
                  <linearGradient id="whlPink" x1="100%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#FF2D95" stop-opacity="0.9"/>
                    <stop offset="55%" stop-color="#28A3CE" stop-opacity="0.12"/>
                    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.65"/>
                  </linearGradient>
                </defs>
                <g transform="translate(126 410)">
                  <g class="whl-spin whl-spin--fast">
                    <circle r="102" fill="none" stroke="url(#whlCyan)" stroke-width="6.5" stroke-dasharray="84 52 34 46" stroke-linecap="round"/>
                    <circle r="70" fill="none" stroke="url(#whlPink)" stroke-width="3.2" stroke-dasharray="44 34" stroke-linecap="round" opacity="0.82"/>
                  </g>
                </g>
                <g transform="translate(368 414)">
                  <g class="whl-spin whl-spin--fast">
                    <circle r="104" fill="none" stroke="url(#whlCyan)" stroke-width="6.5" stroke-dasharray="86 52 36 46" stroke-linecap="round"/>
                    <circle r="72" fill="none" stroke="url(#whlPink)" stroke-width="3.2" stroke-dasharray="46 34" stroke-linecap="round" opacity="0.8"/>
                  </g>
                </g>
                <g transform="translate(616 416)">
                  <g class="whl-spin whl-spin--fast">
                    <circle r="106" fill="none" stroke="url(#whlCyan)" stroke-width="6.5" stroke-dasharray="88 54 36 48" stroke-linecap="round"/>
                    <circle r="74" fill="none" stroke="url(#whlPink)" stroke-width="3.2" stroke-dasharray="48 34" stroke-linecap="round" opacity="0.78"/>
                  </g>
                </g>
                <g transform="translate(860 420)">
                  <g class="whl-spin whl-spin--fast">
                    <circle r="106" fill="none" stroke="url(#whlCyan)" stroke-width="6.5" stroke-dasharray="88 54 36 48" stroke-linecap="round"/>
                    <circle r="74" fill="none" stroke="url(#whlPink)" stroke-width="3.2" stroke-dasharray="48 34" stroke-linecap="round" opacity="0.78"/>
                  </g>
                </g>
              </svg>
            </div>
          </div>
        </div>
        <div class="track-contact-shadow track-contact-shadow--inline"></div>
      </div>
    </div>`;

  mount("app-hero", `
    <section class="hero hero--banked" id="home">
      <div class="hero-ambient-bg" aria-hidden="true">
        <div class="hero-track-backdrop"></div>
        <div class="hero-grid-lines"></div>
        <div class="hero-vignette"></div>
      </div>

      ${carouselImages.length ? '' : `
      <button type="button" class="hero-skate-pause-btn hero-skate-pause-btn--corner" id="heroSkatePauseBtn" title="Pause animation" aria-label="Pause skate animation">
        <i class="fa-solid fa-pause" aria-hidden="true"></i>
      </button>`}

      <div class="hero-inner hero-inner--track">
        <div class="hero-content hero-content--arena">
          <div class="hero-badge">${hero.badge}</div>
          <h1 class="hero-title">
            <span class="word-roll">${hero.titleLine1}</span>
            <br/>
            <span class="hero-name">${hero.titleLine2}</span>
          </h1>
          <p class="hero-desc">${hero.description}</p>
          <div class="hero-cta">${ctaButtons}</div>
        </div>
        ${carouselHTML}
      </div>
    </section>
  `);
}

/* ── About ────────────────────────────────────────── */
function renderAbout() {
  if (!CONFIG.sections.about.enabled) return;

  const { about } = CONFIG;

  const paragraphs = about.paragraphs.map(p => `<p>${p}</p>`).join("");

  const stats = about.stats.map(s => `
    <div class="veng-stat-card stat">
      <div class="veng-stat-glow"></div>
      <div class="stat-num-wrap">
        <span class="stat-num" data-target="${s.value}">${s.value}</span>
        <span class="stat-unit">${s.unit}</span>
      </div>
      <span class="stat-label">${s.label}</span>
    </div>
  `).join("");


  const affils = (typeof AFFILIATIONS !== 'undefined' && Array.isArray(AFFILIATIONS)) ? AFFILIATIONS : (window.AFFILIATIONS || []);
  const affilItems = affils.map(a => `
    <div class="affil-logo-cell">
      <div class="affil-logo-img-wrap">
        <img src="${a.image}" alt="${a.label}" loading="lazy" decoding="async"
             onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'"/>
        <div class="affil-logo-fallback">Logo</div>
      </div>
      <span class="affil-logo-label">${a.label}</span>
    </div>
  `).join("");

  mount("app-about", `
    <section class="about section" id="about">
      <span id="rsfi" class="anchor-offset" aria-hidden="true"></span>
      <div class="container">
        <div class="about-header-row">
          <div class="section-header section-header--left">
            <span class="section-tag">Who We Are</span>
            <h2>About <span class="accent">RSAM &amp; RSFI</span></h2>
          </div>
          <div class="about-tabs" role="tablist" aria-label="About sections">
            <button type="button" class="about-tab-btn active" role="tab" id="tab-rsam" aria-selected="true" aria-controls="panel-rsam" data-about-tab="rsam">About RSAM</button>
            <button type="button" class="about-tab-btn" role="tab" id="tab-rsfi" aria-selected="false" aria-controls="panel-rsfi" data-about-tab="rsfi">About RSFI</button>
          </div>
        </div>

        <div class="about-tab-panel active" role="tabpanel" id="panel-rsam" aria-labelledby="tab-rsam">
          <div class="about-grid">
            <div class="about-text fade-in">
              ${paragraphs}
            </div>
            <div class="about-affiliation fade-in">
              <p class="affil-heading">${about.affiliationsHeading}</p>
              <div class="affil-logo-grid">${affilItems}</div>
              <div class="about-stats">${stats}</div>
            </div>
          </div>
        </div>

        <div class="about-tab-panel" role="tabpanel" id="panel-rsfi" aria-labelledby="tab-rsfi" hidden>
          <div class="rsfi-body rsfi-body--compact">
            <p>The Roller Skating Federation of India (INDIA SKATE) registered in 1955, Permanent Head office A695 Shastri Nagar New Delhi India, is affiliated with World Skate (World Parent body of Roller Skating) since 1971. R.S.F.I is founder member of the Asian body World Skate Asia (In 1978). Roller Skating Federation of India was accorded recognition by the Government of India since September 1990 followed by recognition by the Indian Olympic Association.</p>
            <p>National Championships are conducted for age groups, Cadet, Sub Juniors, Juniors, Seniors &amp; Masters (Men &amp; Women) for disciplines i.e. Skateboarding, Artistic Skating, Speed Skating, Inline Freestyle, Roller Freestyle, Roller Hockey, Inline Hockey, Inline Downhill, Inline Alpine, Roller Derby &amp; Roller Scooter, Skate cross.</p>
            <p>Roller Skating is a part of All India University Games, SGFI Nationals, CBSE Nationals, KV Nationals and ICSE Nationals.</p>
            <p>Indian Team is overall <strong>2nd in Asia</strong>. Roller Skating was included in the 1992 Olympic Games as a demonstration event and as a medal event in the 16th Asian Games 2010 in Guangzhou, 3rd Beach Asian Games 2012 in China, World University Games 2017 in Taiwan, 18th Asian Games 2018 in Indonesia, Youth Olympic Games 2018 in Argentina, 2020 Olympic Games &amp; 2024 Olympic Games.</p>
            <p>India team has achieved <strong>2nd and 3rd position</strong> in Asian Championships. Roller skating is a medal event in National Games, Asian Games, Olympic Games, World University Championships and Youth Olympic Games.</p>
          </div>
        </div>
      </div>
    </section>
  `);
}

/* ── Officials ────────────────────────────────────── */
function renderOfficials() {
  if (!CONFIG.sections.officials.enabled) return;

  function officialCard(o, i, isCompact = false) {
    const cls = o.designationClass || 'member';
    if (isCompact) {
      const staggerCls = i % 2 === 0 ? 'cap-up' : 'cap-down';
      return `
        <article class="ref-capsule-item ${staggerCls} fade-in" style="--card-i:${i}">
          <div class="ref-capsule-frame ${cls}">
            <img src="${o.photo}" alt="${escapeHTML(o.name)}" decoding="async"
                 onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'"/>
            <div class="photo-fallback"><i class="fa-solid fa-user" aria-hidden="true"></i></div>
          </div>
          <div class="ref-capsule-meta">
            <h4 class="oc-name official-name">${escapeHTML(o.name)}</h4>
            <span class="ref-role-pill ${cls}">${escapeHTML(o.designation)}</span>
            ${o.degrees ? `<p class="ref-degrees">${escapeHTML(o.degrees)}</p>` : ""}
          </div>
        </article>
      `;
    }
    return `
      <article class="wheel-official-card fade-in" style="--card-i:${i}">
        <div class="wheel-frame-wrap">
          <div class="wheel-spin-ring ${cls}" aria-hidden="true">
            <span class="wheel-spoke wheel-spoke--1"></span>
            <span class="wheel-spoke wheel-spoke--2"></span>
            <span class="wheel-spoke wheel-spoke--3"></span>
            <span class="wheel-spoke wheel-spoke--4"></span>
          </div>
          <div class="wheel-hub-portrait ${cls}">
            <img src="${o.photo}" alt="${escapeHTML(o.name)}" decoding="async"
                 onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'"/>
            <div class="photo-fallback">
              <svg viewBox="0 0 60 60" width="44" height="44">
                <circle cx="30" cy="22" r="14" fill="rgba(255,255,255,0.28)"/>
                <path d="M6,60 Q6,40 30,40 Q54,40 54,60" fill="rgba(255,255,255,0.28)"/>
              </svg>
            </div>
          </div>
        </div>
        <div class="exec-card-body">
          <span class="exec-role-badge ${cls}">${escapeHTML(o.designation)}</span>
          <h4 class="oc-name official-name">${escapeHTML(o.name)}</h4>
          ${o.degrees ? `<p class="exec-degrees">${escapeHTML(o.degrees)}</p>` : ""}
        </div>
      </article>
    `;
  }

  const activeOfficialsList = getActiveOfficials();
  const execMembers = activeOfficialsList.filter(o => o.category === 'executive' || ['president','secretary','treasurer','technical'].includes(o.designationClass));
  const refMembers = activeOfficialsList.filter(o => !execMembers.includes(o));

  const execCards = execMembers.map((o, i) => officialCard(o, i, false)).join("");
  const refereeCards = refMembers.map((o, i) => officialCard(o, i, true)).join("");

  let refereesSectionHTML = "";
  if (refMembers.length > 0) {
    refereesSectionHTML = `
      <div class="oc-referees-wrap">
        <div class="ref-waves-bg" aria-hidden="true">
          <svg class="ref-waves-svg ref-waves-svg--a" viewBox="0 0 1440 320" preserveAspectRatio="none">
            <path d="M0,120 C240,30 480,220 720,130 C960,40 1200,210 1440,120" fill="none" stroke="rgba(0,123,167,0.42)" stroke-width="2"/>
            <path d="M0,165 C260,80 500,260 760,165 C1020,70 1220,240 1440,160" fill="none" stroke="rgba(40,163,206,0.25)" stroke-width="1.5"/>
            <path d="M0,210 C220,130 520,290 780,200 C1040,110 1260,280 1440,205" fill="none" stroke="rgba(255,45,149,0.32)" stroke-width="1.8"/>
          </svg>
          <svg class="ref-waves-svg ref-waves-svg--b" viewBox="0 0 1440 320" preserveAspectRatio="none">
            <path d="M0,95 C260,200 520,20 780,115 C1040,210 1260,40 1440,110" fill="none" stroke="rgba(255,45,149,0.24)" stroke-width="1.4"/>
            <path d="M0,245 C280,150 540,300 820,220 C1100,140 1280,280 1440,235" fill="none" stroke="rgba(0,123,167,0.28)" stroke-width="1.4"/>
            <path d="M0,145 C200,240 480,60 720,150 C960,240 1240,65 1440,145" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
          </svg>
        </div>
        <div class="oc-subhead">
          <span class="section-tag">Certified Officiating Team</span>
          <h3>Technical <span class="accent">Referees &amp; Judges</span></h3>
          <p class="section-desc">UPRSA &amp; State Certified Referees supervising official competitions in Moradabad</p>
        </div>
        <div class="ref-capsule-row">${refereeCards}</div>
      </div>
    `;
  }

  mount("app-officials", `
    <div class="race-marquee-band" aria-hidden="true">
      <div class="race-marquee-track">
        <span>UPRSA · RSFI · MORADABAD</span>
        <i class="fa-solid fa-bolt"></i>
        <span>250+ REGISTERED ATHLETES</span>
        <i class="fa-solid fa-bolt"></i>
        <span>30+ CHAMPIONSHIPS</span>
        <i class="fa-solid fa-bolt"></i>
        <span>100+ MEDALS WON</span>
        <i class="fa-solid fa-bolt"></i>
        <span>DISTRICT TO NATIONALS</span>
        <i class="fa-solid fa-bolt"></i>
        <span>UPRSA · RSFI · MORADABAD</span>
        <i class="fa-solid fa-bolt"></i>
        <span>250+ REGISTERED ATHLETES</span>
        <i class="fa-solid fa-bolt"></i>
        <span>30+ CHAMPIONSHIPS</span>
        <i class="fa-solid fa-bolt"></i>
        <span>100+ MEDALS WON</span>
        <i class="fa-solid fa-bolt"></i>
        <span>DISTRICT TO NATIONALS</span>
        <i class="fa-solid fa-bolt"></i>
      </div>
    </div>
    <section class="officials section dark-section" id="officials">
      <div class="container">
        <div class="section-header">
          <span class="section-tag">Leadership &amp; Officiating</span>
          <h2>Our <span class="accent">Officials</span></h2>
          <p class="section-desc">The governing body steering roller sports in Moradabad</p>
        </div>
        <div class="wheel-officials-grid">${execCards}</div>
        ${refereesSectionHTML}
      </div>
    </section>
  `);
}


/* ── Image entry normaliser ───────────────────────── */
/*
  Each image entry in data files can be either:
    "images/photo.jpg"                          ← plain string, uses defaults
    { src: "images/photo.jpg" }                 ← object, uses defaults
    { src: "images/photo.jpg",
      fit: "contain",                           ← object-fit: cover|contain|fill
      position: "top center" }                  ← object-position (any CSS value)

  fit defaults to "cover"  (fills the box, crops excess)
  position defaults to "center"
*/
function resolveCloudinarySrc(src) {
  if (!src) return '';
  if (src.startsWith('images/')) {
    const filename = src.replace(/^images\//, '').replace(/[^a-zA-Z0-9_.-]/g, '_');
    const baseName = filename.substring(0, filename.lastIndexOf('.')) || filename;
    return `https://res.cloudinary.com/igjmhsju/image/upload/v1/rsam_website/${baseName}`;
  }
  return src;
}

function normaliseImg(entry) {
  let src = typeof entry === 'string' ? entry : (entry.src || '');
  src = resolveCloudinarySrc(src);
  const fit = (typeof entry === 'object' && entry.fit) || 'cover';
  const position = (typeof entry === 'object' && entry.position) || 'center';
  return { src, fit, position };
}

function imgStyle(entry) {
  const { fit, position } = normaliseImg(entry);
  return `object-fit:${fit};object-position:${position};`;
}

/* ── Event status helper (IST-aware) ──────────────── */
function getEventStatus(ev) {
  const deadlineObj = parseDeadlineDate(ev.deadline, ev.date, ev.startDateTime);
  const now = new Date();
  if (deadlineObj && now > deadlineObj) {
    return { label: 'Deadline Passed', cls: 'status-ended' };
  }
  if (!ev.startDateTime && !ev.endDateTime) {
    return { label: ev.category || 'Championship Event', cls: 'status-default' };
  }
  /* IST = UTC + 5h 30m */
  const nowIST = new Date(Date.now() + (5.5 * 60 - new Date().getTimezoneOffset()) * 60000);
  const start  = ev.startDateTime ? new Date(ev.startDateTime) : null;
  const end    = ev.endDateTime   ? new Date(ev.endDateTime)   : null;

  if (end && nowIST > end)          return { label: 'Event Ended',    cls: 'status-ended' };
  if (start && nowIST < start)      return { label: 'Upcoming Event', cls: 'status-upcoming' };
  return                                   { label: 'Happening Now',  cls: 'status-live' };
}

/* ── News ─────────────────────────────────────────── */
function renderNews() {
  if (!CONFIG.sections.news.enabled) return;

  const events = getActiveEventsList();

  function eventSlide(ev) {
    const evImg = normaliseImg(ev.image || '');
    const img = evImg.src
      ? `<img src="${evImg.src}" alt="${ev.title}" loading="lazy" decoding="async" style="${imgStyle(evImg)}"/>`
      : `<div class="placeholder-img-inner">
          <svg viewBox="0 0 80 80" width="60" height="60">
            <circle cx="40" cy="40" r="36" fill="none" stroke="rgba(0,123,167,0.4)" stroke-width="3"/>
            <circle cx="40" cy="40" r="16" fill="rgba(0,123,167,0.2)"/>
            <line x1="40" y1="4" x2="40" y2="76" stroke="rgba(0,123,167,0.3)" stroke-width="2"/>
            <line x1="4" y1="40" x2="76" y2="40" stroke="rgba(0,123,167,0.3)" stroke-width="2"/>
          </svg>
        </div>`;
    const status = getEventStatus(ev);
    const descText = ev.description || ev.body || '';
    const isRegActive = !!ev.isRegistrationActive && status.label !== 'Deadline Passed';
    const deadlineText = formatDeadlineForDisplay(ev.deadline, ev.date);
    const deadlineBadge = deadlineText ? `<span class="news-deadline" style="color:#f87171; font-weight:600; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.25); border-radius:6px; padding:0.2rem 0.5rem; font-size:0.82rem;">⏰ Deadline: ${deadlineText}</span>` : '';

    const actionBtn = isRegActive
      ? `<a href="event-register.html?eventId=${ev.id}" class="btn-primary" style="display:inline-flex; align-items:center; gap:0.5rem; padding:0.6rem 1.4rem; font-size:0.9rem; margin-top:1rem; text-decoration:none;">📝 Register for Event &rarr;</a>`
      : `<button type="button" class="btn-primary view-event-poster-btn" onclick="openImageLightbox('${evImg.src}', '${escapeHTML(ev.title)}')" style="display:inline-flex; align-items:center; gap:0.5rem; padding:0.6rem 1.4rem; font-size:0.9rem; margin-top:1rem; border:none; cursor:pointer;">🔍 View Event Poster</button>`;

    return `
      <div class="events-slide">
        <div class="news-card featured">
          <div class="news-card-img" style="cursor:pointer;" onclick="openImageLightbox('${evImg.src}', '${escapeHTML(ev.title)}')">
            ${img}
            <div class="news-cat ${status.cls}">${status.label}</div>
          </div>
          <div class="news-card-body">
            <div class="news-meta" style="display:flex; flex-wrap:wrap; gap:0.8rem; align-items:center; margin-bottom:0.5rem;">
              <span class="news-date">📅 ${ev.date}</span>
              <span class="news-location">📍 ${ev.location}</span>
              ${deadlineBadge}
            </div>
            <h3>${ev.title}</h3>
            <p>${descText}</p>
            <div>${actionBtn}</div>
          </div>
        </div>
      </div>`;
  }

  const dots = events.length > 1
    ? `<div class="events-dots">${events.map((_, i) =>
        `<button class="events-dot${i === 0 ? ' active' : ''}" data-idx="${i}" aria-label="Event ${i + 1}"></button>`
      ).join("")}</div>`
    : "";

  const arrows = events.length > 1 ? `
    <button class="events-arrow events-arrow--prev" aria-label="Previous event">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
    </button>
    <button class="events-arrow events-arrow--next" aria-label="Next event">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
    </button>` : "";

  const NEWS_LIMIT = 5;

  function formatNewsBody(text) {
    if (!text) return '';
    const lines = String(text).replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let para = [];
    let tableRows = [];

    const flushPara = () => {
      if (para.length) {
        out.push(`<p>${para.map(l => escapeHTML(l)).join('<br>')}</p>`);
        para = [];
      }
    };

    const flushTable = () => {
      if (!tableRows.length) return;
      const colCount = Math.max(...tableRows.map(r => r.length));
      const padRow = (row) => {
        const padded = row.slice(0, colCount);
        while (padded.length < colCount) padded.push('');
        return padded;
      };
      const [header, ...rows] = tableRows;
      const thead = `<thead><tr>${padRow(header).map(c => `<th>${escapeHTML(c.trim())}</th>`).join('')}</tr></thead>`;
      const tbody = rows.length
        ? `<tbody>${rows.map(r => `<tr>${padRow(r).map(c => `<td>${escapeHTML(c.trim())}</td>`).join('')}</tr>`).join('')}</tbody>`
        : '';
      out.push(`<div class="news-table-wrap"><table class="news-table">${thead}${tbody}</table></div>`);
      tableRows = [];
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        flushTable();
        flushPara();
      } else if (line.includes('\t')) {
        const cells = line.split('\t');
        if (cells.length >= 2) {
          flushPara();
          tableRows.push(cells);
        } else {
          flushTable();
          para.push(trimmed);
        }
      } else {
        flushTable();
        para.push(trimmed);
      }
    }
    flushTable();
    flushPara();
    return out.join('');
  }

  function newsItemHTML(item) {
    return `
    <div class="news-item fade-in">
      <div class="news-item-dot"></div>
      <div class="news-item-body">
        <span class="news-item-tag ${item.tag}">${item.tag.charAt(0).toUpperCase() + item.tag.slice(1)}</span>
        <h4>${item.title}</h4>
        <p class="news-item-date">${item.date}${item.location ? " · " + item.location : ""}</p>
        <div class="news-item-content">${formatNewsBody(item.body)}</div>
        <!-- details link hidden until content is ready
        <a href="${item.linkHref}">${item.linkText} →</a>
        -->
      </div>
    </div>`;
  }

  const allNewsItems     = getAllNewsItems();
  const unarchived       = allNewsItems.filter(n => !n.archived);
  const explicitArchived = allNewsItems.filter(n => n.archived);
  const recent           = unarchived.slice(0, NEWS_LIMIT);
  const archived         = [...unarchived.slice(NEWS_LIMIT), ...explicitArchived];

  const newsItems        = recent.map(newsItemHTML).join("");
  const archivedNewsHTML = archived.length ? `
    <div class="archive-toggle-wrap">
      <button type="button" class="archive-toggle" data-target="newsArchive" aria-expanded="false">
        <span class="archive-label">Show Archive</span> <span class="archive-count">${archived.length}</span>
        <svg class="archive-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
    </div>
    <div class="archive-panel" id="newsArchive">
      ${archived.map(newsItemHTML).join("")}
    </div>` : "";

  mount("app-news", `
    <section class="news section" id="news">
      <div class="container">
        <div class="section-header">
          <span class="section-tag">Updates</span>
          <h2>News &amp; <span class="accent">Circulars</span></h2>
          <p class="section-desc">Stay updated with the latest events, championships, and official notifications</p>
        </div>
        <div class="news-layout">
          <div class="news-featured fade-in">
            <div class="events-carousel" id="eventsCarousel">
              <div class="events-track">${events.map(eventSlide).join("")}</div>
              ${arrows}
              ${dots}
            </div>
          </div>
          <div class="news-list-wrap">
            <div class="news-list">${newsItems}</div>
            ${archivedNewsHTML}
          </div>
        </div>
      </div>
    </section>
  `);
}

/* ── Highlights ───────────────────────────────────── */
function renderHighlights() {
  if (!CONFIG.sections.highlights.enabled) return;

  const HL_LIMIT = 5;

  let hlCarouselIdx = 0;
  const hlRenderList = [];

  function hlCardHTML(h, forceNarrow = false) {
    /* normalise: support both `image` (string) and `images` (array of strings or objects) */
    const rawImgs = h.images && h.images.length ? h.images
                    : h.image ? [h.image] : [];
    const imgs = rawImgs.map(normaliseImg);
    const wide = h.wide && !forceNarrow;
    const id   = `hlc-${hlCarouselIdx++}`;
    const listIdx = hlRenderList.length;
    hlRenderList.push({
      caption: h.caption || '',
      event: h.event || '',
      date: h.date || '',
      trophy: h.trophy || '🏆',
      body: h.body || '',
      images: imgs
    });

    let imgSection;
    if (imgs.length === 0) {
      imgSection = placeholderImg();
    } else if (imgs.length === 1) {
      imgSection = `<img src="${imgs[0].src}" alt="${escapeHTML(h.event)}" class="hl-img" loading="lazy" decoding="async" style="${imgStyle(imgs[0])}"/>`;
    } else {
      const slides = imgs.map(img =>
        `<div class="hl-slide"><img src="${img.src}" alt="${escapeHTML(h.event)}" class="hl-img" loading="lazy" decoding="async" style="${imgStyle(img)}"/></div>`
      ).join("");
      const dots = imgs.map((_, i) =>
        `<button type="button" class="hl-dot${i === 0 ? ' active' : ''}" data-idx="${i}" aria-label="Image ${i + 1}"></button>`
      ).join("");
      imgSection = `
        <div class="hl-carousel" id="${id}">
          <div class="hl-track">${slides}</div>
          <button type="button" class="hl-arrow hl-arrow--prev" aria-label="Previous">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button type="button" class="hl-arrow hl-arrow--next" aria-label="Next">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
          <div class="hl-dots">${dots}</div>
          <span class="hl-counter">1 / ${imgs.length}</span>
        </div>`;
    }

    return `
      <div class="highlight-card fade-in${wide ? " highlight-card--wide" : ""}" data-hl-idx="${listIdx}" role="button" tabindex="0" aria-label="View details for ${escapeHTML(h.caption || h.event)}">
        <div class="hl-img-wrap">
          ${imgSection}
          <div class="hl-overlay">
            <div class="hl-trophy">${h.trophy}</div>
            <span class="hl-open-hint">View Details ↗</span>
          </div>
        </div>
        <div class="hl-caption">
          ${h.date ? `<span class="hl-date">${h.date}</span>` : ""}
          <span class="hl-event-tag">${h.event}</span>
          <h3>"${h.caption}"</h3>
          <p>${h.body}</p>
        </div>
      </div>`;
  }

  const activeHlList = getActiveHighlights();
  const unarchived = activeHlList.filter(h => !h.archived);
  const explicitArchived = activeHlList.filter(h => h.archived);
  const visible  = unarchived.slice(0, HL_LIMIT);
  const archived = [...unarchived.slice(HL_LIMIT), ...explicitArchived];

  const visibleCards  = visible.map(h => hlCardHTML(h)).join("");
  const archiveCards  = archived.map(h => hlCardHTML(h, true)).join("");

  window.HIGHLIGHTS_RENDER_LIST = hlRenderList;

  const archivedHlHTML = archived.length ? `
    <div class="archive-toggle-wrap" style="margin-top:2rem;">
      <button type="button" class="archive-toggle" data-target="hlArchive" aria-expanded="false">
        <span class="archive-label">Show Archive</span> <span class="archive-count">${archived.length}</span>
        <svg class="archive-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
    </div>
    <div class="archive-panel" id="hlArchive">
      <div class="highlights-grid highlights-grid--archive">${archiveCards}</div>
    </div>` : "";

  mount("app-highlights", `
    <section class="highlights section dark-section" id="highlights">
      <div class="container">
        <div class="section-header">
          <span class="section-tag">Championship Moments</span>
          <h2>Hall of <span class="accent">Highlights</span></h2>
          <p class="section-desc">Reliving the glory, grit, and greatness from our championships</p>
        </div>
        <div class="highlights-grid">${visibleCards}</div>
        ${archivedHlHTML}
      </div>
    </section>
  `);

  // Ensure a single native <dialog> element lives directly under document.body for top-layer presentation
  if (!document.getElementById('hlDetailDialog')) {
    const dlg = document.createElement('dialog');
    dlg.id = 'hlDetailDialog';
    dlg.className = 'hl-dialog';
    dlg.setAttribute('closedby', 'any');
    dlg.setAttribute('aria-labelledby', 'hlDialogTitle');
    dlg.innerHTML = `
      <div class="hl-dialog-shell">
        <div class="hl-dialog-topbar">
          <button type="button" class="hl-dialog-mode-btn" id="hlDialogExpandBtn" aria-label="Expand image">
            <i class="fa-solid fa-up-right-and-down-left-from-center"></i>
            <span>Expand Image</span>
          </button>
          <button type="button" class="hl-dialog-close" id="hlDialogCloseBtn" aria-label="Close highlight details" autofocus>&times;</button>
        </div>
        <div class="hl-dialog-layout">
          <div class="hl-dialog-media">
            <div class="hl-dialog-stage" id="hlDialogStage">
              <img id="hlDialogImg" src="" alt="" />
              <div class="hl-dialog-placeholder" id="hlDialogPlaceholder" hidden>
                <span id="hlDialogPlaceholderTrophy">🏆</span>
              </div>
              <button type="button" class="hl-dialog-nav hl-dialog-nav--prev" id="hlDialogPrev" aria-label="Previous image">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <button type="button" class="hl-dialog-nav hl-dialog-nav--next" id="hlDialogNext" aria-label="Next image">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
              <span class="hl-dialog-counter" id="hlDialogCounter">1 / 1</span>
              <span class="hl-dialog-zoom-hint" id="hlDialogZoomHint"><i class="fa-solid fa-magnifying-glass-plus"></i> Click image to view big</span>
            </div>
            <div class="hl-dialog-thumbs" id="hlDialogThumbs"></div>
          </div>
          <div class="hl-dialog-info">
            <div class="hl-dialog-meta">
              <span class="hl-dialog-trophy" id="hlDialogTrophy">🏆</span>
              <span class="hl-event-tag" id="hlDialogEvent"></span>
              <span class="hl-date" id="hlDialogDate"></span>
            </div>
            <h1 class="hl-dialog-title" id="hlDialogTitle"></h1>
            <div class="hl-dialog-body" id="hlDialogBody"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(dlg);
  }
}

/* ── Downloads ────────────────────────────────────── */
let downloadsActiveCategory = 'All';
let downloadsSearchQuery = '';
let downloadsCurrentPage = 1;
const DOWNLOADS_PAGE_SIZE = 5;

function getDownloadDirectUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) return '#';
  // Force browser download header for Cloudinary assets
  if (clean.includes('res.cloudinary.com') && clean.includes('/upload/') && !clean.includes('/fl_attachment/')) {
    return clean.replace('/upload/', '/upload/fl_attachment/');
  }
  return clean;
}

function buildDownloadsTableHTML(items, page = 1) {
  if (!items.length) {
    return `<div class="downloads-empty">
      <i class="fa-regular fa-folder-open" aria-hidden="true"></i>
      <p>No matching documents found. Try clearing your search or selecting a different category.</p>
    </div>`;
  }

  const totalPages = Math.max(1, Math.ceil(items.length / DOWNLOADS_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  downloadsCurrentPage = safePage;
  const startIdx = (safePage - 1) * DOWNLOADS_PAGE_SIZE;
  const pageItems = items.slice(startIdx, startIdx + DOWNLOADS_PAGE_SIZE);

  const rowsHTML = pageItems.map(item => {
    const url = String(item.url || '').trim();
    const dlUrl = getDownloadDirectUrl(url);
    const isPdf = /\.pdf($|\?)/i.test(url) || String(item.fileType || '').toLowerCase() === 'pdf' || url.includes('/raw/');
    const iconCls = isPdf ? 'fa-solid fa-file-pdf' : 'fa-solid fa-file-lines';
    const cat = String(item.category || 'General').trim();
    const desc = item.description ? `<span class="dl-row-desc">${escapeHTML(item.description)}</span>` : '';

    return `
      <tr>
        <td class="dl-col-doc">
          <div class="dl-doc-cell">
            <span class="dl-doc-icon${isPdf ? ' is-pdf' : ''}" aria-hidden="true"><i class="${iconCls}"></i></span>
            <div class="dl-doc-text">
              <strong class="dl-doc-title">${escapeHTML(item.title || 'Document')}</strong>
              ${desc}
            </div>
          </div>
        </td>
        <td class="dl-col-cat"><span class="dl-cat-tag">${escapeHTML(cat)}</span></td>
        <td class="dl-col-date">${escapeHTML(item.date || '—')}</td>
        <td class="dl-col-size">${escapeHTML(item.size || '—')}</td>
        <td class="dl-col-actions">
          <div class="dl-row-actions">
            <a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer" class="dl-btn dl-btn--view" title="View ${escapeHTML(item.title || 'document')}">
              <i class="fa-solid fa-eye" aria-hidden="true"></i><span>View</span>
            </a>
            <a href="${escapeHTML(dlUrl)}" target="_blank" rel="noopener noreferrer" download class="dl-btn dl-btn--download" title="Download ${escapeHTML(item.title || 'document')}">
              <i class="fa-solid fa-download" aria-hidden="true"></i><span>Download</span>
            </a>
          </div>
        </td>
      </tr>`;
  }).join('');

  const paginationHTML = totalPages > 1
    ? `<nav class="dl-pagination" aria-label="Downloads pagination">
        <span class="dl-page-info">Showing ${startIdx + 1}–${Math.min(startIdx + DOWNLOADS_PAGE_SIZE, items.length)} of ${items.length}</span>
        <div class="dl-page-btns">
          <button type="button" class="dl-page-btn" data-dl-page="${safePage - 1}"${safePage <= 1 ? ' disabled' : ''}>← Prev</button>
          ${Array.from({ length: totalPages }, (_, i) => i + 1).map(p =>
            `<button type="button" class="dl-page-btn${p === safePage ? ' active' : ''}" data-dl-page="${p}">${p}</button>`
          ).join('')}
          <button type="button" class="dl-page-btn" data-dl-page="${safePage + 1}"${safePage >= totalPages ? ' disabled' : ''}>Next →</button>
        </div>
      </nav>`
    : '';

  return `
    <div class="downloads-table-wrap downloads-table-wrap--scroll">
      <table class="downloads-table downloads-table--minimal" aria-label="Official documents and downloads">
        <thead>
          <tr>
            <th scope="col">Document</th>
            <th scope="col">Category</th>
            <th scope="col">Date</th>
            <th scope="col">Size</th>
            <th scope="col" class="dl-th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHTML}
        </tbody>
      </table>
    </div>
    ${paginationHTML}`;
}

function getFilteredDownloads(allItems) {
  const q = String(downloadsSearchQuery || '').trim().toLowerCase();
  return allItems.filter(item => {
    const cat = String(item.category || 'General').trim();
    if (downloadsActiveCategory !== 'All' && cat !== downloadsActiveCategory) return false;
    if (!q) return true;
    const hay = `${item.title || ''} ${cat} ${item.description || ''} ${item.date || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

function updateDownloadsTableView(resetPage = false) {
  if (resetPage) downloadsCurrentPage = 1;
  const allItems = getActiveDownloads();
  const filtered = getFilteredDownloads(allItems);
  const tableContainer = document.getElementById('downloadsTableContainer');
  const countEl = document.getElementById('dlCountText');
  const clearBtn = document.getElementById('dlSearchClear');
  if (tableContainer) {
    tableContainer.innerHTML = buildDownloadsTableHTML(filtered, downloadsCurrentPage);
    tableContainer.querySelectorAll('.dl-page-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = parseInt(btn.dataset.dlPage, 10);
        if (!Number.isFinite(p) || btn.disabled) return;
        downloadsCurrentPage = p;
        updateDownloadsTableView(false);
      });
    });
  }
  if (countEl) {
    countEl.textContent = allItems.length === 0
      ? 'No documents published yet'
      : `${filtered.length} of ${allItems.length} document${allItems.length === 1 ? '' : 's'}`;
  }
  if (clearBtn) clearBtn.hidden = !downloadsSearchQuery;
}

function renderDownloads() {
  if (!CONFIG.sections.downloads || !CONFIG.sections.downloads.enabled) return;

  const items = getActiveDownloads();
  const categories = ['All', ...Array.from(new Set(items.map(d => String(d.category || 'General').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b))];
  if (!categories.includes(downloadsActiveCategory)) downloadsActiveCategory = 'All';

  const filtered = getFilteredDownloads(items);

  const filterHTML = categories.length > 2
    ? `<div class="downloads-filters" role="tablist" aria-label="Filter downloads by category">
        ${categories.map(cat => `
          <button type="button" class="dl-filter-btn${cat === downloadsActiveCategory ? ' active' : ''}" data-dl-cat="${escapeHTML(cat)}">${escapeHTML(cat)}</button>
        `).join('')}
      </div>`
    : '';

  const toolbarHTML = items.length > 0
    ? `<div class="downloads-toolbar">
        <div class="dl-search-wrap">
          <i class="fa-solid fa-magnifying-glass dl-search-icon" aria-hidden="true"></i>
          <input type="search" id="dlSearchInput" class="dl-search-input" placeholder="Search documents, forms, results..." value="${escapeHTML(downloadsSearchQuery)}" aria-label="Search downloads" />
          <button type="button" id="dlSearchClear" class="dl-search-clear" aria-label="Clear search"${downloadsSearchQuery ? '' : ' hidden'}>&times;</button>
        </div>
        <span class="dl-count-text" id="dlCountText">${filtered.length} of ${items.length} document${items.length === 1 ? '' : 's'}</span>
      </div>`
    : '';

  const bodyHTML = items.length > 0
    ? `<div id="downloadsTableContainer">${buildDownloadsTableHTML(filtered, downloadsCurrentPage)}</div>`
    : `<div class="downloads-empty">
        <i class="fa-regular fa-folder-open" aria-hidden="true"></i>
        <p>No documents or PDFs published yet. Rules, entry forms, circulars, and results will appear here soon.</p>
      </div>`;

  mount("app-downloads", `
    <section class="downloads section dark-section" id="downloads">
      <div class="container">
        <div class="section-header">
          <span class="section-tag">Resources</span>
          <h2>Documents &amp; <span class="accent">Downloads</span></h2>
          <p class="section-desc">View or download official rules, entry forms, schedules, circulars, and result PDFs</p>
        </div>
        ${filterHTML}
        ${toolbarHTML}
        ${bodyHTML}
      </div>
    </section>
  `);

  document.querySelectorAll('.dl-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      downloadsActiveCategory = btn.dataset.dlCat || 'All';
      document.querySelectorAll('.dl-filter-btn').forEach(b => b.classList.toggle('active', b === btn));
      updateDownloadsTableView(true);
    });
  });

  const searchInput = document.getElementById('dlSearchInput');
  const clearBtn = document.getElementById('dlSearchClear');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      downloadsSearchQuery = searchInput.value;
      updateDownloadsTableView(true);
    });
  }
  if (clearBtn && searchInput) {
    clearBtn.addEventListener('click', () => {
      downloadsSearchQuery = '';
      searchInput.value = '';
      updateDownloadsTableView(true);
      searchInput.focus();
    });
  }
  document.querySelectorAll('#downloadsTableContainer .dl-page-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = parseInt(btn.dataset.dlPage, 10);
      if (!Number.isFinite(p) || btn.disabled) return;
      downloadsCurrentPage = p;
      updateDownloadsTableView(false);
    });
  });
}

/* ── Latest Video ─────────────────────────────────── */
function renderLatestVideo() {
  if (!CONFIG.sections.latestVideo.enabled) return;
  const { channelId } = CONFIG.latestVideo;

  mount("app-latestvideo", `
    <section class="latestvideo section" id="latestvideo">
      <div class="container">
        <div class="section-header">
          <span class="section-tag">On YouTube</span>
          <h2>Latest <span class="accent">Video</span></h2>
        </div>
        <div class="lv-wrap" id="lvWrap">
          <div class="lv-loading">Loading latest video…</div>
        </div>
      </div>
    </section>
  `);

  if (!channelId) {
    document.getElementById("lvWrap").innerHTML =
      `<p class="lv-error">Add your YouTube channel ID to <code>config.js → latestVideo.channelId</code> to enable this section.</p>`;
    return;
  }

  const rssUrl = encodeURIComponent(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`
  );
  const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${rssUrl}`;

  fetch(apiUrl)
    .then(r => r.json())
    .then(data => {
      if (data.status !== "ok") throw new Error(data.message || "rss2json error");
      const item = data.items && data.items[0];
      if (!item) throw new Error("no items");

      const videoId = new URL(item.link).searchParams.get("v");
      const title   = item.title;
      const pubDate = new Date(item.pubDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

      document.getElementById("lvWrap").innerHTML = `
        <div class="lv-card fade-in">
          <div class="lv-embed-wrap">
            <iframe
              src="https://www.youtube.com/embed/${videoId}"
              title="${title}"
              frameborder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen>
            </iframe>
          </div>
          <div class="lv-meta">
            <p class="lv-date">${pubDate}</p>
            <h3 class="lv-title">${title}</h3>
            <a class="lv-channel-link" href="${CONFIG.connect.youtube}" target="_blank" rel="noopener">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="#007BA7"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.75 15.5v-7l6.5 3.5-6.5 3.5z"/></svg>
              View channel
            </a>
          </div>
        </div>
      `;
    })
    .catch(err => {
      console.error("Latest video fetch failed:", err);
      document.getElementById("lvWrap").innerHTML =
        `<p class="lv-error">Could not load the latest video. <a href="${CONFIG.connect.youtube}" target="_blank" rel="noopener">Visit our YouTube channel →</a></p>`;
    });
}

/* ── Certificate & Official Race Uniform ──────────── */
function renderCertificate() {
  window.renderCertificate = renderCertificate;
  if (!CONFIG.sections.certificate.enabled) return;

  function recogCompactTile(src, label, subtitle, badge) {
    const safeSrc = escapeHTML(src || '');
    const safeLabel = escapeHTML(label || '');
    const safeSub = escapeHTML(subtitle || 'Official RSAM Record');
    return `
      <button type="button" class="recog-strip-card fade-in"
              data-recog-src="${safeSrc}"
              data-recog-title="${safeLabel}"
              data-recog-sub="${safeSub}"
              aria-label="Inspect ${safeLabel}">
        <div class="recog-thumb-shield">
          <img src="${safeSrc}" alt="${safeLabel}" class="cert-img"
               draggable="false"
               oncontextmenu="return false"
               onmousedown="return false"
               loading="lazy" decoding="async"/>
          <div class="cert-watermark cert-watermark--sm">RSAM</div>
          <div class="cert-shield-overlay"></div>
        </div>
        <div class="recog-strip-meta">
          <span class="recog-strip-badge"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ${escapeHTML(badge || 'Verified')}</span>
          <h3 class="recog-strip-title">${safeLabel}</h3>
          <span class="recog-strip-sub">${safeSub}</span>
          <span class="recog-strip-cta">Inspect Proof <i class="fa-solid fa-up-right-from-square" aria-hidden="true"></i></span>
        </div>
      </button>`;
  }

  const certData = (typeof CERTIFICATE !== 'undefined' && CERTIFICATE) ? CERTIFICATE : (window.CERTIFICATE || {});

  let skinsuitConfig = {};
  if (window.LIVE_SITE_CONFIG) {
    if (Array.isArray(window.LIVE_SITE_CONFIG.skinsuits) && window.LIVE_SITE_CONFIG.skinsuits.length > 0) {
      skinsuitConfig = window.LIVE_SITE_CONFIG.skinsuits[0];
    } else if (window.LIVE_SITE_CONFIG.skinsuit) {
      skinsuitConfig = window.LIVE_SITE_CONFIG.skinsuit;
    }
  }
  if (!skinsuitConfig || !skinsuitConfig.frontImage) {
    const savedSkinsuit = localStorage.getItem("RSAM_ADMIN_SKINSUIT");
    if (savedSkinsuit) {
      try {
        const parsed = JSON.parse(savedSkinsuit);
        skinsuitConfig = Array.isArray(parsed) ? parsed[0] : parsed;
      } catch (e) {}
    }
  }
  if ((!skinsuitConfig || !skinsuitConfig.frontImage) && typeof OFFICIALS !== 'undefined' && OFFICIALS.skinsuit) {
    skinsuitConfig = OFFICIALS.skinsuit;
  }
  skinsuitConfig = skinsuitConfig || {};
  const frontImg = skinsuitConfig.frontImage || "https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png";
  const backImg  = skinsuitConfig.backImage || "https://res.cloudinary.com/igjmhsju/image/upload/v1788797469/rsam_website/branding/skater-boy.png";
  const kitTitle = escapeHTML(skinsuitConfig.title || 'RSAM Official Skater Skinsuit');
  const kitSub = escapeHTML(skinsuitConfig.subtitle || 'Mandatory racing uniform for all RSAM athletes');

  mount("app-certificate", `
    <div class="race-marquee-band race-marquee-band--pink" aria-hidden="true">
      <div class="race-marquee-track race-marquee-track--rev">
        <span>SPEED · DISCIPLINE · UNITY</span>
        <i class="fa-solid fa-shield-halved"></i>
        <span>OFFICIAL RSAM ACCREDITATION</span>
        <i class="fa-solid fa-shield-halved"></i>
        <span>BANKED TRACK &amp; ROAD RACING</span>
        <i class="fa-solid fa-shield-halved"></i>
        <span>INLINE &amp; QUAD CHAMPIONS</span>
        <i class="fa-solid fa-shield-halved"></i>
        <span>SPEED · DISCIPLINE · UNITY</span>
        <i class="fa-solid fa-shield-halved"></i>
        <span>OFFICIAL RSAM ACCREDITATION</span>
        <i class="fa-solid fa-shield-halved"></i>
        <span>BANKED TRACK &amp; ROAD RACING</span>
        <i class="fa-solid fa-shield-halved"></i>
        <span>INLINE &amp; QUAD CHAMPIONS</span>
        <i class="fa-solid fa-shield-halved"></i>
      </div>
    </div>
    <section class="certificate section" id="certificate">
      <div class="container">
        <div class="section-header section-header--compact">
          <span class="section-tag">Credentials &amp; Kit</span>
          <h2>Official Recognition &amp; <span class="accent">Race Uniform</span></h2>
          <p class="section-desc">Protected affiliation proofs and mandatory district racing skinsuit — click any item to inspect</p>
        </div>

        <div class="recog-bento">
          <!-- Left: Compact Protected Recognition Proofs -->
          <div class="recog-bento-col">
            <div class="recog-col-kicker"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> Official Recognition</div>
            <div class="recog-strip-list">
              ${recogCompactTile(certData.regImage || '', "Registration Certificate", "Society Registration Record", "Verified")}
              ${recogCompactTile(certData.panImage || '', "PAN Card", "Official Association PAN", "Verified")}
            </div>
          </div>

          <!-- Right: Compact Race Uniform Dual View -->
          <div class="recog-bento-col recog-bento-col--kit">
            <div class="recog-col-kicker recog-col-kicker--pink"><i class="fa-solid fa-shirt" aria-hidden="true"></i> Official Race Uniform</div>
            <div class="kit-compact-card fade-in">
              <div class="kit-compact-info">
                <h3>${kitTitle}</h3>
                <p>${kitSub}</p>
              </div>
              <div class="kit-compact-thumbs">
                <button type="button" class="kit-thumb-btn"
                        data-recog-src="${escapeHTML(frontImg)}"
                        data-recog-title="${kitTitle} — Front View"
                        data-recog-sub="${kitSub}"
                        aria-label="Inspect skinsuit front view">
                  <span class="kit-view-pill">Front</span>
                  <div class="recog-thumb-shield recog-thumb-shield--kit">
                    <img src="${escapeHTML(frontImg)}" alt="Skinsuit Front View" class="cert-img" draggable="false" oncontextmenu="return false" onmousedown="return false" loading="lazy" decoding="async"/>
                    <div class="cert-watermark cert-watermark--sm">RSAM</div>
                    <div class="cert-shield-overlay"></div>
                  </div>
                </button>
                <button type="button" class="kit-thumb-btn"
                        data-recog-src="${escapeHTML(backImg)}"
                        data-recog-title="${kitTitle} — Back View"
                        data-recog-sub="${kitSub}"
                        aria-label="Inspect skinsuit back view">
                  <span class="kit-view-pill">Back</span>
                  <div class="recog-thumb-shield recog-thumb-shield--kit">
                    <img src="${escapeHTML(backImg)}" alt="Skinsuit Back View" class="cert-img" draggable="false" oncontextmenu="return false" onmousedown="return false" loading="lazy" decoding="async"/>
                    <div class="cert-watermark cert-watermark--sm">RSAM</div>
                    <div class="cert-shield-overlay"></div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>

        ${certData.note ? `<p class="cert-note-text fade-in">${certData.note}</p>` : ''}
      </div>

      <!-- Protected Native Dialog for Inspecting Proofs & Uniform -->
      <dialog id="recogDocDialog" class="recog-dialog" closedby="any" aria-labelledby="recogDialogTitle">
        <div class="recog-dialog-panel">
          <div class="recog-dialog-head">
            <div>
              <h3 id="recogDialogTitle" class="recog-dialog-title">Official Document</h3>
              <p id="recogDialogSub" class="recog-dialog-sub"></p>
            </div>
            <button type="button" class="recog-dialog-close" id="recogDialogClose" aria-label="Close document preview">&times;</button>
          </div>
          <div class="recog-dialog-body">
            <div class="cert-img-shield">
              <img id="recogDialogImg" src="" alt="" class="cert-img" draggable="false" oncontextmenu="return false" onmousedown="return false"/>
              <div class="cert-watermark">RSAM</div>
              <div class="cert-shield-overlay"></div>
            </div>
          </div>
        </div>
      </dialog>
    </section>
  `);
}

window.openConnect = function() {
  const panel = document.getElementById('connectPanel');
  const backdrop = document.getElementById('connectBackdrop');
  const floatGroup = document.querySelector('.left-floating-container');
  if (panel) {
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
  }
  if (backdrop) backdrop.classList.add('open');
  if (floatGroup) floatGroup.classList.add('is-hidden');
};

window.closeConnect = function() {
  const panel = document.getElementById('connectPanel');
  const backdrop = document.getElementById('connectBackdrop');
  const floatGroup = document.querySelector('.left-floating-container');
  if (panel) {
    panel.classList.remove('open');
    panel.setAttribute('aria-hidden', 'true');
  }
  if (backdrop) backdrop.classList.remove('open');
  if (floatGroup) floatGroup.classList.remove('is-hidden');
};

/* ── Connect Section & Floating Panel ─────────────────────── */
function renderConnect() {
  if (!CONFIG.sections.connect || !CONFIG.sections.connect.enabled) return;

  const { connect } = CONFIG;
  const youtubeUrl = connect.youtube || "https://www.youtube.com/@rsam_mbd";
  const instagramUrl = connect.instagram || "https://www.instagram.com/rsam_mbd_official";
  const waChannelUrl = connect.whatsappChannel || "https://whatsapp.com/channel/0029VbCcTGfCHDynFKrFTV07";
  const phoneNo = connect.phone || "+91-8057781350";
  const emailAddr = connect.email || "contact@rsam.in";
  const addressText = connect.address || "139, Rana Bhawan, Near 23 PAC, Kanth Road, Moradabad, Uttar Pradesh - 244001";

  mount("app-connect", `
    <!-- Main Page Minimal Contact Strip -->
    <section class="section connect-section connect-section--minimal" id="connect">
      <div class="container">
        <div class="connect-minimal-bar fade-in">
          <div class="connect-minimal-lead">
            <span class="section-tag">GET IN TOUCH</span>
            <h2 class="connect-minimal-title">Contact <span class="accent">RSAM</span></h2>
            <p class="connect-minimal-sub">Registration, circulars &amp; track inquiries.</p>
          </div>

          <div class="connect-minimal-links">
            <a href="tel:${phoneNo.replace(/[^+\d]/g,"")}" class="connect-chip">
              <i class="fa-solid fa-phone" aria-hidden="true"></i>
              <span>${phoneNo}</span>
            </a>
            <a href="mailto:${emailAddr}" class="connect-chip">
              <i class="fa-solid fa-envelope" aria-hidden="true"></i>
              <span>${emailAddr}</span>
            </a>
            <a href="https://maps.google.com/?q=Rana+Bhawan+Near+23+PAC+Kanth+Road+Moradabad" target="_blank" rel="noopener" class="connect-chip connect-chip--addr" title="${escapeHTML(addressText)}">
              <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
              <span>Kanth Road, Moradabad ↗</span>
            </a>
          </div>

          <div class="connect-minimal-socials" aria-label="Official social channels">
            <a href="${youtubeUrl}" target="_blank" rel="noopener" class="connect-icon-btn connect-icon-btn--yt" aria-label="YouTube" title="YouTube @rsam_mbd">
              <i class="fa-brands fa-youtube" aria-hidden="true"></i>
            </a>
            <a href="${instagramUrl}" target="_blank" rel="noopener" class="connect-icon-btn connect-icon-btn--ig" aria-label="Instagram" title="Instagram @rsam_mbd_official">
              <i class="fa-brands fa-instagram" aria-hidden="true"></i>
            </a>
            <a href="${waChannelUrl}" target="_blank" rel="noopener" class="connect-icon-btn connect-icon-btn--wa" aria-label="WhatsApp Channel" title="Join WhatsApp Channel">
              <i class="fa-brands fa-whatsapp" aria-hidden="true"></i>
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- Floating Trigger Group on Left -->
    <div class="left-floating-container">
      <button class="connect-tab" id="connectTab" onclick="if(window.openConnect) window.openConnect();" aria-label="Toggle contact panel" aria-expanded="false">
        <span class="connect-tab__label">Contact Us</span>
      </button>
    </div>

    <!-- Sliding Floating Contact Panel -->
    <div class="connect-panel" id="connectPanel" aria-hidden="true">
      <div class="connect-header">
        <div class="connect-header-title">
          <span class="connect-header-badge">OFFICIAL HOTLINE</span>
          <h3>Contact RSAM</h3>
          <p>Roller Sports Association Moradabad</p>
        </div>
        <button class="connect-panel__close" id="connectClose" onclick="if(window.closeConnect) window.closeConnect();" aria-label="Close">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
      </div>

      <div class="connect-body">
        <!-- Direct Call Tile -->
        <a href="tel:${phoneNo.replace(/[^+\d]/g,"")}" class="connect-action-tile call-tile">
          <div class="connect-tile-icon pulse-icon">📞</div>
          <div class="connect-tile-info">
            <span class="tile-label">Call Official Hotline</span>
            <span class="tile-val">${phoneNo}</span>
          </div>
          <span class="tile-arrow">&rarr;</span>
        </a>

        <!-- Address Tile -->
        <div class="connect-action-tile address-tile">
          <div class="connect-tile-icon">📍</div>
          <div class="connect-tile-info">
            <span class="tile-label">Official Address</span>
            <span class="tile-val text-address">${addressText}</span>
          </div>
        </div>

        <!-- Social Media Links Grid -->
        <div class="connect-social-grid" style="display:flex; flex-direction:column; gap:0.6rem; margin-top:0.8rem;">
          <a href="${youtubeUrl}" target="_blank" rel="noopener" class="connect-action-tile youtube-card">
            <div class="connect-tile-icon yt-icon">
              <svg viewBox="0 0 48 48" width="22" height="22">
                <rect x="2" y="10" width="44" height="28" rx="8" fill="#FF0000"/>
                <polygon points="20,17 20,31 33,24" fill="white"/>
              </svg>
            </div>
            <div class="connect-tile-info">
              <span class="tile-label">YouTube Channel</span>
              <span class="tile-val">@rsam_mbd</span>
            </div>
            <span class="tile-arrow">&rarr;</span>
          </a>

          <a href="${instagramUrl}" target="_blank" rel="noopener" class="connect-action-tile instagram-card">
            <div class="connect-tile-icon ig-icon">
              <svg viewBox="0 0 48 48" width="22" height="22">
                <defs>
                  <linearGradient id="ig2" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%"   style="stop-color:#f09433"/>
                    <stop offset="50%"  style="stop-color:#dc2743"/>
                    <stop offset="100%" style="stop-color:#bc1888"/>
                  </linearGradient>
                </defs>
                <rect x="4" y="4" width="40" height="40" rx="12" fill="url(#ig2)"/>
                <circle cx="24" cy="24" r="9" fill="none" stroke="white" stroke-width="2.5"/>
                <circle cx="34.5" cy="13.5" r="2.5" fill="white"/>
              </svg>
            </div>
            <div class="connect-tile-info">
              <span class="tile-label">Instagram Official</span>
              <span class="tile-val">@rsam_mbd_official</span>
            </div>
            <span class="tile-arrow">&rarr;</span>
          </a>

          <a href="${waChannelUrl}" target="_blank" rel="noopener" class="connect-action-tile whatsapp-channel-card" style="display:flex; align-items:center; gap:0.8rem; padding:0.8rem 1rem; border-radius:12px; background:rgba(37, 211, 102, 0.12); border:1px solid rgba(37, 211, 102, 0.3); text-decoration:none;">
            <div class="connect-tile-icon" style="font-size:1.5rem; color:#25D366;"><i class="fa-brands fa-whatsapp"></i></div>
            <div class="connect-tile-info" style="flex:1;">
              <span class="tile-label" style="display:block; font-size:0.75rem; color:#8888aa; text-transform:uppercase; font-weight:700;">WhatsApp Channel</span>
              <span class="tile-val" style="display:block; font-size:0.9rem; color:#25D366; font-weight:700;">Join Official Channel</span>
            </div>
            <span class="tile-arrow" style="color:#25D366;">&rarr;</span>
          </a>
        </div>
      </div>
    </div>

    <!-- Backdrop -->
    <div class="connect-backdrop" id="connectBackdrop" onclick="if(window.closeConnect) window.closeConnect();"></div>
  `);
}

/* ── Footer ───────────────────────────────────────── */
function renderFooter() {
  const links = CONFIG.nav.map(l =>
    `<a href="${l.href}">${l.label}</a>`
  ).join("");

  mount("app-footer", `
    <footer class="footer">
      <div class="container">
        <div class="footer-inner">
          <div class="footer-brand">
            <div class="footer-logo">
              <div class="logo-img-wrap" style="width:36px;height:36px;">
                <img src="https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png" alt="RSAM Logo" class="logo-img"/>
              </div>
              <span>${CONFIG.site.name}</span>
            </div>
            <p>${CONFIG.site.fullName}<br/>Approved by UPRSA · UPRSA approved by RSFI</p>
          </div>
          <div class="footer-links">${links}</div>
        </div>
        <div class="footer-bottom">
          <span>© <span id="year"></span> ${CONFIG.site.fullName}. All rights reserved.</span>
        </div>
      </div>
    </footer>
  `);
}

/* ── About RSFI (merged into tabbed #about panel) ─── */
function renderRsfi() {
  mount("app-rsfi", "");
}

/* ── Cloudinary Optimization Helper (7-Day Rule) ──── */
function getOptimizedCloudinaryUrl(url, uploadedAt, mode = 'full') {
  if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com')) return url;

  const uploadDate = uploadedAt ? new Date(uploadedAt) : new Date();
  const ageDays = (Date.now() - uploadDate.getTime()) / (1000 * 60 * 60 * 24);
  const isRecent = ageDays <= 7;

  let transform = '';
  if (mode === 'thumb') {
    transform = 'q_auto,f_auto,w_450,h_320,c_fill,g_auto';
  } else if (isRecent) {
    transform = 'q_auto:best,f_auto';
  } else {
    transform = 'q_auto:good,f_auto,w_1200';
  }

  const parts = url.split('/image/upload/');
  if (parts.length === 2) {
    const rest = parts[1].replace(/^(q_[^/]+|f_[^/]+|w_[^/]+|h_[^/]+|c_[^/]+|g_[^/]+|,)+\//, '');
    return `${parts[0]}/image/upload/${transform}/${rest}`;
  }
  return url;
}

/* ── Event Photo Gallery (Config-driven Folder Architecture) ────────── */
let galleryState = {
  currentFolderId: null, // null = Folder Overview, string = inside event folder
  currentPage: 1,
  itemsPerPage: 20,
  viewMode: 'grid', // 'grid' | 'list'
  lightbox: {
    isOpen: false,
    albumPhotos: [],
    currentIndex: 0
  }
};

// Global Gallery Folder Opener (top-level scope for instant click availability)
window.openGalleryFolder = function(folderId) {
  const targetId = String(folderId || '').trim();
  if (!targetId) return;

  if (typeof galleryState !== 'undefined') {
    galleryState.currentFolderId = targetId;
    galleryState.currentPage = 1;
  }
  if (typeof renderGallery === 'function') {
    renderGallery();
  }
  const gSec = document.getElementById('gallery');
  if (gSec) {
    gSec.scrollIntoView({ behavior: 'smooth' });
  }
};

function getActiveGalleryFoldersConfig() {
  // 1. Primary Source of Truth: window.LIVE_SITE_CONFIG.gallery.folders
  const live = getLiveSiteConfig();
  if (live && live.gallery && Array.isArray(live.gallery.folders) && live.gallery.folders.length > 0) {
    return live.gallery.folders;
  }
  // 2. Fallback: window.CONFIG.gallery or window.GALLERY_CONFIG
  const config = (window.CONFIG && window.CONFIG.gallery) || window.GALLERY_CONFIG || {};
  if (config.folders && Array.isArray(config.folders) && config.folders.length > 0) {
    return config.folders;
  }
  // 3. Fallback: Saved admin folders in localStorage if valid
  const saved = localStorage.getItem("RSAM_ADMIN_GALLERY_FOLDERS");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch(e){}
  }
  return [];
}

function renderGallery() {
  if (!CONFIG.sections.gallery || !CONFIG.sections.gallery.enabled) return;

  const rawAlbums = window.GALLERY_ALBUMS || [];
  const galleryFolders = getActiveGalleryFoldersConfig();

  // Enforce 28 compact photo thumbnails per page in inside folder view
  galleryState.itemsPerPage = 28;

  const cloudMap = window.CLOUDINARY_MEDIA_MAP || {};
  const liveCache = window.LIVE_GALLERY_CACHE || {};
  const discoveredFolders = window.LIVE_CLOUDINARY_DISCOVERED_FOLDERS;

  // Render ONLY admin configured gallery folders (data/site-config.json) as Primary Source of Truth
  let albums = [];
  const targetFolders = (galleryFolders && galleryFolders.length > 0)
    ? galleryFolders.filter(f => f.enabled !== false).sort((a, b) => (a.displayOrder || 99) - (b.displayOrder || 99))
    : (rawAlbums.length > 0 ? rawAlbums : []);

  albums = targetFolders.map(folder => {
    const folderId = folder.folderId || folder.id || '';
    const subfolder = folder.cloudinarySubfolder || (folderId ? `rsam_website/events/${folderId}` : '');
    const matchingAlbum = rawAlbums.find(a =>
      String(a.id || '').toLowerCase() === String(folderId).toLowerCase() ||
      String(a.folderId || '').toLowerCase() === String(folderId).toLowerCase()
    ) || {};

    let albumPhotos = [];

    // 1. Direct photos from matchingAlbum in gallery.json (PRIMARY SOURCE OF TRUTH)
    if (matchingAlbum && Array.isArray(matchingAlbum.photos) && matchingAlbum.photos.length > 0) {
      albumPhotos = [...matchingAlbum.photos];
    }

    // 2. Live Cloudinary API cache exact / case-insensitive key priority
    if (albumPhotos.length === 0) {
      const cacheKeys = [
        folderId,
        subfolder,
        `rsam_website/events/${folderId}`,
        `rsam_website/gallery/${folderId}`
      ].filter(Boolean);
      for (const k of cacheKeys) {
        if (liveCache[k] && liveCache[k].length > 0) {
          albumPhotos = [...liveCache[k]];
          break;
        }
        const kLower = k.toLowerCase();
        const foundKey = Object.keys(liveCache).find(lk => lk.toLowerCase() === kLower && Array.isArray(liveCache[lk]) && liveCache[lk].length > 0);
        if (foundKey) {
          albumPhotos = [...liveCache[foundKey]];
          break;
        }
      }
    }

    // 3. Discovered live Cloudinary folders exact / case-insensitive match
    if (albumPhotos.length === 0 && discoveredFolders && Array.isArray(discoveredFolders)) {
      const idLower = folderId.toLowerCase();
      const subLower = subfolder.toLowerCase();
      const disc = discoveredFolders.find(df => {
        const dfId = String(df.folderId || '').toLowerCase();
        const dfSub = String(df.cloudinarySubfolder || '').toLowerCase();
        return (
          (idLower && dfId === idLower) ||
          (subLower && dfSub === subLower) ||
          (idLower && dfSub === `rsam_website/events/${idLower}`) ||
          (idLower && dfSub === `rsam_website/gallery/${idLower}`) ||
          (idLower && dfSub === idLower)
        );
      });
      if (disc && disc.photos && disc.photos.length > 0) {
        albumPhotos = [...disc.photos];
      }
    }

    // 4. Subfolder matching fallback across all raw photos
    if (albumPhotos.length === 0 && (folderId || subfolder)) {
      const exactSub = subfolder.toLowerCase();
      const exactId = folderId.toLowerCase();
      const allRawPhotos = rawAlbums.flatMap(a => a.photos || []);
      const subfolderMatches = allRawPhotos.filter(p => {
        if (!p.src) return false;
        const srcLower = p.src.toLowerCase();
        return srcLower.includes(exactSub) || srcLower.includes(`/${exactId}/`);
      });
      if (subfolderMatches.length > 0) {
        const seen = new Set();
        albumPhotos = subfolderMatches.filter(p => {
          if (seen.has(p.src)) return false;
          seen.add(p.src);
          return true;
        });
      }
    }

    return {
      id: folderId,
      title: folder.title || matchingAlbum.title || 'Event Album',
      date: folder.date || matchingAlbum.date || '',
      location: folder.location || matchingAlbum.location || '',
      category: folder.category || matchingAlbum.category || 'Event',
      description: folder.description || matchingAlbum.description || '',
      cloudinarySubfolder: subfolder,
      notFound: albumPhotos.length === 0,
      photos: albumPhotos
    };
  });

  // Mode A: Folder Overview (Clean Minimal Editorial Album Grid)
  if (!galleryState.currentFolderId) {
    const folderCardsHTML = albums.map(album => {
      const photos = album.photos || [];
      const photoCount = photos.length;

      if (photoCount === 0 || album.notFound) {
        return `
          <article class="g-folder-card g-album-card visible folder-not-found-card" data-folder-id="${escapeHTML(album.id)}" onclick="openGalleryFolder('${escapeHTML(album.id)}')" style="cursor:pointer;">
            <div class="g-album-cover g-album-cover--empty">
              <div class="g-album-empty-msg">
                <i class="fa-regular fa-images" aria-hidden="true"></i>
                <span>No photos synced yet</span>
                <small>Folder ID: <code>${escapeHTML(album.id)}</code></small>
              </div>
              <span class="g-album-count">0 photos</span>
            </div>
            <div class="g-album-meta-body">
              <div class="g-album-kicker">${escapeHTML(album.category)}</div>
              <h3 class="g-folder-title">${escapeHTML(album.title)}</h3>
              <p class="g-folder-meta">${escapeHTML(album.date)}${album.location ? ` · ${escapeHTML(album.location)}` : ''}</p>
              <div class="g-album-footer">
                <span>Check folder details</span>
                <span class="g-btn-arrow">→</span>
              </div>
            </div>
          </article>
        `;
      }

      const p1 = getOptimizedCloudinaryUrl(photos[0].src, photos[0].uploadedAt, 'thumb');
      const extras = photos.slice(1, 3).map(p => getOptimizedCloudinaryUrl(p.src, p.uploadedAt, 'thumb'));
      const stripHTML = extras.length > 0
        ? `<div class="g-album-strip">${extras.map(src => `<img src="${src}" alt="" loading="lazy" decoding="async" />`).join('')}</div>`
        : '';

      return `
        <article class="g-folder-card g-album-card visible" data-folder-id="${escapeHTML(album.id)}" onclick="openGalleryFolder('${escapeHTML(album.id)}')" style="cursor:pointer;">
          <div class="g-album-media">
            <div class="g-album-cover">
              <img src="${p1}" alt="${escapeHTML(album.title)}" loading="lazy" decoding="async" />
              <span class="g-album-count"><i class="fa-regular fa-images" aria-hidden="true"></i> ${photoCount}</span>
            </div>
            ${stripHTML}
          </div>
          <div class="g-album-meta-body">
            <div class="g-album-kicker">${escapeHTML(album.category)}</div>
            <h3 class="g-folder-title">${escapeHTML(album.title)}</h3>
            <p class="g-folder-meta">${escapeHTML(album.date)}${album.location ? ` · ${escapeHTML(album.location)}` : ''}</p>
            ${album.description ? `<p class="g-folder-desc">${escapeHTML(album.description)}</p>` : ''}
            <div class="g-album-footer">
              <span>View Album</span>
              <span class="g-btn-arrow">→</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    mount("app-gallery", `
      <section class="gallery-section section dark-section" id="gallery">
        <div class="container">
          <div class="section-header">
            <span class="section-tag">Event Showcase</span>
            <h2>Photo <span class="accent">Gallery</span></h2>
            <p class="section-desc">Browse championship photography organized by event folder</p>
          </div>

          <div class="g-folders-grid g-albums-grid">
            ${folderCardsHTML}
          </div>
        </div>
      </section>
    `);

    // Add folder click listeners
    document.querySelectorAll('.g-folder-card').forEach(card => {
      card.onclick = (e) => {
        e.preventDefault();
        window.openGalleryFolder(card.dataset.folderId);
      };
    });
    return;
  }

  // Mode B: Inside Event Folder (galleryState.currentFolderId !== null)
  const targetId = String(galleryState.currentFolderId || '').toLowerCase();
  const currentAlbum = albums.find(a =>
      String(a.id || '').toLowerCase() === targetId ||
      String(a.folderId || '').toLowerCase() === targetId ||
      String(a.cloudinarySubfolder || '').toLowerCase() === targetId ||
      String(a.cloudinarySubfolder || '').toLowerCase().endsWith(`/${targetId}`)
    )
    || albums.find(a => String(a.title || '').toLowerCase().includes(targetId))
    || albums[0]
    || { id: 'unknown', title: 'Event Album', photos: [] };

  const allPhotos = (currentAlbum.photos || []).map(p => ({
    ...p,
    albumId: currentAlbum.id,
    albumTitle: currentAlbum.title,
    albumDate: currentAlbum.date,
    category: currentAlbum.category
  }));

  const totalPhotos = allPhotos.length;
  const itemsPerPage = 28; // 28 thumbnails per page
  const totalPages = Math.max(1, Math.ceil(totalPhotos / itemsPerPage));

  // Sanity check current page
  if (galleryState.currentPage > totalPages) galleryState.currentPage = totalPages;
  if (galleryState.currentPage < 1) galleryState.currentPage = 1;

  const startIndex = (galleryState.currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalPhotos);
  const pagePhotos = allPhotos.slice(startIndex, endIndex);

  // Pagination HTML Builder
  let paginationHTML = '';
  if (totalPages > 1) {
    let pageButtonsHTML = '';
    for (let p = 1; p <= totalPages; p++) {
      pageButtonsHTML += `
        <button class="g-page-btn${galleryState.currentPage === p ? ' active' : ''}" data-page="${p}">
          ${p}
        </button>
      `;
    }

    paginationHTML = `
      <div class="g-pagination-bar">
        <span class="g-page-info">Showing ${startIndex + 1}–${endIndex} of ${totalPhotos} photos</span>
        <div class="g-page-controls">
          <button class="g-page-nav-btn" id="gPrevPage" ${galleryState.currentPage === 1 ? 'disabled' : ''}>
            ‹ Prev
          </button>
          ${pageButtonsHTML}
          <button class="g-page-nav-btn" id="gNextPage" ${galleryState.currentPage === totalPages ? 'disabled' : ''}>
            Next ›
          </button>
        </div>
      </div>
    `;
  }

  // View Switcher Buttons
  const viewSwitcherHTML = `
    <div class="g-view-switcher">
      <button class="g-view-btn${galleryState.viewMode === 'grid' ? ' active' : ''}" data-view="grid" title="Grid View">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>
        <span>Grid</span>
      </button>
      <button class="g-view-btn${galleryState.viewMode === 'list' ? ' active' : ''}" data-view="list" title="List View">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
        <span>List</span>
      </button>
    </div>
  `;

  // Grid View HTML (Compact 28-Photo Collapsed Grid)
  const gridCardsHTML = pagePhotos.map((photo, pageIdx) => {
    const globalIdx = startIndex + pageIdx;
    const thumbUrl = getOptimizedCloudinaryUrl(photo.src, photo.uploadedAt, 'thumb');

    return `
      <div class="g-grid-card visible" data-global-photo-idx="${globalIdx}">
        <div class="g-card-img-wrap">
          <img src="${thumbUrl}" alt="Photo ${globalIdx + 1}" loading="lazy" decoding="async"/>
          <div class="g-card-overlay">
            <span class="g-zoom-icon">🔍</span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // List View HTML
  const listCardsHTML = pagePhotos.map((photo, pageIdx) => {
    const globalIdx = startIndex + pageIdx;
    const thumbUrl = getOptimizedCloudinaryUrl(photo.src, photo.uploadedAt, 'thumb');
    const ageDays = photo.uploadedAt ? (Date.now() - new Date(photo.uploadedAt).getTime()) / (1000 * 60 * 60 * 24) : 999;
    const autoDays = (window.GALLERY_CONFIG && window.GALLERY_CONFIG.autoOptimizeAfterDays) || 7;
    const isRecent = ageDays <= autoDays;
    const qualityLabel = isRecent ? `✨ Master High Quality (< ${autoDays} days)` : `⚡ Cloudinary Auto-Optimized (> ${autoDays} days)`;

    return `
      <div class="g-list-item visible" data-global-photo-idx="${globalIdx}">
        <div class="g-list-cover">
          <img src="${thumbUrl}" alt="${photo.caption}" loading="lazy"/>
        </div>
        <div class="g-list-content">
          <div class="g-list-meta">
            <span class="g-list-cat">${currentAlbum.category}</span>
            <span class="g-list-date">Photo #${globalIdx + 1}</span>
            <span class="g-quality-note">${qualityLabel}</span>
          </div>
          <h3 class="g-list-title">${photo.caption}</h3>
          <p class="g-list-desc">Album: <strong>${currentAlbum.title}</strong> · ${currentAlbum.date}</p>
          <div class="g-list-footer">
            <button class="btn-primary btn-sm g-view-photo-btn" data-global-photo-idx="${globalIdx}">View Fullscreen Showcase →</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  const cylinderCardsHTML = allPhotos.map((photo, pIdx) => {
    const thumbUrl = getOptimizedCloudinaryUrl(photo.src, photo.uploadedAt, 'thumb');
    return `
      <div class="g-cylinder-card${pIdx === 0 ? ' center' : ''}" data-cyl-idx="${pIdx}" data-global-photo-idx="${pIdx}">
        <img src="${thumbUrl}" alt="${photo.caption}" loading="lazy"/>
        <div class="g-cyl-overlay">
          <p class="g-cyl-caption">${photo.caption || 'Event Showcase Photo'}</p>
        </div>
      </div>
    `;
  }).join('');

  const cylinderShowcaseHTML = totalPhotos > 0 ? `
    <div class="g-cylinder-showcase" id="gCylinderShowcase">
      <div class="g-cylinder-viewport" id="gCylinderViewport">
        ${cylinderCardsHTML}
      </div>
      <div class="g-cylinder-controls">
        <button class="g-cyl-btn" id="gCylPrev">‹ Prev Photo</button>
        <span class="g-cyl-counter" id="gCylCounter">1 / ${totalPhotos}</span>
        <button class="g-cyl-btn" id="gCylNext">Next Photo ›</button>
      </div>
    </div>
  ` : '';

  let bodyHTML = '';
  if (totalPhotos === 0) {
    const targetFolderId = currentAlbum.id || currentAlbum.folderId || currentAlbum.cloudinarySubfolder || 'unknown';
    bodyHTML = `
      <div class="g-empty-folder-state" style="text-align: center; padding: 60px 20px; background: rgba(239, 68, 68, 0.08); border: 1px dashed rgba(239, 68, 68, 0.3); border-radius: 16px; margin: 25px 0;">
        <div style="font-size: 52px; margin-bottom: 12px; opacity: 0.9;">⚠️</div>
        <h3 style="font-size: 22px; font-weight: 700; color: #ef4444; margin-bottom: 8px;">folderID '${targetFolderId}' not found in gallery</h3>
        <p style="color: #9ca3af; max-width: 520px; margin: 0 auto; line-height: 1.6;">No photos exist under folder ID <code>${targetFolderId}</code> inside Cloudinary location <code>rsam_website/gallery</code>. Please check and update the folder ID in Admin Panel.</p>
      </div>
    `;
  } else {
    bodyHTML = `<div class="g-grid-container">${gridCardsHTML}</div>`;
  }

  mount("app-gallery", `
    <section class="gallery-section section dark-section" id="gallery">
      <div class="container">
        <!-- Breadcrumb Header -->
        <div class="g-breadcrumb-bar">
          <button class="g-back-btn" id="gBackToFolders">
            ← Back to All Event Folders
          </button>
          <div class="g-breadcrumb-path">
            <span class="g-bc-root">📁 Gallery</span>
            <span class="g-bc-sep">/</span>
            <span class="g-bc-current">${currentAlbum.title}</span>
          </div>
        </div>

        <div class="g-album-header-banner">
          <div>
            <h2>${currentAlbum.title}</h2>
            <p class="g-album-meta-text">📅 ${currentAlbum.date} · 📍 ${currentAlbum.location} · 📷 Total ${totalPhotos} Photos</p>
            <p class="g-album-desc-text">${currentAlbum.description}</p>
          </div>
          ${viewSwitcherHTML}
        </div>

        ${bodyHTML}
        ${paginationHTML}
      </div>

      <!-- Lightbox Showcase Modal -->
      <div class="g-lightbox-modal" id="gLightboxModal" aria-hidden="true">
        <div class="g-lightbox-backdrop" id="gLightboxBackdrop"></div>
        <div class="g-lightbox-dialog">
          <button class="g-lightbox-close" id="gLightboxClose" aria-label="Close Showcase">✕</button>

          <div class="g-lightbox-header">
            <div class="g-lh-info">
              <span class="g-lh-album" id="gLhAlbumTitle">${currentAlbum.title}</span>
              <span class="g-lh-counter" id="gLhCounter">1 / ${totalPhotos}</span>
            </div>
            <div id="gLhQualityBadge"></div>
          </div>

          <div class="g-lightbox-viewport">
            <button class="g-lh-nav g-lh-nav--prev" id="gLhPrev" aria-label="Previous Photo">❮</button>
            <div class="g-lh-img-wrap">
              <img src="" id="gLhImage" alt="Gallery Photo" />
            </div>
            <button class="g-lh-nav g-lh-nav--next" id="gLhNext" aria-label="Next Photo">❯</button>
          </div>

          <div class="g-lightbox-caption-wrap">
            <p class="g-lh-caption" id="gLhCaption">Photo Caption</p>
          </div>

          <div class="g-lightbox-strip" id="gLhStrip"></div>
        </div>
      </div>
    </section>
  `);

  setupInsideFolderListeners(allPhotos, totalPages);
}

function setupInsideFolderListeners(allPhotos, totalPages) {
  // Back to Folders button
  const backBtn = document.getElementById('gBackToFolders');
  if (backBtn) {
    backBtn.onclick = () => {
      galleryState.currentFolderId = null;
      galleryState.currentPage = 1;
      renderGallery();
      document.getElementById('gallery').scrollIntoView({ behavior: 'smooth' });
    };
  }

  // View switcher
  document.querySelectorAll('.g-view-btn').forEach(btn => {
    btn.onclick = () => {
      galleryState.viewMode = btn.dataset.view;
      renderGallery();
    };
  });

  // Page numbers
  document.querySelectorAll('.g-page-btn').forEach(btn => {
    btn.onclick = () => {
      galleryState.currentPage = parseInt(btn.dataset.page, 10);
      renderGallery();
      document.getElementById('gallery').scrollIntoView({ behavior: 'smooth' });
    };
  });

  // Prev / Next page buttons
  const prevPageBtn = document.getElementById('gPrevPage');
  const nextPageBtn = document.getElementById('gNextPage');
  if (prevPageBtn) {
    prevPageBtn.onclick = () => {
      if (galleryState.currentPage > 1) {
        galleryState.currentPage--;
        renderGallery();
        document.getElementById('gallery').scrollIntoView({ behavior: 'smooth' });
      }
    };
  }
  if (nextPageBtn) {
    nextPageBtn.onclick = () => {
      if (galleryState.currentPage < totalPages) {
        galleryState.currentPage++;
        renderGallery();
        document.getElementById('gallery').scrollIntoView({ behavior: 'smooth' });
      }
    };
  }

  // Photo Cards / Buttons -> Open Lightbox
  document.querySelectorAll('[data-global-photo-idx]').forEach(el => {
    el.onclick = () => {
      const idx = parseInt(el.dataset.globalPhotoIdx, 10);
      openLightbox(allPhotos, idx);
    };
  });

  // Lightbox Close
  const closeBtn = document.getElementById('gLightboxClose');
  const backdrop = document.getElementById('gLightboxBackdrop');
  if (closeBtn) closeBtn.onclick = closeLightbox;
  if (backdrop) backdrop.onclick = closeLightbox;

  // Lightbox Nav
  const prevBtn = document.getElementById('gLhPrev');
  const nextBtn = document.getElementById('gLhNext');
  if (prevBtn) prevBtn.onclick = () => navigateLightbox(-1);
  if (nextBtn) nextBtn.onclick = () => navigateLightbox(1);

  if (typeof window.initCylinderGalleryCarousel === 'function') {
    window.initCylinderGalleryCarousel();
  }
}

function openLightbox(photos, startIndex = 0) {
  if (!photos || photos.length === 0) return;
  galleryState.lightbox.isOpen = true;
  galleryState.lightbox.albumPhotos = photos;
  galleryState.lightbox.currentIndex = startIndex;

  const modal = document.getElementById('gLightboxModal');
  if (modal) {
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  updateLightboxContent();
}

function closeLightbox() {
  galleryState.lightbox.isOpen = false;
  const modal = document.getElementById('gLightboxModal');
  if (modal) {
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
}

function navigateLightbox(direction) {
  const { albumPhotos, currentIndex } = galleryState.lightbox;
  if (!albumPhotos || !albumPhotos.length) return;
  let newIdx = currentIndex + direction;
  if (newIdx < 0) newIdx = albumPhotos.length - 1;
  if (newIdx >= albumPhotos.length) newIdx = 0;
  galleryState.lightbox.currentIndex = newIdx;
  updateLightboxContent();
}

function updateLightboxContent() {
  const { albumPhotos, currentIndex } = galleryState.lightbox;
  const photo = albumPhotos[currentIndex];
  if (!photo) return;

  const imgEl = document.getElementById('gLhImage');
  const captionEl = document.getElementById('gLhCaption');
  const albumTitleEl = document.getElementById('gLhAlbumTitle');
  const counterEl = document.getElementById('gLhCounter');
  const qualityBadgeEl = document.getElementById('gLhQualityBadge');
  const stripEl = document.getElementById('gLhStrip');

  const fullUrl = getOptimizedCloudinaryUrl(photo.src, photo.uploadedAt, 'full');
  if (imgEl) imgEl.src = fullUrl;
  if (captionEl) captionEl.textContent = photo.caption || '';
  if (albumTitleEl) albumTitleEl.textContent = photo.albumTitle || 'Event Showcase';
  if (counterEl) counterEl.textContent = `${currentIndex + 1} / ${albumPhotos.length}`;

  const ageDays = photo.uploadedAt ? (Date.now() - new Date(photo.uploadedAt).getTime()) / (1000 * 60 * 60 * 24) : 999;
  const isRecent = ageDays <= 7;
  if (qualityBadgeEl) {
    qualityBadgeEl.innerHTML = isRecent
      ? `<span class="g-lh-badge hq">✨ Master High Quality (&lt;7 days)</span>`
      : `<span class="g-lh-badge opt">⚡ Cloudinary Auto-Optimized (&gt;7 days)</span>`;
  }

  if (stripEl) {
    stripEl.innerHTML = albumPhotos.map((p, i) => `
      <img src="${getOptimizedCloudinaryUrl(p.src, p.uploadedAt, 'thumb')}" class="g-lh-strip-thumb${i === currentIndex ? ' active' : ''}" data-idx="${i}" alt=""/>
    `).join('');

    stripEl.querySelectorAll('.g-lh-strip-thumb').forEach(t => {
      t.onclick = () => {
        galleryState.lightbox.currentIndex = parseInt(t.dataset.idx, 10);
        updateLightboxContent();
      };
    });
  }
}

document.addEventListener('keydown', (e) => {
  if (!galleryState.lightbox || !galleryState.lightbox.isOpen) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') navigateLightbox(-1);
  if (e.key === 'ArrowRight') navigateLightbox(1);
});

/* ── Boot ─────────────────────────────────────────── */
function renderAll() {
  document.title = CONFIG.site.tabTitle;
  renderNavbar();
  renderHero();
  renderAbout();
  if (typeof renderRsfi === 'function') renderRsfi();
  renderOfficials();
  renderNews();
  renderHighlights();
  renderGallery();
  if (typeof renderDownloads === 'function') renderDownloads();
  if (typeof renderLatestVideo === 'function') renderLatestVideo();
  renderCertificate();
  renderConnect();
  renderFooter();

  if (typeof window.observeFadeElements === 'function') {
    window.observeFadeElements();
  }
  document.dispatchEvent(new Event('rsam:rendered'));
}

async function loadLiveCloudinaryGalleries() {
  window.LIVE_GALLERY_CACHE = window.LIVE_GALLERY_CACHE || {};
  window.LIVE_CLOUDINARY_DISCOVERED_FOLDERS = null;

  const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const baseUrl = (window.ENV_CONFIG && window.ENV_CONFIG.backendUrl)
    || (isLocalHost ? 'http://localhost:3001' : 'https://rsam-whatsapp-bot.onrender.com');

  const galleryConfig = (window.LIVE_SITE_CONFIG && window.LIVE_SITE_CONFIG.gallery) || window.GALLERY_CONFIG || { folders: [] };
  const basePath = galleryConfig.cloudinaryBasePath || 'rsam_website/events';
  const configFolders = Array.isArray(galleryConfig.folders) ? galleryConfig.folders : [];

  const cacheFolderPhotos = (folderId, subfolder, photos) => {
    if (!Array.isArray(photos) || photos.length === 0) return;
    if (folderId) window.LIVE_GALLERY_CACHE[folderId] = photos;
    if (subfolder) window.LIVE_GALLERY_CACHE[subfolder] = photos;
    if (folderId) {
      window.LIVE_GALLERY_CACHE[`${basePath}/${folderId}`] = photos;
      window.LIVE_GALLERY_CACHE[`rsam_website/events/${folderId}`] = photos;
      window.LIVE_GALLERY_CACHE[`rsam_website/gallery/${folderId}`] = photos;
    }
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(`${baseUrl}/api/cloudinary-gallery-folders?baseFolder=${encodeURIComponent(basePath)}`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data && data.success && Array.isArray(data.folders) && data.folders.length > 0) {
        for (const f of data.folders) {
          const matchedConfig = configFolders.find(c =>
            c.cloudinarySubfolder === f.cloudinarySubfolder ||
            c.folderId === f.folderId ||
            c.folderId === f.name
          ) || {};
          if (matchedConfig.title) f.title = matchedConfig.title;
          if (matchedConfig.category) f.category = matchedConfig.category;
          if (matchedConfig.date) f.date = matchedConfig.date;
          if (matchedConfig.location) f.location = matchedConfig.location;
          if (matchedConfig.description) f.description = matchedConfig.description;
          if (matchedConfig.displayOrder) f.displayOrder = matchedConfig.displayOrder;

          if (Array.isArray(f.photos) && f.photos.length > 0) {
            cacheFolderPhotos(f.folderId || matchedConfig.folderId, f.cloudinarySubfolder || matchedConfig.cloudinarySubfolder, f.photos);
            if (matchedConfig.folderId && matchedConfig.folderId !== f.folderId) {
              cacheFolderPhotos(matchedConfig.folderId, matchedConfig.cloudinarySubfolder, f.photos);
            }
          }
        }
        data.folders.sort((a, b) => (a.displayOrder || 99) - (b.displayOrder || 99));
        window.LIVE_CLOUDINARY_DISCOVERED_FOLDERS = data.folders;
      }
    }
  } catch (e) {
    // API server offline or sleeping — fall through to per-folder lookup
  }

  // Per-folder fallback for any configured enabled folder that still has no cached photos
  const enabledFolders = configFolders.filter(f => f.enabled !== false && (f.folderId || f.cloudinarySubfolder));
  const missingFolders = enabledFolders.filter(f => {
    const id = f.folderId || '';
    const sub = f.cloudinarySubfolder || '';
    const hasCache = (id && window.LIVE_GALLERY_CACHE[id] && window.LIVE_GALLERY_CACHE[id].length > 0)
      || (sub && window.LIVE_GALLERY_CACHE[sub] && window.LIVE_GALLERY_CACHE[sub].length > 0);
    return !hasCache;
  });

  if (missingFolders.length > 0) {
    const fetchPromises = missingFolders.map(async (folder) => {
      const target = folder.cloudinarySubfolder || folder.folderId;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        const url = `${baseUrl}/api/cloudinary-gallery?subfolder=${encodeURIComponent(target)}&basePath=${encodeURIComponent(basePath)}`;
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && Array.isArray(data.photos) && data.photos.length > 0) {
            cacheFolderPhotos(folder.folderId, folder.cloudinarySubfolder, data.photos);
            if (data.subfolder) window.LIVE_GALLERY_CACHE[data.subfolder] = data.photos;
          }
        }
      } catch (e) {}
    });
    await Promise.all(fetchPromises);
  }
}

// Immediate initial render so page paints instantly with defaults/localStorage
function initialBoot() {
  renderAll();
  document.dispatchEvent(new Event('rsam:ready'));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialBoot);
} else {
  initialBoot();
}

// Background async data hydration & live gallery sync (non-blocking)
const baseUrl = (window.ENV_CONFIG && window.ENV_CONFIG.backendUrl) || 'http://localhost:3001';

function parseSiteConfigTimestampMs(cfg) {
  if (!cfg || !cfg.lastUpdated) return 0;
  const ms = new Date(cfg.lastUpdated).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

const cacheBust = `?v=${Date.now()}`;

Promise.all([
  fetch(`data/site-config.json${cacheBust}`, { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null),
  fetch(`${baseUrl}/api/site-config${cacheBust}`, { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null),
  fetch("data/news-items.json").then(r => r.ok ? r.json() : null).catch(() => null),
  fetch("data/upcoming-events.json").then(r => r.ok ? r.json() : null).catch(() => null),
  fetch("data/highlights.json").then(r => r.ok ? r.json() : null).catch(() => null),
  fetch("data/officials.json").then(r => r.ok ? r.json() : null).catch(() => null),
  fetch("data/affiliations.json").then(r => r.ok ? r.json() : null).catch(() => null),
  fetch("data/gallery.json").then(r => r.ok ? r.json() : null).catch(() => null),
  fetch(`data/gallery-config.json${cacheBust}`, { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null),
  fetch("data/cloudinary-media-map.json").then(r => r.ok ? r.json() : null).catch(() => null),
]).then(async ([localSiteConfig, liveSiteConfig, newsItems, upcomingEvents, highlights, officials, affiliations, galleryData, galleryConfig, cloudMap]) => {
  const apiConfig = (liveSiteConfig && liveSiteConfig.config) ? liveSiteConfig.config : null;
  let siteConfigData = null;
  if (localSiteConfig && apiConfig) {
    siteConfigData = parseSiteConfigTimestampMs(apiConfig) > parseSiteConfigTimestampMs(localSiteConfig)
      ? apiConfig
      : localSiteConfig;
  } else {
    siteConfigData = localSiteConfig || apiConfig;
  }

  if (siteConfigData) {
    const syncedNews = Array.isArray(siteConfigData.news)
      ? siteConfigData.news
      : (Array.isArray(siteConfigData.newsItems) ? siteConfigData.newsItems : null);
    if (syncedNews) {
      siteConfigData.news = syncedNews;
      siteConfigData.newsItems = syncedNews;
    }
    window.LIVE_SITE_CONFIG = siteConfigData;
    try {
      if (siteConfigData.events) localStorage.setItem("RSAM_ADMIN_EVENTS", JSON.stringify(siteConfigData.events));
      if (syncedNews) {
        window.NEWS = { items: syncedNews };
        localStorage.setItem("RSAM_ADMIN_NEWS", JSON.stringify(syncedNews));
      }
      if (siteConfigData.highlights) {
        window.HIGHLIGHTS = siteConfigData.highlights;
        localStorage.setItem("RSAM_ADMIN_HIGHLIGHTS", JSON.stringify(siteConfigData.highlights));
      }
      if (siteConfigData.officials) {
        window.OFFICIALS = siteConfigData.officials;
        localStorage.setItem("RSAM_ADMIN_OFFICIALS", JSON.stringify(siteConfigData.officials));
      }
      if (Array.isArray(siteConfigData.downloads)) {
        window.DOWNLOADS = siteConfigData.downloads;
        localStorage.setItem("RSAM_ADMIN_DOWNLOADS", JSON.stringify(siteConfigData.downloads));
      }
      if (siteConfigData.gallery) {
        window.GALLERY_CONFIG = siteConfigData.gallery;
        if (Array.isArray(siteConfigData.gallery.folders)) {
          localStorage.setItem("RSAM_ADMIN_GALLERY_FOLDERS", JSON.stringify(siteConfigData.gallery.folders));
        }
      }
      if (siteConfigData.fees) {
        localStorage.setItem("RSAM_ADMIN_FEE_CONFIG", JSON.stringify(siteConfigData.fees));
      }
      if (siteConfigData.skinsuits || siteConfigData.skinsuit) {
        const sObj = Array.isArray(siteConfigData.skinsuits) ? siteConfigData.skinsuits[0] : (siteConfigData.skinsuits || siteConfigData.skinsuit);
        if (sObj) {
          localStorage.setItem("RSAM_ADMIN_SKINSUIT", JSON.stringify(sObj));
        }
      }
    } catch (e) {}
  }
  if (newsItems && newsItems.items && (!window.NEWS || !window.NEWS.items)) {
    window.NEWS = {
      items: newsItems.items,
      upcomingEvents: (upcomingEvents && upcomingEvents.events) || []
    };
  }
  if (highlights && highlights.items && !window.HIGHLIGHTS) {
    window.HIGHLIGHTS = highlights.items;
  }
  if (officials && !window.OFFICIALS) {
    window.OFFICIALS = officials;
  }
  if (affiliations && affiliations.items && !window.AFFILIATIONS) {
    window.AFFILIATIONS = affiliations.items;
  }
  if (galleryData && galleryData.albums && !window.GALLERY_ALBUMS) {
    window.GALLERY_ALBUMS = galleryData.albums;
  }
  if (galleryConfig && !window.GALLERY_CONFIG) {
    window.GALLERY_CONFIG = galleryConfig;
  }
  if (cloudMap) {
    window.CLOUDINARY_MEDIA_MAP = cloudMap;
  }

  renderAll();

  // Load live Cloudinary galleries asynchronously in background without blocking page render
  loadLiveCloudinaryGalleries().then(() => {
    renderGallery();
  }).catch(e => {
    console.warn("Live gallery loading skipped:", e);
  });
}).catch(err => {
  console.error("Data fetch warning, rendering with default data:", err);
  renderAll();
});

