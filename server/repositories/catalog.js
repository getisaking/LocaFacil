export async function categories(db) {
  return (await db.query('SELECT c.*, (SELECT count(*)::int FROM veiculos v WHERE v.categoria_id = c.id) AS total_veiculos FROM categorias c ORDER BY c.nome')).rows;
}
export async function vehicles(db, filters = {}, admin = false) {
  const params = [];
  const clauses = [];
  const bind = value => { params.push(value); return `$${params.length}`; };
  if (!admin) clauses.push("v.status_operacional = 'ativo'");
  if (filters.categoria_id) clauses.push(`v.categoria_id = ${bind(filters.categoria_id)}`);
  if (filters.busca) { const p = bind(`%${filters.busca}%`); clauses.push(`(v.marca ILIKE ${p} OR v.modelo ILIKE ${p} OR v.placa ILIKE ${p})`); }
  if (filters.data_inicio && filters.data_fim) {
    const a = bind(filters.data_inicio), b = bind(filters.data_fim);
    clauses.push("v.status_operacional = 'ativo'");
    clauses.push(`NOT EXISTS (SELECT 1 FROM locacoes l WHERE l.veiculo_id = v.id AND l.status <> 'cancelada' AND daterange(l.data_inicio,l.data_fim,'[)') && daterange(${a}::date,${b}::date,'[)'))`);
  }
  return (await db.query(`SELECT v.*, c.nome AS categoria_nome FROM veiculos v JOIN categorias c ON c.id = v.categoria_id ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''} ORDER BY v.id`, params)).rows;
}
export async function rentalList(db, user, status, rentalId) {
  const params = [], where = [];
  if (user.perfil !== 'admin') { params.push(user.id); where.push(`l.usuario_id = $${params.length}`); }
  if (rentalId !== undefined) { params.push(rentalId); where.push(`l.id = $${params.length}`); }
  if (status) { params.push(status); where.push(`l.status = $${params.length}`); }
  return (await db.query(`SELECT l.id,l.usuario_id,l.veiculo_id,to_char(l.data_inicio,'YYYY-MM-DD') AS data_inicio,to_char(l.data_fim,'YYYY-MM-DD') AS data_fim,l.valor_diaria_contratada,l.status,l.quantidade_diarias,l.valor_total,l.criado_em,v.marca,v.modelo,v.placa,v.cor,v.foto_id,c.nome AS categoria_nome,u.nome AS cliente_nome,u.email AS cliente_email FROM resumo_locacoes l JOIN veiculos v ON v.id=l.veiculo_id JOIN categorias c ON c.id=v.categoria_id JOIN usuarios u ON u.id=l.usuario_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY l.criado_em DESC, l.id DESC`, params)).rows;
}
