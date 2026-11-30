const SURVEY_ENDPOINT = 'https://script.google.com/macros/s/AKfycbw9FbJCdl8s6JcqHjwj5wMDt7SBIbpmil4xXsEXGppHxG0U4T25KnDh8pqOrc6XlsPy/exec';
const STORAGE_KEY = 'itSolutionsPosResearch';
const SUPPORTED_LANGS = ['en', 'nl', 'tr', 'fr'];
const DEFAULT_LANG = 'en';
const LANG_PATHS = { en: '/enquete/', nl: '/enquete/nl/', tr: '/enquete/tr/', fr: '/enquete/fr/' };
const REDIRECT_URL = '/';
const REDIRECT_DELAY_MS = 2500;
const REQUIRED_FIELDS = ['businessType', 'currentSystem', 'satisfaction', 'securityFeel', 'commission'];
const OTHER_GROUPS = ['businessType', 'currentSystem'];

function resolveLang(pageLang) {
  const urlLang = new URLSearchParams(window.location.search).get('lang');
  const candidate = urlLang || pageLang;
  return SUPPORTED_LANGS.includes(candidate) ? candidate : DEFAULT_LANG;
}

function applyLanguage(lang) {
  const texts = SURVEY_TEXTS[lang];
  document.documentElement.lang = lang;
  document.title = texts.pageTitle;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = texts[el.dataset.i18n];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = texts[el.dataset.i18nPlaceholder];
  });
  document.querySelectorAll('[data-lang-switch]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.langSwitch === lang));
  });
}

function switchLanguage(lang) {
  const path = LANG_PATHS[lang];
  if (!path) return;
  applyLanguage(lang);
  window.history.replaceState(null, '', path);
}

function collectSurveyAnswers(form) {
  const data = new FormData(form);
  return {
    businessType: data.get('businessType') || '',
    businessTypeOther: String(data.get('businessTypeOther') || '').trim(),
    currentSystem: data.get('currentSystem') || '',
    currentSystemOther: String(data.get('currentSystemOther') || '').trim(),
    currentBrand: String(data.get('currentBrand') || '').trim(),
    satisfaction: data.get('satisfaction') || '',
    satisfactionReason: String(data.get('satisfactionReason') || '').trim(),
    priorities: data.getAll('priorities'),
    securityFeel: data.get('securityFeel') || '',
    securityReason: String(data.get('securityReason') || '').trim(),
    commission: data.get('commission') || '',
    commissionDetails: String(data.get('commissionDetails') || '').trim(),
    dislikes: String(data.get('dislikes') || '').trim(),
    businessName: String(data.get('businessName') || '').trim(),
    name: String(data.get('name') || '').trim(),
    phone: String(data.get('phone') || '').trim(),
    language: document.documentElement.lang,
    submittedAt: new Date().toISOString()
  };
}

function validateSubmission(answers) {
  const missing = REQUIRED_FIELDS.filter(key => !answers[key]);
  if (answers.priorities.length === 0) missing.push('priorities');
  return missing;
}

async function sendToEndpoint(answers) {
  const response = await fetch(SURVEY_ENDPOINT, {
    method: 'POST',
    body: JSON.stringify(answers)
  });
  const result = await response.json();
  return result.ok === true;
}

function saveLocally(answers) {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  saved.push(answers);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  return true;
}

function submitSurvey(answers) {
  const isConfigured = SURVEY_ENDPOINT !== 'REPLACE_WITH_APPS_SCRIPT_URL';
  const sender = { true: sendToEndpoint, false: saveLocally }[isConfigured];
  return sender(answers);
}

function showStatus(key) {
  const texts = SURVEY_TEXTS[document.documentElement.lang];
  document.getElementById('formStatus').textContent = texts[key];
}

function setBusy(isBusy) {
  const btn = document.getElementById('submitBtn');
  const texts = SURVEY_TEXTS[document.documentElement.lang];
  btn.disabled = isBusy;
  btn.textContent = texts[isBusy ? 'sending' : 'submit'];
}

function showThanksAndRedirect() {
  document.getElementById('surveyForm').hidden = true;
  document.getElementById('doneText').hidden = false;
  window.setTimeout(() => window.location.assign(REDIRECT_URL), REDIRECT_DELAY_MS);
}

async function handleSubmit(event) {
  event.preventDefault();
  const answers = collectSurveyAnswers(event.currentTarget);
  const missing = validateSubmission(answers);
  if (missing.length > 0) return showStatus('errorMissing');

  setBusy(true);
  try {
    const sent = await submitSurvey(answers);
    if (!sent) return showStatus('errorSend');
    showThanksAndRedirect();
  } catch (error) {
    showStatus('errorSend');
  } finally {
    setBusy(false);
  }
}

function syncOtherFields(form) {
  OTHER_GROUPS.forEach(group => {
    const checked = form.querySelector(`input[name="${group}"]:checked`);
    const isOther = Boolean(checked && checked.value === 'other');
    const field = form.querySelector(`[data-other-for="${group}"]`);
    field.hidden = !isOther;
    field.querySelector('input').disabled = !isOther;
  });
}

function bindOtherFields(form) {
  syncOtherFields(form);
  form.addEventListener('change', () => syncOtherFields(form));
}

function bindLanguageSwitches() {
  document.querySelectorAll('[data-lang-switch]').forEach(btn => {
    btn.addEventListener('click', event => {
      event.preventDefault();
      switchLanguage(btn.dataset.langSwitch);
    });
  });
}

function initSurvey() {
  applyLanguage(resolveLang(document.body.dataset.lang));
  bindLanguageSwitches();
  const form = document.getElementById('surveyForm');
  bindOtherFields(form);
  form.addEventListener('submit', handleSubmit);
}

document.addEventListener('DOMContentLoaded', initSurvey);
