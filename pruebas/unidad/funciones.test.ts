import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

// Netlify ejecuta las funciones sin esta facilidad de Node, que en un ordenador viene puesta. Sin la prueba, el fallo solo se ve ya publicado.
it.each(readdirSync('netlify/functions'))('la función %s arranca como en Netlify', (f) => {
  const s = execFileSync(process.execPath, ['--no-experimental-require-module', '--input-type=module', '-e', `await import('./netlify/functions/${f}'); console.log('arranca')`], { encoding: 'utf8', stdio: 'pipe' });
  expect(s).toContain('arranca');
});
