/* ==========================================================================
   DJOUSSE TECH MD — moteur partagé (navigation, thème, données, interactions)
   ========================================================================== */

const root = document.documentElement;
const themeButton = document.querySelector('[data-theme-toggle]');
const menuButton = document.querySelector('[data-menu-toggle]');
const nav = document.querySelector('[data-site-nav]');
const header = document.querySelector('.site-header');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ Thème */
function setTheme(theme, persist = true) {
  const next = theme === 'light' ? 'light' : 'dark';
  root.dataset.theme = next;
  if (persist) {
    try { localStorage.setItem('djousse-theme', next); } catch { /* stockage indisponible */ }
  }
  if (themeButton) {
    const nextIsDark = next === 'dark';
    themeButton.setAttribute('aria-label', nextIsDark ? 'Activer le thème clair' : 'Activer le thème sombre');
    themeButton.setAttribute('title', nextIsDark ? 'Passer au thème clair' : 'Passer au thème sombre');
    themeButton.setAttribute('aria-pressed', String(next === 'light'));
    const icon = themeButton.querySelector('[data-theme-icon]');
    if (icon) icon.textContent = nextIsDark ? '☼' : '☾';
  }
  document.dispatchEvent(new CustomEvent('djousse:theme', { detail: { theme: next } }));
}
setTheme(root.dataset.theme || 'dark', false);
themeButton?.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));

/* ------------------------------------------------------- En-tête & menu mobile */
function onScrollHeader() {
  if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
}
onScrollHeader();
window.addEventListener('scroll', onScrollHeader, { passive: true });

function closeMenu() {
  if (!menuButton || !nav) return;
  nav.dataset.open = 'false';
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Ouvrir le menu');
}
menuButton?.addEventListener('click', () => {
  const open = nav.dataset.open !== 'true';
  nav.dataset.open = String(open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
});
nav?.addEventListener('click', (event) => { if (event.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });
document.addEventListener('click', (event) => {
  if (!nav || nav.dataset.open !== 'true') return;
  if (nav.contains(event.target) || menuButton?.contains(event.target)) return;
  closeMenu();
});
window.addEventListener('resize', () => { if (window.innerWidth > 920) closeMenu(); }, { passive: true });

/* Page active */
const currentFile = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('[data-site-nav] a[href]').forEach((link) => {
  const targetFile = new URL(link.href, location.href).pathname.split('/').pop() || 'index.html';
  if (targetFile === currentFile) link.setAttribute('aria-current', 'page');
});

/* ------------------------------------------------------------------ Toasts */
function toastContainer() {
  let stack = document.querySelector('.toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    stack.setAttribute('role', 'status');
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  return stack;
}

function toast(message, type = 'success', duration = 2600) {
  const stack = toastContainer();
  const node = document.createElement('div');
  node.className = `toast toast--${type}`;
  const symbol = type === 'error' ? '!' : type === 'success' ? '✓' : 'i';
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="${type === 'error' ? 'M12 7v6M12 16.5v.5' : type === 'success' ? 'm8 12 3 3 5-6' : 'M12 11v5M12 8v.5'}"/></svg><span></span>`;
  node.querySelector('span').textContent = message;
  stack.appendChild(node);
  const remove = () => {
    node.classList.add('is-leaving');
    window.setTimeout(() => node.remove(), 260);
  };
  window.setTimeout(remove, duration);
  return node;
}
window.djToast = toast;

/* --------------------------------------------------------------- Copie */
async function copyText(value) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const helper = document.createElement('textarea');
  helper.value = value;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.opacity = '0';
  document.body.append(helper);
  helper.select();
  const success = document.execCommand('copy');
  helper.remove();
  if (!success) throw new Error('Copie non disponible');
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-copy-target], [data-copy-text]');
  if (!button) return;
  const target = button.dataset.copyTarget ? document.getElementById(button.dataset.copyTarget) : null;
  const text = button.dataset.copyText ?? target?.textContent?.trim();
  if (!text) return;
  const previous = button.textContent;
  try {
    await copyText(text);
    button.textContent = 'Copié';
    button.classList.add('is-copied');
    toast(text.length > 42 ? 'Contenu copié dans le presse-papiers.' : `« ${text} » copié.`, 'success');
  } catch {
    button.textContent = 'Copie impossible';
    toast('La copie automatique a échoué. Sélectionne le texte manuellement.', 'error');
  }
  window.setTimeout(() => {
    button.textContent = previous;
    button.classList.remove('is-copied');
  }, 1800);
});

/* --------------------------------------------------- Recherche installation */
const installSearch = document.querySelector('[data-install-search]');
installSearch?.addEventListener('input', () => {
  const query = installSearch.value.trim().toLocaleLowerCase('fr');
  document.querySelectorAll('[data-search-section]').forEach((section) => {
    const match = !query || section.textContent.toLocaleLowerCase('fr').includes(query);
    section.hidden = !match;
  });
  const tocLinks = document.querySelectorAll('.toc a[href^="#"]');
  tocLinks.forEach((link) => {
    const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    link.hidden = Boolean(query) && target ? target.hidden : false;
  });
});

/* -------------------------------------------------------------- Données site */
function appendSimpleList(container, rows, renderRow) {
  const fragment = document.createDocumentFragment();
  rows.forEach((row) => fragment.append(renderRow(row)));
  container.replaceChildren(fragment);
}

async function populateSiteData() {
  try {
    const response = await fetch('./data/site-data.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Données indisponibles');
    const data = await response.json();
    window.djousseSiteData = data;

    document.querySelectorAll('[data-stat]').forEach((element) => {
      const value = element.dataset.stat.split('.').reduce((current, key) => current?.[key], data);
      if (value !== undefined) element.textContent = String(value);
    });
    document.querySelectorAll('[data-site-name]').forEach((element) => { element.textContent = data.name; });
    document.querySelectorAll('[data-site-tagline]').forEach((element) => { element.textContent = data.tagline; });
    document.querySelectorAll('[data-site-pitch]').forEach((element) => { element.textContent = data.pitch; });
    document.querySelectorAll('[data-attribution]').forEach((element) => { element.textContent = data.attribution; });
    document.querySelectorAll('[data-link]').forEach((element) => {
      const value = data.links?.[element.dataset.link];
      if (value) element.href = value;
    });

    const categoryGrid = document.querySelector('[data-category-grid]');
    if (categoryGrid) {
      const fragment = document.createDocumentFragment();
      for (const category of data.categories || []) {
        const link = document.createElement('a');
        link.className = 'category-link';
        link.href = `./commandes.html?cat=${encodeURIComponent(category.n)}`;
        const number = document.createElement('span');
        number.className = 'category-number';
        number.textContent = String(category.n).padStart(2, '0');
        const text = document.createElement('span');
        const name = document.createElement('span');
        name.className = 'category-name';
        name.textContent = `${category.icon} ${category.name}`;
        const count = document.createElement('span');
        count.className = 'category-count';
        count.textContent = `${category.count} commandes`;
        text.append(name, count);
        link.append(number, text);
        fragment.append(link);
      }
      categoryGrid.replaceChildren(fragment);
    }

    const guardList = document.querySelector('[data-guard-list]');
    if (guardList) appendSimpleList(guardList, data.guard || [], (protection) => {
      const item = document.createElement('li');
      item.className = 'protection-item';
      const content = document.createElement('div');
      const name = document.createElement('code');
      name.textContent = protection.id;
      const effect = document.createElement('p');
      effect.textContent = protection.effect;
      content.append(name, effect);
      item.append(content);
      return item;
    });

    document.querySelectorAll('[data-guard-total]').forEach((element) => {
      element.textContent = String((data.guard || []).length || data.stats?.protections || 0);
    });

    const mockMenu = document.querySelector('[data-mock-menu]');
    if (mockMenu) {
      const fragment = document.createDocumentFragment();
      for (const category of data.categories || []) {
        const row = document.createElement('span');
        row.className = 'chat-menu-item';
        const num = document.createElement('b');
        num.textContent = String(category.n);
        row.append(num, document.createTextNode(`${category.icon} ${category.name}`));
        fragment.append(row);
      }
      mockMenu.replaceChildren(fragment);
    }

    const pillarGrid = document.querySelector('[data-pillar-grid]');
    if (pillarGrid) {
      const fragment = document.createDocumentFragment();
      (data.features?.pillars || []).forEach((pillar) => {
        const article = document.createElement('article');
        article.className = 'card feature-card';
        const icon = document.createElement('span');
        icon.className = 'card-icon';
        icon.textContent = pillar.icon || '◆';
        const title = document.createElement('h3');
        title.textContent = pillar.title;
        const text = document.createElement('p');
        text.textContent = pillar.text;
        article.append(icon, title, text);
        fragment.append(article);
      });
      pillarGrid.replaceChildren(fragment);
    }

    const aiList = document.querySelector('[data-ai-list]');
    if (aiList) appendSimpleList(aiList, data.features?.ai || [], (item) => {
      const li = document.createElement('li');
      const command = document.createElement('code');
      command.textContent = item.command;
      li.append(command, document.createTextNode(` — ${item.text}`));
      return li;
    });

    const mediaList = document.querySelector('[data-media-list]');
    if (mediaList) appendSimpleList(mediaList, data.features?.media || [], (item) => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    });

    const modesTable = document.querySelector('[data-modes-table]');
    if (modesTable) appendSimpleList(modesTable, data.modes || [], (mode) => {
      const row = document.createElement('tr');
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = mode.name;
      const scope = document.createElement('td');
      scope.textContent = mode.scope;
      const risk = document.createElement('td');
      risk.textContent = mode.risk;
      row.append(name, scope, risk);
      return row;
    });
  } catch {
    document.querySelectorAll('[data-data-warning]').forEach((element) => { element.hidden = false; });
  }
}

/* ------------------------------------------------------- Révélation au scroll */
let revealObserver;
function getRevealObserver() {
  if (reducedMotion || !('IntersectionObserver' in window)) return null;
  if (revealObserver) return revealObserver;
  revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    }
  }, { threshold: 0.06, rootMargin: '0px 0px -30px 0px' });
  return revealObserver;
}

function observeReveal(elements) {
  const obs = getRevealObserver();
  if (!obs) {
    elements.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  elements.forEach((el) => {
    if (el.classList.contains('is-visible') || el.dataset.revealReady === '1') return;
    el.dataset.revealReady = '1';
    obs.observe(el);
  });
}

/* Filet de sécurité : si l'observateur est retardé ou indisponible, le contenu
   visible à l'écran est révélé au chargement et au défilement. */
function revealInViewport() {
  const viewport = window.innerHeight || document.documentElement.clientHeight;
  document.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < viewport * 0.96 && rect.bottom > 0) el.classList.add('is-visible');
  });
}

let revealFallbackBound = false;
function initRevealFallback() {
  if (reducedMotion || revealFallbackBound) return;
  revealFallbackBound = true;
  window.addEventListener('scroll', revealInViewport, { passive: true });
  window.addEventListener('resize', revealInViewport, { passive: true });
  window.setTimeout(revealInViewport, 700);
  window.setTimeout(revealInViewport, 1600);
}

function applyAutoReveal() {
  const groups = [
    '.section-heading, .page-hero, .prose > section, .panel, .callout, .table-wrap, .pair-grid > *, .bento__item',
    '.card, .category-link, .command-card, .stat-item, .protection-item, .faq-list details, .steps li, .mode-table tr, .footer-grid'
  ];
  const targets = new Set();
  for (const sel of groups) {
    document.querySelectorAll(sel).forEach((el) => {
      if (el.closest('.hero-copy') || el.closest('.chat-window') || el.closest('.site-header') || el.closest('.cookie-prefs')) return;
      if (!el.classList.contains('reveal')) el.classList.add('reveal');
      targets.add(el);
    });
  }
  document.querySelectorAll('.card-grid, .category-grid, .stat-ribbon, .protection-list, .command-list, .faq-list, .steps, .pair-grid, .bento').forEach((parent) => {
    Array.from(parent.children).forEach((child, i) => {
      if (child.classList.contains('reveal') && !child.style.getPropertyValue('--reveal-delay')) {
        child.style.setProperty('--reveal-delay', `${Math.min(i, 8) * 50}ms`);
      }
    });
  });
  observeReveal(Array.from(targets));
}

let revealTimer;
function scheduleReveal() {
  window.clearTimeout(revealTimer);
  revealTimer = window.setTimeout(applyAutoReveal, 90);
}

/* ------------------------------------------- TOC active + progression lecture */
function initReadingExperience() {
  const tocLinks = Array.from(document.querySelectorAll('.toc a[href^="#"]'));
  const sections = tocLinks
    .map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))))
    .filter(Boolean);
  const progress = document.querySelector('[data-reading-progress] .reading-progress__bar');
  const article = document.querySelector('[data-article]') || document.querySelector('main');

  let ticking = false;
  function update() {
    ticking = false;
    if (sections.length) {
      let active = null;
      const line = window.scrollY + (header?.offsetHeight || 74) + 36;
      for (const section of sections) {
        if (section.offsetTop <= line) active = section;
      }
      tocLinks.forEach((link) => {
        const on = active && link.hash === `#${active.id}`;
        link.classList.toggle('is-active', Boolean(on));
        if (on) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }
    if (progress && article) {
      const rect = article.getBoundingClientRect();
      const total = Math.max(1, article.offsetHeight - window.innerHeight + 200);
      const travelled = Math.min(Math.max(0, -rect.top + 120), total);
      progress.style.width = `${Math.round((travelled / total) * 100)}%`;
    }
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}

/* ------------------------------------------------------------------ FAQ */
function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr');
}

function initFaq() {
  const list = document.querySelector('[data-faq-list]');
  if (!list) return;
  const search = document.querySelector('[data-faq-search]');
  const chips = Array.from(document.querySelectorAll('[data-faq-filter]'));
  const items = Array.from(list.querySelectorAll('[data-faq-item]'));
  const empty = document.querySelector('[data-faq-empty]');
  const labels = Array.from(list.querySelectorAll('[data-faq-group]'));
  let activeCategory = 'all';

  function apply() {
    const query = fold(search?.value);
    let visible = 0;
    for (const item of items) {
      const matchesQuery = !query || fold(item.textContent).includes(query);
      const matchesCategory = activeCategory === 'all' || item.dataset.category === activeCategory;
      const show = matchesQuery && matchesCategory;
      item.hidden = !show;
      if (show) visible += 1;
      if (!show) item.open = false;
    }
    for (const label of labels) {
      const cat = label.dataset.faqGroup;
      const any = items.some((item) => item.dataset.category === cat && !item.hidden);
      label.hidden = !any;
    }
    if (empty) empty.hidden = visible !== 0;
  }

  search?.addEventListener('input', apply);
  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      activeCategory = chip.dataset.faqFilter || 'all';
      chips.forEach((c) => {
        const on = c === chip;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', String(on));
      });
      apply();
    });
  });

  document.querySelector('[data-faq-reset]')?.addEventListener('click', () => {
    if (search) search.value = '';
    activeCategory = 'all';
    chips.forEach((c) => {
      const on = c.dataset.faqFilter === 'all';
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', String(on));
    });
    apply();
  });

  apply();
}

/* -------------------------------------------- Accordéons : un seul ouvert ? */
document.querySelectorAll('[data-accordion-group]').forEach((group) => {
  const items = group.querySelectorAll('details');
  items.forEach((item) => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      items.forEach((other) => { if (other !== item) other.open = false; });
    });
  });
});

/* ------------------------------------------------------- Ancres internes */
document.querySelectorAll('a[href^="#"]:not([href="#"])').forEach((link) => {
  link.addEventListener('click', () => {
    const id = decodeURIComponent(link.hash.slice(1));
    const target = document.getElementById(id);
    if (target) window.setTimeout(() => target.setAttribute('tabindex', '-1'), 0);
  });
});

/* ---------------------------------------------------------------- Démarrage */
(async () => {
  try { await populateSiteData(); } catch { /* signalé par data-data-warning */ }
  applyAutoReveal();
  window.setTimeout(applyAutoReveal, 320);
  initRevealFallback();
  initFaq();
  initReadingExperience();
})();

if (!reducedMotion && 'MutationObserver' in document.body) {
  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.addedNodes && m.addedNodes.length) { scheduleReveal(); break; }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
}

window.djousseReveal = { apply: applyAutoReveal, observe: observeReveal, revealInViewport };

if (!reducedMotion && 'IntersectionObserver' in window) {
  observeReveal(Array.from(document.querySelectorAll('[data-reveal]')));
} else {
  document.querySelectorAll('.reveal, [data-reveal]').forEach((el) => el.classList.add('is-visible'));
}
