import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// Executa o arquivo .cmd real com comandos substitutos, sem instalar pacotes
// nem abrir servidores. O caminho contém espaços para verificar as aspas.
async function runLauncher(options = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'locafacil launcher '));
  try {
    const bin = path.join(directory, 'bin');
    await mkdir(bin);
    await copyFile(new URL('../INICIAR.cmd', import.meta.url), path.join(directory, 'INICIAR.cmd'));
    if (options.installed) await mkdir(path.join(directory, 'node_modules'));
    if (!options.missingNode) {
      await writeFile(path.join(bin, 'node.cmd'), '@echo off\r\nexit /b %MOCK_NODE_EXIT%\r\n');
    }
    if (!options.missingNpm) {
      await writeFile(path.join(bin, 'npm.cmd'), [
        '@echo off', 'echo %*>>"%MOCK_LOG%"',
        'if "%*"=="%MOCK_FAIL_COMMAND%" exit /b 1', 'exit /b 0', '',
      ].join('\r\n'));
    }
    const log = path.join(directory, 'commands.txt');
    const system = path.join(process.env.SystemRoot, 'System32');
    const result = spawnSync(path.join(system, 'cmd.exe'), ['/d', '/c', path.join(directory, 'INICIAR.cmd')], {
      cwd: tmpdir(), input: '\r\n', encoding: 'utf8', timeout: 10000,
      env: { ...process.env, PATH: `${bin};${system}`, MOCK_NODE_EXIT: options.oldNode ? '1' : '0',
        MOCK_LOG: log, MOCK_FAIL_COMMAND: options.fail || '-' },
    });
    if (result.error) throw result.error;
    const commands = await readFile(log, 'utf8').catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    return { code: result.status, commands: commands.trim().split(/\r?\n/).filter(Boolean) };
  } finally {
    const resolved = path.resolve(directory);
    if (path.dirname(resolved) !== path.resolve(tmpdir()) || !path.basename(resolved).startsWith('locafacil launcher ')) {
      throw new Error('Diretório temporário fora do escopo.');
    }
    await rm(directory, { recursive: true, force: true });
  }
}

test('inicializador instala, configura e inicia na ordem correta, inclusive em pasta com espaços', { skip: process.platform !== 'win32' }, async () => {
  const source = await readFile(new URL('../INICIAR.cmd', import.meta.url), 'utf8');
  const expression = source.match(/call node -e "([^"]+)"/)[1];
  for (const [version, expected] of [['20.19.0', 1], ['22.11.0', 1], ['22.12.0', 0], ['22.13.0', 0], ['24.0.0', 0]]) {
    let code;
    new Function('process', expression)({ versions: { node: version }, exit: value => { code = value; } });
    assert.equal(code, expected, `Validação da versão ${version}`);
  }
  assert.deepEqual(await runLauncher(), { code: 0, commands: ['ci', 'run setup', 'run dev'] });
  assert.deepEqual(await runLauncher({ installed: true }), { code: 0, commands: ['run setup', 'run dev'] });
});

test('inicializador interrompe a sequência quando um pré-requisito ou comando falha', { skip: process.platform !== 'win32' }, async () => {
  for (const options of [{ missingNode: true }, { oldNode: true }, { missingNpm: true }]) {
    assert.deepEqual(await runLauncher(options), { code: 1, commands: [] });
  }
  assert.deepEqual(await runLauncher({ fail: 'ci' }), { code: 1, commands: ['ci'] });
  assert.deepEqual(await runLauncher({ fail: 'run setup' }), { code: 1, commands: ['ci', 'run setup'] });
  assert.deepEqual(await runLauncher({ fail: 'run dev' }), { code: 1, commands: ['ci', 'run setup', 'run dev'] });
});
