const L = require('./base.cjs'),
  V = require('./mapa.cjs');
const q = process.argv.slice(2);
let mal = 0;
const ok = (c, t) => {
  console.log(c ? '  bien' : '  MAL ', t);
  if (!c) mal++;
};
const of = async (b) => {
  const c = await V.nuevo(b, {
      ancho: 1440,
      alto: 900,
      extra: { deviceScaleFactor: 1 },
    }),
    p = await L.oficina(c);
  p.setDefaultTimeout(8000);
  await p.locator('.lado .seg button', { hasText: 'IBZ' }).click();
  await p.waitForTimeout(500);
  p.C = c;
  return p;
};
const zona = async (p, z) => {
  await p.goto(L.URLB + '#/revisiones');
  await p.locator('.zona-f', { hasText: z }).click();
  await p.locator('.apt', { hasText: 'Superficie' }).first().waitFor();
};
const dato = async (p, k) =>
  p
    .locator('.datos', { hasText: k })
    .first()
    .innerText()
    .catch(() => '');
const R = {
  async contorno(b) {
    const p = await of(b);
    await zona(p, 'Z-11');
    const sup = async () => (await p.locator('body').innerText()).match(/Superficie\s+([\d.,]+\s\S+)/i)?.[1];
    const a = await sup();
    await p.getByRole('button', { name: 'Editar zona' }).click();
    await p.getByRole('button', { name: 'Cambiar contorno' }).click();
    await p.waitForTimeout(900);
    await p.screenshot({ path: __dirname + '/capturas/r6_cont.png' });
    const pt = await p.evaluate(() => {
      const c = [...document.querySelectorAll('.plena .mapa svg circle')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 9);
      const m = c[0];
      return m && [m.x + m.width / 2, m.y + m.height / 2, c.length];
    });
    console.log('   puntos', pt);
    await p.mouse.move(pt[0], pt[1]);
    await p.mouse.down();
    await p.mouse.move(pt[0] - 60, pt[1] - 50, { steps: 8 });
    await p.mouse.up();
    await p.waitForTimeout(200);
    await p.screenshot({ path: __dirname + '/capturas/r6_cont2.png' });
    await p.locator('.plena').getByRole('button', { name: 'Seguir' }).click();
    await p.getByRole('button', { name: 'Mover nombre' }).click();
    await p.waitForTimeout(700);
    const m = await p.locator('.plena .mapa').boundingBox();
    await p.mouse.click(m.x + m.width / 2 + 20, m.y + m.height / 2 + 10);
    await p.waitForTimeout(300);
    await p.locator('dialog,.ficha').getByRole('button', { name: 'Guardar', exact: true }).last().click();
    await p.waitForTimeout(1800);
    const d = await sup();
    ok(a && d && a !== d, `cambiar el contorno cambia la superficie: ${a} → ${d}`);
    await p.getByRole('button', { name: 'Editar zona' }).click();
    await p.getByRole('button', { name: 'Quitar del plano' }).click();
    await p.getByLabel('Motivo').fill('Prueba');
    await p.locator('dialog').getByRole('button', { name: 'Quitar', exact: true }).last().click();
    await p.waitForTimeout(1500);
    await p.goto(L.URLB + '#/revisiones');
    await p.waitForTimeout(500);
    ok(!(await p.locator('.zona-f', { hasText: 'Z-11' }).count()), 'se quita del plano');
  },
  async reglas(b) {
    const p = await of(b);
    await p.goto(L.URLB + '#/revisiones');
    await p.waitForSelector('.zona-f');
    await p.waitForTimeout(1500); // que lleguen también las fichas del mes
    const n = async () => (await p.locator('.zona-f').allInnerTexts()).join('|');
    const a = await n();
    await p.goto(L.URLB + '#/mapa');
    const cambia = async (v) => {
      await p.getByRole('button', { name: 'Reglas' }).click();
      const i = p.getByLabel('Lo desbrozado cuenta durante');
      const w = await i.inputValue();
      await i.fill(v);
      await p.locator('.ficha footer .b1').click();
      await p.waitForTimeout(1500);
      return w;
    };
    const w = await cambia('0,5');
    console.log(
      '   avisa:',
      await p
        .locator('.ficha [role=alert]')
        .innerText()
        .catch(() => 'no'),
    );
    if (await p.locator('.ficha footer .b1').count()) {
      await p.getByLabel('Lo desbrozado cuenta durante').fill('7');
      await p.locator('.ficha footer .b1').click();
      await p.waitForTimeout(1500);
    }
    await p.goto(L.URLB + '#/revisiones');
    await p.waitForTimeout(500);
    ok((await n()) !== a, 'las reglas cambian el estado de las zonas');
    await p.goto(L.URLB + '#/mapa');
    await cambia(w);
    await p.goto(L.URLB + '#/revisiones');
    await p.waitForTimeout(500);
    const z = await n(),
      dif = a.split('|').filter((x, i) => x !== z.split('|')[i]);
    ok(z === a, 'y al volver a como estaban, igual que antes' + (dif.length ? ': ' + dif.join(' / ').replace(/\s+/g, ' ') : ''));
  },
  async entrega(b) {
    const p = await of(b);
    await p.goto(L.URLB + '#/partes');
    await p.getByRole('group', { name: 'Documento' }).getByRole('button', { name: 'Limpieza', exact: true }).click();
    await p.waitForTimeout(1200);
    const f = p.locator('.parte-f', { hasText: 'Por entregar' }).last();
    const t = await f.locator('strong').innerText(),
      F = p.locator('.parte-f').filter({
        has: p.locator('strong', { hasText: new RegExp('^' + t + '$') }),
      });
    await f.locator('.b1').click();
    await p.getByRole('button', { name: 'Marcar entregado' }).click();
    await p.waitForTimeout(2500);
    ok(/Entregado/.test(await F.innerText()), 'marcar entregado: ' + t);
    const h = await p.evaluate(() => 0);
    await p.goto(L.URLB + '#/historico');
    await p.waitForTimeout(500);
    await p.evaluate(() => 0);
    const dia = String(parseInt(t.replace(/\D+/g, ''))).padStart(2, '0');
    await p.goto(L.URLB + '#/partes');
    await p.waitForTimeout(300);
    const id = 'm-tv-limpieza-' + new Date().toISOString().slice(0, 8) + dia;
    await p.goto(L.URLB + '#/trabajos/' + id);
    await p.waitForSelector('.ficha footer,.ficha .apt');
    await p.getByRole('button', { name: 'Reabrir' }).click();
    await p.getByLabel('Motivo').fill('Faltaba una fila');
    await p.locator('dialog').getByRole('button', { name: 'Reabrir' }).last().click();
    await p.waitForTimeout(1500);
    await p.goto(L.URLB + '#/partes');
    await p.waitForTimeout(500);
    await p.getByRole('group', { name: 'Documento' }).getByRole('button', { name: 'Limpieza', exact: true }).click();
    await p.waitForTimeout(1200);
    ok(/Sin cerrar/.test(await F.innerText()), 'reabierto, sale sin cerrar');
    await p.goto(L.URLB + '#/trabajos/' + id);
    await p.waitForSelector('.ficha footer');
    const c = p.locator('.ficha footer .b1');
    await c.click();
    await p.waitForTimeout(600);
    const d = p.locator('dialog.preg .b1,dialog .b1').last();
    if (await p.getByRole('button', { name: 'Sin foto' }).count()) {
      await p.getByRole('button', { name: 'Sin foto' }).click();
      await p.waitForTimeout(300);
      await p.locator('dialog textarea,dialog input').last().fill('No hace falta');
      await p.locator('dialog .b1').last().click();
    }
    await p.waitForTimeout(1800);
    await p.goto(L.URLB + '#/partes');
    await p.waitForTimeout(500);
    await p.getByRole('group', { name: 'Documento' }).getByRole('button', { name: 'Limpieza', exact: true }).click();
    await p.waitForTimeout(1200);
    const x = await F.innerText();
    ok(/Cambió después/.test(x), 'cerrado otra vez, avisa de que cambió: ' + x.replace(/\s+/g, ' '));
    await F.getByRole('button', { name: /Ver el entregado/ }).click();
    await p.waitForTimeout(1500);
    await p.screenshot({ path: __dirname + '/capturas/r6_viejo.png' });
    await p
      .getByRole('button', { name: /^(Quitar|Borrar)/ })
      .last()
      .click();
    await p.waitForTimeout(500);
    const y = p
      .locator('dialog')
      .getByRole('button', { name: /^(Quitar|Borrar)/ })
      .last();
    if (await y.count()) await y.click();
    await p.waitForTimeout(1800);
    ok(/Por entregar/.test(await F.innerText()), 'quitar el entregado');
  },
  async logo(b) {
    const p = await of(b);
    await p.goto(L.URLB + '#/partes');
    await p.getByRole('button', { name: 'Datos del contrato' }).click();
    await p.locator('.ficha input[type=file]').setInputFiles(__dirname + '/../../publico/icono-512.png');
    await p.getByText('Cargado. Sale arriba').waitFor();
    await p.locator('.ficha footer .b1').click();
    await p.waitForSelector('.ficha', { state: 'detached' });
    await p.getByRole('group', { name: 'Documento' }).getByRole('button', { name: 'RGS02' }).click();
    await p.waitForTimeout(1000);
    await p.locator('.parte-f .b1:not(:disabled)', { hasText: 'Ver' }).first().click();
    await p.waitForTimeout(2500);
    await p.screenshot({ path: __dirname + '/capturas/r6_logo.png' });
    ok(true, 'logotipo cargado (ver captura)');
  },
  async tabla(b) {
    const p = await of(b);
    await p.goto(L.URLB + '#/mantenimientos');
    await p
      .getByRole('button', { name: /Nueva ficha/ })
      .first()
      .click();
    await p.waitForSelector('.ficha');
    await p.getByLabel('Nombre', { exact: true }).fill('Repaso inventado');
    await p.getByLabel('Añadir', { exact: true }).selectOption('tabla');
    await p.locator('.ficha').getByRole('button', { name: 'Añadir', exact: true }).click();
    await p.waitForTimeout(300);
    const e = p.locator('.edita-b');
    await e.locator('textarea.alta').fill('A1; Puerta norte\nA2; Puerta sur; sin luz');
    await e
      .locator('input')
      .first()
      .fill('Puertas')
      .catch(() => {});
    await p.screenshot({ path: __dirname + '/capturas/r6_tabla.png' });
    await p.getByRole('button', { name: /Guardar ficha/ }).click();
    await p.waitForSelector('.ficha', { state: 'detached' });
    await p.screenshot({ path: __dirname + '/capturas/r6_tabla2.png' });
    await p.waitForTimeout(1500);
    ok((await p.getByText('Repaso inventado').count()) > 0, 'ficha nueva con tabla');
  },
  async dia(b) {
    const p = await of(b);
    await p.goto(L.URLB + '#/historico');
    await p.waitForTimeout(800);
    await p
      .getByRole('button', { name: 'Vegetación' })
      .first()
      .click()
      .catch(() => {});
    await p.locator('.kpis button', { hasText: 'Completados' }).click();
    await p.waitForTimeout(300);
    await p
      .locator('.suelta .it', { hasText: /Desbroce Z-/ })
      .first()
      .click();
    await p.waitForSelector('.ficha');
    const t = await p.locator('.ficha h1,.ficha h2').first().innerText();
    await p
      .getByRole('button', { name: /Corregir/ })
      .first()
      .click();
    const HOY = new Intl.DateTimeFormat('sv', {
      timeZone: 'Europe/Madrid',
    }).format(new Date());
    const D = new Date(Date.parse(HOY) - 6 * 864e5).toISOString().slice(0, 10);
    await p.locator('dialog input[type=date]').last().fill(D);
    if (await p.locator('dialog').getByLabel('Motivo').count()) await p.locator('dialog').getByLabel('Motivo').fill('Fue antes');
    await p.locator('dialog .b1').last().click();
    await p.waitForTimeout(1500);
    const z = t.match(/[ZVT]-\d+/)[0];
    await zona(p, z);
    ok(
      (await p.locator('.regs').last().innerText()).includes(D.slice(8) + '/' + D.slice(5, 7)) ||
        (await p.locator('.regs').last().innerText()).includes(D.split('-').reverse().join('/')),
      `corregir el día (${D}) llega al historial de ${z}`,
    );
  },
};
(async () => {
  const b = await L.abre();
  const todas = q.length ? q : Object.keys(R);
  const haz = (l) =>
    Promise.all(
      l.map(async (k) => {
        try {
          await R[k](b);
          console.log(k, 'hecho');
        } catch (e) {
          mal++;
          console.log('MAL', k, e.message.slice(0, 450));
          for (const c of b.contexts())
            for (const p of c.pages())
              if (p.C && k) p._k || ((p._k = k), await p.screenshot({ path: `${__dirname}/capturas/r6_mal_${k}.png` }).catch(() => {}));
        }
      }),
    );
  await haz(todas.filter((k) => k !== 'reglas'));
  await haz(todas.filter((k) => k === 'reglas')); // sola: compara el estado de todas las zonas antes y después
  console.log(mal ? `${mal} fallos` : 'todo bien');
  await b.close();
})();
