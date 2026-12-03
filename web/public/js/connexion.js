import { ApiError, getPairingCode, getStatus } from './api.js';

const form = document.querySelector('[data-pair-form]');
const submitButton = document.querySelector('[data-pair-submit]');
const numberField = document.querySelector('[data-phone-number]');
const countryField = document.querySelector('[data-country-code]');
const consentField = document.querySelector('[data-pair-consent]');
const honeypot = form?.querySelector('input[name="website"]');
const codeBox = document.querySelector('[data-pair-code]');
const statusLine = document.querySelector('[data-pair-message]');
const connectionBadge = document.querySelector('[data-connection-status]');
const copyCode = document.querySelector('[data-copy-pair-code]');
const statusCount = document.querySelector('[data-status-connection]');
const statusDetail = document.querySelector('[data-status-detail]');
const phoneError = document.querySelector('[data-phone-error]');
const consentError = document.querySelector('[data-consent-error]');
const countdownEl = document.querySelector('[data-code-countdown]');
const countdownBar = document.querySelector('[data-countdown-bar]');
const stepItems = Array.from(document.querySelectorAll('[data-pair-step]'));
let statusTimer;
let controller;
let codeTimer;
let codeExpiresAt = 0;
let currentCode = '';

function flagEmoji(iso) {
  return String(iso || '').toUpperCase().replace(/[A-Z]/g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}

function populateCountries() {
  const list = window.DJS_COUNTRIES;
  if (!countryField || !Array.isArray(list) || !list.length) return;

  const current = String(countryField.value || '237').replace(/\D/g, '');
  const sorted = [...list].sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr'));
  countryField.innerHTML = '';

  for (const item of sorted) {
    const dial = String(item.dial || '').replace(/\D/g, '');
    if (!dial) continue;
    const option = document.createElement('option');
    option.value = dial;
    option.textContent = `${flagEmoji(item.iso)} +${dial} ${item.name}`;
    countryField.appendChild(option);
  }

  if ([...countryField.options].some((o) => o.value === current)) {
    countryField.value = current;
  } else {
    countryField.value = '237';
  }
}

populateCountries();

function setStep(step) {
  stepItems.forEach((item) => {
    const value = Number(item.dataset.pairStep);
    item.classList.toggle('is-done', value < step);
    item.classList.toggle('is-current', value === step);
    if (value === step) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
}

function clearCodeTimer() {
  if (codeTimer) {
    window.clearTimeout(codeTimer);
    codeTimer = 0;
  }
  if (countdownBar) {
    countdownBar.style.width = '100%';
    countdownBar.classList.remove('is-expired');
  }
}

function resetCodeDisplay(message) {
  clearCodeTimer();
  codeExpiresAt = 0;
  currentCode = '';
  if (codeBox) codeBox.textContent = '••••  ••••';
  if (copyCode) copyCode.hidden = true;
  if (countdownEl) countdownEl.textContent = '60 secondes';
  if (message) setMessage(message, 'error');
}

function startCodeCountdown(seconds = 60) {
  clearCodeTimer();
  codeExpiresAt = Date.now() + seconds * 1000;
  if (copyCode) copyCode.hidden = false;

  function tick() {
    const remainingMs = Math.max(0, codeExpiresAt - Date.now());
    const remaining = Math.ceil(remainingMs / 1000);
    if (countdownEl) countdownEl.textContent = remaining > 0 ? `${remaining} seconde${remaining > 1 ? 's' : ''}` : 'expiré';
    if (countdownBar) countdownBar.style.width = `${Math.round((remainingMs / (seconds * 1000)) * 100)}%`;
    if (remaining <= 0) {
      clearCodeTimer();
      codeExpiresAt = 0;
      currentCode = '';
      if (codeBox) codeBox.textContent = '••••  ••••';
      if (copyCode) copyCode.hidden = true;
      if (countdownBar) countdownBar.classList.add('is-expired');
      setStep(1);
      setMessage('Code expiré. Demande un nouveau code et saisis-le immédiatement dans WhatsApp.', 'error');
      return;
    }
    codeTimer = window.setTimeout(tick, 250);
  }

  tick();
  setStep(2);
}

function formatPhoneNumber(value, countryCode) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 15);
  if (!digits) return '';
  if (countryCode === '1') {
    if (digits.length <= 3) return `(${digits}`;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }
  if (countryCode === '33' || countryCode === '237' || digits.length >= 8) {
    return digits.replace(/(\d{1,3})(\d{2})?(\d{2})?(\d{2})?(\d{2})?/, (_m, p1, p2, p3, p4, p5) => [p1, p2, p3, p4, p5].filter(Boolean).join(' '));
  }
  return digits.replace(/(\d{3})(?=\d)/g, '$1 ').trim();
}

numberField?.addEventListener('input', (event) => {
  const countryDigits = String(countryField?.value || '').replace(/\D/g, '');
  event.target.value = formatPhoneNumber(event.target.value, countryDigits);
  if (phoneError) phoneError.textContent = '';
  numberField.setAttribute('aria-invalid', 'false');
  if (stepItems.length) setStep(1);
});

countryField?.addEventListener('change', () => {
  if (numberField) {
    numberField.value = formatPhoneNumber(numberField.value, String(countryField.value || '').replace(/\D/g, ''));
  }
});

consentField?.addEventListener('change', () => {
  if (consentError) consentError.textContent = '';
  consentField.setAttribute('aria-invalid', 'false');
});

function setMessage(message, state = 'info') {
  if (!statusLine) return;
  statusLine.textContent = message;
  statusLine.dataset.state = state;
}

function setBusy(busy) {
  if (!submitButton) return;
  submitButton.disabled = busy;
  submitButton.textContent = busy ? 'Demande en cours…' : 'Obtenir mon code';
  submitButton.setAttribute('aria-busy', busy ? 'true' : 'false');
}

function setFieldError(field, errorEl, message) {
  if (errorEl) errorEl.textContent = message || '';
  if (field) field.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function validate() {
  let ok = true;
  const digits = String(numberField?.value || '').replace(/\D/g, '');
  const countryDigits = String(countryField?.value || '').replace(/\D/g, '');
  const full = `${countryDigits}${digits}`.replace(/\D/g, '');

  setFieldError(numberField, phoneError, '');
  setFieldError(consentField, consentError, '');

  if (!digits) {
    setFieldError(numberField, phoneError, 'Indique ton numéro de téléphone.');
    ok = false;
  } else if (!/^\d{8,15}$/.test(full)) {
    setFieldError(numberField, phoneError, 'Le numéro complet (indicatif inclus) doit contenir entre 8 et 15 chiffres.');
    ok = false;
  }
  if (!consentField?.checked) {
    setFieldError(consentField, consentError, 'Tu dois accepter la politique de confidentialité pour envoyer la demande.');
    ok = false;
  }
  if (!ok) setMessage('Corrige les champs indiqués puis réessaie.', 'error');
  return { ok, full };
}

async function copyPairCode() {
  if (!currentCode || !codeExpiresAt || Date.now() >= codeExpiresAt) {
    setMessage('Ce code a expiré. Demande-en un nouveau.', 'error');
    return;
  }
  try {
    await navigator.clipboard.writeText(currentCode);
    setMessage('Code copié. Ouvre WhatsApp pour l’associer.', 'success');
    window.djToast?.('Code de jumelage copié.', 'success');
  } catch {
    setMessage('Copie automatique impossible. Copie le code manuellement.', 'error');
  }
}

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { ok, full } = validate();
  if (!ok) return;

  // Honeypot : un robot remplit le champ caché. On ne contacte pas le serveur.
  if (honeypot && String(honeypot.value || '').trim()) {
    setMessage('Demande reçue.', 'success');
    return;
  }

  controller?.abort();
  controller = new AbortController();
  clearCodeTimer();
  codeExpiresAt = 0;
  currentCode = '';
  if (copyCode) copyCode.hidden = true;
  if (codeBox) codeBox.textContent = '••••  ••••';
  setBusy(true);
  setStep(1);
  setMessage('Demande du code de jumelage en cours…', 'info');
  try {
    const payload = { number: full, consent: true };
    const turnstile = form.querySelector('[name="cf-turnstile-response"]');
    if (turnstile && turnstile.value) payload.turnstileToken = turnstile.value;
    const result = await getPairingCode(payload, { signal: controller.signal });
    currentCode = String(result.code || '').replace(/\s+/g, '');
    const ttl = Number(result?.raw?.ttl || result?.raw?.expiresIn || 60);
    const seconds = Number.isFinite(ttl) && ttl > 0 && ttl <= 300 ? Math.round(ttl) : 60;
    if (codeBox) codeBox.textContent = currentCode.replace(/(.{4})(.{0,4})/, (_m, a, b) => (b ? `${a}  ${b}` : a));
    startCodeCountdown(seconds);
    setMessage(`Code reçu pour +${full}. Ouvre WhatsApp > Appareils connectés > Associer avec un numéro, puis saisis-le immédiatement (valable ${seconds} s).`, 'success');
    document.dispatchEvent(new CustomEvent('djousse:form-success', { detail: { form: 'pairing' } }));
  } catch (error) {
    if (error?.name === 'AbortError') return;
    resetCodeDisplay('');
    let text = 'Service de jumelage indisponible pour le moment.';
    let state = 'info';
    if (error instanceof ApiError) {
      if (error.status === 409 || error.kind === 'session') {
        text = 'Une session est déjà enregistrée pour ce numéro. Utilise .sessions côté bot ou contacte le propriétaire : le formulaire ne remplace pas une session existante.';
        state = 'error';
      } else if (error.status === 429 || error.kind === 'rate-limit') {
        text = 'Trop de tentatives. Patiente quelques minutes avant de demander un nouveau code.';
        state = 'error';
      } else if (error.status === 400 || error.kind === 'invalid') {
        text = error.message || 'Numéro invalide. Vérifie l’indicatif et les chiffres saisis.';
        state = 'error';
      } else {
        text = 'Le service de jumelage ne répond pas (worker hors ligne ou relais indisponible). Réessaie plus tard ou consulte l’installation.';
        state = 'info';
      }
    }
    setMessage(text, state);
  } finally {
    setBusy(false);
  }
});

copyCode?.addEventListener('click', copyPairCode);

async function refreshStatus() {
  if (!connectionBadge) return;
  try {
    const status = await getStatus();
    const connected = Boolean(status.connected);
    connectionBadge.textContent = connected ? 'Service connecté' : 'Service en attente';
    connectionBadge.dataset.state = connected ? 'online' : 'checking';
    const sessions = status.sessions ?? status.active;
    if (statusCount) {
      statusCount.textContent = typeof sessions === 'number' ? String(sessions) : '—';
    }
    if (statusDetail) {
      statusDetail.textContent = connected
        ? 'Le worker répond et signale au moins une session active.'
        : 'Le relais répond, mais aucune session active n’est signalée. La demande de code peut encore aboutir si le worker est prêt.';
    }
  } catch {
    connectionBadge.textContent = 'Service indisponible';
    connectionBadge.dataset.state = 'offline';
    if (statusCount) statusCount.textContent = '—';
    if (statusDetail) statusDetail.textContent = 'Le relais de jumelage ne répond pas. Le site reste consultable ; réessaie plus tard ou consulte la page Installation.';
  }
}

async function startStatusPolling() {
  if (!connectionBadge) return;
  await refreshStatus();
  statusTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') refreshStatus();
  }, 30000);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshStatus();
});
window.addEventListener('beforeunload', () => {
  if (statusTimer) window.clearInterval(statusTimer);
  controller?.abort();
});

startStatusPolling();
