/* Catalogue — chargement réel depuis le registre exporté par le bot */

const list = document.querySelector('[data-command-list]');
const searchInput = document.querySelector('[data-command-search]');
const searchClear = document.querySelector('[data-command-clear]');
const categoryChips = document.querySelector('[data-category-chips]');
const accessFilter = document.querySelector('[data-access-filter]');
const sortFilter = document.querySelector('[data-command-sort]');
const countLabel = document.querySelector('[data-command-count]');
const totalLabel = document.querySelector('[data-command-total]');
const loadMore = document.querySelector('[data-load-more]');
const partialBanner = document.querySelector('[data-partial-banner]');
const emptyState = document.querySelector('[data-command-empty]');
const errorState = document.querySelector('[data-command-error]');
const errorDetail = document.querySelector('[data-command-error-detail]');
const retryButton = document.querySelector('[data-command-retry]');
const skeleton = document.querySelector('[data-command-skeleton]');

const PAGE_SIZE = 36;
let commands = [];
let visibleCommands = [];
let rendered = 0;
let activeCategory = '';
let sortMode = 'category';

const fold = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('fr');

const accessLabels = {
  public: 'Public',
  admin: 'Administrateur',
  owner: 'Propriétaire',
};

function makeBadge(text, className = '') {
  const badge = document.createElement('span');
  badge.className = `badge ${className}`.trim();
  badge.textContent = text;
  return badge;
}

function makeCommandCard(command, categories) {
  const card = document.createElement('article');
  card.className = 'command-card';
  card.id = command.name.toLocaleLowerCase('fr').replace(/[^a-z0-9-]/g, '-');
  card.dataset.category = String(command.category);
  card.dataset.access = command.access;

  const head = document.createElement('div');
  head.className = 'command-head';
  const title = document.createElement('h2');
  title.className = 'command-name';
  const anchor = document.createElement('a');
  anchor.href = `#${encodeURIComponent(card.id)}`;
  anchor.textContent = `.${command.name}`;
  anchor.setAttribute('aria-label', `Lien vers la commande ${command.name}`);
  title.append(anchor);
  head.append(title);
  if (command.aliases?.length) {
    const aliases = document.createElement('span');
    aliases.className = 'aliases';
    aliases.textContent = `Alias : ${command.aliases.map((alias) => `.${alias}`).join(', ')}`;
    head.append(aliases);
  }
  card.append(head);

  const description = document.createElement('p');
  description.textContent = command.description || 'Description à confirmer dans le registre du bot.';
  card.append(description);

  const meta = document.createElement('div');
  meta.className = 'command-meta';
  const category = categories.find((item) => item.n === Number(command.category));
  meta.append(makeBadge(category ? `${category.icon} ${category.name}` : `Catégorie ${command.category}`));
  const confirmed = command.accessConfirmed !== false;
  meta.append(makeBadge(
    confirmed ? (accessLabels[command.access] || 'Accès à confirmer') : 'Accès à confirmer',
    confirmed ? 'badge--accent' : 'badge--warning'
  ));
  if (command.aliases?.length) meta.append(makeBadge(`${command.aliases.length} alias`, 'badge--neutral'));
  const copy = document.createElement('button');
  copy.className = 'copy-button';
  copy.type = 'button';
  copy.dataset.copyText = `.${command.name}`;
  copy.textContent = 'Copier';
  copy.setAttribute('aria-label', `Copier la commande ${command.name}`);
  meta.append(copy);
  card.append(meta);

  if (command.usage) {
    const usage = document.createElement('div');
    usage.className = 'command-usage';
    usage.textContent = `Usage : ${command.usage}`;
    card.append(usage);
  }
  return card;
}

function sortCommands(rows) {
  const sorted = [...rows];
  if (sortMode === 'name') return sorted.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  if (sortMode === 'access') {
    const rank = { public: 0, admin: 1, owner: 2 };
    return sorted.sort((a, b) => (rank[a.access] ?? 9) - (rank[b.access] ?? 9) || a.name.localeCompare(b.name, 'fr'));
  }
  return sorted.sort((a, b) => Number(a.category) - Number(b.category) || a.name.localeCompare(b.name, 'fr'));
}

function renderNext() {
  if (!list) return;
  const categoryData = window.djousseSiteData?.categories || [];
  const fragment = document.createDocumentFragment();
  const end = Math.min(rendered + PAGE_SIZE, visibleCommands.length);
  for (const command of visibleCommands.slice(rendered, end)) fragment.append(makeCommandCard(command, categoryData));
  list.append(fragment);
  rendered = end;
  if (countLabel) {
    countLabel.textContent = visibleCommands.length === 0
      ? 'Aucun résultat'
      : `${rendered} sur ${visibleCommands.length} résultat${visibleCommands.length === 1 ? '' : 's'}`;
  }
  if (loadMore) loadMore.hidden = rendered >= visibleCommands.length;
}

function syncUrl() {
  const params = new URLSearchParams(location.search);
  const query = searchInput?.value.trim() || '';
  if (query) params.set('q', query); else params.delete('q');
  if (activeCategory) params.set('cat', activeCategory); else params.delete('cat');
  const access = accessFilter?.value || '';
  if (access) params.set('access', access); else params.delete('access');
  if (sortMode && sortMode !== 'category') params.set('sort', sortMode); else params.delete('sort');
  const next = params.toString();
  history.replaceState(null, '', `${location.pathname}${next ? `?${next}` : ''}${location.hash}`);
}

function applyFilters() {
  if (!list) return;
  rendered = 0;
  list.replaceChildren();
  const query = fold(searchInput?.value);
  const access = accessFilter?.value || '';
  visibleCommands = sortCommands(commands.filter((command) => {
    const matchesText = !query || fold([command.name, ...(command.aliases || []), command.description].join(' ')).includes(query);
    return matchesText
      && (!activeCategory || String(command.category) === activeCategory)
      && (!access || command.access === access);
  }));
  renderNext();
  if (emptyState) emptyState.hidden = visibleCommands.length !== 0;
  if (countLabel && visibleCommands.length === 0) countLabel.textContent = 'Aucun résultat';
  if (searchClear) searchClear.hidden = !searchInput?.value;
  syncUrl();
}

function buildCategoryChips(categories) {
  if (!categoryChips) return;
  const fragment = document.createDocumentFragment();
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'chip is-active';
  all.dataset.category = '';
  all.textContent = 'Toutes';
  all.setAttribute('aria-pressed', 'true');
  fragment.append(all);

  for (const category of categories || []) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.category = String(category.n);
    chip.textContent = `${category.icon} ${category.name}`;
    chip.setAttribute('aria-pressed', 'false');
    fragment.append(chip);
  }

  categoryChips.replaceChildren(fragment);
  categoryChips.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-category]');
    if (!chip) return;
    activeCategory = chip.dataset.category || '';
    categoryChips.querySelectorAll('.chip').forEach((item) => {
      const on = item === chip;
      item.classList.toggle('is-active', on);
      item.setAttribute('aria-pressed', String(on));
    });
    applyFilters();
  });
}

function showError(message) {
  if (errorState) errorState.hidden = false;
  if (errorDetail && message) errorDetail.textContent = message;
  if (emptyState) emptyState.hidden = true;
  if (skeleton) skeleton.hidden = true;
  if (countLabel) countLabel.textContent = 'Chargement impossible';
}

async function loadCatalogue() {
  if (skeleton) skeleton.hidden = false;
  if (errorState) errorState.hidden = true;
  if (emptyState) emptyState.hidden = true;
  try {
    const [commandsResponse, siteResponse] = await Promise.all([
      fetch('./data/commands.json', { cache: 'no-cache' }),
      fetch('./data/site-data.json', { cache: 'no-cache' }),
    ]);
    if (!commandsResponse.ok) throw new Error(`Catalogue HTTP ${commandsResponse.status}`);
    if (!siteResponse.ok) throw new Error(`Données du site HTTP ${siteResponse.status}`);
    const catalog = await commandsResponse.json();
    const siteData = await siteResponse.json();
    window.djousseSiteData = siteData;
    commands = Array.isArray(catalog) ? catalog : (catalog.commands || []);
    if (!Array.isArray(commands) || commands.length === 0) throw new Error('Le catalogue est vide.');

    if (partialBanner) {
      partialBanner.hidden = !catalog.partial;
      if (catalog.notice) partialBanner.textContent = catalog.notice;
    }

    buildCategoryChips(siteData.categories || []);

    const params = new URLSearchParams(location.search);
    const requestedCategory = params.get('cat') || '';
    if (requestedCategory && (siteData.categories || []).some((item) => String(item.n) === requestedCategory)) {
      activeCategory = requestedCategory;
    }
    if (searchInput) searchInput.value = params.get('q') || '';
    if (accessFilter) accessFilter.value = params.get('access') || '';
    if (sortFilter) {
      sortMode = params.get('sort') || 'category';
      if ([...sortFilter.options].some((opt) => opt.value === sortMode)) sortFilter.value = sortMode;
    }
    if (categoryChips) {
      categoryChips.querySelectorAll('.chip').forEach((chip) => {
        const on = (chip.dataset.category || '') === activeCategory;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', String(on));
      });
    }

    if (totalLabel) totalLabel.textContent = String(commands.length);
    if (skeleton) skeleton.hidden = true;
    applyFilters();
    if (location.hash) {
      window.setTimeout(() => {
        const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) {
          target.scrollIntoView({ block: 'start' });
          target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
        }
      }, 150);
    }
  } catch (error) {
    commands = [];
    visibleCommands = [];
    showError(error?.message === 'Le catalogue est vide.'
      ? 'Le registre exporté ne contient aucune commande.'
      : 'Le fichier du catalogue n’a pas pu être chargé. Vérifie ta connexion puis réessaie.');
    if (partialBanner) {
      partialBanner.hidden = false;
      partialBanner.textContent = 'Le catalogue est momentanément indisponible.';
    }
  }
}

searchInput?.addEventListener('input', applyFilters);
searchClear?.addEventListener('click', () => {
  if (!searchInput) return;
  searchInput.value = '';
  searchInput.focus();
  applyFilters();
});
accessFilter?.addEventListener('change', applyFilters);
sortFilter?.addEventListener('change', () => { sortMode = sortFilter.value; applyFilters(); });
loadMore?.addEventListener('click', renderNext);
retryButton?.addEventListener('click', loadCatalogue);

loadCatalogue();
