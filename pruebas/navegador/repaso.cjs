// Lo que salió al repasar el inventario: papelera, No aplica, consulta del técnico, copias, solicitudes y varias fotos.
const L = require('./base.cjs'),
  fs = require('fs'),
  path = require('path');
const DIR = path.join(__dirname, 'capturas');
fs.mkdirSync(DIR, { recursive: true });
let mal = 0;
const ok = (c, t) => {
  console.log(c ? '  bien' : '  MAL ', t);
  if (!c) mal++;
};
const foto = (p, n) => p.screenshot({ path: path.join(DIR, `rep-${n}.png`) });
const paso = async (n, f) => {
  try {
    await f();
  } catch (e) {
    mal++;
    console.log('  MAL ', n, String(e.message).split('\n').slice(0, 3).join(' | '));
  }
};
const JPG = path.join(__dirname, 'loseta.jpg');
const solo = process.argv.slice(2);
(async () => {
  const b = await L.abre();
  const c = await L.ctx(b, { ancho: 1440, alto: 900 });
  const x = await c.newPage();
  await x.goto(L.URLB + '#/entrar');
  await x.waitForSelector('.acceso h1');
  ok(await x.locator('.acceso .test').count(), 'la entrada dice TEST');
  await x.evaluate(() =>
    fetch('/api/solicitud', {
      method: 'POST',
      body: JSON.stringify({
        nombre: 'Rosa Nueva',
        correo: 'rosa@ejemplo.test',
      }),
    }),
  );
  await x.close();
  const p = await L.oficina(c);
  p.setDefaultTimeout(8000);
  const seguro = () => L.codigo(p);
  const PASOS = {
    inicio: async () => {
      await p.goto(L.URLB + '#/inicio');
      await p.getByText('Todavía no hay copia de seguridad').waitFor();
      ok(await p.getByText('Una persona pide acceso').count(), 'la portada avisa de copia y de solicitud');
      ok((await p.locator('.lado .piden').innerText()) === '1', 'el menú cuenta la solicitud');
      await foto(p, 'inicio');
    },
    copias: async () => {
      await p.goto(L.URLB + '#/ajustes');
      await p.getByRole('button', { name: 'Hacer ahora' }).click();
      await seguro();
      await p.getByText('Copia hecha').waitFor();
      ok(true, 'copia a mano');
      const [d] = await Promise.all([
        p.waitForEvent('download'),
        p.locator('.apt', { hasText: 'Copias de seguridad' }).getByRole('button', { name: 'Descargar' }).click(),
      ]);
      ok(/^Copia \d{4}-\d\d-\d\d\.zip$/.test(d.suggestedFilename()), `descargada: ${d.suggestedFilename()}`);
      await p.getByText('Copias de seguridad').scrollIntoViewIfNeeded();
      await foto(p, 'copias');
      await p.goto(L.URLB + '#/inicio');
      await p.waitForSelector('.dias-i');
      await p.waitForTimeout(500);
      ok(!(await p.getByText('copia de seguridad').count()), 'el aviso se va solo');
    },
    solicitud: async () => {
      await p.goto(L.URLB + '#/personas');
      await p.waitForTimeout(400);
      await seguro();
      await p.getByRole('button', { name: 'Dar acceso' }).click();
      await p.getByRole('button', { name: 'Dar de alta' }).click();
      await seguro();
      await p.getByText('Invitación', { exact: true }).first().waitFor();
      await p.locator('.ficha .red').click();
      await p.waitForSelector('.ficha', { state: 'detached' });
      await p.waitForTimeout(900);
      ok(!(await p.getByText('Pide acceso').count()) && !(await p.locator('.piden').count()), 'al dar acceso, la solicitud se quita sola');
    },
    papelera: async () => {
      await p.locator('.seg button', { hasText: 'VGO' }).first().click();
      await p.goto(L.URLB + '#/incidencias');
      await p.locator('.lista .it').nth(1).dblclick();
      const t = await p.locator('.ficha h1').innerText();
      await p.getByRole('button', { name: 'Dar de baja' }).click();
      await p.locator('dialog input, dialog textarea').fill('Repetido');
      await p.locator('dialog').getByRole('button', { name: 'Dar de baja' }).click();
      await p.waitForTimeout(1200);
      const mod = p.locator('.lienzo > .seg button');
      await p.goto(L.URLB + '#/historico');
      await p.waitForSelector('.kpis');
      let esta = false;
      for (let i = 0; i < 2 && !esta; i++) {
        await mod.nth(i).click();
        await p.waitForSelector('.kpis');
        await p.waitForTimeout(500);
        await p.locator('.kpis button', { hasText: 'De baja' }).click();
        await p.waitForTimeout(200);
        esta = !!(await p.locator('.it', { hasText: t }).count());
      }
      ok(esta, `«${t}» está en De baja`);
      await foto(p, 'papelera');
      await p.locator('.it', { hasText: t }).first().click();
      await p.getByRole('button', { name: 'Recuperar' }).waitFor();
      await p.waitForTimeout(500);
      await foto(p, 'debaja');
      await p.getByRole('button', { name: 'Recuperar' }).click();
      await p.waitForTimeout(1500);
      await foto(p, 'recuperado');
      await p.locator('.ficha').getByRole('button', { name: 'Dar de baja' }).waitFor();
      ok(true, 'recuperado: vuelve a ser una ficha normal');
      await p.locator('.ficha .red').click();
      await p.waitForSelector('.ficha', { state: 'detached' });
    },
    noaplica: async () => {
      await p.locator('.seg button', { hasText: 'VGO' }).first().click();
      await p.goto(L.URLB + '#/incidencias');
      await p.locator('.kpis button', { hasText: 'Pendientes' }).click();
      await p.locator('.lista .it').first().dblclick();
      await p.getByRole('button', { name: 'No aplica' }).click();
      await p.locator('dialog input, dialog textarea').fill('Local cerrado');
      await p.locator('dialog').getByRole('button', { name: 'Guardar' }).click();
      await p.getByRole('button', { name: 'Volver a abrir' }).click();
      await p.locator('.ficha .est button[aria-pressed=true], .ficha .est [aria-checked=true]', { hasText: 'Pendiente' }).first().waitFor();
      ok(true, 'No aplica se puede volver a abrir');
      await p.locator('.ficha .red').click();
      await p.waitForSelector('.ficha', { state: 'detached' });
    },
    formulario: async () => {
      await p.locator('.seg button', { hasText: 'VGO' }).first().click();
      await p.goto(L.URLB + '#/incidencias');
      await p.getByRole('button', { name: 'Nueva incidencia' }).click();
      const seg = p.locator('.ficha .seg').first().getByText('Incidencia');
      if (await seg.count()) await seg.click();
      await p.getByLabel('Trabajo', { exact: true }).fill('Puerta con dos fotos');
      const ayer = await p.evaluate(() => new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10));
      await p.getByLabel('Abierta el').fill(ayer);
      await p.locator('.velo').click({ position: { x: 20, y: 400 } });
      await p.getByText('¿Salir sin guardar?').waitFor();
      await foto(p, 'salir');
      await p.locator('dialog').getByRole('button', { name: 'Cancelar' }).click();
      ok((await p.getByLabel('Trabajo', { exact: true }).inputValue()) === 'Puerta con dos fotos', 'tocar fuera no pierde lo escrito');
      await p.getByRole('button', { name: 'Añadir foto' }).click();
      await p.locator('.cam input[multiple]').setInputFiles([JPG, JPG, JPG]);
      await p.waitForFunction(() => document.querySelectorAll('.ficha button.foto').length === 3);
      await p.locator('.ficha button.foto').first().scrollIntoViewIfNeeded();
      await foto(p, 'fotos');
      await p.getByRole('button', { name: 'Crear trabajo' }).click();
      await p.getByText('Trabajo creado').waitFor();
      await p.waitForSelector('.ficha', { state: 'detached' });
      ok(true, 'tres fotos de una vez y se cierra sin preguntar');
      await p.locator('.bus input').fill('dos fotos');
      await p.locator('.lista .it').first().dblclick();
      await p.waitForTimeout(600);
      const d = await p.locator('.ficha').innerText();
      ok(d.includes(`${ayer.slice(8)}/${ayer.slice(5, 7)}`), 'sale con la fecha de apertura puesta');
      await p.waitForTimeout(2500);
      const nf = await p.locator('.ficha .fotos .foto').count();
      await p.locator('.ficha .fotos .foto').first().scrollIntoViewIfNeeded();
      await foto(p, 'tres');
      ok(nf === 3, `lleva sus tres fotos (${nf})`);
      await p.locator('.ficha .red').click();
      await p.waitForSelector('.ficha', { state: 'detached' });
    },
    repite: async () => {
      await p.goto(L.URLB + '#/calendario'); // la dirección de antes sigue llevando a Planificación
      await p.getByRole('button', { name: 'Nuevo trabajo' }).click();
      await p.getByLabel('Tipo', { exact: true }).last().selectOption({ index: 1 });
      const dia = await p.evaluate(() => new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10));
      await p.getByLabel('Previsto').fill(dia);
      await p.getByLabel('Trabajo', { exact: true }).fill('Suelto que se repite');
      await foto(p, 'suelto');
      await p.getByRole('button', { name: 'Crear trabajo' }).click();
      await p.waitForSelector('.ficha', { state: 'detached' });
      await p.getByRole('button', { name: 'Semana', exact: true }).click();
      await p.waitForTimeout(700);
      const carta = p.locator('.carta', { hasText: 'Suelto que' });
      if (!(await carta.count())) await p.getByRole('button', { name: 'Semana siguiente' }).click();
      await carta.first().click();
      await p.getByRole('button', { name: 'Repetir este trabajo' }).click();
      await p.getByLabel('Se repite', { exact: true }).selectOption({ index: 1 });
      await foto(p, 'repite');
      await p.getByRole('button', { name: 'Crear la serie' }).click();
      await p.getByText('Serie creada').waitFor();
      await p.waitForTimeout(1500);
      const n = await p
        .locator('.semana .dia')
        .evaluateAll((l, d) => l.filter((x) => +x.querySelector('.cab-d b').textContent === d).reduce((a, x) => a + [...x.querySelectorAll('.carta')].filter((y) => y.textContent.includes('Suelto que')).length, 0), +dia.slice(8));
      ok(n === 1, `ese día sale una sola vez (${n})`);
    },
    vistas: async () => {
      for (const v of ['incidencias', 'planificacion', 'mantenimientos', 'estadisticas', 'historico', 'albaranes']) {
        await p.goto(L.URLB + '#/' + v);
        await p.waitForTimeout(1400);
        await foto(p, 'v-' + v);
      }
    },
    tecnico: async () => {
      const t = await L.tecnico(await L.ctx(b), 'Neus Ferrer');
      t.setDefaultTimeout(8000);
      await t.goto(L.URLB + '#/semana');
      await t.waitForTimeout(500);
      await foto(t, 't-semana');
      await t.goto(L.URLB + '#/mas');
      await t.waitForTimeout(400);
      await foto(t, 't-mas');
      for (const [n, h] of [
        ['Histórico', 'historico'],
        ['Estadísticas', 'estadisticas'],
        ['Partes', 'partes'],
      ]) {
        await t.goto(L.URLB + '#/mas');
        await t.getByRole('button', { name: n, exact: true }).click();
        await t.waitForTimeout(1500);
        ok((await t.locator('.barra h1').innerText()) === n && (await t.locator('.lado nav button').count()) === 4, `el técnico consulta ${n}`);
        await foto(t, 't-' + h);
      }
      await t.goto(L.URLB + '#/certificacion');
      await t.waitForTimeout(400);
      ok(!(await t.locator('.barra h1', { hasText: 'Certificación' }).count()), 'y no entra en lo demás');
      await t.goto(L.URLB + '#/partes');
      await t.waitForTimeout(1200);
      ok(!(await t.getByRole('button', { name: 'Datos del contrato' }).count()), 'sin botones que el servidor rechazaría');
    },
  };
  for (const [n, f] of Object.entries(PASOS)) if (!solo.length || solo.includes(n)) await paso(n, f);
  const e = c.errs.filter((t) => !/google|localStorage|ERR_/.test(t));
  if (e.length) console.log('  consola:', [...new Set(e)].slice(0, 5));
  await b.close();
  console.log(mal ? `MAL: ${mal}` : 'TODO BIEN');
  process.exit(mal ? 1 : 0);
})();
