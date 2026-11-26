import { readFile } from 'node:fs/promises';
import { randomInt } from 'node:crypto';
import { parse } from 'dotenv';

const project = new URL('../', import.meta.url);
const env = parse(await readFile(new URL('.env', project), 'utf8'));
const collection = JSON.parse(await readFile(new URL('docs/LocaFacil.postman_collection.json', project), 'utf8'));
const port = Number(env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Porta local inválida.');
const base = new URL('http://127.0.0.1:' + port + '/api/');
const variables = {
  base_url: base.href.slice(0,-1),
  admin_email: env.ADMIN_EMAIL, admin_password: env.ADMIN_PASSWORD,
  cliente_email: env.DEMO_EMAIL, cliente_password: env.DEMO_PASSWORD,
  sufixo: String(Date.now()), placa_teste: 'PST' + String(randomInt(10000)).padStart(4, '0'),
};
for (const [key, days] of [['data_inicio',10], ['data_fim',13], ['data_fim_editada',14]]) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  variables[key] = date.toISOString().slice(0,10);
}
function resolve(template, json = false) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(variables, key) || variables[key] == null) throw new Error('Variável ausente: ' + key);
    const value = String(variables[key]);
    return json ? JSON.stringify(value).slice(1, -1) : value;
  });
}

let count = 0;
for (const folder of collection.item) {
  for (const item of folder.item) {
    const req = item.request;
    const url = new URL(resolve(req.url));
    if (url.origin !== base.origin || !url.pathname.startsWith('/api/')) {
      throw new Error('A verificação exige a API local.');
    }
    const headers = Object.fromEntries(req.header.map(h => [h.key, resolve(h.value)]));
    if (req.auth.type === 'bearer') headers.Authorization = 'Bearer ' + resolve(req.auth.bearer[0].value);
    const response = await fetch(url, { method: req.method, headers, redirect: 'error',
      body: req.body ? resolve(req.body.raw, true) : undefined, signal: AbortSignal.timeout(15000) });
    const payload = response.status === 204 ? null : await response.json();
    // A coleção usa asserções de status e armazenamento de IDs ou tokens; interpretar apenas esses contratos.
    const lines = item.event.filter(e => e.listen === 'test').flatMap(e => e.script.exec);
    if (!lines.length) throw new Error('Verificação de status ausente em ' + item.name);
    for (const line of lines) {
      const status = /^pm\.test\('HTTP (\d{3})', \(\) => pm\.response\.to\.have\.status\(\1\)\);$/.exec(line);
      if (status) {
        if (response.status !== Number(status[1])) throw new Error(item.name + ': HTTP ' + response.status + ', esperado ' + status[1]);
        continue;
      }
      const save = /^if \(pm\.response\.code === (\d{3})\) pm\.collectionVariables\.set\('(admin_token|cliente_token|categoria_id|veiculo_id|locacao_id)', pm\.response\.json\(\)\.(token|id)\);$/.exec(line);
      if (!save || response.status !== Number(save[1]) || !payload?.[save[3]]) throw new Error('Contrato de resposta inesperado em ' + item.name);
      variables[save[2]] = payload[save[3]];
    }
    count++;
  }
}
console.log(count + ' requisições verificadas. Registros auxiliares removidos pela coleção.');

