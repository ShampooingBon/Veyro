const crypto = require('node:crypto');
const db = require('./db');

const SESSION_DAYS = 30;
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const randomToken = () => crypto.randomBytes(32).toString('base64url');

async function register({ email, username, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanUsername = String(username || '').trim().slice(0, 40);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) throw new Error('Adresse e-mail invalide.');
  if (cleanUsername.length < 2) throw new Error('Nom d’utilisateur trop court.');
  if (typeof password !== 'string' || password.length < 10 || password.length > 200) throw new Error('Le mot de passe doit contenir entre 10 et 200 caractères.');

  const salt = crypto.randomBytes(16);
  const passwordHash = await new Promise((resolve, reject) => crypto.scrypt(password, salt, 64, (e, key) => e ? reject(e) : resolve(salt.toString('hex') + ':' + key.toString('hex'))));
  const recoveryCode = crypto.randomBytes(6).toString('hex').toUpperCase();
  const recoveryHash = hash(recoveryCode);
  const { rows } = await db.query(
    'INSERT INTO users(email,username,password_hash,recovery_hash) VALUES($1,$2,$3,$4) RETURNING id,email,username,created_at',
    [normalizedEmail, cleanUsername, passwordHash, recoveryHash]
  );
  return { user: rows[0], recoveryCode };
}

async function verifyPassword(password, stored) {
  const [saltHex, keyHex] = String(stored).split(':');
  if (!saltHex || !keyHex) return false;
  const derived = await new Promise((resolve, reject) => crypto.scrypt(password, Buffer.from(saltHex, 'hex'), 64, (e, key) => e ? reject(e) : resolve(key)));
  const expected = Buffer.from(keyHex, 'hex');
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
}

async function login(email, password) {
  const { rows } = await db.query('SELECT * FROM users WHERE email=$1', [String(email || '').trim().toLowerCase()]);
  const user = rows[0];
  if (!user || !(await verifyPassword(password || '', user.password_hash))) throw new Error('Identifiants incorrects.');
  const token = randomToken();
  await db.query('INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+($3 * interval \'1 day\'))', [user.id, hash(token), SESSION_DAYS]);
  return { token, user: { id: user.id, email: user.email, username: user.username } };
}

async function authenticate(token) {
  if (!token) return null;
  const { rows } = await db.query(
    'SELECT u.id,u.email,u.username FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',
    [hash(token)]
  );
  return rows[0] || null;
}

async function logout(token) {
  if (token) await db.query('DELETE FROM sessions WHERE token_hash=$1', [hash(token)]);
}

async function changePassword(userId, currentPassword, newPassword) {
  if (typeof newPassword !== 'string' || newPassword.length < 10 || newPassword.length > 200) throw new Error('Le nouveau mot de passe doit contenir entre 10 et 200 caractères.');
  const { rows } = await db.query('SELECT password_hash FROM users WHERE id=$1', [userId]);
  if (!rows[0] || !(await verifyPassword(currentPassword || '', rows[0].password_hash))) throw new Error('Mot de passe actuel incorrect.');
  const salt = crypto.randomBytes(16);
  const passwordHash = await new Promise((resolve, reject) => crypto.scrypt(newPassword, salt, 64, (e, key) => e ? reject(e) : resolve(salt.toString('hex') + ':' + key.toString('hex'))));
  const recoveryCode = crypto.randomBytes(6).toString('hex').toUpperCase();
  await db.query('UPDATE users SET password_hash=$1,recovery_hash=$2,updated_at=now() WHERE id=$3', [passwordHash, hash(recoveryCode), userId]);
  await db.query('DELETE FROM sessions WHERE user_id=$1', [userId]);
  return { recoveryCode };
}

async function recover(email, recoveryCode, newPassword) {
  if (typeof newPassword !== 'string' || newPassword.length < 10 || newPassword.length > 200) throw new Error('Le nouveau mot de passe doit contenir entre 10 et 200 caractères.');
  const { rows } = await db.query('SELECT id FROM users WHERE email=$1 AND recovery_hash=$2', [String(email || '').trim().toLowerCase(), hash(String(recoveryCode || '').toUpperCase())]);
  if (!rows[0]) throw new Error('Code de récupération invalide.');
  const salt = crypto.randomBytes(16);
  const passwordHash = await new Promise((resolve, reject) => crypto.scrypt(newPassword, salt, 64, (e, key) => e ? reject(e) : resolve(salt.toString('hex') + ':' + key.toString('hex'))));
  const nextRecovery = crypto.randomBytes(6).toString('hex').toUpperCase();
  await db.query('UPDATE users SET password_hash=$1,recovery_hash=$2,updated_at=now() WHERE id=$3', [passwordHash, hash(nextRecovery), rows[0].id]);
  await db.query('DELETE FROM sessions WHERE user_id=$1', [rows[0].id]);
  return { recoveryCode: nextRecovery };
}

module.exports = { register, login, authenticate, logout, changePassword, recover };
