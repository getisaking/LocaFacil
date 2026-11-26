import { AppError, notFound } from '../lib/errors.js';
import { today } from '../lib/validation.js';

export function validatePeriod({ data_inicio, data_fim }) {
  if (data_fim <= data_inicio) throw new AppError(400, 'A devolução deve ser posterior à retirada.');
  if (data_inicio < today()) throw new AppError(400, 'A retirada não pode ser anterior a hoje.');
  const days = (Date.parse(data_fim) - Date.parse(data_inicio)) / 86400000;
  if (days > 365) throw new AppError(400, 'Cada locação pode ter no máximo 365 diárias.');
}
function own(row, user) {
  if (!row || (user.perfil !== 'admin' && row.usuario_id !== user.id)) throw notFound();
}
async function lockRental(tx, rentalId, user) {
  const before = (await tx.query('SELECT * FROM locacoes WHERE id=$1', [rentalId])).rows[0];
  own(before, user);
  await tx.query('SELECT id FROM veiculos WHERE id=$1 FOR UPDATE', [before.veiculo_id]);
  const row = (await tx.query('SELECT * FROM locacoes WHERE id=$1 FOR UPDATE', [rentalId])).rows[0];
  own(row, user);
  return row;
}
export async function createRental(db, user, input) {
  validatePeriod(input);
  if (user.perfil !== 'admin' && input.usuario_id && input.usuario_id !== user.id) throw new AppError(403, 'Você só pode reservar em seu nome.');
  const userId = user.perfil === 'admin' ? input.usuario_id : user.id;
  if (!userId) throw new AppError(400, 'Selecione o cliente da locação.');
  return db.transaction(async tx => {
    const vehicle = (await tx.query('SELECT * FROM veiculos WHERE id=$1 FOR UPDATE', [input.veiculo_id])).rows[0];
    if (!vehicle) throw notFound();
    if (vehicle.status_operacional !== 'ativo') throw new AppError(409, 'Este veículo está indisponível para reserva.');
    const customer = (await tx.query("SELECT id FROM usuarios WHERE id=$1 AND perfil='cliente'", [userId])).rows[0];
    if (!customer) throw new AppError(400, 'Selecione um cliente cadastrado.');
    const { rows } = await tx.query("INSERT INTO locacoes(usuario_id,veiculo_id,data_inicio,data_fim,valor_diaria_contratada) VALUES ($1,$2,$3,$4,$5) RETURNING id", [userId, vehicle.id, input.data_inicio, input.data_fim, vehicle.valor_diaria]);
    return rows[0];
  });
}
export async function updateRental(db, user, rentalId, input) {
  validatePeriod(input);
  return db.transaction(async tx => {
    const row = await lockRental(tx, rentalId, user);
    if (row.status !== 'reservada') throw new AppError(409, 'Somente reservas podem ter suas datas alteradas.');
    await tx.query('UPDATE locacoes SET data_inicio=$1,data_fim=$2 WHERE id=$3', [input.data_inicio, input.data_fim, rentalId]);
    return { id: rentalId };
  });
}
export async function changeRentalStatus(db, user, rentalId, status) {
  return db.transaction(async tx => {
    const row = await lockRental(tx, rentalId, user);
    const valid = (row.status === 'reservada' && ['cancelada', 'em_andamento'].includes(status)) || (row.status === 'em_andamento' && status === 'concluida');
    if (!valid) throw new AppError(409, 'Essa mudança de status não é permitida.');
    if (status !== 'cancelada' && user.perfil !== 'admin') throw new AppError(403, 'Somente o administrador registra retirada e devolução.');
    if (status === 'em_andamento') {
      const vehicle = (await tx.query('SELECT status_operacional FROM veiculos WHERE id=$1', [row.veiculo_id])).rows[0];
      if (vehicle.status_operacional !== 'ativo') throw new AppError(409, 'Este veículo está indisponível para retirada.');
      const open = (await tx.query("SELECT id FROM locacoes WHERE veiculo_id=$1 AND status='em_andamento'", [row.veiculo_id])).rows[0];
      if (open) throw new AppError(409, 'Registre a devolução da locação anterior antes desta retirada.');
    }
    await tx.query('UPDATE locacoes SET status=$1 WHERE id=$2', [status, rentalId]);
    return { id: rentalId };
  });
}
export async function deleteRental(db, user, rentalId) {
  if (user.perfil !== 'admin') throw new AppError(403, 'Somente o administrador pode excluir locações.');
  return db.transaction(async tx => {
    const row = await lockRental(tx, rentalId, user);
    if (row.status !== 'cancelada') throw new AppError(409, 'Somente locações canceladas podem ser excluídas.');
    await tx.query('DELETE FROM locacoes WHERE id=$1', [rentalId]);
  });
}
