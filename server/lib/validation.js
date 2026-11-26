import { z } from 'zod';
import { vehiclePhotoById } from '../../shared/vehiclePhotos.js';

const text = (min, max) => z.string().trim().min(min, `Informe pelo menos ${min} caracteres.`).max(max, `Use no máximo ${max} caracteres.`);
export const email = z.string().trim().toLowerCase().email('Informe um e-mail válido.').max(254);
export const password = z.string().min(10, 'Use uma senha com pelo menos 10 caracteres.').refine(v => Buffer.byteLength(v, 'utf8') <= 72, 'A senha deve ter até 72 bytes (acentos ocupam mais de um byte).');
const existingPassword = z.string().min(1, 'Informe sua senha.').max(72, 'A senha excede o limite permitido.').refine(v => Buffer.byteLength(v, 'utf8') <= 72, 'A senha excede o limite permitido.');
const phone = z.string().trim().max(20).regex(/^[0-9+() .-]*$/, 'Informe um telefone válido.').optional().default('');
export const registerSchema = z.object({ nome: text(2, 120), email, senha: password, telefone: phone }).strict();
export const loginSchema = z.object({ email, senha: existingPassword }).strict();
export const profileSchema = z.object({ nome: text(2, 120), email, telefone: phone, senha_atual: existingPassword.optional() }).strict();
export const changePasswordSchema = z.object({ senha_atual: existingPassword, nova_senha: password }).strict();
export const categorySchema = z.object({ nome: text(2, 80), descricao: z.string().trim().max(300).optional().default('') }).strict();
export const vehicleSchema = z.object({
  categoria_id: z.number().int().positive(),
  placa: z.string().trim().toUpperCase().transform(v => v.replace(/[-\s]/g, '')).pipe(z.string().regex(/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/, 'Informe uma placa válida.')),
  marca: text(1, 60), modelo: text(1, 80), ano: z.number().int().min(1900).max(new Date().getFullYear() + 1),
  cor: text(1, 40), valor_diaria: z.number().finite().positive('A diária deve ser positiva.').max(99999999.99).refine(v => Math.abs(Math.round(v * 100) - v * 100) < 0.000001, 'Use até duas casas decimais.'),
  foto_id: z.string().max(80).refine(value => value === '' || Object.hasOwn(vehiclePhotoById, value), 'Selecione uma foto da biblioteca.').optional(),
  status_operacional: z.enum(['ativo', 'manutencao', 'inativo']).default('ativo'),
}).strict();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe uma data válida.').refine(v => { const d = new Date(`${v}T12:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v; }, 'Informe uma data válida.');
export const dateFields = { data_inicio: date, data_fim: date };
export const periodSchema = z.object(dateFields).strict();
export const rentalSchema = z.object({ ...dateFields, veiculo_id: z.number().int().positive(), usuario_id: z.number().int().positive().optional() }).strict();
export const statusSchema = z.object({ status: z.enum(['em_andamento', 'concluida', 'cancelada']) }).strict();
export function id(value) { return z.coerce.number().int().positive().parse(value); }
export function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
