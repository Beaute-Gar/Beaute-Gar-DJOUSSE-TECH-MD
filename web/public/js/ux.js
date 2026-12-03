/* DJOUSSE TECH MD — couche UX : en-tête, révélation, toasts, progression, sommaires, FAQ, squelettes. Aucune donnée simulée. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* En-tête */
  const header = $('.site-header');
  const onScroll = () => header?.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* Toasts */
  const box = Object.assign(document.createElement('div'), { className: 'dj-toasts' });
  box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.append(box);
  const toast = (msg, kind = 'ok') => {
    const t = Object.assign(document.createElement('div'), { className: `dj-toast dj-toast--${kind}`, textContent: msg });
    box.append(t); setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 250); }, 2600);
  };
  window.djToast = toast;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy-text],[data-copy-target]'); if (!b) return;
    const txt = b.dataset.copyText || 'Texte';
    setTimeout(() => toast(/Copi[ée]$/.test(b.textContent.trim()) ? `Copié : ${txt}` : 'Copie impossible : sélectionne le texte manuellement.', /Copi[ée]$/.test(b.textContent.trim()) ? 'ok' : 'err'), 60);
  });

  /* Révélation au défilement (désactivée si mouvement réduit) */
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('main .card, main .panel, main .section-heading, main .stat-item, main .pillar-card, main .callout, main .mode-table, main .code-block').forEach((el) => { el.dataset.reveal = ''; io.observe(el); });
  }

  /* Barre de progression de lecture (documentation et pages légales) */
  if ($('.prose') || $('.toc-layout')) {
    const bar = Object.assign(document.createElement('div'), { className: 'dj-progress' }); bar.setAttribute('aria-hidden', 'true'); document.body.append(bar);
    const upd = () => { const h = document.documentElement; const max = h.scrollHeight - innerHeight; bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; };
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  /* Table des matières automatique pour les pages légales */
  const prose = $('main .prose');
  if (prose && !$('.toc-layout')) {
    const heads = $$('h2', prose);
    if (heads.length > 2) {
      const toc = Object.assign(document.createElement('nav'), { className: 'doc-toc' });
      toc.setAttribute('aria-label', 'Sommaire');
      toc.innerHTML = '<strong>Sur cette page</strong>';
      heads.forEach((h, i) => { h.id ||= `s${i + 1}`; const a = Object.assign(document.createElement('a'), { href: `#${h.id}`, textContent: h.textContent }); toc.append(a); });
      const wrap = Object.assign(document.createElement('div'), { className: 'doc-layout' });
      prose.before(wrap); wrap.append(toc, prose);
      const links = $$('a', toc);
      const spy = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) links.forEach((l) => l.classList.toggle('is-active', l.hash === `#${en.target.id}`)); }), { rootMargin: '-20% 0px -70% 0px' });
      heads.forEach((h) => spy.observe(h));
    }
  }

  /* FAQ : recherche réelle sur les questions et réponses */
  const faq = $('.faq-list');
  if (faq) {
    const input = Object.assign(document.createElement('input'), { type: 'search', className: 'input faq-search', placeholder: 'Rechercher dans la FAQ…', autocomplete: 'off' });
    input.setAttribute('aria-label', 'Rechercher dans la FAQ');
    const empty = Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Aucune question ne correspond. Essaie un autre mot.', hidden: true });
    faq.before(input); faq.append(empty);
    const fold = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    input.addEventListener('input', () => {
      const q = fold(input.value.trim()); let n = 0;
      $$('details', faq).forEach((d) => { const hit = !q || fold(d.textContent).includes(q); d.hidden = !hit; if (hit) n++; });
      empty.hidden = n !== 0;
    });
  }

  /* Squelettes : uniquement tant que le catalogue est réellement en chargement */
  const list = $('[data-command-list]');
  if (list) {
    list.setAttribute('aria-busy', 'true');
    for (let i = 0; i < 6; i++) list.append(Object.assign(document.createElement('div'), { className: 'skeleton' }));
    const done = () => { if ($('.command-card', list) || !$('[data-command-empty]')?.hidden) { $$('.skeleton', list).forEach((s) => s.remove()); list.removeAttribute('aria-busy'); mo.disconnect(); } };
    const mo = new MutationObserver(done); mo.observe(list, { childList: true });
    setTimeout(() => { $$('.skeleton', list).forEach((s) => s.remove()); list.removeAttribute('aria-busy'); }, 12000);
    const empty = $('[data-command-empty]'); if (empty) new MutationObserver(done).observe(empty, { attributes: true, childList: true, characterData: true });
  }
})();
