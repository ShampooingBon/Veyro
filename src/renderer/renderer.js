const $ = (id) => document.getElementById(id);
const tabs = [];
let active;
let searchRequest = 0;

function openTab(url) {
  const tab = { home: true, view: null, ready: false, title: 'Nouvel onglet', url: '', loading: false, error: '' };
  tabs.push(tab);
  active = tab;
  if (url) go(url); else {
    $('home-search').value = '';
    $('search').value = '';
    $('results').hidden = true;
    $('home').classList.remove('has-results');
    render();
    $('address').focus();
  }
}

function closeTab(tab) {
  const i = tabs.indexOf(tab);
  tab.view?.remove();
  tabs.splice(i, 1);
  if (!tabs.length) return openTab();
  if (active === tab) active = tabs[Math.min(i, tabs.length - 1)];
  render();
}

function createView(tab, url) {
  const view = document.createElement('webview');
  view.setAttribute('partition', 'persist:veyro');
  view.setAttribute('allowpopups', '');
  view.src = url;
  const update = (changes) => { Object.assign(tab, changes); render(); };
  view.addEventListener('dom-ready', () => update({ ready: true }));
  view.addEventListener('did-start-loading', () => update({ loading: true }));
  view.addEventListener('did-stop-loading', () => update({ loading: false }));
  view.addEventListener('page-title-updated', (e) => update({ title: e.title }));
  view.addEventListener('did-navigate', (e) => update({ url: e.url, error: '' }));
  view.addEventListener('did-navigate-in-page', (e) => { if (e.isMainFrame) update({ url: e.url }); });
  view.addEventListener('did-fail-load', (e) => {
    if (e.isMainFrame && e.errorCode !== -3) update({ error: `Impossible d’ouvrir ${e.validatedURL} (${e.errorDescription}). Vérifiez l’adresse ou la connexion.` });
  });
  tab.view = view;
  $('pages').append(view);
}

function go(url) {
  if (!url) return;
  Object.assign(active, { home: false, url, error: '' });
  if (active.view) active.view.src = url; else createView(active, url);
  document.activeElement?.blur();
  render();
}

async function runSearch(rawQuery) {
  const query = veyroUrl.toSearch(rawQuery);
  if (!query) return;
  const requestId = ++searchRequest;
  $('home-search').value = query;
  $('search').value = query;
  $('results').hidden = false;
  $('home').classList.add('has-results');
  $('results-title').textContent = 'Résultats VEYRO Search : ' + query;
  $('results-list').replaceChildren();
  $('results-status').textContent = 'Recherche dans VEYRO Index…';
  $('home').classList.remove('off');
  if (active.view) active.view.classList.add('off');
  active.home = true;
  render();
  try {
    const data = await window.veyro.search(query, 1);
    if (requestId !== searchRequest) return;
    const results = Array.isArray(data.results) ? data.results : [];
    $('results-status').textContent = results.length
      ? results.length + ' résultat(s) trouvé(s) dans VEYRO Index.'
      : 'Aucun résultat dans VEYRO Index pour le moment. Le Crawler doit d’abord indexer des pages.';
    for (const result of results) {
      const article = document.createElement('article');
      article.className = 'search-result';
      const link = document.createElement('a');
      link.href = result.url;
      link.textContent = result.title || result.url;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        go(result.url);
      });
      const url = document.createElement('p');
      url.className = 'result-url';
      url.textContent = result.url;
      const extract = document.createElement('p');
      extract.textContent = result.description || result.extract || '';
      article.append(link, url, extract);
      $('results-list').append(article);
    }
  } catch (error) {
    if (requestId !== searchRequest) return;
    $('results-status').textContent = error.message + ' Vérifie que le backend VEYRO est démarré et que VEYRO_API_URL est correctement configurée.';
  }
}

const canBack = (t) => !t.home && !!t.view;
const canForward = (t) => t.ready && (t.home || t.view.canGoForward());

function back() {
  if (!canBack(active)) return;
  if (active.ready && active.view.canGoBack()) active.view.goBack();
  else { active.home = true; render(); }
}
function forward() {
  if (!canForward(active)) return;
  if (active.home) { active.home = false; render(); } else active.view.goForward();
}
function reload() {
  if (!active.home && active.ready) active.view.reload();
}

function render() {
  $('tabs').replaceChildren(...tabs.map((tab) => {
    const el = document.createElement('div');
    el.className = 'tab' + (tab === active ? ' active' : '');
    const title = document.createElement('button');
    title.className = 'title';
    title.textContent = (tab.loading ? '⏳ ' : '') + (tab.home ? 'Nouvel onglet' : tab.title);
    title.onclick = () => { active = tab; render(); };
    const close = document.createElement('button');
    close.textContent = '×';
    close.title = 'Fermer l’onglet';
    close.onclick = () => closeTab(tab);
    el.append(title, close);
    return el;
  }));
  for (const t of tabs) t.view?.classList.toggle('off', t !== active || t.home);
  $('home').classList.toggle('off', !active.home);
  if (document.activeElement !== $('address') || $('address').dataset.tab !== String(tabs.indexOf(active))) {
    $('address').value = active.home ? '' : active.url;
    $('address').dataset.tab = tabs.indexOf(active);
  }
  $('back').disabled = !canBack(active);
  $('forward').disabled = !canForward(active);
  $('reload').disabled = active.home || !active.ready;
  $('message').textContent = active.home ? '' : active.error;
  $('message').hidden = !$('message').textContent;
}

$('address-form').onsubmit = (e) => {
  e.preventDefault();
  const input = $('address').value;
  const url = veyroUrl.toAddress(input);
  if (url) go(url);
  else {
    const query = veyroUrl.toSearch(input);
    if (query) runSearch(query);
  }
};
$('search-form').onsubmit = (e) => { e.preventDefault(); runSearch($('search').value); };
$('home-form').onsubmit = (e) => { e.preventDefault(); runSearch($('home-search').value); };

$('account-button').onclick = () => {
  $('account-message').textContent = '';
  $('account-dialog').showModal();
};
$('account-close').onclick = () => $('account-dialog').close();
let accountMode = 'login';
$('account-switch').onclick = () => {
  accountMode = accountMode === 'login' ? 'register' : 'login';
  $('username-label').hidden = accountMode !== 'register';
  $('account-username').hidden = accountMode !== 'register';
  $('account-username').required = accountMode === 'register';
  $('account-password').autocomplete = accountMode === 'register' ? 'new-password' : 'current-password';
  $('account-title').textContent = accountMode === 'register' ? 'Créer un compte VEYRO' : 'Connexion à VEYRO Account';
  $('account-submit').textContent = accountMode === 'register' ? 'Créer mon compte' : 'Se connecter';
  $('account-switch').textContent = accountMode === 'register' ? 'J’ai déjà un compte' : 'Créer un compte';
  $('account-message').textContent = '';
};
$('account-form').onsubmit = async (event) => {
  event.preventDefault();
  $('account-submit').disabled = true;
  $('account-message').textContent = 'Communication avec VEYRO Account…';
  const details = {
    email: $('account-email').value,
    username: $('account-username').value,
    password: $('account-password').value
  };
  try {
    if (accountMode === 'register') {
      const result = await window.veyro.account.register(details);
      $('account-message').textContent = 'Compte créé. Code de récupération à conserver : ' + result.recoveryCode + '. Connecte-toi ensuite avec ton adresse e-mail et ton mot de passe.';
      accountMode = 'login';
      $('username-label').hidden = true;
      $('account-username').hidden = true;
      $('account-username').required = false;
      $('account-title').textContent = 'Connexion à VEYRO Account';
      $('account-submit').textContent = 'Se connecter';
      $('account-switch').textContent = 'Créer un compte';
      $('account-password').value = '';
    } else {
      const result = await window.veyro.account.login(details);
      $('account-message').textContent = 'Connecté à VEYRO avec le compte ' + (result.user?.username || result.user?.email || '') + '.';
      $('account-button').textContent = 'Mon compte';
    }
  } catch (error) {
    $('account-message').textContent = error.message;
  } finally {
    $('account-submit').disabled = false;
  }
};

$('new').onclick = () => openTab();
$('back').onclick = back;
$('forward').onclick = forward;
$('reload').onclick = reload;

window.veyro.onCommand((command, value) => {
  if (command === 'new') openTab();
  if (command === 'open') openTab(value);
  if (command === 'close') closeTab(active);
  if (command === 'reload') reload();
  if (command === 'address') { $('address').focus(); $('address').select(); }
});
openTab();
