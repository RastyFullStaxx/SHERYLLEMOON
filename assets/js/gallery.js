/* =========================================================
   Moon Phases — Gallery Script (assets/js/gallery.js)
   ---------------------------------------------------------
   - Loads /data/phases.json
   - Renders filterable cards
   - Deep-link via #phase-id
   - Modal with prev/next/share/download
   - Keyboard nav + a11y focus handling
   ========================================================= */

(() => {
  const doc = document;
  const win = window;

  // Footer year
  const yearEl = doc.querySelector('[data-year]');
  if (yearEl) {
    const y = String(new Date().getFullYear());
    yearEl.setAttribute('data-year', y);
    if (!('CSS' in win) || !CSS.supports('content', 'attr(data-year)')) yearEl.textContent = y;
  }

  // Elements
  const grid = doc.getElementById('galleryGrid');
  const emptyState = doc.getElementById('emptyState');
  const filterBtns = [...doc.querySelectorAll('.btn-filter')];

  // Modal elements
  const modalEl = doc.getElementById('phaseModal');
  const modalTitle = doc.getElementById('phaseModalLabel');
  const modalImg = doc.getElementById('phaseModalImg');
  const modalCaption = doc.getElementById('phaseModalCaption');
  const modalMeta = doc.getElementById('phaseModalMeta');
  const modalDesc = doc.getElementById('phaseModalDesc');
  const modalFacts = doc.getElementById('phaseModalFacts');
  const prevBtn = doc.getElementById('prevBtn');
  const nextBtn = doc.getElementById('nextBtn');
  const shareBtn = doc.getElementById('shareBtn');
  const downloadBtn = doc.getElementById('downloadBtn');

  const bsModal = modalEl ? new bootstrap.Modal(modalEl, { backdrop: true }) : null;

  // State
  let phases = [];            // all items from JSON
  let viewList = [];          // filtered list of indices (into phases)
  let currentIdx = -1;        // index within viewList

    // ✅ use forward slashes
    fetch('data/phases.json', { cache: 'no-store' })
    .then(r => r.ok ? r.json() : r.text().then(t => { throw new Error(`HTTP ${r.status}: ${t}`); }))
    .then(json => {
        if (!Array.isArray(json)) throw new Error('phases.json must be an array');
        phases = json;
        applyFilter('all');
        openFromHash();
        window.addEventListener('hashchange', openFromHash);
    })
    .catch(err => {
        console.error('[gallery] Failed to load phases.json:', err);
        grid.innerHTML = `<div class="col-12"><div class="alert alert-danger">Failed to load gallery data.</div></div>`;
    });

  /* -----------------------------
     Rendering
  ------------------------------*/
  function renderGrid(list) {
    if (!grid) return;
    if (!list.length) {
      grid.innerHTML = '';
      emptyState?.classList.remove('d-none');
      return;
    }
    emptyState?.classList.add('d-none');

    const frag = doc.createDocumentFragment();
    list.forEach((pIdx) => {
      const p = phases[pIdx];

      const col = doc.createElement('div');
      col.className = 'col-6 col-md-4 col-lg-3';

      const a = doc.createElement('a');
      a.href = `#${p.id}`;
      a.className = 'card-link';
      a.setAttribute('aria-label', `${p.name} — open details`);
      a.setAttribute('data-pidx', String(pIdx));
      a.tabIndex = 0;

      const card = doc.createElement('div');
      card.className = 'card phase-card h-100';

      const thumb = doc.createElement('div');
      thumb.className = 'thumb';
      const img = doc.createElement('img');
      img.src = p.thumb ?? p.img;
      img.alt = p.alt ?? p.name;
      img.loading = 'lazy';
      img.decoding = 'async';
      thumb.appendChild(img);

      const body = doc.createElement('div');
      body.className = 'card-body';
      const h = doc.createElement('h3');
      h.className = 'card-title h6 mb-1';
      h.textContent = p.name;
      const short = doc.createElement('p');
      short.className = 'card-text small';
      short.textContent = p.short;
      const badges = doc.createElement('div');
      badges.className = 'badges';
      // group + day_range badges
      if (p.group) {
        const b = badge(capitalize(p.group));
        badges.appendChild(b);
      }
      if (p.day_range) {
        const b = badge(p.day_range);
        badges.appendChild(b);
      }

      body.appendChild(h);
      body.appendChild(short);
      body.appendChild(badges);

      card.appendChild(thumb);
      card.appendChild(body);
      a.appendChild(card);
      col.appendChild(a);
      frag.appendChild(col);
    });

    grid.innerHTML = '';
    grid.appendChild(frag);
  }

  const badge = (txt) => {
    const span = doc.createElement('span');
    span.className = 'badge-soft';
    span.textContent = txt;
    return span;
  };

  const capitalize = (s) => (typeof s === 'string' && s) ? s.charAt(0).toUpperCase() + s.slice(1) : s;

  /* -----------------------------
     Filters
  ------------------------------*/
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.getAttribute('data-filter') || 'all';
      applyFilter(f);
      // If there was a hash, clear it when changing filter
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    });
  });

  function applyFilter(key) {
    switch (key) {
      case 'all':
        viewList = phases.map((_, i) => i);
        break;
      case 'key':
      case 'waxing':
      case 'waning':
      case 'special':
        viewList = phases
          .map((p, i) => ({ p, i }))
          .filter(x => x.p.group === key || (key === 'key' && (x.p.is_key === true || ['new-moon','first-quarter','full-moon','last-quarter'].includes(x.p.id))))
          .map(x => x.i);
        break;
      default:
        viewList = phases.map((_, i) => i);
        break;
    }
    renderGrid(viewList);
  }

  /* -----------------------------
     Card Click → Modal
  ------------------------------*/
  grid?.addEventListener('click', (e) => {
    const link = e.target.closest('a.card-link');
    if (!link) return;
    e.preventDefault();
    const pIdx = Number(link.getAttribute('data-pidx'));
    openModalByPhaseIndex(pIdx);
  });

  // Keyboard activation already works via anchor; ensure Space also works
  grid?.addEventListener('keydown', (e) => {
    const link = e.target.closest('a.card-link');
    if (!link) return;
    if (e.key === ' ') {
      e.preventDefault();
      link.click();
    }
  });

  /* -----------------------------
     Modal content + nav
  ------------------------------*/
  function openModalByPhaseIndex(pIdx) {
    // compute currentIdx within viewList
    currentIdx = viewList.indexOf(pIdx);
    if (currentIdx === -1) {
      // phase exists but filtered out; switch filter to include
      applyFilter('all');
      currentIdx = viewList.indexOf(pIdx);
    }
    updateModal();
    bsModal?.show();
  }

  function updateModal() {
    const absoluteIdx = viewList[currentIdx];
    const p = phases[absoluteIdx];
    if (!p) return;

    // Title + media
    modalTitle.textContent = p.name;
    modalImg.src = p.img;
    modalImg.alt = p.alt ?? p.name;
    modalCaption.textContent = p.caption ?? p.short ?? '';

    // Meta badges
    modalMeta.innerHTML = '';
    if (p.day_range) modalMeta.appendChild(badge(p.day_range));
    if (p.group) modalMeta.appendChild(badge(capitalize(p.group)));

    // Description
    modalDesc.textContent = p.long ?? p.short ?? '';

    // Facts
    modalFacts.innerHTML = '';
    if (Array.isArray(p.fun_facts)) {
      p.fun_facts.forEach(f => {
        const li = doc.createElement('li');
        li.textContent = `• ${f}`;
        modalFacts.appendChild(li);
      });
    }

    // Download link
    downloadBtn.href = p.img;
    const fname = p.img.split('/').pop() || `${p.id}.jpg`;
    downloadBtn.setAttribute('download', fname);

    // Share/update URL
    const url = new URL(location.href);
    url.hash = `#${p.id}`;
    shareBtn.onclick = () => shareCurrent(url.toString(), p);

    // Prev/Next states
    prevBtn.disabled = currentIdx <= 0;
    nextBtn.disabled = currentIdx >= viewList.length - 1;

    // Update page hash without scrolling
    history.replaceState(null, '', url.toString());

    // Focus heading for a11y after small delay (to ensure modal visible)
    setTimeout(() => modalTitle?.focus?.(), 50);
  }

  prevBtn?.addEventListener('click', () => {
    if (currentIdx > 0) {
      currentIdx -= 1;
      updateModal();
    }
  });
  nextBtn?.addEventListener('click', () => {
    if (currentIdx < viewList.length - 1) {
      currentIdx += 1;
      updateModal();
    }
  });

  // Keyboard arrows within modal
  modalEl?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevBtn.click();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      nextBtn.click();
    }
  });

  // Clear hash on close
  modalEl?.addEventListener('hidden.bs.modal', () => {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  });

  /* -----------------------------
     Deep link: open from #hash
  ------------------------------*/
  function openFromHash() {
    const id = (location.hash || '').replace('#', '');
    if (!id) return;
    const idx = phases.findIndex(p => p.id === id);
    if (idx !== -1) {
      // Ensure the filter includes this item
      if (!viewList.includes(idx)) applyFilter('all');
      // Scroll card into view (after render)
      setTimeout(() => {
        const link = grid?.querySelector(`a.card-link[href="#${id}"]`);
        link?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
      openModalByPhaseIndex(idx);
    }
  }

  /* -----------------------------
     Sharing helper
  ------------------------------*/
  async function shareCurrent(url, p) {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Moon Phase: ${p.name}`,
          text: p.short || 'Check out this Moon phase!',
          url
        });
      } else {
        await navigator.clipboard.writeText(url);
        toast('Link copied to clipboard');
      }
    } catch (e) {
      console.warn('Share cancelled/failed', e);
    }
  }

  /* -----------------------------
     Tiny toast (no dependency)
  ------------------------------*/
  function toast(msg = '', ms = 1800) {
    const t = doc.createElement('div');
    t.textContent = msg;
    t.style.position = 'fixed';
    t.style.left = '50%';
    t.style.bottom = '24px';
    t.style.transform = 'translateX(-50%)';
    t.style.padding = '10px 14px';
    t.style.borderRadius = '999px';
    t.style.background = 'rgba(0,0,0,.7)';
    t.style.color = 'white';
    t.style.fontSize = '0.95rem';
    t.style.zIndex = '1080';
    t.style.boxShadow = '0 10px 30px rgba(0,0,0,.3)';
    doc.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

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
