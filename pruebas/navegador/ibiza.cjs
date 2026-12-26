// Ibiza en el móvil: apuntar desbroces, sin cobertura, dos personas a la vez, el parte de limpieza y quién puede qué
const L = require('./base.cjs'),
  V = require('./mapa.cjs'),
  { hasta, si, val } = L;
const q = process.argv.slice(2);
let mal = 0;
const ok = (c, t) => {
  console.log(c ? '  bien' : '  MAL ', t);
  if (!c) mal++;
};
const HOY = new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid' }).format(new Date());
const ficha = (p) => p.locator('section.ficha').last(),
  capa = (p) => p.locator('dialog[open]').last(),
  /** La tarjeta de una zona, por su código exacto */
  fact = (p, z) => p.locator('article.fact').filter({ has: p.locator('.num', { hasText: new RegExp(`^${z}$`) }) }),
  cm = async (p) => Number((await p.locator('.plena .cuanto p').textContent()).split('·')[1].replace(/[^\d]/g, ''));
/** Pinta de lado a lado en el plano y espera a que cuente */
const raya = async (p, x0, y0, x1, y1) => {
  const antes = await p.locator('.plena .cuanto p').textContent(),
    m = await p.locator('.plena .mapa').boundingBox(),
    X = m.x + m.width / 2,
    Y = m.y + m.height / 2;
  await p.mouse.move(X + x0, Y + y0);
  await p.mouse.down();
  await p.mouse.move(X + x1, Y + y1, { steps: 14 });
  await p.mouse.up();
  await hasta(async () => (await p.locator('.plena .cuanto p').textContent()) !== antes, 5000);
};
const marcaParte = async (p) => {
  await p.getByRole('button', { name: 'Marcar parte' }).click();
  await p.locator('.plena .cuanto').waitFor();
  await L.quieta(p);
};
const of = async (b, correo) => {
  const c = await V.nuevo(b, {
      ancho: 1440,
      alto: 900,
      extra: { deviceScaleFactor: 1 },
    }),
    p = await L.oficina(c, correo);
  p.setDefaultTimeout(30000);
  await L.aer(p, 'IBZ');
  return [p, c];
};
const te = async (b, n) => {
  const c = await V.nuevo(b, { extra: { deviceScaleFactor: 1 } }),
    p = await L.tecnico(c, n, 'IBZ');
  p.setDefaultTimeout(30000);
  return [p, c];
};
/** La ficha de una zona, desde la lista de Revisiones */
const zona = async (p, z) => {
  await L.va(p, (await p.locator('.tec').count()) ? 'revisa' : 'revisiones');
  await p.locator('.busca input').fill(z);
  await fact(p, z).locator('.num').click();
  await ficha(p).getByRole('button', { name: 'Ver en el plano' }).waitFor();
};
const apunta = async (p) => {
  await ficha(p).getByRole('button', { name: 'Apuntar desbroce' }).click();
  await p.locator('.mini').waitFor();
};
const cerrada = (p) => L.sinEl(p.locator('section.ficha'));
const buscaT = async (p, t) => {
  await L.va(p, 'buscar');
  await p.locator('input[type=search]').fill(t);
};
const tx = (stringValue) => ({ stringValue }),
  mapa = (fields) => ({ mapValue: { fields } }),
  foto = (p, n) => L.foto(p, 'ibz-' + n);
/** Un trabajo de prueba, copiado de otro con lo que cambie. `tipo`: si el de copiar depende de la fecha, otro de esa ficha */
const clona = async (de, id, x = {}, tipo) => {
  const d = tipo ? (await L.lista('aeropuertos/IBZ/trabajos')).find((t) => val(t, 'tipo') === tipo && val(t, 'abierto')) : await L.fs('aeropuertos/IBZ/trabajos/' + de);
  await L.ponfs('aeropuertos/IBZ/trabajos/' + id, { ...d.fields, id: tx(id), serie: tx(''), ...x });
};
const R = {
  async abandona(b) {
    const [p] = await te(b, 'Neus');
    await zona(p, 'Z-13');
    await apunta(p);
    await L.quieta(p);
    await L.va(p, 'hoy');
    const suyos = async () => (await L.lista('aeropuertos/IBZ/trabajos')).filter((t) => val(t, 'zonaId') === 'z-expro' && val(t, 'abierto') && !t.fields.baja?.mapValue);
    ok(await hasta(async () => !(await suyos()).length), 'cerrar sin marcar no lo deja abierto en el servidor');
    await buscaT(p, 'Z-13');
    await si(p.getByText('Ningún trabajo coincide'), 5000);
    ok(!(await p.locator('.tar[data-k]', { hasText: 'Z-13' }).count()), 'cerrar sin marcar no deja trabajo pendiente');
  },
  async sinred(b) {
    const [p, c] = await te(b, 'Neus');
    await zona(p, 'Z-12');
    await c.setOffline(true);
    await apunta(p);
    await marcaParte(p);
    await raya(p, -50, -10, 50, -10);
    const pin = await p.locator('.plena .cuanto p').innerText();
    await p.locator('.plena').getByRole('button', { name: 'Guardar' }).click();
    await L.sinEl(p.locator('.plena'));
    const completa = ficha(p).locator('footer .b1');
    await hasta(async () => /Completar/.test(await completa.innerText()));
    await completa.click();
    await hasta(async () => !(await p.locator('.mini').count()));
    await L.va(p, 'revisa');
    await p.locator('.busca input').fill('Z-12');
    const lee = async (x) => (await fact(x, 'Z-12').innerText()).replace(/\s+/g, ' '),
      fecha = HOY.split('-').reverse().join('/');
    ok(await hasta(async () => /(?<!\d)[1-9]\d* %/.test(await lee(p)) && (await lee(p)).includes(fecha)), `sin cobertura la zona cuenta en el móvil: ${pin}. ${await lee(p)}`);
    const z = await lee(p);
    const globo = p.locator('.pegada .globo');
    ok(await hasta(async () => /^3/.test(await globo.innerText().catch(() => ''))), 'avisa de que hay tres cambios por enviar: ' + (await globo.innerText().catch(() => 'nada')));
    await L.va(p, 'mas');
    ok(/3/.test(await p.locator('.opt', { hasText: 'Envíos' }).innerText()), 'y en Más, Envíos dice lo mismo');
    await zona(p, 'Z-20');
    await ficha(p).getByRole('button', { name: 'Medir altura' }).click();
    await capa(p).getByLabel('Altura media, en cm').fill('12');
    await capa(p).getByRole('button', { name: 'Guardar' }).click();
    ok(await si(p.locator('.toast', { hasText: 'Z-20: 12 cm. Se enviará solo' }), 5000), 'una altura medida sin cobertura dice que saldrá sola');
    await L.va(p, 'mas');
    await c.setOffline(false);
    ok(await L.sinEl(globo, 45000), 'al volver la cobertura se envía solo');
    ok(!/por enviar/i.test(await p.locator('.opt', { hasText: 'Envíos' }).innerText()), 'y no queda nada por enviar');
    const [o] = await of(b);
    await L.va(o, 'revisiones');
    await o.locator('.busca input').fill('Z-12');
    ok(await hasta(async () => (await lee(o)) === z), `la oficina ve lo mismo que el móvil: ${await lee(o)}`);
  },
  async choque(b) {
    const [o] = await of(b);
    const zid = val((await L.lista('aeropuertos/IBZ/zonas')).find((z) => val(z, 'codigo') === 'Z-27'), 'id');
    await L.va(o, 'mapa');
    await o.getByRole('button', { name: 'Planificar un día' }).click();
    const E = o.locator('.elegidos');
    await E.waitFor();
    await L.quieta(o);
    const antes = await E.locator('b').first().innerText();
    await o.locator('.rotulo', { hasText: 'Z-27' }).click();
    ok(await hasta(async () => /zona/.test(await E.locator('b').first().innerText()) && (await E.locator('b').first().innerText()) !== antes), 'la oficina planifica tocando: ' + (await E.locator('b').first().innerText()));
    await E.getByRole('button', { name: 'Asignar' }).click();
    ok(await si(o.locator('.toast', { hasText: /zonas? para hoy/ })), 'y al asignar dice para cuándo');
    const suyo = async () => (await L.lista('aeropuertos/IBZ/trabajos')).find((t) => val(t, 'zonaId') === zid && val(t, 'abierto') && val(t, 'previsto') === HOY && !t.fields.baja?.mapValue);
    ok(await hasta(async () => !!(await suyo())), 'el desbroce queda puesto para hoy');
    const id = val(await suyo(), 'id');
    const [[p], [r]] = await Promise.all([te(b, 'Neus'), te(b, 'Marta')]);
    const ab = async (x) => {
      await buscaT(x, 'Z-27');
      await L.de(x, id).locator('.num').click();
      await marcaParte(x);
    };
    await Promise.all([ab(p), ab(r)]);
    await raya(p, -60, 60, 60, 60);
    await raya(r, -60, -20, 60, -20);
    const a = await cm(p),
      d = await cm(r);
    ok(a > 0 && d > 0, `cada uno marca lo suyo: ${a} y ${d}`);
    const hecho = async (x) => Number((await x.locator('.hecho-z').innerText()).match(/([\d.]+) m² de [\d.]+ desbrozados/)?.[1].replace(/\./g, ''));
    await p.locator('.plena').getByRole('button', { name: 'Guardar' }).click();
    await L.sinEl(p.locator('.plena'));
    await r.locator('.plena').getByRole('button', { name: 'Guardar' }).click();
    await L.sinEl(r.locator('.plena'));
    await hasta(async () => (await hecho(p)) === a + d);
    const f = await hecho(p);
    ok(f === a + d, `dos personas pintan a la vez y se suman: ${a} + ${d} = ${f}`);
    ok(await hasta(async () => (await hecho(r)) === f), 'y los dos ven lo mismo');
    await p.screenshot({ path: __dirname + '/capturas/cho_p.png' });
    await r.screenshot({ path: __dirname + '/capturas/cho_r.png' });
    // Neus, sin red, escribe una nota y cambia el estado. Mientras, Marta lo cambia también: al volver, quien choca es Marta y no la propia Neus, que ha tocado el trabajo la última
    const E2 = (x, e) => ficha(x).getByRole('radio', { name: e });
    await p.context().setOffline(true);
    await ficha(p).getByLabel('Nota', { exact: true }).fill('Medio camino');
    await ficha(p).getByLabel('Nota', { exact: true }).blur();
    await E2(p, 'En curso').click();
    await E2(r, 'Sin material').click();
    await capa(r).getByRole('textbox').fill('Hilo de nailon');
    await capa(r).getByRole('button', { name: 'Guardar' }).click();
    const en = (k) => async () => val(await L.fs(`aeropuertos/IBZ/trabajos/${id}`), k);
    ok(await hasta(async () => (await en('estado')()) === 'material'), 'Marta lo deja sin material');
    await p.context().setOffline(false);
    await ficha(p).locator('.franja-r').click({ timeout: 60000 });
    await ficha(p).getByRole('button', { name: /^Abrir:/ }).click();
    const dice = ficha(p).locator('.choque');
    await dice.waitFor();
    ok((await en('informe')()) === 'Medio camino' && /lo de Marta Souto/.test(await dice.innerText()) && !/Neus/.test(await ficha(p).locator('.cuerpo').innerText()), 'el choque nombra a quien cambió el estado: ' + (await ficha(p).locator('.nota').innerText()).replace(/\n/g, ' '));
    await ficha(p).getByRole('button', { name: 'Dejar lo suyo' }).click();
    await L.sinEl(ficha(p).locator('.franja-r'));
  },
  /** Lo que quedó sin hacer o ya está puesto otro día se dice, y no se pone dos veces sin preguntar */
  async otrodia(b) {
    const [p] = await of(b),
      dia = (n) => new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid' }).format(Date.now() + n * 864e5),
      cod = Object.fromEntries((await L.lista('aeropuertos/IBZ/zonas')).map((z) => [val(z, 'id'), val(z, 'codigo')])),
      suyos = async (z) => (await L.lista('aeropuertos/IBZ/trabajos')).filter((t) => val(t, 'zonaId') === z && /^(corte|desbroce)$/.test(val(t, 'labor')) && val(t, 'abierto') && !t.fields.baja?.mapValue),
      viejo = (await L.lista('aeropuertos/IBZ/trabajos')).find((t) => val(t, 'labor') === 'corte' && val(t, 'abierto') && (val(t, 'hasta') || val(t, 'previsto')) < HOY),
      zv = val(viejo, 'zonaId'),
      cv = cod[zv],
      era = val(viejo, 'previsto'),
      E = p.locator('.elegidos'),
      fila = (z) => p.locator('.toca .opt', { hasText: z }),
      planifica = async (n) => {
        await L.va(p, 'mapa');
        await p.getByRole('button', { name: /^Planificar/ }).first().click();
        await E.locator('button.b2').first().click();
        await ficha(p).getByRole('radio', { name: 'Otro día' }).click();
        await ficha(p).getByLabel('Fecha').fill(dia(n));
        await ficha(p).locator('footer .b1').click();
        await L.sinEl(p.locator('section.ficha'));
        await fila('T-').first().waitFor();
        await L.quieta(p);
      };
    await planifica(75);
    ok(new RegExp(`Quedó sin hacer el ${era.slice(8)}/${era.slice(5, 7)}`).test(await fila(cv).innerText()), 'la lista dice lo que quedó sin hacer: ' + (await fila(cv).innerText()).replace(/\s+/g, ' '));
    ok(await p.locator('.toca .opt').evaluateAll((l) => new Set(l.map((x) => x.offsetHeight)).size === 1 && l.every((x) => x.scrollHeight <= x.clientHeight + 1)), 'y todas las filas miden lo mismo');
    await L.foto(p, 'ibz-otrodia');
    await fila(cv).click();
    await capa(p).getByRole('button', { name: /^Pasarlo al/ }).waitFor();
    ok(/quedó sin hacer/.test(await capa(p).locator('h1').innerText()) && (await fila(cv).getAttribute('aria-checked')) === 'false', 'al marcarlo pregunta antes: ' + (await capa(p).locator('.cuerpo').innerText()).replace(/\n/g, ' '));
    await capa(p).getByRole('button', { name: /^Pasarlo al/ }).click();
    ok(await hasta(async () => (await fila(cv).getAttribute('aria-checked')) === 'true'), 'y entonces queda marcado');
    await E.getByRole('button', { name: 'Asignar' }).click();
    const t = p.locator('.toast', { hasText: '1 tramo para' });
    await t.hover(); // Con el ratón encima no se va
    ok((await si(t)) && (await hasta(async () => ((l) => l.length === 1 && val(l[0], 'id') === val(viejo, 'id') && val(l[0], 'previsto') === dia(75))(await suyos(zv)))), 'pasa el mismo, no hay dos');
    await t.getByRole('button', { name: 'Deshacer' }).click();
    ok(await hasta(async () => ((l) => l.length === 1 && val(l[0], 'previsto') === era)(await suyos(zv))), 'y deshacer lo devuelve a su día');
    // Uno puesto a más de dos semanas, que el aparato no lleva encima
    await planifica(76);
    const libre = p.locator('.toca .opt', { hasText: 'Z-', hasNotText: /Quedó|Ya puest|En marcha/ }).first(),
      cz = /Z-\d+/.exec(await libre.innerText())[0],
      zz = Object.keys(cod).find((k) => cod[k] === cz);
    await libre.click();
    await E.getByRole('button', { name: 'Asignar' }).click();
    ok(await hasta(async () => (await suyos(zz)).some((x) => val(x, 'previsto') === dia(76))), `${cz} queda puesta a 76 días`);
    await p.reload();
    await p.waitForSelector('.app');
    await planifica(75);
    const primeras = async () => (await p.locator('.toca .opt').allInnerTexts()).slice(0, 12).join();
    ok(await hasta(async () => !(await primeras()).includes(cz), 15000), `${cz} ya no sale entre lo primero`);
    await p.locator('.toca .mas-l').click();
    ok(await hasta(async () => /Ya puesta el/.test(await fila(cz).innerText()), 9000), 'al volver a entrar, un día cercano a ese dice que ya está puesta y va al final: ' + (await fila(cz).innerText()).replace(/\s+/g, ' '));
    await fila(cz).click();
    await capa(p).getByRole('button', { name: 'Cancelar' }).click();
    ok((await fila(cz).getAttribute('aria-checked')) === 'false', 'cancelar no la marca');
    await p.getByRole('button', { name: 'Terminar' }).click();
    // Lo mismo desde la ficha de la zona
    await zona(p, cz);
    await ficha(p).getByRole('button', { name: 'Planificar', exact: true }).click();
    await capa(p).getByLabel('Día').fill(dia(74));
    ok(await si(capa(p).getByText(/Ya puesta el/), 8000), 'la ficha de la zona también lo dice');
    await hasta(() => capa(p).locator('footer .b1').isEnabled());
    await capa(p).locator('footer .b1').click();
    await capa(p).getByRole('button', { name: /^Pasarla al/ }).click();
    ok(await hasta(async () => ((l) => l.length === 1 && val(l[0], 'previsto') === dia(74))(await suyos(zz))), 'y la pasa a ese día sin poner otra');
  },
  /** Con algo elegido y sin asignar, irse por cualquier lado pregunta lo mismo que «Terminar» */
  async salirPlano(b) {
    const [p] = await of(b), E = p.locator('.elegidos'), P = () => capa(p).getByText('¿Salir sin asignar?'), M = () => p.locator('.toca .opt[aria-checked=true]').allInnerTexts().then((l) => l.join()), menu = p.locator('nav').getByRole('button', { name: 'Resumen', exact: true }).or(p.locator('nav').getByRole('link', { name: 'Resumen', exact: true })).first();
    const empieza = async () => { await L.va(p, 'mapa'); if (!(await p.locator('.toca').isVisible())) await p.getByRole('button', { name: /^Planificar/ }).first().click(); await p.locator('.toca .opt[aria-checked=false]').first().click(); await E.waitFor(); };
    const vias = { 'cambiar de aeropuerto': [() => p.getByRole('button', { name: /Vigo/ }).or(p.getByRole('radio', { name: /Vigo/ })).first().click(), async () => /Vigo/.test(await p.locator(':is([aria-checked=true],[aria-pressed=true]):visible').allInnerTexts().then((l) => l.join()))], 'otra entrada del menú': [() => menu.click(), () => /#\/inicio/.test(p.url())], '«atrás»': [() => p.goBack(), () => p.getByRole('button', { name: /^Planificar/ }).first().isVisible()] };
    for (const [via, [va, llega]] of Object.entries(vias).reverse()) {
      await empieza();
      const antes = await M();
      await va();
      ok(await si(P(), 5000), `${via} con algo elegido: pregunta`);
      await capa(p).getByRole('button', { name: 'Cancelar' }).click();
      await L.sinEl(P());
      ok((await E.isVisible()) && /#\/mapa/.test(p.url()) && (await M()) === antes, 'y al quedarse sigue lo elegido, en el mismo sitio');
      await p.waitForTimeout(600); // la ventana cerrada devuelve su paso del historial
      await va();
      await capa(p).getByRole('button', { name: 'Salir', exact: true }).click();
      ok((await hasta(llega, 8000)) && (await L.sinEl(E)), 'y al salir, llega a donde iba');
    }
    // Sin nada elegido no se pregunta: «atrás» deja de planificar y no se sale del plano
    await L.aer(p, 'IBZ'); await L.va(p, 'mapa');
    await p.getByRole('button', { name: /^Planificar/ }).first().click();
    await p.locator('.toca').waitFor();
    await p.goBack();
    ok((await L.sinEl(p.locator('.toca'))) && /#\/mapa/.test(p.url()) && !(await P().isVisible()), 'sin nada elegido, «atrás» solo deja de planificar');
  },
  /** Planificar un día desde el plano: el plano entero a la vista, lo que tiene cada día y cada uno, y zonas y tramos por su nombre */
  async reparte(b) {
    const [p] = await of(b),
      T = (await L.lista('aeropuertos/IBZ/trabajos')).filter((t) => !t.fields.baja?.mapValue),
      dia = (n) => new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid' }).format(Date.now() + n * 864e5),
      /** El día en que cuenta: hecho, el suyo; sin hacer, el último que tiene */
      cuenta = (t) => (val(t, 'abierto') ? (val(t, 'sinFecha') ? '' : val(t, 'hasta') || val(t, 'previsto')) : (t.fields.completado?.mapValue?.fields?.dia?.stringValue ?? val(t, 'cerrado') ?? val(t, 'previsto'))),
      en = (d) => T.filter((t) => cuenta(t) === d),
      M = p.locator('.plano .mapa'),
      /** Cuánto se sale el dibujo por los lados, con el margen de los trazos */
      sale = () => M.evaluate((m) => { const r = m.getBoundingClientRect(), l = [...m.querySelectorAll('.formas path')].map((x) => x.getBoundingClientRect()).filter((x) => x.width); return Math.max(r.left - Math.min(...l.map((x) => x.left)), Math.max(...l.map((x) => x.right)) - r.right); });
    await L.va(p, 'mapa');
    await M.locator('.rotulo').first().waitFor();
    for (const [ancho, alto] of [[1440, 900], [820, 1180]]) {
      await p.setViewportSize({ width: ancho, height: alto });
      await L.quieta(p);
      await p.getByRole('button', { name: /^Planificar/ }).first().click();
      await p.locator('.toca').waitFor();
      ok(await hasta(async () => (await sale()) < 24, 4000), `a ${ancho}, al salir la lista el plano se vuelve a encuadrar entero (${Math.round(await sale())})`);
      await p.getByRole('button', { name: 'Terminar' }).click();
      ok(await hasta(async () => (await sale()) < 24, 4000), 'y al irse, también');
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.getByRole('button', { name: /^Planificar/ }).first().click();
    const E = p.locator('.elegidos'),
      Q = p.locator('.toca .opt[aria-checked=false]'),
      acerca = M.getByRole('button', { name: 'Acercar' });
    for (let i = 0; i < 4; i++) await acerca.click();
    const tramo = Q.filter({ hasText: /T-\d+/, hasNotText: /Quedó sin hacer|Ya puest/ }).first(),
      cual = /T-\d+/.exec(await tramo.innerText())[0];
    await tramo.click();
    ok(await si(M.locator('.rotulo.puesta', { hasText: cual }), 4000), `al marcar ${cual} en la lista, el plano va a ella`);
    await E.locator('button.b2').first().click();
    const D = p.locator('.dias-z .opt');
    ok(await hasta(async () => /trabajo|Libre|sigue/.test(await D.nth(1).innerText())), 'cada día dice lo que tiene');
    const dicen = await D.locator('em').allInnerTexts(),
      son = Array.from({ length: 7 }, (_, i) => en(dia(i)).length);
    ok(son.every((n, i) => (n ? new RegExp(`^${n} trabajos?$`).test(dicen[i]) : !/trabajo/.test(dicen[i]))), `y es lo que hay en el servidor: ${dicen.slice(0, 7).join(', ')}`);
    // Un día en que alguien lleva algo que no es de vegetación también está ocupado
    const k = Array.from({ length: 6 }, (_, i) => i + 1).find((i) => en(dia(i)).some((t) => t.fields.tecnicos?.mapValue.fields?.neus));
    await D.nth(k).click();
    await ficha(p).locator('footer .b1').click();
    await L.sinEl(p.locator('section.ficha'));
    await E.locator('button.b2').nth(1).click();
    const n = en(dia(k)).filter((t) => t.fields.tecnicos?.mapValue.fields?.neus).length,
      neus = ficha(p).getByRole('radio', { name: /Neus/ });
    ok(await hasta(async () => new RegExp(`\\b${n} trabajos? ese día`).test(await neus.innerText())), `y cada técnico, lo suyo: ${(await neus.innerText()).replace(/\n/g, ' ')}`);
    await neus.click();
    await ficha(p).locator('footer .b1').click();
    await L.sinEl(p.locator('section.ficha'));
    await E.getByRole('button', { name: 'Asignar' }).click();
    const av = p.locator('.toast', { hasText: 'Neus' });
    ok((await si(av)) && /(^| y )1 tramo para/.test((await av.innerText()).trim()), 'el aviso llama tramo a un tramo: ' + (await av.innerText()).replace(/\n/g, ' '));
    await av.getByRole('button', { name: 'Deshacer' }).click();
  },
  /** Pasar el dedo por lo hecho hace poco lo dice sin tapar ninguna herramienta */
  async freno(b) {
    const [p] = await te(b, 'Neus');
    await p.setViewportSize({ width: 360, height: 740 });
    await zona(p, 'Z-10');
    await apunta(p);
    await marcaParte(p);
    const F = p.locator('.plena .freno'),
      m = await p.locator('.plena .mapa').boundingBox();
    for (let y = m.y + 60; y < m.y + m.height - 60 && !(await F.count()); y += 16) {
      await p.mouse.move(m.x + 30, y);
      await p.mouse.down();
      await p.mouse.move(m.x + m.width - 80, y, { steps: 10 });
      await p.mouse.up();
    }
    ok(/Eso se hizo ayer/.test(await F.innerText()) && !(await p.locator('.toast').count()), 'lo hecho ayer lo dice sobre el plano');
    ok(
      await p.locator('.plena > footer').evaluate((f) => [...f.querySelectorAll('button')].every((x) => { const r = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })),
      'y no tapa ninguna herramienta',
    );
    await p.locator('.plena .mapa').focus();
    await p.keyboard.press('ArrowRight');
    const pisa = await p.evaluate(() => { const [a, b, m] = ['.freno', '.ayuda-t', '.mapa'].map((x) => document.querySelector('.plena ' + x).getBoundingClientRect()); return { vista: getComputedStyle(document.querySelector('.plena .ayuda-t')).visibility, entre: Math.round(a.top - b.bottom), dentro: b.top > m.top + m.height / 2 }; });
    ok(pisa.vista === 'visible' && pisa.entre >= 0 && pisa.dentro, `con el teclado, la ayuda no pisa ese aviso (${pisa.entre} px entre los dos)`);
    await p.waitForTimeout(6500);
    ok(await F.count(), 'ni se va antes de poder leerlo');
    const antes = await cm(p);
    await F.getByRole('button', { name: 'Pintarlo igual' }).click();
    for (let y = m.y + m.height / 2 - 100; y < m.y + m.height / 2 + 40 && (await cm(p)) <= antes; y += 20) {
      await p.mouse.move(m.x + 30, y);
      await p.mouse.down();
      await p.mouse.move(m.x + m.width - 80, y, { steps: 10 });
      await p.mouse.up();
    }
    ok(!(await F.count()) && (await cm(p)) > antes, 'y «Pintarlo igual» deja pintarlo');
    // El día en que se hizo no se envía hasta completar: al salir y volver sigue puesto
    await p.locator('.plena').getByRole('button', { name: 'Guardar' }).click();
    await L.sinEl(p.locator('.plena'));
    const dia = ficha(p).getByLabel('Día en que se hizo'),
      ayer = new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid' }).format(Date.now() - 864e5),
      suyo = new URL(p.url()).hash;
    await dia.fill(ayer);
    await p.goBack();
    await cerrada(p);
    await p.evaluate((h) => (location.hash = h), suyo);
    await dia.waitFor();
    ok((await dia.inputValue()) === ayer, 'y el día puesto no se pierde al salir');
    // Marcar el sitio de un aviso: la única instrucción se lee entera
    while (await p.locator('section.ficha').count()) await L.cierra(p);
    await p.locator('.pegada button', { hasText: 'Avisar' }).click();
    await ficha(p).getByRole('button', { name: 'Marcar en el plano' }).click();
    await p.locator('.plena .mapa').click({ position: { x: 150, y: 260 } });
    const que = p.locator('.plena header p');
    ok((await hasta(async () => /Marcado/.test(await que.innerText()))) && (await que.evaluate((x) => x.scrollWidth <= x.clientWidth)), 'a 360 la instrucción de marcar el sitio se lee entera: ' + (await que.innerText()));
  },
  async parte(b) {
    const [p] = await te(b, 'Neus'),
      id = 's-tv-limpieza-0_' + HOY,
      f = ficha(p);
    await L.va(p, 'hoy/' + id);
    await p.locator('.tabla-p').waitFor();
    const fila = p.locator('.fila-t').first();
    if (!(await fila.locator('.mas-t').count())) await (await fila.locator('.marca-f').count() ? fila.locator('.marca-f').click({ force: true }) : fila.locator('.nom-t').click()); // también en la flecha
    await fila.getByRole('button', { name: /baches: Sí/i }).click();
    ok(await si(fila.getByRole('button', { name: 'Crear un aviso de esto' })), 'lo que está mal ofrece crear un aviso');
    await L.quieta(p);
    await fila.getByRole('button', { name: 'Crear un aviso de esto' }).click();
    ok(await si(ficha(p).getByRole('button', { name: 'Enviar aviso' })), 'con el formulario ya relleno');
    await ficha(p).getByRole('button', { name: 'Enviar aviso' }).click();
    ok(await hasta(async () => (await p.locator('section.ficha').count()) === 1), 'de una fila sale un aviso');
    ok(await hasta(async () => (await L.lista('aeropuertos/IBZ/trabajos')).some((t) => val(t, 'labor') === 'aviso' && /baches/i.test(val(t, 'titulo')))), 'y llega al servidor');
    await L.va(p, 'hoy/' + id);
    await p.getByRole('button', { name: 'Marcar lo que falta como bien' }).click();
    ok(await si(p.locator('.toast', { hasText: 'casillas marcadas' })), 'marca de una vez lo que falta');
    await f.getByLabel('Empieza').fill('07:00');
    await f.getByLabel('Empieza').blur();
    await f.getByLabel('Termina').fill('09:15');
    await f.getByLabel('Termina').blur();
    const pie = f.locator('footer .b1');
    if (!(await hasta(async () => /Completar/.test(await pie.innerText()), 4000))) {
      await f.getByRole('button', { name: 'Sin foto' }).click();
      await capa(p).getByLabel('Motivo').fill('No hace falta');
      await capa(p).locator('.b1').click();
    }
    ok(await hasta(async () => /Completar/.test(await pie.innerText())), 'el pie deja completar: ' + (await pie.innerText()));
    await pie.click();
    await cerrada(p);
    ok(await hasta(async () => (await L.lista('aeropuertos/IBZ/trabajos')).some((t) => val(t, 'id') === id && val(t, 'estado') === 'completado')), 'el parte queda cerrado');
    const [o] = await of(b);
    await L.va(o, 'partes');
    await o.getByRole('group', { name: 'Documento' }).getByRole('button', { name: /Limpieza/ }).click();
    const linea = o.locator('.an-parte').filter({ hasText: new RegExp(`^\\D+ ${Number(HOY.slice(8))}(?!\\d)`) }).first();
    await linea.waitFor();
    const t = (await linea.innerText()).replace(/\s+/g, ' ');
    ok(/Por entregar/.test(t) && /Neus/.test(t), 'el parte cerrado sale en la oficina: ' + t);
  },
  async cierraotro(b) {
    // Dos personas abren la misma zona; una cierra sin marcar nada y la otra sigue con lo suyo
    const [p] = await te(b, 'Neus'),
      [w] = await of(b);
    await zona(p, 'Z-09');
    await apunta(p);
    await hasta(async () => (await L.lista('aeropuertos/IBZ/trabajos')).some((t) => val(t, 'zonaId') === 'z-campo-n' && val(t, 'abierto')));
    await zona(w, 'Z-09');
    await apunta(w);
    await marcaParte(w);
    await p.locator('section.ficha .cierra').last().click();
    await cerrada(p);
    await hasta(async () => (await L.lista('aeropuertos/IBZ/trabajos')).some((t) => val(t, 'zonaId') === 'z-campo-n' && t.fields.baja?.mapValue));
    await w.waitForTimeout(1500);
    ok((await w.locator('.plena').count()) === 1 && (await w.locator('.plena .cuanto').isVisible()), 'si otra persona cierra sin marcar, lo mío sigue abierto');
  },
  async dibujo(b) {
    const [p] = await of(b),
      P = p.locator('.plena'),
      M = P.locator('.mapa'),
      n = (x) => hasta(async () => (await P.locator('header p').innerText()).startsWith(x), 4000),
      k = async (...l) => {
        for (const x of l) await p.keyboard.press(x);
      },
      /** Dónde está cada punto del contorno, respecto a la cruz del centro */
      lejos = () =>
        P.locator('.mapa').evaluate((m) => {
          const r = m.getBoundingClientRect();
          return Math.min(...[...m.querySelectorAll('.formas > circle')].map((c) => Math.hypot(+c.getAttribute('cx') - r.width / 2, +c.getAttribute('cy') - r.height / 2)));
        });
    await L.va(p, 'mapa');
    await p.locator('.plano .mapa .rotulo').first().waitFor();
    await p.getByRole('button', { name: 'Nuevo', exact: true }).first().click();
    await p.locator('.menu').getByText('Zona', { exact: true }).click();
    await M.focus();
    await k('Enter');
    ok(await n('1 punto'), 'Intro pone un punto en la cruz');
    ok(await P.locator('.cruz-t').isVisible() && (await P.locator('.ayuda-t').isVisible()), 'se ven la cruz y qué hace cada tecla');
    await k('ArrowRight', 'ArrowRight', 'Enter', 'ArrowDown', 'ArrowDown', ' ', 'ArrowLeft', 'Enter');
    ok(await n('4 puntos'), 'las flechas mueven el plano y se dibuja sin ratón');
    await k('Backspace');
    ok(await n('3 puntos'), 'Retroceso quita el último');
    await P.getByRole('button', { name: 'Seguir' }).focus();
    await k('Enter');
    await ficha(p).getByRole('button', { name: 'Contorno' }).focus();
    await k('Enter');
    await M.waitFor();
    await L.quieta(p);
    await hasta(async () => Number.isFinite(await lejos()));
    await M.focus();
    await k('Enter');
    // Si la cruz cae en el claro de en medio, añade uno y son cuatro.
    ok(await si(P.locator('.ayuda-t', { hasText: /^Punto \d de [34]\./ })), 'Intro coge un punto y dice cuál: ' + (await P.locator('.ayuda-t').innerText()));
    await k('ArrowRight', 'ArrowDown');
    ok(await hasta(async () => (await lejos()) < 2, 4000), 'y el punto va con la cruz');
    await k('Enter', 'ArrowRight', 'ArrowRight');
    ok(await hasta(async () => (await lejos()) > 30, 4000), 'hasta soltarlo');
    await P.getByRole('button', { name: 'Cancelar' }).focus();
    await k('Enter');
    if (await si(capa(p), 2500)) await capa(p).locator('.b1').click();
    await ficha(p).getByRole('button', { name: 'Cancelar' }).click();
    if (await si(capa(p), 2500)) await capa(p).locator('.b1').click();
    ok(await cerrada(p), 'y se puede dejar sin guardar');
    // Pintar lo desbrozado, igual
    await zona(p, 'Z-14');
    await ficha(p).getByRole('button', { name: 'Apuntar desbroce' }).click();
    await marcaParte(p);
    await M.focus();
    await k('Enter');
    ok(await hasta(async () => (await cm(p)) > 0, 4000), 'Intro pinta el cuadro de la cruz');
    const uno = await cm(p);
    await k('Shift+ArrowRight', 'Shift+ArrowRight');
    ok(await hasta(async () => (await cm(p)) > uno, 4000), 'y con Mayúsculas se pinta al pasar');
    // Elegir zonas para un día: el lector dice cuáles van y cuánto suman
    await L.va(p, 'mapa');
    await p.getByRole('button', { name: 'Planificar un día' }).click();
    // Una que no esté puesta otro día: de esas se pregunta antes
    const sola = /[ZT]-\d+/.exec(await p.locator('.toca .opt[aria-checked=false]').filter({ hasText: 'Z-', hasNotText: /Quedó|Ya puest|En marcha/ }).first().innerText())[0],
      z = p.locator('.rotulo[aria-pressed=false]', { hasText: sola }).first(),
      dicho = p.locator('p.sr[role=status]').filter({ hasText: /zona/ }),
      ya = await dicho.innerText(),
      cual = await z.getAttribute('aria-label');
    await z.focus();
    await k('Enter');
    ok((await hasta(async () => (await dicho.innerText()) !== ya, 4000)) && /\d zonas?.*m²/.test(await dicho.innerText()), 'al elegir una zona se dice cuánto va: ' + (await dicho.innerText()));
    ok((await p.locator(`.rotulo[aria-label="${cual}"]`).first().getAttribute('aria-pressed')) === 'true', 'y la zona consta como elegida');
  },
  async permisos(b) {
    const [p] = await of(b, 'visor@ejemplo.test');
    for (const r of ['partes', 'mapa', 'revisiones']) {
      await L.va(p, r);
      const n = await p.getByRole('button', { name: /Marcar entregado|Datos de los documentos|Planificar|Dibujar|^Nuevo$|^Medir / }).count();
      ok(!n, 'quien solo mira no puede tocar ' + r);
    }
    const [m] = await te(b, 'Neus');
    await L.va(m, 'partes');
    ok(await si(m.locator('.an-parte')), 'el técnico consulta los partes');
    ok(!(await m.getByRole('button', { name: /Marcar entregado|Datos de los documentos/ }).count()), 'sin tocarlos');
    await m.locator('.an-parte:not(:disabled)').first().click();
    if (await si(m.locator('.docu .paginas canvas'), 20000)) ok(!(await m.locator('.docu').getByRole('button', { name: /Marcar entregado|Quitar/ }).count()), 'y al abrir uno tampoco puede entregarlo');
    await L.va(m, 'plano');
    await m.locator('.plano .mapa').waitFor();
    ok(!(await m.getByRole('button', { name: /Planificar|Reglas/ }).count()), 'ni planifica desde el plano');
    // Deja una zona para un día, sin poder dársela a nadie: el servidor no se lo admitiría
    await zona(m, 'Z-15');
    await ficha(m).getByRole('button', { name: 'Planificar' }).click();
    await capa(m).waitFor();
    ok(!(await capa(m).getByText('Técnico', { exact: true }).count()), 'quien no planifica no ve el campo del técnico');
    // Sin sitio en el móvil no se guarda, y se dice en la propia ventana
    await m.evaluate(() => { const P = IDBObjectStore.prototype; window.mete = P.add; P.add = () => { throw new Error('lleno'); }; });
    await capa(m).getByRole('button', { name: 'Planificar' }).click();
    ok((await si(capa(m).getByRole('alert').getByText(/No se ha podido guardar/), 5000)) && !(await m.locator('.toast').count()), 'si no se puede guardar, lo dice la ventana y no un aviso detrás de ella');
    await m.evaluate(() => { IDBObjectStore.prototype.add = window.mete; });
    await capa(m).getByRole('button', { name: 'Planificar' }).click();
    const zid = val((await L.lista('aeropuertos/IBZ/zonas')).find((z) => val(z, 'codigo') === 'Z-15'), 'id');
    ok((await L.sinEl(m.locator('dialog[open]'))) && (await hasta(async () => (await L.lista('aeropuertos/IBZ/trabajos')).some((t) => val(t, 'zonaId') === zid && val(t, 'previsto') === HOY))), 'y la zona queda puesta');
  },
  /** Con «Faltan» puesto, lo que se completa no se va de debajo del dedo */
  async faltan(b) {
    const [p, c] = await te(b, 'Neus'),
      quien = { por: tx('neus'), nombre: tx('Neus Ferrer'), en: tx(new Date().toISOString()) },
      cm = Object.fromEntries([1, 2, 3, 4].map((n) => [`rgs02.f${n}.cm`, mapa({ ...quien, valor: { integerValue: '9' } })]));
    await clona('', 'x-alturas', { previsto: tx(HOY), respuestas: mapa(cm) }, 'tv-rgs02');
    await p.goto(L.URLB + '#/hoy/x-alturas');
    const F = ficha(p),
      filas = F.locator('.tabla-p .fila-t'),
      filtro = F.getByRole('group', { name: 'Qué filas se ven' }).getByRole('button', { name: /^Faltan/ }),
      n = async () => Number(/\d+/.exec(await filtro.innerText())[0]),
      nombre = () => filas.first().locator('strong').innerText();
    await filtro.click();
    const antes = await n(),
      visto = filas.first().locator('button.bien');
    await visto.scrollIntoViewIfNeeded();
    const caja = await visto.boundingBox(),
      toca = () => p.touchscreen.tap(caja.x + caja.width / 2, caja.y + caja.height / 2);
    await toca();
    ok(await hasta(async () => (await n()) === antes - 1, 5000), `al completar una fila, la cuenta baja al momento: de ${antes} a ${await n()}`);
    ok((await nombre()) === 'Franja 1' && (await visto.getAttribute('aria-pressed')) === 'true', 'y la fila sigue en su sitio, con su visto: ' + (await nombre()));
    await p.waitForTimeout(250);
    await toca();
    await p.waitForTimeout(600);
    ok((await filas.nth(1).locator('button.bien').getAttribute('aria-pressed')) === 'false' && (await nombre()) === 'Franja 1', 'un doble toque no marca la fila de al lado');
    await toca();
    await hasta(async () => (await n()) === antes - 1, 5000);
    await foto(p, 'faltan');
    await filtro.click();
    ok((await hasta(async () => (await nombre()) === 'Franja 2', 5000)) && (await filas.count()) === antes - 1, 'al volver a tocar «Faltan» se quita lo ya hecho');
    await L.quita('aeropuertos/IBZ/trabajos/x-alturas');
    return c.errs;
  },
  /** El aviso a medias aguanta una recarga, con sus fotos, y lo largo no se corta */
  async avisar(b) {
    const [p, c] = await te(b, 'Neus'),
      abre = async () => {
        await p.locator('.pegada').getByRole('button', { name: 'Avisar', exact: true }).click();
        await ficha(p).locator('textarea').first().waitFor();
        await L.quieta(p);
      },
      que = () => ficha(p).getByLabel(/^Qué has visto/),
      largo = 'Hay un socavón de más de un metro junto al camino perimetral, justo donde giran los camiones, y la tierra de alrededor está suelta y se va abriendo poco a poco hacia el cuadro de riego, hace falta vallarlo esta misma tarde antes de que pase la siguiente cuadrilla';
    await abre();
    await que().fill('x'.repeat(129));
    ok(!(await ficha(p).getByText(/de 160/).count()), 'sin acercarse al tope no hay contador');
    await que().fill('x'.repeat(130));
    ok(await si(ficha(p).getByText('130 de 160 letras'), 3000), 'desde 130 letras dice cuántas van');
    await que().fill('');
    // Pegar o dictar mete el texto de una vez
    await que().focus();
    await p.evaluate((t) => document.execCommand('insertText', false, t), largo);
    ok((await que().inputValue()) === largo, 'pegado de una vez, no se pierde nada');
    ok(await si(ficha(p).getByText(/pasa a «Más detalle»/), 3000), 'y dice dónde irá lo que no cabe');
    await ficha(p).getByRole('button', { name: 'Peligro', exact: true }).click();
    await ficha(p).getByRole('button', { name: 'Aviso', exact: true }).click();
    await ficha(p).getByRole('button', { name: 'FOVS', exact: true }).click();
    await ficha(p).getByRole('button', { name: 'Hacer foto' }).click();
    await p.locator('.disp:enabled').click();
    await ficha(p).locator('.foto img').waitFor();
    await foto(p, 'avisar-largo');
    await p.waitForTimeout(300);
    await p.reload();
    await p.locator('.pegada').waitFor();
    await abre();
    ok((await que().inputValue()) === largo && (await ficha(p).getByRole('button', { name: 'FOVS', exact: true }).getAttribute('aria-pressed')) === 'true', 'tras recargar, el aviso sigue como estaba');
    ok(await hasta(async () => ficha(p).locator('.foto img').evaluateAll((l) => l.length === 1 && l[0].naturalWidth > 0), 5000), 'y con su foto');
    await L.aer(p, 'IBZ');
    await ficha(p).getByRole('button', { name: 'Enviar aviso' }).click();
    ok(await si(p.locator('.toast', { hasText: 'Aviso enviado' }), 20000), 'se envía');
    const t = (await L.lista('aeropuertos/IBZ/trabajos')).find((x) => val(x, 'titulo').startsWith('Hay un socavón'));
    const [ti, de] = [val(t, 'titulo'), val(t, 'descripcion')];
    ok(ti.length <= 160 && ti.endsWith('…') && de.startsWith('…') && `${ti.slice(0, -1)} ${de.slice(1)}` === largo, `el título se corta por una palabra entera y lo demás va en el detalle: «${ti.slice(-24)}» «${de.slice(0, 24)}»`);
    ok(await hasta(async () => Object.keys((await L.fs('aeropuertos/IBZ/trabajos/' + val(t, 'id'))).fields.fotos.mapValue.fields ?? {}).length === 1), 'con la foto');
    await abre();
    ok((await que().inputValue()) === '' && !(await ficha(p).locator('.foto').count()), 'y enviado, el siguiente empieza en blanco');
    await que().fill('Algo que no se manda');
    await ficha(p).locator('.cierra').click();
    await capa(p).getByRole('button', { name: 'Salir' }).click();
    await cerrada(p);
    await abre();
    ok((await que().inputValue()) === '', 'lo descartado no vuelve');
    await que().fill('Sin mandar');
    await p.waitForTimeout(200);
    await p.reload();
    await p.locator('.pegada').waitFor();
    await L.va(p, 'mas');
    await p.getByRole('button', { name: /Cerrar sesión/ }).click();
    await capa(p).getByRole('button', { name: /Cerrar sesión/ }).click();
    await p.getByRole('button', { name: 'Acceso de técnicos' }).waitFor();
    ok(await p.evaluate(async () => !sessionStorage.length && !(await caches.keys()).includes('fotos-a-medias')), 'al cerrar sesión no queda nada del aviso en el móvil');
    await L.quita('aeropuertos/IBZ/trabajos/' + val(t, 'id'));
    return c.errs;
  },
  /** Lo que me asignaron y me han quitado no sigue diciendo que es mío */
  async retirado(b) {
    const av = (t, x) => L.ponfs('personas/neus/avisos/' + t, { ap: tx('IBZ'), trabajo: tx(t), modulo: tx('vegetacion'), tipo: tx('asignado'), texto: tx(''), titulo: tx(x), por: tx('Jefe de proyecto'), en: tx(new Date().toISOString()) });
    await clona('i-fovs', 'x-suyo', { titulo: tx('Asignado de verdad'), tecnicos: mapa({ neus: tx('Neus Ferrer') }) });
    await clona('i-fovs', 'x-quitado', { titulo: tx('Asignado y quitado') });
    await av('x-suyo', 'Asignado de verdad');
    await av('x-quitado', 'Asignado y quitado');
    await av('x-lejos', 'De más adelante');
    const [p, c] = await te(b, 'Neus'),
      campana = p.locator('.cab').getByRole('button', { name: /^Notificaciones/ }),
      hay = (await L.lista('personas/neus/avisos')).length,
      cuantas = async () => Number(/\d+/.exec(await campana.getAttribute('aria-label'))?.[0] ?? 0);
    ok(await hasta(async () => (await cuantas()) === hay - 1, 10000), `el globo no cuenta lo que ya no es suyo: ${await cuantas()} de ${hay}`);
    await campana.click();
    const l = p.locator('.cajon');
    await l.locator('.opt').first().waitFor();
    ok((await l.getByText('Asignado de verdad').count()) === 1 && (await l.getByText('De más adelante').count()) === 1, 'lo suyo sigue, y lo que no está cargado también');
    ok(!(await l.getByText('Asignado y quitado').count()) && (await l.locator('header').innerText()).includes(`${hay - 1} sin ver`), 'la lista dice lo mismo que el globo');
    await foto(p, 'retirado');
    await L.pon('aeropuertos/IBZ/trabajos/x-quitado', { tecnicos: mapa({ neus: tx('Neus Ferrer') }) });
    ok(await si(l.getByText('Asignado y quitado'), 10000), 'si se lo vuelven a dar, vuelve a salir');
    for (const t of ['x-suyo', 'x-quitado', 'x-lejos']) await L.quita('personas/neus/avisos/' + t);
    for (const t of ['x-suyo', 'x-quitado']) await L.quita('aeropuertos/IBZ/trabajos/' + t);
    return c.errs;
  },
  /** Lo cerrado sin cobertura llega horas después: se enseña cuándo se hizo */
  async hora(b) {
    const cierra = (id, titulo, movil, en) => clona('i-fovs', id, { titulo: tx(titulo), estado: tx('completado'), abierto: { booleanValue: false }, cerrado: tx(HOY), tecnicos: mapa({ neus: tx('Neus Ferrer') }), completado: mapa({ por: tx('neus'), nombre: tx('Neus Ferrer'), dia: tx(HOY), movil: tx(movil), en: tx(en) }) }),
      a = (h) => new Date(`${HOY}T${h}:00Z`).toISOString(),
      dice = (h) => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }).format(new Date(a(h)));
    await cierra('x-antes', 'Hecho a primera hora', a('06:10'), a('12:40'));
    await cierra('x-luego', 'Hecho a media mañana', a('09:20'), a('12:39'));
    const [p, c] = await te(b, 'Neus');
    for (const [id, h] of [['x-antes', '06:10'], ['x-luego', '09:20']]) {
      const t = L.de(p, id);
      await si(t, 10000);
      ok((await t.innerText()).includes(dice(h)), `la tarjeta dice cuándo se hizo, ${dice(h)}: ${(await t.innerText()).replace(/\s+/g, ' ')}`);
    }
    await L.de(p, 'x-antes').scrollIntoViewIfNeeded();
    await foto(p, 'hora');
    await L.va(p, 'historico');
    const f = p.locator('.an-dias [data-k^="x-"]');
    await hasta(async () => (await f.count()) === 2, 15000);
    const l = await f.evaluateAll((x) => x.map((e) => [e.dataset.k, e.innerText.replace(/\s+/g, ' ')]));
    ok(l.every(([k, x]) => x.includes(`Neus Ferrer, ${dice(k === 'x-antes' ? '06:10' : '09:20')}`)), 'Histórico, lo mismo: ' + l.map((x) => x[1]).join(' / '));
    ok(l[0][0] === 'x-luego', 'y lo último que se hizo, lo primero');
    await foto(p, 'hora-historico');
    for (const t of ['x-antes', 'x-luego']) await L.quita('aeropuertos/IBZ/trabajos/' + t);
    return c.errs;
  },
  /** Con la letra del móvil grande, «Hoy» no toca la cuenta del día; y los valores largos de Datos no dejan una palabra suelta */
  async letra(b) {
    await clona('i-fovs', 'x-largo', { lugar: tx('Aseo de llegadas internacionales junto a la cinta 3'), tecnicos: mapa({ neus: tx('María del Carmen Fernández Rodríguez'), marta: tx('Iago Pena') }) });
    for (const [ancho, letra] of [[360, 100], [360, 130], [390, 130]]) {
      const c = await V.nuevo(b, { ancho, alto: 800, extra: { isMobile: true } }),
        p = await L.tecnico(c, 'Neus', 'IBZ');
      await L.va(p, 'semana');
      await p.evaluate((x) => document.documentElement.style.setProperty('-webkit-text-size-adjust', x + '%', 'important'), letra);
      await L.quieta(p);
      // Los siete nombres, cada uno con «Hoy» y la cuenta más ancha: cualquier día puede ser hoy
      const aire = await p.locator('.dia-t.hoy').evaluate((e) =>
        ['Lunes', 'Miércoles', 'Domingo'].map((d) => {
          const b = e.querySelector('b'), i = e.querySelector('i');
          b.firstChild.textContent = d; i.textContent = '10 de 10';
          const x = i.getBoundingClientRect(), em = b.querySelector('em').getBoundingClientRect(), r = document.createRange();
          r.selectNodeContents(b.firstChild);
          return Math.round(x.left - Math.max(em.right, r.getBoundingClientRect().right));
        }));
      ok(aire.every((x) => x >= 8), `Semana a ${ancho} con la letra al ${letra} %: de «Hoy» a la cuenta, ${aire.join(', ')} px`);
      const altos = await p.locator('.dia-t').evaluateAll((l) => [...new Set(l.map((e) => Math.round(e.getBoundingClientRect().height)))]);
      ok(altos.length === 1, `y los siete días, igual de altos: ${altos}`);
      if (letra === 130) await foto(p, `semana-letra-${ancho}`);
      if (letra === 100) {
        await p.goto(L.URLB + '#/hoy/x-largo');
        await ficha(p).getByRole('tab', { name: 'Datos' }).click();
        await L.quieta(p);
        const mal = await ficha(p).locator('.dl dd').evaluateAll((l) => l.flatMap((e) => {
          const r = document.createRange(); r.selectNodeContents(e);
          const R = [...r.getClientRects()].filter((x) => x.width > 1), alto = [...new Set(R.map((x) => Math.round(x.top)))];
          if (alto.length < 2 || e.querySelector('*')) return [];
          const w = R.map((x) => x.width);
          return Math.min(...w) / Math.max(...w) < 0.4 ? [e.textContent + ' ' + w.map(Math.round)] : [];
        }));
        ok(!mal.length, 'en Datos, ningún renglón se queda con una palabra suelta ' + mal);
        await foto(p, 'datos-largos');
      }
      await c.close();
    }
    await L.quita('aeropuertos/IBZ/trabajos/x-largo');
  },
  /** La explicación de una extraordinaria se lee en su tarjeta: hasta tres renglones y, si hay más, «Leer todo» */
  async extra(b) {
    const larga = 'Zona de antenas sin maquinaria hasta las 12:00. Entrar siempre con el coordinador de seguridad y con el chaleco puesto. Las desbrozadoras se quedan en el almacén y el corte se hace a mano. Al terminar, avisar a la torre por el canal 3 y esperar a que confirme antes de salir de la zona.';
    await clona('i-extra', 'x-extra', { titulo: tx('Visita larga'), descripcion: tx(larga), tecnicos: mapa({ neus: tx('Neus Ferrer') }) });
    for (const ancho of [390, 360, 820]) {
      const c = await V.nuevo(b, { ancho, extra: { deviceScaleFactor: 1 } }), p = await L.tecnico(c, 'Neus', 'IBZ'), corta = L.de(p, 'i-extra'), T = L.de(p, 'x-extra');
      await T.waitFor();
      ok((await corta.locator('.expl p').innerText()) === 'Zona de antenas sin maquinaria hasta las 12:00.' && !(await corta.locator('.expl button').count()), `${ancho}: se lee sin abrirla`);
      const mide = () => T.evaluate((x) => { const q = x.querySelector('.expl p'), r = x.getBoundingClientRect(); return { ve: Math.round(q.clientHeight / 23), hay: Math.round(q.scrollHeight / 23), boton: Math.round(x.querySelector('.expl button')?.getBoundingClientRect().height ?? 0), dentro: [...x.querySelectorAll('.expl p, .expl button, time, .lug')].every((e) => e.getBoundingClientRect().bottom <= r.bottom), letra: getComputedStyle(q).fontSize }; }), m = await mide();
      ok(m.dentro && m.letra === '16px' && (m.hay > 3 ? m.ve === 3 && m.boton >= 48 : m.boton === 0), `${ancho}: la larga, tres renglones y «Leer todo» si hay más ${JSON.stringify(m)}`);
      if (m.hay > 3) {
        await foto(p, `extra-${ancho}`);
        await T.getByRole('button', { name: /^Leer todo/ }).click();
        const d = await mide();
        ok(d.ve === d.hay && d.dentro && !(await p.locator('section.ficha').count()), `${ancho}: y se lee entera sin salir de Hoy ${JSON.stringify(d)}`);
      }
      const otras = await p.locator('.tar:not(.con-nota)').evaluateAll((l) => [...new Set(l.map((e) => Math.round(e.getBoundingClientRect().height)))]);
      ok(otras.length === 1, `${ancho}: las demás tarjetas siguen iguales entre sí: ${otras}`);
      await c.close();
    }
    await L.quita('aeropuertos/IBZ/trabajos/x-extra');
  },
  /** Un apartado con preguntas y tabla cuenta las dos cosas */
  async cuenta(b) {
    const t = (await L.lista('aeropuertos/IBZ/trabajos')).find((x) => val(x, 'tipo') === 'tv-limpieza' && val(x, 'abierto')), B = t.fields.bloques.arrayValue.values.find((x) => val({ fields: x.mapValue.fields }, 'clase') === 'tabla').mapValue.fields, filas = { arrayValue: { values: B.filas.arrayValue.values.slice(0, 2) } }, preg = (id) => ({ mapValue: { fields: { id: tx(id), clase: tx('comprobar'), texto: tx('Pregunta ' + id) } } });
    await clona(val(t, 'id'), 'x-cuenta', { previsto: tx(HOY), respuestas: mapa({}), bloques: { arrayValue: { values: [preg('q1'), preg('q2'), preg('q3'), { mapValue: { fields: { ...B, filas } } }] } }, tecnicos: mapa({ neus: tx('Neus Ferrer') }) });
    const [p, c] = await te(b, 'Neus');
    await L.abreF(p, 'x-cuenta');
    const cab = ficha(p).locator('.apt:has(.preguntas)').first(), dice = async (x) => hasta(async () => (await cab.innerText()).replace(/\s+/g, ' ').includes(x), 8000);
    ok(await dice('0 de 5'), 'tres preguntas y dos filas, cinco cosas');
    await cab.getByRole('button', { name: /Marcar lo que falta/ }).click();
    ok(await dice('2 de 5'), 'con la tabla hecha faltan las preguntas: ' + (await cab.locator('.ap').innerText()).replace(/\s+/g, ' '));
    await foto(p, 'cuenta');
    await L.quita('aeropuertos/IBZ/trabajos/x-cuenta');
    return c.errs;
  },
  /** La cabecera del técnico no se mueve al cambiar de pantalla, y sus botones guardan el mismo hueco */
  async cabecera(b) {
    const X = (p) => p.evaluate(() => [...document.querySelectorAll('.cab .logo, .cab .q')].map((e) => Math.round(e.getBoundingClientRect().left)).join());
    for (const ancho of [768, 820, 1024]) {
      const c = await V.nuevo(b, { ancho, extra: { deviceScaleFactor: 1 } }), p = await L.tecnico(c, 'Marta', 'IBZ'), era = await X(p), mueve = [];
      for (const r of ['semana', 'historico', 'estadisticas', 'partes', 'mas']) { await L.va(p, r); await L.quieta(p); if ((await X(p)) !== era) mueve.push(r); }
      ok(!mueve.length, `${ancho}: la cabecera se queda donde estaba ${mueve}`);
      await c.close();
    }
    for (const [ancho, quien] of [[390, 'Marta'], [375, 'Neus'], [360, 'Marta'], [360, 'Neus'], [320, 'Marta']]) {
      const c = await V.nuevo(b, { ancho, extra: { deviceScaleFactor: 1 } }), p = await L.tecnico(c, quien, 'IBZ');
      await c.setOffline(true);
      await p.locator('.cab .bdeg.mal').waitFor();
      const h = await p.evaluate(() => { const r = (x) => document.querySelector(x).getBoundingClientRect(), m = r('.cab .mal'); return [m.left - r('.cab :is(.aer,.fijo)').right, r('.cab .q').left - m.right, parseFloat(getComputedStyle(document.querySelector('.cab')).columnGap)].map(Math.round); });
      ok(h[0] >= h[2] && h[1] === h[2] && h[2] >= 4, `${ancho}, ${quien}: junto a las notificaciones, con el hueco de todos los botones, y sin tocar el aeropuerto: ${h}`);
      await c.close();
    }
  },
};
(async () => {
  const b = await L.abre();
  // De uno en uno: casi todos los hace la misma persona, y en la vida real no está en ocho móviles a la vez.
  for (const k of q.length ? q : Object.keys(R)) {
    try {
      await R[k](b);
      console.log(k, 'hecho');
    } catch (e) {
      mal++;
      console.log('MAL', k, e.message.slice(0, 500));
      let i = 0;
      for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${__dirname}/capturas/ibz_mal_${k}_${i++}.png` }).catch(() => {});
    }
    for (const c of b.contexts()) await c.close();
  }
  console.log(mal ? `${mal} fallos` : 'todo bien');
  await b.close();
})();
