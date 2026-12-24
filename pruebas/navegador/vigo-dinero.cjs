const L = require('./base.cjs'),
  crypto = require('crypto'),
  fsn = require('fs'),
  V = __dirname + '/capturas/';
const b32 = (s) => {
  let b = '';
  for (const c of s) b += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from(b.match(/.{8}/g).map((x) => parseInt(x, 2)));
};
const totp = (k, d = 0) => {
  const m = Buffer.alloc(8);
  m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + d));
  const h = crypto.createHmac('sha1', b32(k)).update(m).digest(),
    o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
};
const SEC = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
let mal = 0;
const ok = (n, c, x = '') => {
  console.log(c ? 'BIEN' : 'MAL ', n, x);
  if (!c) mal++;
};
const fs = async (p) =>
  (await fetch('http://127.0.0.1:8080/v1/projects/demo-saidres/databases/(default)/documents/' + p, { headers: { authorization: 'Bearer owner' } })).json();
const val = (d, k) => {
  const f = d.fields?.[k];
  return f && Object.values(f)[0];
};
const hasta = async (f, ms = 9000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (await f()) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
};
const ve = async (p, t, ms = 7000) =>
  !!(await p
    .getByText(t)
    .first()
    .waitFor({ timeout: ms })
    .then(
      () => 1,
      () => 0,
    ));
const of = async (b, k, an = 1440) => {
  const c = await L.ctx(b, {
      ancho: an,
      alto: 900,
      extra: { acceptDownloads: true },
    }),
    p = await L.oficina(c);
  p.setDefaultTimeout(7000);
  await p.locator('.seg button', { hasText: 'VGO' }).first().click();
  await p.waitForTimeout(300);
  await p.goto(L.URLB + '#/' + k);
  await p.waitForTimeout(1200);
  return [c, p];
};
const codigo = async (p) => {
  for (const d of [0, 1, -1]) {
    if (
      !(await p
        .getByLabel('Código')
        .waitFor({ timeout: 1500 })
        .then(
          () => 1,
          () => 0,
        ))
    )
      return;
    await p.getByLabel('Código').fill(totp(SEC, d));
    await p.getByRole('button', { name: 'Confirmar' }).click();
    await p.waitForTimeout(900);
  }
};
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]>>endobj\ntrailer<</Root 1 0 R>>',
);
const R = {
  async presupuesto(b) {
    const [c, p] = await of(b, 'presupuestos'),
      d = p.locator('.det');
    await p.locator('.it', { hasText: 'Placa de techo' }).click();
    await d.getByRole('button', { name: 'No hace falta' }).click();
    ok('sin subcontrata', await ve(p, 'Sin subcontrata'));
    await d.getByRole('button', { name: 'Poner', exact: true }).click();
    await p.getByRole('textbox', { name: 'Coste', exact: true }).fill('200');
    await p.getByRole('textbox', { name: 'Venta', exact: true }).fill('2x');
    await p.getByRole('button', { name: 'Guardar' }).click();
    ok('importe mal escrito avisa', await ve(p, 'Escribe el importe así'));
    await p.getByRole('textbox', { name: 'Venta', exact: true }).fill('250,50');
    await p.waitForTimeout(300);
    await p.screenshot({ path: V + 'e-cifras.png' });
    await p.getByRole('button', { name: 'Guardar' }).click();
    ok('margen', await ve(d, '50,50 €'));
    await d.locator('input[type=file]').first().setInputFiles({
      name: 'Presupuesto techo.pdf',
      mimeType: 'application/pdf',
      buffer: PDF,
    });
    ok('queda por aprobar', await hasta(async () => (await p.locator('.it', { hasText: 'Placa de techo' }).getByText('Por aprobar').count()) === 1));
    await d.getByRole('button', { name: /Presupuesto techo/ }).click();
    ok('el PDF se ve', !!(await p.waitForSelector('.paginas canvas').catch(() => 0)));
    await p.screenshot({ path: V + 'e-pdf.png' });
    await p.getByRole('button', { name: 'Cerrar' }).last().click();
    await d.getByRole('button', { name: 'Aprobar' }).click();
    await codigo(p);
    ok('aprobado', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-techo'), 'presupuesto') === 'interno'));
    await d.getByRole('button', { name: 'Anotar' }).first().click();
    await p.getByRole('button', { name: 'Guardar' }).click();
    ok('enviado', await ve(d, /Enviado a AENA\s*\d\d/));
    await d.getByRole('button', { name: 'Anotar' }).first().click();
    await p.getByRole('button', { name: 'Guardar' }).click();
    ok('aprobado por AENA', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-techo'), 'presupuesto') === 'aena'));
    await p.waitForTimeout(400);
    await p.screenshot({ path: V + 'e-aena.png' });
    await p.locator('.it', { hasText: 'persiana' }).click();
    await d.getByRole('button', { name: 'Rechazar' }).click();
    await p.getByLabel('Motivo').fill('Falta desglose');
    await p.getByRole('button', { name: 'Rechazar', exact: true }).last().click();
    ok('rechazado con motivo', await ve(d, 'Falta desglose'));
    return c;
  },
  async certificacion(b) {
    const [c, p] = await of(b, 'certificacion');
    ok('no deja emitir con dudas', await p.getByRole('button', { name: 'Quedan 2' }).isDisabled());
    await p.getByRole('button', { name: 'Poner precio' }).click();
    await p.keyboard.type('31,2');
    await p.keyboard.press('Enter');
    ok('precio puesto en la línea', await ve(p, '62,40 €'));
    await p.getByRole('button', { name: 'Añadir penalización' }).click();
    await p.getByRole('textbox', { name: 'Concepto', exact: true }).fill('Prueba');
    await p.getByRole('textbox', { name: 'Importe', exact: true }).fill('10');
    await p.getByRole('button', { name: 'Guardar' }).click();
    ok('penalización resta', (await ve(p, '−130,00 €')) || (await ve(p, '4.870,00 €', 500)));
    await p.getByRole('button', { name: 'Añadir material de preventivos' }).click();
    await p.getByRole('textbox', { name: 'Material', exact: true }).fill('lati');
    await p.locator('.sugiere li button').first().click();
    await p.getByRole('textbox', { name: 'Cantidad', exact: true }).fill('2');
    await p.waitForTimeout(300);
    await p.screenshot({ path: V + 'e-linea.png' });
    await p.getByRole('button', { name: 'Guardar' }).click();
    ok('material con precio de lista', await ve(p, '7,70 €'));
    await p.getByRole('button', { name: 'A enero' }).click();
    const em = p.getByRole('button', { name: 'Emitir' });
    ok('lista para emitir', await hasta(() => em.isEnabled().catch(() => false)));
    const tot = await p.locator('#tot').getAttribute('aria-label');
    ok('total 5.000−130+392,50+7,70+864', /^6\.134,20/.test(tot), tot);
    await p.waitForTimeout(600);
    await p.screenshot({ path: V + 'e-lista.png' });
    await em.click();
    await p.getByRole('button', { name: 'Emitir' }).last().click();
    await codigo(p);
    ok('emitida', await ve(p, 'Reabrir', 9000));
    await p.waitForTimeout(700);
    await p.screenshot({ path: V + 'e-emitida.png' });
    const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'PDF' }).click()]);
    const f = await d.path();
    ok('PDF', fsn.readFileSync(f).subarray(0, 5).toString() === '%PDF-', d.suggestedFilename() + ' ' + fsn.statSync(f).size);
    fsn.copyFileSync(f, V + 'emitida.pdf');
    ok('no se puede tocar', (await p.getByRole('button', { name: 'Añadir penalización' }).count()) === 0);
    await p.getByRole('button', { name: 'Reabrir' }).click();
    await p.getByLabel('Motivo').fill('Error en penalización');
    await p.getByRole('button', { name: 'Reabrir' }).last().click();
    await codigo(p);
    ok('reabierta', await ve(p, 'Borrador'));
    ok(
      'guarda lo emitido',
      await hasta(
        async () => ((await fs('aeropuertos/VGO/certificaciones/' + new Date().toISOString().slice(0, 7) + '/emisiones')).documents ?? []).length >= 1,
      ),
    );
    return c;
  },
  async albaran(b) {
    const [c, p] = await of(b, 'albaranes');
    await p.getByRole('button', { name: 'Nuevo albarán' }).click();
    await p.getByRole('textbox', { name: 'Título', exact: true }).fill('Tornillería');
    await p.getByRole('textbox', { name: 'Proveedor', exact: true }).fill('Ferretería de prueba');
    await p.getByRole('textbox', { name: 'Importe sin IVA', exact: true }).fill('19,9');
    await p.getByRole('textbox', { name: 'Añadir incidencia por nombre o número', exact: true }).fill('grifo');
    await p.waitForTimeout(300);
    await p.screenshot({ path: V + 'e-alb.png' });
    await p.locator('.sugiere li button').first().click();
    await p.getByRole('button', { name: 'Guardar' }).click();
    ok('albarán creado', await ve(p, 'Tornillería'));
    ok('importe', await ve(p, '19,90 €'));
    await p.waitForTimeout(500);
    await p.locator('.it', { hasText: 'Tornillería' }).click();
    await p.locator('.ficha input[type=file]').setInputFiles([
      { name: 'Uno.pdf', mimeType: 'application/pdf', buffer: PDF },
      {
        name: 'Datos.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('Ref;Unid\nA;2\n'),
      },
    ]);
    ok('dos archivos', await hasta(async () => (await p.locator('.ficha .docs li').count()) === 2));
    await p.getByRole('button', { name: /Datos.csv/ }).click();
    ok('la hoja se ve', !!(await p.waitForSelector('.hoja td').catch(() => 0)));
    await p.screenshot({ path: V + 'e-hoja.png' });
    await p.getByRole('button', { name: 'Cerrar' }).last().click();
    await p.screenshot({ path: V + 'e-alb2.png' });
    await p.getByRole('button', { name: 'Dar de baja' }).click();
    await p.getByRole('button', { name: 'Dar de baja' }).last().click();
    ok('baja', await hasta(async () => (await p.locator('.it', { hasText: 'Tornillería' }).count()) === 0));
    await p.getByRole('button', { name: 'Deshacer' }).click();
    ok('recupera', await hasta(async () => (await p.locator('.it', { hasText: 'Tornillería' }).count()) === 1));
    await p.getByRole('button', { name: 'Informe' }).click();
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.getByRole('button', { name: 'Descargar' }).click()]);
    ok('informe', fsn.statSync(await d.path()).size > 2000, d.suggestedFilename());
    fsn.copyFileSync(await d.path(), V + 'albaranes.pdf');
    await p.goto(L.URLB + '#/historico');
    await p.waitForTimeout(1500);
    const [e] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.getByRole('button', { name: 'Informe' }).click()]);
    ok('evidencias', fsn.statSync(await e.path()).size > 2000, e.suggestedFilename());
    fsn.copyFileSync(await e.path(), V + 'evidencias.pdf');
    await p
      .getByLabel('Buscar')
      .first()
      .fill('4501322')
      .catch(() => p.locator('.barra input').fill('4501322'));
    ok('busca por aviso', await hasta(async () => (await p.locator('.it').count()) === 1));
    return c;
  },
  async tecnico(b) {
    const c = await L.ctx(b),
      p = await L.tecnico(c, 'Marta Souto', 'VGO');
    p.setDefaultTimeout(7000);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await p.waitForTimeout(900);
    await p.locator('.abre', { hasText: 'Puerta que no' }).first().click();
    await p.waitForTimeout(600);
    const x = await p.locator('.ficha').innerText();
    ok('el técnico no ve dinero', !/€|Coste|Venta|resupuesto/.test(x), (x.match(/.*(€|Coste|Venta|resupuesto).*/) ?? [''])[0]);
    await c.setOffline(true);
    await p.waitForTimeout(300);
    await p.getByRole('button', { name: 'Añadir material' }).click();
    await p.getByRole('textbox', { name: 'Material', exact: true }).fill('memb');
    await p.waitForTimeout(200);
    await p.locator('.sugiere li button').first().click();
    await p.getByRole('textbox', { name: 'Cantidad', exact: true }).fill('1,5');
    await p.locator('.sugiere').scrollIntoViewIfNeeded();
    await p.screenshot({ path: V + 'e-tmat.png' });
    await p.getByRole('button', { name: 'Apuntar' }).click();
    ok('material sin cobertura', await ve(p.locator('.gastos'), 'Membrana de fluxor'));
    await p.getByLabel('Inicio').fill('09:10');
    await p.getByLabel('Fin', { exact: true }).fill('10:40');
    await p.getByLabel('Nota para el informe').fill('Bisagra cambiada');
    await p.getByLabel('Fin', { exact: true }).focus();
    ok('suma horas', await ve(p, '1 h 30 min'));
    await p.screenshot({ path: V + 'e-thoras.png' });
    const q = p.getByRole('textbox', { name: 'Mensaje', exact: true });
    await q.click();
    await q.pressSequentially('Mira esto @iag');
    await p.waitForTimeout(300);
    await p.screenshot({ path: V + 'e-tmenc.png' });
    await p.locator('.elige button', { hasText: 'Iago' }).first().click();
    await p.getByRole('button', { name: /Enviar/ }).click();
    await c.setOffline(false);
    ok(
      'todo llega',
      await hasta(async () => {
        const d = JSON.stringify(await fs('aeropuertos/VGO/trabajos/t-puerta'));
        return /Membrana/.test(d) && /09:10/.test(d) && /Bisagra/.test(d);
      }, 25000),
    );
    const c2 = await L.ctx(b),
      i = await L.tecnico(c2, 'Iago Pena');
    ok('aviso al nombrado', await hasta(async () => (await i.locator('.campana i').count()) === 1));
    await i.locator('.campana').click();
    await i.waitForTimeout(500);
    await i.screenshot({ path: V + 'e-avisos.png' });
    await i.locator('.avs button').first().click();
    ok(
      'abrir lo limpia',
      await hasta(async () => !((await fs('personas/iago/avisos?pageSize=60')).documents ?? []).some((d) => val(d, 'trabajo') === 't-puerta')),
    );
    c.errs.push(...c2.errs.filter((x) => !/localStorage/.test(x)));
    return c;
  },
};
(async () => {
  const b = await L.abre(),
    q = process.argv.slice(2),
    k = q.length ? q : Object.keys(R);
  // De uno en uno: el código de 6 cifras no vale dos veces.
  for (const n of k) {
    try {
      const c = await R[n](b);
      const e = c.errs.filter((x) => !/ERR_INTERNET|localStorage|Could not reach|webchannel|40[0139]/i.test(x));
      if (e.length) {
        mal++;
        console.log('CONSOLA', n, e.slice(0, 4));
      }
    } catch (e) {
      mal++;
      console.log('ROTO', n, e.message.split('\n').slice(0, 4).join(' '));
      for (const c of b.contexts())
        for (const p of c.pages())
          if (n)
            await p
              .screenshot({
                path: V + `x-${n}-${p.url().split('#')[1]?.replace(/\W/g, '') || 'i'}.png`,
              })
              .catch(() => {});
    }
  }
  console.log('fallos', mal);
  process.exitCode = mal ? 1 : 0;
  await b.close();
})();
