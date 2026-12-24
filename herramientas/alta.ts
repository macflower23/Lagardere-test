// Crea docs/alta/alta-test.html: la página que guía el alta del entorno de test. Usa la misma revisión que la publicación,
// así que lo que ella da por bueno no se para después en Netlify. Todo ocurre en el navegador: no puede enviar nada.
//   node herramientas/alta.ts
import { readFile, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';

const r = join(import.meta.dirname, '..'), lee = (f: string) => readFile(join(r, f), 'utf8');
const [plantilla, codigo, logo] = await Promise.all([lee('herramientas/alta.plantilla.html'), lee('src/comun/configWeb.ts'), readFile(join(r, 'docs/img/logo.jpg'))]);
await writeFile(join(r, 'docs/alta/alta-test.html'), plantilla.replace('/*REVISION*/', () => stripTypeScriptTypes(codigo).replace(/^export /gm, '')).replace('LOGO', () => `data:image/jpeg;base64,${logo.toString('base64')}`));
