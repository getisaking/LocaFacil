import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/errors.js';
import { registerSchema, loginSchema, profileSchema, changePasswordSchema } from '../lib/validation.js';
import { authenticate, publicUser, signToken, admin } from '../lib/auth.js';

export function authRoutes(db, secret) {
  const router = Router();
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Muitas tentativas. Aguarde 15 minutos e tente novamente.' } });
  const session = user => ({ usuario: publicUser(user), token: signToken(user, secret) });
  const dummy = bcrypt.hashSync('somente-comparacao-interna', 12);
  router.post('/auth/registro', limiter, async (req, res) => {
    const input = registerSchema.parse(req.body);
    const hash = await bcrypt.hash(input.senha, 12);
    const { rows } = await db.query("INSERT INTO usuarios(nome,email,senha_hash,telefone,perfil) VALUES($1,$2,$3,$4,'cliente') RETURNING id,nome,email,telefone,perfil,versao_token", [input.nome, input.email, hash, input.telefone]);
    res.status(201).json(session(rows[0]));
  });
  router.post('/auth/login', limiter, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = (await db.query('SELECT * FROM usuarios WHERE lower(btrim(email))=$1', [input.email])).rows[0];
    const valid = await bcrypt.compare(input.senha, user?.senha_hash || dummy);
    if (!user || !valid) throw new AppError(401, 'E-mail ou senha incorretos.');
    res.json(session(user));
  });
  router.post('/auth/logout', authenticate(db, secret), async (req, res) => {
    await db.transaction(async tx => {
      await tx.query('DELETE FROM sessoes_revogadas WHERE expira_em <= CURRENT_TIMESTAMP');
      await tx.query('INSERT INTO sessoes_revogadas(token_hash, expira_em) VALUES ($1, to_timestamp($2)) ON CONFLICT DO NOTHING',
        [req.session.hash, req.session.expires]);
    });
    res.sendStatus(204);
  });
  router.use('/usuarios', authenticate(db, secret));
  router.get('/usuarios/me', (req, res) => res.json(publicUser(req.user)));
  router.put('/usuarios/me', limiter, async (req, res) => {
    const input = profileSchema.parse(req.body);
    if (input.email !== req.user.email) {
      const { rows } = await db.query('SELECT senha_hash FROM usuarios WHERE id=$1', [req.user.id]);
      if (!input.senha_atual || !await bcrypt.compare(input.senha_atual, rows[0].senha_hash)) {
        throw new AppError(400, 'Confirme a senha atual para alterar o e-mail.');
      }
    }
    const { rows } = await db.query(`UPDATE usuarios SET nome=$1,email=$2,telefone=$3
      WHERE id=$4 AND versao_token=$5 AND email=$6 RETURNING id,nome,email,telefone,perfil`,
      [input.nome, input.email, input.telefone, req.user.id, req.user.versao_token, req.user.email]);
    if (!rows[0]) throw new AppError(409, 'Os dados da conta mudaram. Atualize a página.');
    res.json(publicUser(rows[0]));
  });
  router.put('/usuarios/me/senha', limiter, async (req, res) => {
    const input = changePasswordSchema.parse(req.body);
    const user = (await db.query('SELECT * FROM usuarios WHERE id=$1', [req.user.id])).rows[0];
    if (!(await bcrypt.compare(input.senha_atual, user.senha_hash))) throw new AppError(400, 'A senha atual está incorreta.');
    const hash = await bcrypt.hash(input.nova_senha, 12);
    // Comparação do hash anterior evita sobrescrever uma troca concorrente.
    const { rows } = await db.query('UPDATE usuarios SET senha_hash=$1,versao_token=versao_token+1 WHERE id=$2 AND senha_hash=$3 RETURNING id,nome,email,telefone,perfil,versao_token', [hash, req.user.id, user.senha_hash]);
    if (!rows[0]) throw new AppError(409, 'Sua senha foi alterada em outra sessão. Entre novamente.');
    res.json(session(rows[0]));
  });
  router.get('/usuarios', admin, async (req, res) => res.json((await db.query("SELECT id,nome,email FROM usuarios WHERE perfil='cliente' ORDER BY nome")).rows));
  return router;
}
