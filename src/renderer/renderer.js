const $ = (id) => document.getElementById(id);
const tabs = [];
let active;

function openTab(url) {
  const tab = { home: true, view: null, ready: false, title: 'Nouvel onglet', url: '', loading: false, error: '' };
  tabs.push(tab);
  active = tab;
  if (url) go(url); else { $('home-search').value = ''; render(); $('address').focus(); }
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

function submit(formId, inputId, convert) {
  $(formId).onsubmit = (e) => {
    e.preventDefault();
    const url = convert($(inputId).value);
    if (url) return go(url);
    if (inputId === 'address' && $(inputId).value.trim()) {
      $('message').textContent = 'Adresse non valide. Pour chercher des mots, utilisez la barre de recherche.';
      $('message').hidden = false;
    }
  };
}
submit('address-form', 'address', veyroUrl.toAddress);
submit('search-form', 'search', veyroUrl.toSearch);
submit('home-form', 'home-search', veyroUrl.toSearch);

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
