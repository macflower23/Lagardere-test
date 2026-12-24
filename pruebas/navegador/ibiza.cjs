const L = require('./base.cjs'),
  V = require('./mapa.cjs');
const q = process.argv.slice(2);
let mal = 0;
const ok = (c, t) => {
  console.log(c ? '  bien' : '  MAL ', t);
  if (!c) mal++;
};
const HOY = new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid' }).format(new Date());
const raya = async (p, x0, y0, x1, y1) => {
  const m = await p.locator('.plena .mapa').boundingBox(),
    X = m.x + m.width / 2,
    Y = m.y + m.height / 2;
  await p.mouse.move(X + x0, Y + y0);
  await p.mouse.down();
  await p.mouse.move(X + x1, Y + y1, { steps: 14 });
  await p.mouse.up();
  await p.waitForTimeout(150);
};
const of = async (b, correo) => {
  const c = await V.nuevo(b, {
      ancho: 1440,
      alto: 900,
      extra: { deviceScaleFactor: 1 },
    }),
    p = await L.oficina(c, correo);
  p.setDefaultTimeout(9000);
  if (!correo || /oficina|jefe/.test(correo))
    await p
      .locator('.lado .seg button', { hasText: 'IBZ' })
      .click()
      .catch(() => {});
  await p.waitForTimeout(600);
  return [p, c];
};
const te = async (b, n) => {
  const c = await V.nuevo(b, { extra: { deviceScaleFactor: 1 } }),
    p = await L.tecnico(c, n);
  p.setDefaultTimeout(9000);
  await p.waitForTimeout(1200);
  return [p, c];
};
const zona = async (p, z) => {
  await p.goto(L.URLB + '#/revisa');
  await p.locator('.zona-f', { hasText: z }).click();
  await p.waitForSelector('.ficha .acciones');
};
const R = {
  async abandona(b) {
    const [p] = await te(b, 'Neus');
    const n0 = await p.evaluate(() => location.hash);
    await zona(p, 'Z-13');
    await p.getByRole('button', { name: 'Apuntar desbroce' }).click();
    await p.waitForSelector('.mini');
    await p.waitForTimeout(400);
    await p.goto(L.URLB + '#/hoy');
    await p.waitForTimeout(1500);
    await p.goto(L.URLB + '#/buscar');
    await p.getByLabel('Buscar trabajos').fill('Z-13');
    await p.waitForTimeout(600);
    ok(!(await p.locator('.pila .abre', { hasText: 'Desbroce Z-13' }).count()), 'cerrar sin marcar no deja trabajo pendiente');
  },
  async sinred(b) {
    const [p, c] = await te(b, 'Neus');
    await zona(p, 'Z-12');
    await p.waitForTimeout(500);
    await c.setOffline(true);
    await p.getByRole('button', { name: 'Apuntar desbroce' }).click();
    await p.waitForSelector('.mini');
    await p.getByRole('button', { name: 'Marcar parte' }).click();
    await p.waitForTimeout(900);
    await raya(p, -50, -10, 50, -10);
    const pin = await p.locator('.plena header p').textContent();
    await p.locator('.plena').getByRole('button', { name: 'Guardar' }).click();
    await p.waitForTimeout(400);
    await p.locator('.ficha footer .b1').click();
    await p.waitForTimeout(900);
    const z = await p.locator('.zona-f', { hasText: 'Z-12' }).innerText();
    ok(/Hecho (?!0 )\d+ %/.test(z) && z.includes(HOY.split('-').reverse().join('/')), `sin cobertura la zona cuenta en el móvil: ${pin}`);
    await p.goto(L.URLB + '#/mas');
    await p.waitForTimeout(500);
    ok(
      (await p
        .locator('.pie i')
        .innerText()
        .catch(() => '')) === '3',
      'avisa de que hay tres cambios por enviar',
    );
    await c.setOffline(false);
    await p.waitForTimeout(3500);
    ok(/Todo enviado/i.test(await p.locator('body').innerText()), 'al volver la cobertura se envía solo');
    const [o] = await of(b);
    await o.goto(L.URLB + '#/revisiones');
    const zo = await o.locator('.zona-f', { hasText: 'Z-12' }).innerText();
    ok(zo.replace(/\s+/g, ' ') === z.replace(/\s+/g, ' '), 'la oficina ve lo mismo que el móvil');
  },
  async choque(b) {
    const [o] = await of(b);
    await o.goto(L.URLB + '#/mapa');
    await o.getByRole('button', { name: 'Planificar un día' }).click();
    await o.waitForTimeout(700);
    await o.locator('.rotulo', { hasText: 'Z-05' }).click();
    await o.waitForTimeout(1200);
    ok(/zona/.test(await o.locator('.asigna p').innerText()), 'la oficina planifica tocando');
    const [[p], [r]] = await Promise.all([te(b, 'Neus'), te(b, 'Marta')]);
    const ab = async (x) => {
      await x.goto(L.URLB + '#/buscar');
      await x.getByLabel('Buscar trabajos').fill('Z-05');
      await x.locator('.pila .abre', { hasText: 'Desbroce Z-05' }).first().click();
      await x.getByRole('button', { name: 'Marcar parte' }).click();
      await x.waitForTimeout(900);
    };
    await Promise.all([ab(p), ab(r)]);
    await raya(p, -60, 60, 60, 60);
    await raya(r, -60, -20, 60, -20);
    const m = async (x) => Number((await x.locator('.plena header p').textContent()).split(' ')[0].replace('.', ''));
    const a = await m(p),
      d = await m(r);
    await p.locator('.plena').getByRole('button', { name: 'Guardar' }).click();
    await p.waitForTimeout(700);
    await r.locator('.plena').getByRole('button', { name: 'Guardar' }).click();
    await p.waitForTimeout(2500);
    const f = Number((await p.locator('.ficha').innerText()).match(/([\d.]+) de [\d.]+ m² desbrozados/)?.[1].replace('.', ''));
    await r.waitForTimeout(500);
    console.log('   r ve', (await r.locator('.ficha').innerText()).match(/.*desbrozados.*/)?.[0], '| p ve', f);
    await p.screenshot({ path: __dirname + '/capturas/cho_p.png' });
    await r.screenshot({ path: __dirname + '/capturas/cho_r.png' });
    ok(f === a + d, `dos personas pintan a la vez y se suman: ${a} + ${d} = ${f}`);
  },
  async parte(b) {
    const [p] = await te(b, 'Neus');
    await p.goto(L.URLB + '#/hoy/s-tv-limpieza-0_' + HOY);
    await p.waitForSelector('.tabla-p');
    await p.locator('.nom-t').first().click();
    await p
      .getByRole('button', { name: /baches: Sí/i })
      .first()
      .click();
    await p.waitForTimeout(300);
    await p
      .locator('.nom-t')
      .first()
      .click()
      .catch(() => {});
    await p.waitForTimeout(150);
    if (!(await p.getByRole('button', { name: 'Crear un aviso de esto' }).count())) await p.locator('.nom-t').first().click();
    if (await p.getByRole('button', { name: 'Crear un aviso de esto' }).count()) {
      await p.getByRole('button', { name: 'Crear un aviso de esto' }).first().click();
      await p.waitForTimeout(500);
      await p.getByRole('button', { name: 'Enviar aviso' }).click();
      await p.waitForTimeout(1200);
      ok(true, 'de una fila sale un aviso');
      await p.goto(L.URLB + '#/hoy/s-tv-limpieza-0_' + HOY);
      await p.waitForSelector('.tabla-p');
    } else ok(false, 'no hay botón de aviso en la fila');
    await p.getByRole('button', { name: 'Marcar lo que falta como bien' }).click();
    await p.waitForTimeout(500);
    const h = p.locator('.ficha input[type=time]');
    if (await h.count()) {
      await h.nth(0).fill('07:00');
      await h.nth(1).fill('09:15');
      await h.nth(1).blur();
    }
    await p.waitForTimeout(300);
    console.log('   pie:', await p.locator('.ficha footer').innerText());
    await p.locator('.ficha footer .b1,.ficha footer button').first().click();
    await p.waitForTimeout(700);
    if (await p.getByRole('button', { name: 'Sin foto' }).count()) {
      await p.getByRole('button', { name: 'Sin foto' }).click();
      await p.waitForTimeout(400);
      const t = p.locator('dialog textarea,dialog input');
      if (await t.count()) {
        await t.first().fill('No hace falta');
        await p.locator('dialog .b1').click();
      }
    }
    await p.waitForTimeout(1800);
    const [o] = await of(b);
    await o.goto(L.URLB + '#/partes');
    await o.getByRole('group', { name: 'Documento' }).getByRole('button', { name: 'Limpieza', exact: true }).click();
    await o.waitForTimeout(1200);
    const f = await o.locator('.parte-f').first().innerText();
    ok(/Por entregar/.test(f) && /Neus/.test(f), 'el parte cerrado sale en la oficina: ' + f.replace(/\s+/g, ' '));
  },
  async cierraotro(b) {
    // Dos personas abren la misma zona; una cierra sin marcar nada y la otra sigue con lo suyo
    const abre = async (p, ruta) => {
      await p.goto(L.URLB + ruta);
      await p.locator('.zona-f').last().click();
      await p.getByRole('button', { name: 'Apuntar desbroce' }).click();
      await p.waitForSelector('.mini');
    };
    const [p] = await te(b, 'Neus'),
      [q] = await of(b);
    await abre(p, '#/revisa');
    await p.waitForTimeout(1500);
    await abre(q, '#/revisiones');
    await q.getByRole('button', { name: 'Marcar parte' }).click();
    await q.waitForSelector('.plena');
    await p.locator('.ficha .red[aria-label=Cerrar]').last().click();
    await p.waitForTimeout(2500);
    ok((await q.locator('.plena').count()) === 1, 'si otra persona cierra sin marcar, lo mío sigue abierto');
  },
  async permisos(b) {
    const [p] = await of(b, 'visor@ejemplo.test');
    const t = await p.locator('body').innerText();
    await p.goto(L.URLB + '#/partes');
    await p.waitForTimeout(600);
    const n = await p
      .getByRole('button', {
        name: /Marcar entregado|Datos del contrato|Planificar un día|Dibujar/,
      })
      .count();
    ok(!n, 'quien solo mira no puede tocar partes ni plano');
    const [m] = await te(b, 'Neus');
    await m.goto(L.URLB + '#/partes');
    await m.waitForSelector('.parte-f').catch(() => {});
    const q = await m.getByRole('button', { name: /Marcar entregado|Datos del contrato/ }).count();
    ok((await m.locator('.parte-f').count()) > 0 && !q, 'el técnico consulta los partes, sin tocarlos');
  },
};
(async () => {
  const b = await L.abre();
  // De uno en uno: casi todos los hace la misma persona, y en la vida real no está en ocho móviles a la vez.
  for (const k of q.length ? q : Object.keys(R))
    try {
      await R[k](b);
      console.log(k, 'hecho');
    } catch (e) {
      mal++;
      console.log('MAL', k, e.message.slice(0, 500));
    }
  console.log(mal ? `${mal} fallos` : 'todo bien');
  await b.close();
})();
