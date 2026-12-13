const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const query = (params.get('q') || '').trim();
const page = Math.min(Math.max(Number.parseInt(params.get('page'), 10) || 1, 1), 50);
const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

async function show() {
  $('q').value = query;
  if (!query) return;
  $('status').textContent = 'Recherche en cours…';
  try {
    const response = await fetch('/search?' + new URLSearchParams({ q: query, page }));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Recherche indisponible.');
    const rows = data.results.slice(0, 10);
    $('status').textContent = rows.length ? 'Résultats de recherche' : 'Aucun résultat dans l’index VEYRO.';
    $('results').replaceChildren(...rows.map((row) => {
      const li = make('li', '');
      const link = make('a', row.title || row.url);
      link.href = row.url;
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      li.append(link, make('small', row.url), make('p', row.description || row.extract || ''));
      return li;
    }));
    const nav = $('pages');
    nav.replaceChildren();
    const link = (number, label) => {
      const a = make('a', label);
      a.href = '/?' + new URLSearchParams({ q: query, page: number });
      return a;
    };
    if (page > 1) nav.append(link(page - 1, 'Page précédente'));
    if (data.results.length > 10 && page < 50) nav.append(link(page + 1, 'Page suivante'));
  } catch (error) { $('status').textContent = error.message; }
}
$('search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  location.href = '/?' + new URLSearchParams({ q: $('q').value.trim(), page: 1 });
});
$('submit-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const response = await fetch('/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: $('site').value }) });
    const data = await response.json();
    $('submitted').textContent = data.error || 'Site ajouté à la file d’exploration.';
  } catch { $('submitted').textContent = 'Envoi impossible.'; }
});
fetch('/config').then((r) => r.json()).then(({ oramailUrl }) => {
  if (!/^https:\/\//.test(oramailUrl || '')) return;
  const link = $('oramail');
  link.href = oramailUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.hidden = false;
}).catch(() => {});
show();
