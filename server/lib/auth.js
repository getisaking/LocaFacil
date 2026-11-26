import jwt from 'jsonwebtoken';
import { createHash, randomUUID } from 'node:crypto';
import { AppError } from './errors.js';

export const publicUser = row => ({ id: row.id, nome: row.nome, email: row.email, telefone: row.telefone, perfil: row.perfil });
export function signToken(user, secret) {
  return jwt.sign({ version: user.versao_token }, secret, { jwtid: randomUUID(), subject: String(user.id), algorithm: 'HS256', expiresIn: '30m', issuer: 'locafacil', audience: 'locafacil-web' });
}
export function authenticate(db, secret) {
  return async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new AppError(401, 'Entre na sua conta para continuar.');
    let payload;
    try { payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'locafacil', audience: 'locafacil-web' }); }
    catch { throw new AppError(401, 'Sua sessão expirou. Entre novamente.'); }
    if (!/^\d+$/.test(payload.sub || '') || !Number.isSafeInteger(payload.exp)) throw new AppError(401, 'Sessão inválida.');
    const hash = createHash('sha256').update(token).digest('hex');
    const { rows } = await db.query(`SELECT id, nome, email, telefone, perfil, versao_token FROM usuarios
      WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM sessoes_revogadas WHERE token_hash = $2)`, [Number(payload.sub), hash]);
    if (!rows[0] || rows[0].versao_token !== payload.version) throw new AppError(401, 'Sua sessão expirou. Entre novamente.');
    req.user = rows[0];
    req.session = { hash, expires: payload.exp };
    next();
  };
}
export function admin(req, res, next) {
  if (req.user.perfil !== 'admin') throw new AppError(403, 'Esta operação exige acesso de administrador.');
  next();
}
