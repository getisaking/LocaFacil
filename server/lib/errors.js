import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const notFound = () => new AppError(404, 'Registro não encontrado.');

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    const messages = { unrecognized_keys: 'Foram enviados campos que não são permitidos.', invalid_type: 'Confira os campos obrigatórios e os tipos dos valores.', invalid_value: 'Escolha uma opção válida.' };
    return res.status(400).json({ message: messages[issue?.code] || issue?.message || 'Verifique os dados informados.', fields: error.flatten().fieldErrors });
  }
  if (error instanceof AppError) return res.status(error.status).json({ message: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'JSON inválido.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'O conteúdo enviado excede o limite.' });
  if (error.status === 415) return res.status(415).json({ message: 'Formato de conteúdo não aceito.' });
  const conflict = {
    '23505': error.constraint?.includes('email') ? 'Este e-mail já está cadastrado.' : 'Já existe um registro com esses dados.',
    '23503': 'Este registro possui vínculos ou referencia um registro que não existe.',
    '23P01': 'Este veículo já possui uma locação nesse período. Escolha outras datas.',
    '23514': 'Os dados não atendem às regras do cadastro.',
    '22003': 'O valor informado excede o limite permitido.',
  };
  if (conflict[error.code]) return res.status(error.code === '23514' || error.code === '22003' ? 400 : 409).json({ message: conflict[error.code] });
  // Não registrar parâmetros SQL, senhas ou tokens.
  console.error('Falha interna:', error.name, error.code || 'sem código');
  return res.status(500).json({ message: 'Não foi possível concluir a operação. Tente novamente.' });
}
