/* =========================================================
   Moon Phases — Landing Page Script (index.js)
   ---------------------------------------------------------
   - Footer year
   - Smooth scroll to anchors
   - Parallax for decorative layers
   - IntersectionObserver reveals
   - Mobile navbar auto-collapse
   - Keyboard activation for cards
   ========================================================= */

(() => {
  const doc = document;
  const win = window;
  const prefersReduced = win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

  /* -----------------------------
     1) Footer year
  ------------------------------*/
  const yearEl = doc.querySelector('[data-year]');
  if (yearEl) {
    const y = String(new Date().getFullYear());
    yearEl.setAttribute('data-year', y);
    // also put text for non-CSS support
    if (!('CSS' in win) || !CSS.supports('content', 'attr(data-year)')) {
      yearEl.textContent = y;
    }
  }

  /* -----------------------------
     2) Smooth scroll for same-page anchors
  ------------------------------*/
  const isSamePageLink = (a) => a.hash && (a.origin === location.origin) && (a.pathname === location.pathname);
  doc.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !isSamePageLink(a)) return;

    const target = doc.querySelector(a.hash);
    if (!target) return;

    e.preventDefault();
    target.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start'
    });
    // move focus for a11y
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  });

  /* -----------------------------
     3) Decorative parallax (stars/nebula)
     - subtle, GPU-friendly, rAF-throttled
     - disabled if prefers-reduced-motion
  ------------------------------*/
  const stars = doc.querySelector('.stars-layer');
  const nebula = doc.querySelector('.nebula-layer');
  if (stars || nebula) {
    let rafId = null;
    let mx = 0, my = 0; // mouse pos [-1, 1]
    let sy = 0;         // scrollY normalized

    const update = () => {
      rafId = null;
      // translate few pixels only
      const starX = mx * 6,  starY = my * 6 + sy * 2;
      const nebX  = mx * 10, nebY  = my * 10 + sy * 4;

      if (stars) stars.style.transform = `translate3d(${starX}px, ${starY}px, 0)`;
      if (nebula) nebula.style.transform = `translate3d(${nebX}px, ${nebY}px, 0)`;
    };

    const queue = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    if (!prefersReduced) {
      win.addEventListener('mousemove', (e) => {
        const { innerWidth: w, innerHeight: h } = win;
        mx = (e.clientX / w) * 2 - 1;
        my = (e.clientY / h) * 2 - 1;
        queue();
      }, { passive: true });

      win.addEventListener('scroll', () => {
        const max = Math.max(1, doc.documentElement.scrollHeight - win.innerHeight);
        sy = (win.scrollY / max) * 2 - 1;
        queue();
      }, { passive: true });
    }
  }

  /* -----------------------------
     4) Reveal tiles on scroll
  ------------------------------*/
  const tiles = [...doc.querySelectorAll('.phase-tile')];
  if ('IntersectionObserver' in win && tiles.length) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('in-view');
          obs.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.15 });

    tiles.forEach(t => {
      // start hidden via inline style (avoids FOUC)
      t.style.transform = 'translateY(12px)';
      t.style.opacity = '0';
      t.style.transition = 'transform .6s ease, opacity .6s ease, box-shadow .35s ease, border-color .35s ease';
      obs.observe(t);
    });

    // when class is added, reveal
    const revealCSS = (el) => {
      el.style.transform = 'translateY(0)';
      el.style.opacity = '1';
    };
    const mo = new MutationObserver((muts) => {
      muts.forEach(m => {
        if (m.type === 'attributes' && m.attributeName === 'class') {
          const el = m.target;
          if (el.classList.contains('in-view')) revealCSS(el);
        }
      });
    });
    tiles.forEach(t => mo.observe(t, { attributes: true }));
  }

  /* -----------------------------
     5) Mobile navbar auto-collapse
     (after clicking a nav link)
  ------------------------------*/
  const nav = doc.getElementById('primaryNav');
  if (nav) {
    nav.addEventListener('click', (e) => {
      const link = e.target.closest('a.nav-link, a.btn');
      if (!link) return;
      const bsCollapse = win.bootstrap?.Collapse;
      if (bsCollapse && nav.classList.contains('show')) {
        const instance = bsCollapse.getOrCreateInstance(nav, { toggle: false });
        instance.hide();
      }
    });
  }

  /* -----------------------------
     6) Card keyboard activation
     (Enter / Space triggers click)
  ------------------------------*/
  const cardLinks = [...doc.querySelectorAll('.phase-tile[href]')];
  cardLinks.forEach(card => {
    card.setAttribute('tabindex', '0');
    card.addEventListener('keydown', (e) => {
      const isEnter = e.key === 'Enter';
      const isSpace = e.key === ' ';
      if (isEnter || isSpace) {
        e.preventDefault();
        card.click();
      }
    });
  });

  /* -----------------------------
     7) Lazy enhancement: add decoding async for images
  ------------------------------*/
  const imgs = doc.querySelectorAll('img');
  imgs.forEach(img => {
    if (!img.hasAttribute('decoding')) img.setAttribute('decoding', 'async');
  });

  /* ---------------------------------------------------------
   Auto-hide fixed navbar after 3s idle; show on activity
--------------------------------------------------------- */
(() => {
  const nav = document.querySelector('nav.navbar.fixed-top') || document.querySelector('nav.navbar');
  if (!nav) return;

  let idleTimer = null;
  const IDLE_MS = 3000;

  const resetTimer = () => {
    nav.classList.remove('is-hidden');
    if (idleTimer) clearTimeout(idleTimer);

    // don't hide while the collapse menu is open (mobile)
    const collapse = document.getElementById('primaryNav') || document.getElementById('nav');
    const isOpen = collapse?.classList.contains('show');

    idleTimer = setTimeout(() => {
      if (!isOpen) nav.classList.add('is-hidden');
    }, IDLE_MS);
  };

  // Activity that should reveal the nav and reset timer
  ['mousemove','mousedown','keydown','scroll','touchstart','pointermove'].forEach(evt =>
    window.addEventListener(evt, resetTimer, { passive: true })
  );

  // Also reveal when the Bootstrap collapse opens
  document.addEventListener('shown.bs.collapse', resetTimer);
  document.addEventListener('hide.bs.collapse', resetTimer);

  // kick it off
  resetTimer();
})();


})();
