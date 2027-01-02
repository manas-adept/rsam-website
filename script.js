/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   RSAM – script.js  (animations & interactions)
   Runs after render.js has built all HTML.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

function initInteractions() {

  /* ── Navbar scroll & mobile drawer (Document Event Delegation) ── */
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let skateParallaxRaf = null;
  let skateMouseX = 0;
  let skateMouseY = 0;

  const isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  let lastNavUpdateTs = 0;

  function applyHeroSkateParallax() {
    skateParallaxRaf = null;
    const y = window.scrollY || 0;
    const navbar = document.getElementById('navbar');
    const scrollHint = document.querySelector('.hero-scroll-hint');
    if (navbar) navbar.classList.toggle('scrolled', y > 50);
    if (scrollHint) scrollHint.classList.toggle('hidden', y > 80);

    // Throttle active nav/jump-pill layout reads to avoid scroll jank
    const now = performance.now();
    if (now - lastNavUpdateTs > 120) {
      lastNavUpdateTs = now;
      updateActiveNavLink();
    }

    if (!prefersReducedMotion && !isCoarsePointer) {
      const stage = document.getElementById('heroSkateStage');
      const heroEl = document.getElementById('home');
      const isPaused = (stage && stage.classList.contains('is-paused')) || (heroEl && heroEl.classList.contains('is-offscreen'));
      if (heroEl && !isPaused && y < heroEl.offsetHeight * 1.1) {
        const progress = Math.min(1, Math.max(0, y / Math.max(1, heroEl.offsetHeight)));
        const cinemaEl = document.getElementById('heroCinemaMedia');
        if (cinemaEl) {
          const tx = skateMouseX * -10;
          const ty = progress * 26 + skateMouseY * -6;
          const sc = 1.03 + progress * 0.04;
          cinemaEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
        }
      }
    }
  }

  window.addEventListener('scroll', () => {
    if (skateParallaxRaf === null) skateParallaxRaf = requestAnimationFrame(applyHeroSkateParallax);
  }, { passive: true });

  if (!prefersReducedMotion && !isCoarsePointer) {
    document.addEventListener('mousemove', (e) => {
      if (window.scrollY > window.innerHeight) return;
      const stage = document.getElementById('heroSkateStage');
      if (stage && stage.classList.contains('is-paused')) return;
      skateMouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      skateMouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      if (skateParallaxRaf === null) skateParallaxRaf = requestAnimationFrame(applyHeroSkateParallax);
    }, { passive: true });
  }

  // Pause off-screen heavy CSS animations & hero video for silky 60fps scrolling
  const heroBgVideo = document.getElementById('heroBgVideo');
  if (heroBgVideo && prefersReducedMotion) {
    heroBgVideo.pause();
    heroBgVideo.dataset.userPaused = '1';
    const pBtn = document.getElementById('heroSkatePauseBtn');
    if (pBtn) {
      pBtn.setAttribute('title', 'Play video');
      pBtn.setAttribute('aria-label', 'Play background video');
      pBtn.innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i>';
    }
  } else if (heroBgVideo) {
    heroBgVideo.muted = true;
    heroBgVideo.play().catch(() => {});
  }

  if ('IntersectionObserver' in window) {
    const perfObs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
        if (entry.target.id === 'home') {
          const vid = document.getElementById('heroBgVideo');
          if (vid && vid.dataset.userPaused !== '1') {
            if (entry.isIntersecting) vid.play().catch(() => {});
            else vid.pause();
          }
        }
      });
    }, { rootMargin: '80px 0px' });
    ['home', 'officials'].forEach(id => {
      const el = document.getElementById(id);
      if (el) perfObs.observe(el);
    });
  }

  // About RSAM / About RSFI Tab Switcher (event delegation survives re-renders)
  function switchAboutTab(tabName) {
    const target = tabName === 'rsfi' ? 'rsfi' : 'rsam';
    document.querySelectorAll('[data-about-tab]').forEach(btn => {
      const active = btn.dataset.aboutTab === target;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    const rsamPanel = document.getElementById('panel-rsam');
    const rsfiPanel = document.getElementById('panel-rsfi');
    if (rsamPanel) { rsamPanel.hidden = target !== 'rsam'; rsamPanel.classList.toggle('active', target === 'rsam'); }
    if (rsfiPanel) { rsfiPanel.hidden = target !== 'rsfi'; rsfiPanel.classList.toggle('active', target === 'rsfi'); }
  }
  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-about-tab]');
    if (tabBtn) {
      switchAboutTab(tabBtn.dataset.aboutTab);
      return;
    }
    const rsfiLink = e.target.closest('a[href="#rsfi"]');
    if (rsfiLink) switchAboutTab('rsfi');
  });
  if (location.hash === '#rsfi') switchAboutTab('rsfi');

  // Protected Official Recognition & Uniform dialog (delegation survives re-renders)
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-recog-src]');
    if (!trigger) return;
    const dlg = document.getElementById('recogDocDialog');
    if (!dlg) return;
    const imgEl = document.getElementById('recogDialogImg');
    const titleEl = document.getElementById('recogDialogTitle');
    const subEl = document.getElementById('recogDialogSub');
    if (imgEl) {
      imgEl.src = trigger.dataset.recogSrc || '';
      imgEl.alt = trigger.dataset.recogTitle || 'Official Document';
    }
    if (titleEl) titleEl.textContent = trigger.dataset.recogTitle || 'Official Document';
    if (subEl) subEl.textContent = trigger.dataset.recogSub || '';

    if (!dlg.dataset.bound) {
      dlg.dataset.bound = '1';
      const closeBtn = dlg.querySelector('#recogDialogClose');
      if (closeBtn) closeBtn.addEventListener('click', () => dlg.close());
      // Fallback light-dismiss for browsers without <dialog closedby> (e.g. Safari)
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        dlg.addEventListener('click', (ev) => {
          if (ev.target !== dlg) return;
          const rect = dlg.getBoundingClientRect();
          const inside = (
            rect.top <= ev.clientY && ev.clientY <= rect.top + rect.height &&
            rect.left <= ev.clientX && ev.clientX <= rect.left + rect.width
          );
          if (!inside) dlg.close();
        });
      }
    }
    if (!dlg.open) dlg.showModal();
  });

  // Tiny top-corner Pause / Play toggle for hero background video / animations (event delegation survives re-renders)
  document.addEventListener('click', (e) => {
    const pauseBtn = e.target.closest('#heroSkatePauseBtn');
    if (!pauseBtn) return;
    const vid = document.getElementById('heroBgVideo');
    const stage = document.getElementById('heroSkateStage');
    const heroEl = document.getElementById('home');
    let isPaused;
    if (vid) {
      isPaused = !vid.paused;
      if (isPaused) {
        vid.pause();
        vid.dataset.userPaused = '1';
      } else {
        delete vid.dataset.userPaused;
        vid.play().catch(() => {});
      }
      if (stage) stage.classList.toggle('is-paused', isPaused);
    } else if (stage) {
      isPaused = stage.classList.toggle('is-paused');
    } else {
      return;
    }
    if (heroEl) heroEl.classList.toggle('is-paused', isPaused);
    pauseBtn.setAttribute('title', isPaused ? 'Play video' : 'Pause video');
    pauseBtn.setAttribute('aria-label', isPaused ? 'Play background video' : 'Pause background video');
    pauseBtn.innerHTML = isPaused
      ? '<i class="fa-solid fa-play" aria-hidden="true"></i>'
      : '<i class="fa-solid fa-pause" aria-hidden="true"></i>';
  });

  applyHeroSkateParallax();

  function ensureNavElementsPortaled() {
    const navLinks = document.getElementById('navLinks');
    const navBackdrop = document.getElementById('navBackdrop');
    if (navBackdrop && navBackdrop.parentElement !== document.body) {
      document.body.appendChild(navBackdrop);
    }
    if (navLinks && navLinks.parentElement !== document.body) {
      document.body.appendChild(navLinks);
    }
  }

  function openNavDrawer() {
    ensureNavElementsPortaled();
    const navLinks = document.getElementById('navLinks');
    const navBackdrop = document.getElementById('navBackdrop');
    if (navLinks) navLinks.classList.add('open');
    if (navBackdrop) {
      navBackdrop.classList.add('open');
      navBackdrop.style.display = 'block';
    }
    document.body.style.overflow = 'hidden';
  }

  function closeNavDrawer() {
    const navLinks = document.getElementById('navLinks');
    const navBackdrop = document.getElementById('navBackdrop');
    if (navLinks) navLinks.classList.remove('open');
    if (navBackdrop) {
      navBackdrop.classList.remove('open');
      navBackdrop.style.display = 'none';
    }
    document.body.style.overflow = '';
  }

  document.addEventListener('click', (e) => {
    // 1. Hamburger Toggle Button Click
    const toggleBtn = e.target.closest('#navToggle');
    if (toggleBtn) {
      e.stopPropagation();
      const navLinks = document.getElementById('navLinks');
      if (navLinks && navLinks.classList.contains('open')) {
        closeNavDrawer();
      } else {
        openNavDrawer();
      }
      return;
    }

    // 2. Mobile Close Button or Backdrop Click
    if (e.target.closest('#navMobileClose') || e.target.closest('#navBackdrop')) {
      closeNavDrawer();
      return;
    }

    // 3. Mobile Nav Link Click / Navigation
    const navLink = e.target.closest('#navLinks a');
    if (navLink) {
      closeNavDrawer();
      const href = navLink.getAttribute('href');
      if (href && href.startsWith('#')) {
        const targetSec = document.querySelector(href);
        if (targetSec) {
          e.preventDefault();
          targetSec.scrollIntoView({ behavior: 'smooth' });
        }
      }
    }
  });

  function updateActiveNavLink() {
    const scrollY = window.scrollY + 100;
    const navLinks = document.getElementById('navLinks');
    document.querySelectorAll('section[id]').forEach(sec => {
      const link = navLinks ? navLinks.querySelector(`a[href="#${sec.id}"]`) : null;
      if (link) link.classList.toggle('active', scrollY >= sec.offsetTop && scrollY < sec.offsetTop + sec.offsetHeight);
    });
  }


  /* ── Footer year ──────────────────────────────── */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ── Fade-in on scroll ────────────────────────── */
  const fadeObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); fadeObserver.unobserve(e.target); }
    });
  }, { threshold: 0.05, rootMargin: '0px 0px 100px 0px' });

  window.observeFadeElements = function() {
    document.querySelectorAll('.fade-in').forEach(el => {
      if (el.classList.contains('visible')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < (window.innerHeight || document.documentElement.clientHeight) + 150) {
        el.classList.add('visible');
      } else {
        fadeObserver.observe(el);
      }
    });
  };

  window.observeFadeElements();
  document.addEventListener('rsam:rendered', window.observeFadeElements);

  /* ── Connect floating panel ──────────────────── */
  function openConnect() {
    const panel      = document.getElementById('connectPanel');
    const backdrop   = document.getElementById('connectBackdrop');
    const tab        = document.getElementById('connectTab');
    const floatGroup = document.querySelector('.left-floating-container');
    if (!panel) return;
    panel.classList.add('open');
    if (backdrop) backdrop.classList.add('open');
    if (tab) {
      tab.classList.add('open');
      tab.setAttribute('aria-expanded', 'true');
    }
    if (floatGroup) floatGroup.classList.add('is-hidden');
    panel.setAttribute('aria-hidden', 'false');
  }

  function closeConnect() {
    const panel      = document.getElementById('connectPanel');
    const backdrop   = document.getElementById('connectBackdrop');
    const tab        = document.getElementById('connectTab');
    const floatGroup = document.querySelector('.left-floating-container');
    if (!panel) return;
    panel.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    if (tab) {
      tab.classList.remove('open');
      tab.setAttribute('aria-expanded', 'false');
    }
    if (floatGroup) floatGroup.classList.remove('is-hidden');
    panel.setAttribute('aria-hidden', 'true');
  }

  window.openConnect = openConnect;
  window.closeConnect = closeConnect;

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href="#connect"], a[href="#contact"], .nav-contact-link');
    if (link) {
      e.preventDefault();
      openConnect();
    }
  });

  document.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Esc') closeConnect(); });

  // Handle Quick WhatsApp Inquiry Form
  const sendWaBtn = document.getElementById('contactSendWaBtn');
  if (sendWaBtn) {
    sendWaBtn.addEventListener('click', () => {
      const nameInput  = document.getElementById('contactInquiryName');
      const phoneInput = document.getElementById('contactInquiryPhone');
      const msgInput   = document.getElementById('contactInquiryMsg');

      const name  = nameInput  ? nameInput.value.trim()  : '';
      const phone = phoneInput ? phoneInput.value.trim() : '';
      const msg   = msgInput   ? msgInput.value.trim()   : '';

      if (!name || !phone || !msg) {
        alert('Please fill in your Name, Phone Number, and Message before sending.');
        return;
      }

      const text = `*New Inquiry via RSAM Website*\n\n👤 *Name:* ${name}\n📞 *WhatsApp:* ${phone}\n\n💬 *Message:*\n${msg}`;
      const waUrl = `https://wa.me/918057781350?text=${encodeURIComponent(text)}`;
      window.open(waUrl, '_blank');
    });
  }

  /* ── Highlight image carousels ───────────────── */
  function initHlCarousel(el) {
    if (!el || el.dataset.hlInit === 'true') return;
    el.dataset.hlInit = 'true';
    const track  = el.querySelector('.hl-track');
    const slides = el.querySelectorAll('.hl-slide');
    const dots   = el.querySelectorAll('.hl-dot');
    const prev   = el.querySelector('.hl-arrow--prev');
    const next   = el.querySelector('.hl-arrow--next');
    const counter = el.querySelector('.hl-counter');
    if (!track || !slides.length) return;
    let cur = 0;

    function goTo(idx) {
      cur = (idx + slides.length) % slides.length;
      el.dataset.currentSlide = cur;
      track.style.transform = `translateX(-${cur * 100}%)`;
      dots.forEach((d, i) => d.classList.toggle('active', i === cur));
      if (counter) counter.textContent = `${cur + 1} / ${slides.length}`;
    }

    if (prev) prev.addEventListener('click', e => { e.stopPropagation(); goTo(cur - 1); });
    if (next) next.addEventListener('click', e => { e.stopPropagation(); goTo(cur + 1); });
    dots.forEach(d => d.addEventListener('click', e => { e.stopPropagation(); goTo(+d.dataset.idx); }));

    let tx = 0;
    el.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend',   e => {
      const diff = tx - e.changedTouches[0].clientX;
      if (Math.abs(diff) > 40) goTo(diff > 0 ? cur + 1 : cur - 1);
    });
  }

  window.initHlCarousel = initHlCarousel;
  document.querySelectorAll('.hl-carousel').forEach(initHlCarousel);

  /* ── Archive toggles (event delegation so it keeps working after async re-renders) ── */
  document.addEventListener('click', e => {
    const btn = e.target.closest('.archive-toggle');
    if (!btn) return;
    const panel = document.getElementById(btn.dataset.target);
    if (!panel) return;
    const open = panel.classList.toggle('open');
    btn.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    const labelEl = btn.querySelector('.archive-label');
    if (labelEl) labelEl.textContent = open ? 'Hide Archive' : 'Show Archive';
    const chevron = btn.querySelector('.archive-chevron');
    if (chevron) chevron.style.transform = open ? 'rotate(180deg)' : '';
    /* fade-in newly revealed cards + init any highlight carousels inside */
    if (open) {
      panel.querySelectorAll('.fade-in').forEach(el => el.classList.add('visible'));
      panel.querySelectorAll('.hl-carousel').forEach(initHlCarousel);
    }
  });

  /* ── Animated counters ────────────────────────── */
  const countObserver = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { animateCounter(e.target); countObserver.unobserve(e.target); }
    });
  }, { threshold: 0.3 });
  document.querySelectorAll('.stat-num').forEach(el => countObserver.observe(el));

  function animateCounter(el) {
    if (el.dataset.animated === 'true') return;
    el.dataset.animated = 'true';
    const target = parseInt(el.dataset.target, 10);
    if (isNaN(target)) return;
    const increment = target / (1400 / 16);
    let current = 0;
    const timer = setInterval(() => {
      current = Math.min(current + increment, target);
      el.textContent = Math.floor(current);
      if (current >= target) {
        el.textContent = target;
        clearInterval(timer);
      }
    }, 16);
  }


  /* ── Smooth scroll ────────────────────────────── */
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', e => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  });

  /* ── Events carousel ─────────────────────────── */
  const carousel = document.getElementById('eventsCarousel');
  if (carousel) {
    const track  = carousel.querySelector('.events-track');
    const slides = carousel.querySelectorAll('.events-slide');
    const dots   = carousel.querySelectorAll('.events-dot');
    const prev   = carousel.querySelector('.events-arrow--prev');
    const next   = carousel.querySelector('.events-arrow--next');
    let current  = 0;

    function goTo(idx) {
      current = (idx + slides.length) % slides.length;
      track.style.transform = `translateX(-${current * 100}%)`;
      dots.forEach((d, i) => d.classList.toggle('active', i === current));
    }

    if (prev) prev.addEventListener('click', () => goTo(current - 1));
    if (next) next.addEventListener('click', () => goTo(current + 1));
    dots.forEach(d => d.addEventListener('click', () => goTo(+d.dataset.idx)));

    /* touch / swipe */
    let touchStartX = 0;
    carousel.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
    carousel.addEventListener('touchend', e => {
      const diff = touchStartX - e.changedTouches[0].clientX;
      if (Math.abs(diff) > 40) goTo(diff > 0 ? current + 1 : current - 1);
    });

    /* auto-advance every 5 s */
    if (slides.length > 1) setInterval(() => goTo(current + 1), 5000);
  }


}

/* ── Hero carousel ────────────────────────────────── */
function initHeroCarousel() {
  const track = document.getElementById("heroCarouselTrack");
  if (!track) return;
  const slides = track.querySelectorAll(".hero-carousel-slide");
  const dots   = document.querySelectorAll(".hc-dot");
  if (slides.length <= 1) return;

  let current = 0;

  function goTo(n) {
    slides[current].classList.remove("active");
    dots[current].classList.remove("active");
    current = (n + slides.length) % slides.length;
    slides[current].classList.add("active");
    dots[current].classList.add("active");
  }

  dots.forEach(d => d.addEventListener("click", () => goTo(+d.dataset.i)));
  setInterval(() => goTo(current + 1), 4000);
}

/* ── Mouse Cursor Trail Effect Disabled ── */
function initSkateTrail() {
  // Mouse cursor animation disabled as requested
}

/* ── 3D Cylinder Gallery Carousel (Vengeance UI Cylinder Carousel) ──── */
function initCylinderGalleryCarousel() {
  const container = document.getElementById('gCylinderShowcase');
  if (!container) return;
  const viewport = document.getElementById('gCylinderViewport');
  const cards = Array.from(container.querySelectorAll('.g-cylinder-card'));
  if (!cards.length) return;

  let curIdx = 0;
  const total = cards.length;
  let isDragging = false;
  let startX = 0;
  let currentDragOffset = 0;

  function render3DCylinder(dragOffsetPx = 0) {
    const radius = Math.min(window.innerWidth * 0.35, 440);
    const dragAngleOffset = (dragOffsetPx / (window.innerWidth * 0.4)) * 360;

    cards.forEach((card, idx) => {
      let offset = idx - curIdx;
      // Wrap around math for smooth cylinder loop
      if (offset > total / 2) offset -= total;
      if (offset < -total / 2) offset += total;

      const absOffset = Math.abs(offset);

      if (absOffset > 4 && dragOffsetPx === 0) {
        card.style.opacity = '0';
        card.style.pointerEvents = 'none';
        card.style.transform = `translate3d(0, 0, -600px) scale(0)`;
        card.classList.remove('center');
        return;
      }

      const angle = offset * 25 + dragAngleOffset;
      const rad = (angle * Math.PI) / 180;
      const translateX = Math.sin(rad) * radius;
      const translateZ = Math.cos(rad) * radius - radius;
      const rotateY = -angle;

      const normOffset = Math.abs(angle / 25);
      const isCenter = Math.abs(angle) < 12;

      card.style.opacity = isCenter ? '1' : Math.max(0.2, 1 - normOffset * 0.25);
      card.style.pointerEvents = 'auto';
      card.style.transform = `translate3d(${translateX.toFixed(2)}px, 0, ${translateZ.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${isCenter ? 1.08 : 0.84})`;
      card.style.zIndex = `${Math.round(100 - normOffset * 10)}`;

      if (isCenter) {
        card.classList.add('center');
      } else {
        card.classList.remove('center');
      }
    });

    const counter = document.getElementById('gCylCounter');
    if (counter) counter.textContent = `${curIdx + 1} / ${total}`;
  }

  render3DCylinder();

  const prevBtn = document.getElementById('gCylPrev');
  const nextBtn = document.getElementById('gCylNext');

  if (prevBtn) prevBtn.onclick = (e) => { e.stopPropagation(); curIdx = (curIdx - 1 + total) % total; render3DCylinder(); };
  if (nextBtn) nextBtn.onclick = (e) => { e.stopPropagation(); curIdx = (curIdx + 1) % total; render3DCylinder(); };

  // Card click interaction
  cards.forEach((card, i) => {
    card.onclick = (e) => {
      if (Math.abs(currentDragOffset) > 10) return; // Ignore clicks if dragging
      if (i === curIdx) {
        const globalBtn = document.querySelector(`[data-global-photo-idx="${i}"]`);
        if (globalBtn) globalBtn.click();
      } else {
        curIdx = i;
        render3DCylinder();
      }
    };
  });

  // Touch / Drag Controls (Vengeance UI Interactive Fluid 3D Spin)
  const targetEl = viewport || container;
  if (targetEl) {
    const handleStart = (x) => {
      isDragging = true;
      startX = x;
      currentDragOffset = 0;
      targetEl.style.cursor = 'grabbing';
    };

    const handleMove = (x) => {
      if (!isDragging) return;
      currentDragOffset = x - startX;
      render3DCylinder(currentDragOffset);
    };

    const handleEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      targetEl.style.cursor = 'grab';

      const threshold = 45;
      if (currentDragOffset < -threshold) {
        curIdx = (curIdx + 1) % total;
      } else if (currentDragOffset > threshold) {
        curIdx = (curIdx - 1 + total) % total;
      }
      currentDragOffset = 0;
      render3DCylinder(0);
    };

    targetEl.style.cursor = 'grab';

    targetEl.addEventListener('mousedown', (e) => handleStart(e.clientX));
    window.addEventListener('mousemove', (e) => handleMove(e.clientX));
    window.addEventListener('mouseup', handleEnd);

    targetEl.addEventListener('touchstart', (e) => handleStart(e.touches[0].clientX), { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (isDragging && e.touches[0]) handleMove(e.touches[0].clientX);
    }, { passive: true });
    window.addEventListener('touchend', handleEnd);

    // Mouse Wheel 3D Cylinder Rotation
    targetEl.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) > 15 || Math.abs(e.deltaY) > 15) {
        const delta = e.deltaX || e.deltaY;
        if (delta > 0) curIdx = (curIdx + 1) % total;
        else curIdx = (curIdx - 1 + total) % total;
        render3DCylinder();
      }
    }, { passive: true });
  }

  // Keyboard Navigation Support
  window.addEventListener('keydown', (e) => {
    if (!document.getElementById('gCylinderShowcase')) return;
    if (e.key === 'ArrowRight') {
      curIdx = (curIdx + 1) % total;
      render3DCylinder();
    } else if (e.key === 'ArrowLeft') {
      curIdx = (curIdx - 1 + total) % total;
      render3DCylinder();
    }
  });
}

window.initCylinderGalleryCarousel = initCylinderGalleryCarousel;

/* ── Spotlight Navbar Interaction ─────────────────── */
function initSpotlightNavbar() {
  const nav = document.getElementById('navbar');
  if (!nav) return;
  const updateSpotlight = (e) => {
    const rect = nav.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    nav.style.setProperty('--spotlight-x', `${x}px`);
    nav.style.setProperty('--spotlight-y', `${y}px`);
  };
  nav.addEventListener('mousemove', updateSpotlight);
  window.addEventListener('mousemove', (e) => {
    if (e.clientY < 120) updateSpotlight(e);
  });
}

/* ── Image Lightbox Modal Interaction ─────────────── */
window.openImageLightbox = function(src, title) {
  const modal = document.getElementById("imgLightboxModal");
  const imgTag = document.getElementById("imgLightboxTag");
  const titleTag = document.getElementById("imgLightboxTitle");
  if (!modal || !imgTag) return;
  imgTag.src = src || 'https://res.cloudinary.com/igjmhsju/image/upload/v1788797466/rsam_website/branding/rsam-logo.png';
  if (titleTag) titleTag.textContent = title || '';
  modal.hidden = false;
};

function initImageLightbox() {
  const imgLightboxModal = document.getElementById("imgLightboxModal");
  const imgLightboxClose = document.getElementById("imgLightboxClose");
  if (imgLightboxClose && imgLightboxModal) {
    imgLightboxClose.addEventListener("click", () => { imgLightboxModal.hidden = true; });
    imgLightboxModal.addEventListener("click", (e) => {
      if (e.target === imgLightboxModal) imgLightboxModal.hidden = true;
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key === "Esc") {
      if (imgLightboxModal && !imgLightboxModal.hidden) imgLightboxModal.hidden = true;
    }
  });
}

/* ── Floating Back To Top Button ──────────────────── */
function initBackToTop() {
  const btn = document.getElementById('backToTopBtn');
  if (!btn) return;

  const updateVisibility = () => {
    btn.classList.toggle('visible', window.scrollY > 300);
  };

  window.addEventListener('scroll', updateVisibility);
  updateVisibility();

  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ── Global Document Event Delegation for Carousels, Gallery Folders & Modals ── */
document.addEventListener('click', (e) => {
  // 1. Photo Gallery Folder Click Handler
  const folderCard = e.target.closest('.g-folder-card');
  if (folderCard) {
    const fid = folderCard.dataset.folderId || folderCard.getAttribute('data-folder-id');
    if (fid !== null && fid !== undefined && fid !== '') {
      e.preventDefault();
      if (typeof window.openGalleryFolder === 'function') {
        window.openGalleryFolder(fid);
      } else {
        if (typeof galleryState !== 'undefined') {
          galleryState.currentFolderId = fid;
          galleryState.currentPage = 1;
        }
        if (typeof renderGallery === 'function') {
          renderGallery();
        }
        const gSec = document.getElementById('gallery');
        if (gSec) gSec.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
  }

  // 2. Events Carousel Arrow Click Handler (News & Circulars)
  const evArrow = e.target.closest('.events-arrow');
  if (evArrow) {
    e.preventDefault();
    e.stopPropagation();
    const carousel = evArrow.closest('#eventsCarousel, .events-carousel');
    if (carousel) {
      const isNext = evArrow.classList.contains('events-arrow--next');
      const track = carousel.querySelector('.events-track');
      const slides = carousel.querySelectorAll('.events-slide');
      const dots = carousel.querySelectorAll('.events-dot');
      if (track && slides.length > 0) {
        let cur = parseInt(carousel.dataset.currentSlide || '0', 10);
        cur = isNext ? (cur + 1) % slides.length : (cur - 1 + slides.length) % slides.length;
        carousel.dataset.currentSlide = cur;
        track.style.transform = `translateX(-${cur * 100}%)`;
        dots.forEach((d, i) => d.classList.toggle('active', i === cur));
      }
    }
    return;
  }

  // 3. Events Carousel Dot Click Handler
  const evDot = e.target.closest('.events-dot');
  if (evDot) {
    e.preventDefault();
    e.stopPropagation();
    const carousel = evDot.closest('#eventsCarousel, .events-carousel');
    if (carousel && evDot.dataset.idx !== undefined) {
      const idx = parseInt(evDot.dataset.idx, 10);
      const track = carousel.querySelector('.events-track');
      const slides = carousel.querySelectorAll('.events-slide');
      const dots = carousel.querySelectorAll('.events-dot');
      if (track && slides.length > 0) {
        carousel.dataset.currentSlide = idx;
        track.style.transform = `translateX(-${idx * 100}%)`;
        dots.forEach((d, i) => d.classList.toggle('active', i === idx));
      }
    }
    return;
  }

  // 4. Hall of Highlights Image Carousel Arrow Click Handler
  const hlArrow = e.target.closest('.hl-arrow');
  if (hlArrow) {
    e.preventDefault();
    e.stopPropagation();
    const carousel = hlArrow.closest('.hl-carousel');
    if (carousel) {
      const isNext = hlArrow.classList.contains('hl-arrow--next');
      const track = carousel.querySelector('.hl-track');
      const slides = carousel.querySelectorAll('.hl-slide');
      const dots = carousel.querySelectorAll('.hl-dot');
      const counter = carousel.querySelector('.hl-counter');
      if (track && slides.length > 0) {
        let cur = parseInt(carousel.dataset.currentSlide || '0', 10);
        cur = isNext ? (cur + 1) % slides.length : (cur - 1 + slides.length) % slides.length;
        carousel.dataset.currentSlide = cur;
        track.style.transform = `translateX(-${cur * 100}%)`;
        dots.forEach((d, i) => d.classList.toggle('active', i === cur));
        if (counter) counter.textContent = `${cur + 1} / ${slides.length}`;
      }
    }
    return;
  }

  // 5. Hall of Highlights Image Carousel Dot Click Handler
  const hlDot = e.target.closest('.hl-dot');
  if (hlDot) {
    e.preventDefault();
    e.stopPropagation();
    const carousel = hlDot.closest('.hl-carousel');
    if (carousel && hlDot.dataset.idx !== undefined) {
      const idx = parseInt(hlDot.dataset.idx, 10);
      const track = carousel.querySelector('.hl-track');
      const slides = carousel.querySelectorAll('.hl-slide');
      const dots = carousel.querySelectorAll('.hl-dot');
      const counter = carousel.querySelector('.hl-counter');
      if (track && slides.length > 0) {
        carousel.dataset.currentSlide = idx;
        track.style.transform = `translateX(-${idx * 100}%)`;
        dots.forEach((d, i) => d.classList.toggle('active', i === idx));
        if (counter) counter.textContent = `${idx + 1} / ${slides.length}`;
      }
    }
    return;
  }

  // 6. Hall of Highlights Card Click -> Open Detail Dialog (clicking card image directly opens big view)
  const hlCard = e.target.closest('.highlight-card[data-hl-idx]');
  if (hlCard && !e.target.closest('.hl-arrow') && !e.target.closest('.hl-dot')) {
    const hlIdx = parseInt(hlCard.dataset.hlIdx, 10);
    const clickedImgWrap = Boolean(e.target.closest('.hl-img-wrap'));
    const carousel = hlCard.querySelector('.hl-carousel');
    const slideIdx = carousel ? parseInt(carousel.dataset.currentSlide || '0', 10) : 0;
    if (Number.isFinite(hlIdx) && typeof window.openHighlightDialog === 'function') {
      e.preventDefault();
      window.openHighlightDialog(hlIdx, { startImgIdx: Number.isFinite(slideIdx) ? slideIdx : 0, expanded: clickedImgWrap });
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    const hlCard = e.target.closest && e.target.closest('.highlight-card[data-hl-idx]');
    if (hlCard && e.target === hlCard) {
      e.preventDefault();
      const hlIdx = parseInt(hlCard.dataset.hlIdx, 10);
      if (Number.isFinite(hlIdx) && typeof window.openHighlightDialog === 'function') {
        window.openHighlightDialog(hlIdx, { startImgIdx: 0, expanded: false });
      }
    }
  }
});

/* ── Highlight Detail Native <dialog> Controller ───── */
let hlDialogState = {
  item: null,
  imgIdx: 0,
  expanded: false,
  bound: false
};

let supportsDisplayTransitionCache;
function canTransitionDisplay() {
  if (supportsDisplayTransitionCache !== undefined) return supportsDisplayTransitionCache;
  if (!window.CSS || !window.CSS.supports || !window.CSS.supports('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransitionCache = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransitionCache;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS && window.CSS.supports && window.CSS.supports('overlay', 'auto') && canTransitionDisplay());
}

async function closeTopLayerDialog(dialog) {
  if (!dialog || !dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400))
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

function updateHlDialogExpandUI() {
  const dlg = document.getElementById('hlDetailDialog');
  const expandBtn = document.getElementById('hlDialogExpandBtn');
  const zoomHint = document.getElementById('hlDialogZoomHint');
  if (!dlg) return;

  dlg.classList.toggle('hl-dialog--expanded', hlDialogState.expanded);
  if (expandBtn) {
    expandBtn.setAttribute('aria-label', hlDialogState.expanded ? 'Back to card view' : 'Expand image');
    expandBtn.innerHTML = hlDialogState.expanded
      ? '<i class="fa-solid fa-down-left-and-up-right-to-center"></i><span>Card View</span>'
      : '<i class="fa-solid fa-up-right-and-down-left-from-center"></i><span>Expand Image</span>';
  }
  if (zoomHint) {
    zoomHint.innerHTML = hlDialogState.expanded
      ? '<i class="fa-solid fa-magnifying-glass-minus"></i> Click image to shrink'
      : '<i class="fa-solid fa-magnifying-glass-plus"></i> Click image to view big';
  }
}

function renderHlDialogMedia() {
  const item = hlDialogState.item;
  if (!item) return;
  const imgs = Array.isArray(item.images) ? item.images : [];
  const imgEl = document.getElementById('hlDialogImg');
  const placeholderEl = document.getElementById('hlDialogPlaceholder');
  const placeholderTrophy = document.getElementById('hlDialogPlaceholderTrophy');
  const prevBtn = document.getElementById('hlDialogPrev');
  const nextBtn = document.getElementById('hlDialogNext');
  const counterEl = document.getElementById('hlDialogCounter');
  const thumbsEl = document.getElementById('hlDialogThumbs');
  const expandBtn = document.getElementById('hlDialogExpandBtn');
  const zoomHint = document.getElementById('hlDialogZoomHint');

  if (imgs.length === 0) {
    if (imgEl) { imgEl.hidden = true; imgEl.removeAttribute('src'); }
    if (placeholderEl) placeholderEl.hidden = false;
    if (placeholderTrophy) placeholderTrophy.textContent = item.trophy || '🏆';
    if (prevBtn) prevBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    if (counterEl) counterEl.hidden = true;
    if (expandBtn) expandBtn.hidden = true;
    if (zoomHint) zoomHint.hidden = true;
    if (thumbsEl) thumbsEl.innerHTML = '';
    return;
  }

  hlDialogState.imgIdx = (hlDialogState.imgIdx + imgs.length) % imgs.length;
  const current = imgs[hlDialogState.imgIdx];

  if (placeholderEl) placeholderEl.hidden = true;
  if (imgEl) {
    imgEl.hidden = false;
    imgEl.src = current.src || '';
    imgEl.alt = `${item.event || item.caption || 'Highlight'} photo ${hlDialogState.imgIdx + 1}`;
  }
  const hasMultiple = imgs.length > 1;
  if (prevBtn) prevBtn.hidden = !hasMultiple;
  if (nextBtn) nextBtn.hidden = !hasMultiple;
  if (counterEl) {
    counterEl.hidden = !hasMultiple;
    counterEl.textContent = `${hlDialogState.imgIdx + 1} / ${imgs.length}`;
  }
  if (expandBtn) expandBtn.hidden = false;
  if (zoomHint) zoomHint.hidden = false;

  if (thumbsEl) {
    thumbsEl.innerHTML = hasMultiple
      ? imgs.map((img, i) => `
          <button type="button" class="hl-dialog-thumb${i === hlDialogState.imgIdx ? ' active' : ''}" data-thumb-idx="${i}" aria-label="Show image ${i + 1}">
            <img src="${img.src}" alt="" loading="lazy" />
          </button>
        `).join('')
      : '';
  }
}

function bindHighlightDialogOnce(dlg) {
  if (!dlg || dlg.dataset.hlBound === 'true') return;
  dlg.dataset.hlBound = 'true';

  const closeBtn = document.getElementById('hlDialogCloseBtn');
  const expandBtn = document.getElementById('hlDialogExpandBtn');
  const imgEl = document.getElementById('hlDialogImg');
  const prevBtn = document.getElementById('hlDialogPrev');
  const nextBtn = document.getElementById('hlDialogNext');
  const thumbsEl = document.getElementById('hlDialogThumbs');

  if (closeBtn) closeBtn.addEventListener('click', () => closeTopLayerDialog(dlg));
  if (expandBtn) expandBtn.addEventListener('click', () => {
    hlDialogState.expanded = !hlDialogState.expanded;
    updateHlDialogExpandUI();
  });
  if (imgEl) imgEl.addEventListener('click', () => {
    if (!hlDialogState.item || !hlDialogState.item.images || !hlDialogState.item.images.length) return;
    hlDialogState.expanded = !hlDialogState.expanded;
    updateHlDialogExpandUI();
  });
  if (prevBtn) prevBtn.addEventListener('click', () => {
    hlDialogState.imgIdx--;
    renderHlDialogMedia();
  });
  if (nextBtn) nextBtn.addEventListener('click', () => {
    hlDialogState.imgIdx++;
    renderHlDialogMedia();
  });
  if (thumbsEl) thumbsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.hl-dialog-thumb');
    if (!btn) return;
    const idx = parseInt(btn.dataset.thumbIdx, 10);
    if (Number.isFinite(idx)) {
      hlDialogState.imgIdx = idx;
      renderHlDialogMedia();
    }
  });

  // Animate native Esc / closedby dismiss
  dlg.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeTopLayerDialog(dlg);
  });

  dlg.addEventListener('close', () => {
    dlg.removeAttribute('data-closing');
    dlg.returnValue = '';
    hlDialogState.expanded = false;
    updateHlDialogExpandUI();
  });

  // Light-dismiss fallback for browsers without closedby (Safari)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (ev) => {
      const r = dlg.getBoundingClientRect();
      return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
    };
    dlg.addEventListener('pointerdown', (ev) => { pressedOutside = isOutside(ev); });
    dlg.addEventListener('pointerup', (ev) => { if (pressedOutside && isOutside(ev)) closeTopLayerDialog(dlg); });
  }

  // Left/Right arrow keyboard navigation inside the dialog
  dlg.addEventListener('keydown', (ev) => {
    if (!hlDialogState.item || !hlDialogState.item.images || hlDialogState.item.images.length <= 1) return;
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      hlDialogState.imgIdx--;
      renderHlDialogMedia();
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      hlDialogState.imgIdx++;
      renderHlDialogMedia();
    }
  });
}

window.openHighlightDialog = function(hlIdx, opts = {}) {
  const list = window.HIGHLIGHTS_RENDER_LIST || [];
  const item = list[hlIdx];
  const dlg = document.getElementById('hlDetailDialog');
  if (!item || !dlg) return;

  bindHighlightDialogOnce(dlg);

  hlDialogState.item = item;
  hlDialogState.imgIdx = opts.startImgIdx || 0;
  hlDialogState.expanded = Boolean(opts.expanded && item.images && item.images.length > 0);

  const trophyEl = document.getElementById('hlDialogTrophy');
  const eventEl = document.getElementById('hlDialogEvent');
  const dateEl = document.getElementById('hlDialogDate');
  const titleEl = document.getElementById('hlDialogTitle');
  const bodyEl = document.getElementById('hlDialogBody');

  if (trophyEl) trophyEl.textContent = item.trophy || '🏆';
  if (eventEl) eventEl.textContent = item.event || '';
  if (dateEl) {
    dateEl.textContent = item.date || '';
    dateEl.hidden = !item.date;
  }
  if (titleEl) titleEl.textContent = item.caption ? `"${item.caption}"` : (item.event || 'Highlight');
  if (bodyEl) {
    const paragraphs = String(item.body || '').replace(/\r\n/g, '\n').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
    bodyEl.innerHTML = paragraphs.length
      ? paragraphs.map(p => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>`).join('')
      : '';
  }

  renderHlDialogMedia();
  updateHlDialogExpandUI();

  if (!dlg.open) {
    dlg.removeAttribute('data-closing');
    dlg.showModal();
  }
};

/* Run after render.js has finished building the DOM (async fetch) */
document.addEventListener('rsam:ready', () => {
  initInteractions();
  initHeroCarousel();
  initSpotlightNavbar();
  initCylinderGalleryCarousel();
  initImageLightbox();
  initBackToTop();
  initSocialPopup();
  if (window.initHlCarousel) document.querySelectorAll('.hl-carousel').forEach(window.initHlCarousel);
});

document.addEventListener('rsam:rendered', () => {
  if (window.initHlCarousel) document.querySelectorAll('.hl-carousel').forEach(window.initHlCarousel);
  initBackToTop();
  initSocialPopup();
});

function initSocialPopup() {
  const modal = document.getElementById("socialPopupModal");
  if (!modal) return;
  const isDismissed = localStorage.getItem("RSAM_SOCIAL_POPUP_DISMISSED");
  if (isDismissed === "true") return;

  setTimeout(() => {
    modal.hidden = false;
  }, 2500);

  const closeBtn = document.getElementById("socialPopupClose");
  const dismissBtn = document.getElementById("socialPopupDismiss");

  const closeModal = () => {
    modal.hidden = true;
    localStorage.setItem("RSAM_SOCIAL_POPUP_DISMISSED", "true");
  };

  if (closeBtn) closeBtn.onclick = closeModal;
  if (dismissBtn) dismissBtn.onclick = closeModal;
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };
}
