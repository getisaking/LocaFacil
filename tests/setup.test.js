import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from 'dotenv';

test('configuração gera credenciais locais e preserva arquivos existentes sem criar o banco', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'locafacil-setup-'));
  try {
    await mkdir(path.join(directory, 'scripts'));
    const script = path.join(directory, 'scripts', 'setup.mjs');
    await copyFile(new URL('../scripts/setup.mjs', import.meta.url), script);
    const run = () => {
      const result = spawnSync(process.execPath, [script], { encoding: 'utf8', timeout: 10000 });
      if (result.error) throw result.error;
      assert.equal(result.status, 0);
      return result.stdout;
    };
    const output = run();
    const envBefore = await readFile(path.join(directory, '.env'), 'utf8');
    const env = parse(envBefore);
    assert.equal(env.JWT_SECRET.length, 96);
    assert.ok(env.ADMIN_PASSWORD.length >= 10 && env.DEMO_PASSWORD.length >= 10);
    assert.ok(env.ADMIN_PASSWORD !== env.DEMO_PASSWORD);
    assert.ok(!output.includes(env.ADMIN_PASSWORD) && !output.includes(env.JWT_SECRET));
    assert.deepEqual((await readdir(directory)).sort(), ['.env', 'scripts']);
    run();
    assert.ok(envBefore === await readFile(path.join(directory, '.env'), 'utf8'), '.env deve ser preservado');
    assert.deepEqual((await readdir(directory)).sort(), ['.env', 'scripts']);
  } finally {
    const resolved = path.resolve(directory);
    if (path.dirname(resolved) !== path.resolve(tmpdir()) || !path.basename(resolved).startsWith('locafacil-setup-')) {
      throw new Error('Diretório temporário fora do escopo.');
    }
    await rm(directory, { recursive: true, force: true });
  }
});
