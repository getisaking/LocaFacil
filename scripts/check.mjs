import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
async function check(directory) {
  for (const file of await readdir(directory, { withFileTypes: true })) {
    const name = `${directory}/${file.name}`;
    if (file.isDirectory()) await check(name);
    else if (/\.(m?js)$/.test(name)) {
      const result = spawnSync(process.execPath, ['--check', name], { stdio: 'inherit' });
      if (result.error) throw result.error;
      if (result.status !== 0) process.exit(result.status || 1);
    }
  }
}
await check('server');
await check('api');
await check('scripts');
await check('shared');
await check('tests');
console.log('Sintaxe de api, server, scripts, shared e tests verificada.');
