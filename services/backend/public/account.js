const $ = (selector) => document.querySelector(selector);
const status = $('#account-status');
const recoveryOutput = $('#recovery-output');
const sessionCard = $('#session-card');
const tokenKey = 'veyro.account.session';
const token = () => sessionStorage.getItem(tokenKey) || '';

function message(text, isError = false) {
  status.textContent = text;
  status.dataset.error = String(isError);
}
async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token()) headers.Authorization = 'Bearer ' + token();
  const response = await fetch(path, { ...options, headers });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'La demande a échoué.');
  return data;
}
function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}
function showRecovery(code) {
  recoveryOutput.hidden = false;
  recoveryOutput.textContent = 'CODE DE RÉCUPÉRATION — À CONSERVER EN LIEU SÛR\n\n' + code;
}
async function refreshSession() {
  if (!token()) { sessionCard.hidden = true; return; }
  try {
    const data = await request('/account/me');
    $('#identity').textContent = data.user.username + ' · ' + data.user.email;
    sessionCard.hidden = false;
  } catch {
    sessionStorage.removeItem(tokenKey);
    sessionCard.hidden = true;
  }
}
$('#register-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  recoveryOutput.hidden = true;
  try {
    const data = await request('/account/register', { method: 'POST', body: JSON.stringify(formData(event.currentTarget)) });
    showRecovery(data.recoveryCode);
    message('Compte créé. Garde ton code de récupération dans un endroit sûr.');
    event.currentTarget.reset();
  } catch (error) { message(error.message, true); }
});
$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const data = await request('/account/login', { method: 'POST', body: JSON.stringify(formData(event.currentTarget)) });
    sessionStorage.setItem(tokenKey, data.token);
    message('Connexion réussie.');
    event.currentTarget.reset();
    await refreshSession();
  } catch (error) { message(error.message, true); }
});
$('#recover-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const data = await request('/account/recover', { method: 'POST', body: JSON.stringify(formData(event.currentTarget)) });
    showRecovery(data.recoveryCode);
    message('Mot de passe réinitialisé. Voici ton nouveau code de récupération.');
    event.currentTarget.reset();
  } catch (error) { message(error.message, true); }
});
$('#password-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const data = await request('/account/password', { method: 'POST', body: JSON.stringify(formData(event.currentTarget)) });
    sessionStorage.removeItem(tokenKey);
    showRecovery(data.recoveryCode);
    message('Mot de passe modifié. Reconnecte-toi avec le nouveau mot de passe.');
    await refreshSession();
  } catch (error) { message(error.message, true); }
});
$('#logout').addEventListener('click', async () => {
  try { await request('/account/logout', { method: 'POST' }); } catch {}
  sessionStorage.removeItem(tokenKey);
  await refreshSession();
  message('Tu es déconnecté.');
});
refreshSession();
