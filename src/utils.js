export const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0));
export const dateText = value => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export function nextDay(value, count = 1) { const d = new Date(`${value}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + count); return d.toISOString().slice(0, 10); }
export const daysBetween = (start, end) => Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 86400000) || 0);
export const statusLabels = { reservada: 'Reservada', em_andamento: 'Em andamento', concluida: 'Concluída', cancelada: 'Cancelada', ativo: 'Ativo', manutencao: 'Em manutenção', inativo: 'Inativo' };
