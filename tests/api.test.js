import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { connectDatabase } from '../server/db/connection.js';
import { migrate } from '../server/db/migrate.js';
import { createApp } from '../server/app.js';
import { signToken } from '../server/lib/auth.js';
import { today } from '../server/lib/validation.js';
import { vehiclePhotos } from '../shared/vehiclePhotos.js';

const config = { secret: 'test-only-secret-with-at-least-thirty-two-characters', production: false, origins: ['http://localhost:5173'] };
let db, app, admin, customer, other, counter = 0;
const testPassword = 'SenhaExclusiva@123';
const date = days => { const value = new Date(`${today()}T12:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0,10); };
const call = (method, path, user = customer, body) => {
  const req = request(app)[method](`/api${path}`);
  if (user) req.set('Authorization', `Bearer ${user.token}`);
  if (body) req.send(body);
  return req;
};
async function account(name, role = 'cliente') {
  const hash = await bcrypt.hash(testPassword, 4);
  const user = (await db.query('INSERT INTO usuarios(nome,email,senha_hash,perfil) VALUES($1,$2,$3,$4) RETURNING *', [name, `${name.toLowerCase()}@example.test`, hash, role])).rows[0];
  return { ...user, token: signToken(user, config.secret) };
}
async function vehicle() {
  const n = ++counter;
  const cat = await call('post','/categorias',admin,{nome:`Categoria ${n}`,descricao:'Teste de integração'});
  assert.equal(cat.status,201);
  const body={categoria_id:cat.body.id,placa:`TST${String(n).padStart(4,'0')}`,marca:'Marca',modelo:`Modelo ${n}`,ano:2026,cor:'Prata',valor_diaria:150,status_operacional:'ativo'};
  const response=await call('post','/veiculos',admin,body);
  assert.equal(response.status,201,JSON.stringify(response.body));
  return { ...response.body, input:body };
}
const reserve = (v, start = 10, end = 13, user = customer) => call('post','/locacoes',user,{veiculo_id:v.id,data_inicio:date(start),data_fim:date(end)});
before(async()=>{
  db=await connectDatabase({dataDir:'memory://'});
  await migrate(db);
  app=createApp(db,config);
  admin=await account('Administrador','admin');
  customer=await account('Cliente');
  other=await account('Outro');
});
after(async()=>{await db?.close();});

test('sair revoga apenas o token escolhido e preserva outra sessão da mesma conta', async () => {
  const first = signToken(customer, config.secret);
  const second = signToken(customer, config.secret);
  assert.notEqual(first, second);
  assert.equal((await call('post', '/auth/logout', { token: first })).status, 204);
  assert.equal((await call('get', '/usuarios/me', { token: first })).status, 401);
  assert.equal((await call('get', '/usuarios/me', { token: second })).status, 200);
});

test('migrações executam no PostgreSQL embutido e podem ser reaplicadas sem perda',async()=>{
  await migrate(db);
  const tables=(await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")).rows.map(r=>r.table_name);
  for(const name of ['usuarios','categorias','veiculos','locacoes']) assert.ok(tables.includes(name));
  assert.equal((await db.query('SELECT count(*)::int AS n FROM schema_migrations')).rows[0].n,5);
  assert.equal((await call('get','/health',null)).status,200);
});
test('cadastro cria cliente com hash, normaliza email e rejeita duplicidade',async()=>{
  const result=await call('post','/auth/registro',null,{nome:'Nova Pessoa',email:'NOVA@example.test',senha:testPassword});
  assert.equal(result.status,201);assert.equal(result.body.usuario.perfil,'cliente');assert.ok(result.body.token);assert.equal(result.body.usuario.email,'nova@example.test');assert.equal(result.body.usuario.senha_hash,undefined);
  const stored=(await db.query('SELECT senha_hash FROM usuarios WHERE id=$1',[result.body.usuario.id])).rows[0];
  assert.notEqual(stored.senha_hash,testPassword);assert.ok(await bcrypt.compare(testPassword,stored.senha_hash));
  assert.equal((await call('post','/auth/registro',null,{nome:'Duplicada',email:'nova@example.test',senha:testPassword})).status,409);
});
test('cadastro rejeita promoção de perfil e senha acima de 72 bytes',async()=>{
  assert.equal((await call('post','/auth/registro',null,{nome:'Invasor',email:'invasor@example.test',senha:testPassword,perfil:'admin'})).status,400);
  assert.equal((await call('post','/auth/registro',null,{nome:'Teste',email:'grande@example.test',senha:'é'.repeat(37)})).status,400);
  assert.equal((await call('post','/auth/login',null,{email:customer.email,senha:'é'.repeat(37)})).status,400);
  assert.equal((await call('put','/usuarios/me/senha',customer,{senha_atual:'é'.repeat(37),nova_senha:'NovaSenhaForte@123'})).status,400);
});
test('login valida credenciais e rotas exigem token válido e não expirado',async()=>{
  assert.equal((await call('post','/auth/login',null,{email:customer.email,senha:'incorreta'})).status,401);
  assert.equal((await call('post','/auth/login',null,{email:customer.email,senha:testPassword})).status,200);
  assert.equal((await call('get','/veiculos',null)).status,401);
  const expired=jwt.sign({version:0},config.secret,{subject:String(customer.id),expiresIn:-1,issuer:'locafacil',audience:'locafacil-web'});
  assert.equal((await call('get','/veiculos',{token:expired})).status,401);
  assert.equal((await call('get','/veiculos',{token:'invalid'})).status,401);
});
test('cliente não consegue alterar frota, categorias nem listar outros usuários',async()=>{
  assert.equal((await call('post','/categorias',customer,{nome:'Negada'})).status,403);
  assert.equal((await call('post','/veiculos',customer,{})).status,403);
  assert.equal((await call('get','/usuarios',customer)).status,403);
  assert.equal((await call('put','/usuarios/me',customer,{nome:customer.nome,email:customer.email,perfil:'admin'})).status,400);
});
test('CRUD completo de categorias e veículos, com integridade de vínculos',async()=>{
  const v=await vehicle();
  assert.equal((await call('get',`/veiculos/${v.id}`)).status,200);
  assert.equal((await call('get',`/categorias/${v.categoria_id}`)).status,200);
  const edit=await call('put',`/veiculos/${v.id}`,admin,{...v.input,modelo:'Novo modelo',placa:v.placa.toLowerCase()});
  assert.equal(edit.status,200);assert.equal(edit.body.modelo,'Novo modelo');assert.equal(edit.body.placa,v.placa);
  assert.equal((await call('put',`/categorias/${v.categoria_id}`,admin,{nome:`Categoria editada ${v.id}`,descricao:'Nova descrição'})).status,200);
  assert.equal((await call('delete',`/categorias/${v.categoria_id}`,admin)).status,409);
  assert.equal((await call('delete',`/veiculos/${v.id}`,admin)).status,204);
  assert.equal((await call('delete',`/categorias/${v.categoria_id}`,admin)).status,204);
  assert.equal((await call('get',`/veiculos/${v.id}`)).status,404);
});
test('valida preço, período passado, datas inexistentes e duração máxima',async()=>{
  const v=await vehicle();
  assert.equal((await call('put',`/veiculos/${v.id}`,admin,{...v.input,valor_diaria:-1})).status,400);
  assert.equal((await reserve(v,10,10)).status,400);
  assert.equal((await reserve(v,-1,1)).status,400);
  assert.equal((await reserve(v,1,400)).status,400);
  assert.equal((await call('post','/locacoes',customer,{veiculo_id:v.id,data_inicio:'2030-02-30',data_fim:'2030-03-02'})).status,400);
});

test('foto selecionada persiste, aparece na locação e rejeita caminhos ou URLs arbitrários',async()=>{
  const v = await vehicle(), photo = vehiclePhotos[0].id;
  const saved = await call('put',`/veiculos/${v.id}`,admin,{...v.input,foto_id:photo});
  assert.equal(saved.status,200); assert.equal(saved.body.foto_id,photo);
  const reserved = await reserve(v);
  assert.equal(reserved.status,201); assert.equal(reserved.body.foto_id,photo);
  assert.equal((await call('get',`/locacoes/${reserved.body.id}`,other)).status,404);
  for (const bad of ['../../.env','https://example.test/car.jpg','javascript:alert(1)','__proto__','toString']) {
    assert.equal((await call('put',`/veiculos/${v.id}`,admin,{...v.input,foto_id:bad})).status,400);
  }
  const legacy = await call('put',`/veiculos/${v.id}`,admin,{...v.input,cor:'Azul'});
  assert.equal(legacy.status,200); assert.equal(legacy.body.foto_id,photo);
  const cleared = await call('put',`/veiculos/${v.id}`,admin,{...v.input,foto_id:''});
  assert.equal(cleared.status,200); assert.equal(cleared.body.foto_id,'');
});
test('preço vem do banco, total é exato e diária original permanece após alterações',async()=>{
  const v=await vehicle(),r=await reserve(v);
  assert.equal(r.status,201);assert.equal(Number(r.body.valor_total),450);assert.equal(r.body.quantidade_diarias,3);
  await call('put',`/veiculos/${v.id}`,admin,{...v.input,valor_diaria:200});
  const updated=await call('put',`/locacoes/${r.body.id}`,customer,{data_inicio:date(10),data_fim:date(14)});
  assert.equal(updated.status,200);assert.equal(Number(updated.body.valor_diaria_contratada),150);assert.equal(Number(updated.body.valor_total),600);
  assert.equal((await call('post','/locacoes',customer,{veiculo_id:v.id,data_inicio:date(40),data_fim:date(41),valor_diaria_contratada:1})).status,400);
});
test('reservas sobrepostas são rejeitadas; períodos adjacentes e outro veículo são aceitos',async()=>{
  const v=await vehicle(),v2=await vehicle();
  assert.equal((await reserve(v)).status,201);
  assert.equal((await reserve(v,12,15)).status,409);
  assert.equal((await reserve(v,13,15)).status,201);
  assert.equal((await reserve(v2,10,13)).status,201);
  const available=await call('get',`/veiculos?data_inicio=${date(11)}&data_fim=${date(12)}`);
  assert.ok(!available.body.some(row=>row.id===v.id));
});
test('duas solicitações simultâneas para o mesmo período confirmam somente uma',async()=>{
  const v=await vehicle();
  const results=await Promise.all([reserve(v),reserve(v)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
});
test('clientes não conseguem ler, alterar, cancelar ou criar locação para outra pessoa',async()=>{
  const v=await vehicle(),r=await reserve(v);
  assert.equal((await call('get',`/locacoes/${r.body.id}`,other)).status,404);
  assert.equal((await call('put',`/locacoes/${r.body.id}`,other,{data_inicio:date(11),data_fim:date(14)})).status,404);
  assert.equal((await call('patch',`/locacoes/${r.body.id}/status`,other,{status:'cancelada'})).status,404);
  assert.ok(!(await call('get','/locacoes',other)).body.some(row=>row.id===r.body.id));
  assert.equal((await call('post','/locacoes',customer,{veiculo_id:v.id,usuario_id:other.id,data_inicio:date(20),data_fim:date(23)})).status,403);
});
test('administrador pode criar locação para cliente existente',async()=>{
  const v=await vehicle();
  const r=await call('post','/locacoes',admin,{veiculo_id:v.id,usuario_id:customer.id,data_inicio:date(20),data_fim:date(23)});
  assert.equal(r.status,201);assert.equal(r.body.usuario_id,customer.id);
  assert.equal((await reserve(v,30,33,admin)).status,400);
});
test('cancelamento libera período e somente administrador exclui registro cancelado',async()=>{
  const v=await vehicle(),r=await reserve(v);
  assert.equal((await call('delete',`/locacoes/${r.body.id}`,admin)).status,409);
  assert.equal((await call('patch',`/locacoes/${r.body.id}/status`,customer,{status:'cancelada'})).status,200);
  assert.equal((await reserve(v)).status,201);
  assert.equal((await call('delete',`/locacoes/${r.body.id}`,customer)).status,403);
  assert.equal((await call('delete',`/locacoes/${r.body.id}`,admin)).status,204);
});
test('retirada, devolução e transições inválidas respeitam papel e estado',async()=>{
  const v=await vehicle(),r=await reserve(v),second=await reserve(v,13,15);
  assert.equal((await call('patch',`/locacoes/${r.body.id}/status`,customer,{status:'em_andamento'})).status,403);
  assert.equal((await call('patch',`/locacoes/${r.body.id}/status`,admin,{status:'concluida'})).status,409);
  assert.equal((await call('patch',`/locacoes/${r.body.id}/status`,admin,{status:'em_andamento'})).status,200);
  assert.equal((await call('patch',`/locacoes/${second.body.id}/status`,admin,{status:'em_andamento'})).status,409);
  assert.equal((await call('put',`/locacoes/${r.body.id}`,admin,{data_inicio:date(11),data_fim:date(14)})).status,409);
  assert.equal((await call('patch',`/locacoes/${r.body.id}/status`,admin,{status:'cancelada'})).status,409);
  assert.equal((await call('patch',`/locacoes/${r.body.id}/status`,admin,{status:'concluida'})).status,200);
  assert.equal((await call('delete',`/locacoes/${r.body.id}`,admin)).status,409);
  assert.equal((await call('patch',`/locacoes/${second.body.id}/status`,admin,{status:'em_andamento'})).status,200);
});
test('manutenção bloqueia reserva e vínculo ativo bloqueia inativação',async()=>{
  const v=await vehicle();
  assert.equal((await call('put',`/veiculos/${v.id}`,admin,{...v.input,status_operacional:'manutencao'})).status,200);
  assert.equal((await reserve(v)).status,409);
  assert.equal((await call('get',`/veiculos/${v.id}`,customer)).status,404);
  await call('put',`/veiculos/${v.id}`,admin,v.input);
  await reserve(v);
  assert.equal((await call('put',`/veiculos/${v.id}`,admin,{...v.input,status_operacional:'inativo'})).status,409);
  assert.equal((await call('delete',`/veiculos/${v.id}`,admin)).status,409);
});
test('consulta usa parâmetros; erros não expõem SQL e cabeçalhos de proteção estão presentes',async()=>{
  assert.equal((await call('get',`/veiculos?busca=${encodeURIComponent("'; DROP TABLE usuarios; --")}`)).status,200);
  assert.ok((await db.query('SELECT count(*)::int AS n FROM usuarios')).rows[0].n>0);
  const response=await call('get','/veiculos');assert.equal(response.headers['x-content-type-options'],'nosniff');assert.equal(response.headers['cache-control'],'no-store');
  assert.equal((await call('get','/veiculos/abc')).status,400);
});
test('perfil pode ser editado e troca de senha revoga token anterior',async()=>{
  const person=await account('Perfil');
  const emailChange={nome:'Perfil', email:'alterado@example.test'};
  assert.equal((await call('put','/usuarios/me',person,emailChange)).status,400);
  assert.equal((await call('put','/usuarios/me',person,{...emailChange,senha_atual:testPassword})).status,200);
  person.email=emailChange.email;
  const profile=await call('put','/usuarios/me',person,{nome:'Nome alterado',email:person.email,telefone:'(11) 99999-9999'});
  assert.equal(profile.status,200);assert.equal(profile.body.nome,'Nome alterado');
  assert.equal((await call('put','/usuarios/me/senha',person,{senha_atual:'incorreta',nova_senha:'OutraSenha@123'})).status,400);
  const changed=await call('put','/usuarios/me/senha',person,{senha_atual:testPassword,nova_senha:'OutraSenha@123'});
  assert.equal(changed.status,200);
  assert.equal((await call('get','/usuarios/me',person)).status,401);
  assert.equal((await call('get','/usuarios/me',{token:changed.body.token})).status,200);
  assert.equal((await call('post','/auth/login',null,{email:person.email,senha:'OutraSenha@123'})).status,200);
});
