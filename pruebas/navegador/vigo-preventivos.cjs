// Los preventivos de Vigo: fichas y series, mover de día, la ruta de aseos, medidas, el plano sin cobertura, informes y límites
const L = require('./base.cjs'),
  V = __dirname + '/capturas/',
  fs = require('fs'),
  { hasta, si, val } = L;
const sal = (...a) => console.log('[' + process.argv[2] + ']', ...a),
  ok = (c, t) => {
    sal(c ? '  bien' : '  MAL ', t);
    if (!c) process.exitCode = 1;
  };
// Distinto cada vez y sin acabar en cero: 6,60 se enseña como 6,6.
const LM = '6,' + (1 + Math.floor(new Date().getSeconds() / 10)) + (1 + (new Date().getSeconds() % 9));
const ficha = (p) => p.locator('section.ficha').last(),
  capa = (p) => p.locator('dialog[open]').last(),
  pie = (p) => ficha(p).locator('footer .b1'),
  avisa = async (p, t) => {
    const x = p.locator('.toast', { hasText: t });
    await x.waitFor({ timeout: 45000 });
    return (await x.innerText()).replace(/\n/g, ' ');
  };
const oficina = async (b, ruta, correo) => {
  const c = await L.ctx(b, { ancho: 1440, alto: 900, extra: { acceptDownloads: true } }),
    p = await L.oficina(c, correo);
  p.setDefaultTimeout(30000);
  await L.aer(p, 'VGO');
  await L.va(p, ruta);
  return [c, p];
};
const tecnico = async (b) => {
  const c = await L.ctx(b),
    p = await L.tecnico(c, 'Iago');
  p.setDefaultTimeout(30000);
  return [c, p];
};
/** La semana de la planificación, con todo a la vista */
const enSemana = async (p) => {
  await L.va(p, 'planificacion');
  await p.locator('.pes button', { hasText: 'Semana' }).first().click();
  await p.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: 'Preventivos' }).click();
  await p.locator('.sems .carta').first().waitFor();
  return (n) => p.locator('.sems section.col').nth(n);
};
/** El plano se guarda solo en el aparato al entrar con cobertura */
const planoGuardado = (p) => hasta(() => p.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).some((x) => x.url.includes('/planos/'))))).some(Boolean)));
const limpia = (l) => [...new Set(l.filter((e) => !/localStorage|ERR_INTERNET|Failed to load/.test(e)))];
const R = {
  async tipo(b) {
    const [c, p] = await oficina(b, 'fichas'),
      h = ficha(p),
      nombres = () => h.locator('.mt-nom b').allInnerTexts();
    await L.mas(p);
    await h.getByRole('button', { name: 'Crear ficha' }).click();
    ok(await si(h.getByText('Escribe cómo se llama')), 'sin nombre no se guarda y lo dice');
    await h.getByLabel('Nombre *').fill('Prueba de extintores');
    await h.getByLabel('Qué hacer').fill('Mirar la presión y el precinto.');
    const mas = async (k, t) => {
      await h.getByLabel('Qué añades').selectOption({ label: k });
      await h.locator('.mt-mas .b2').click();
      await h.locator('.mt-ed').getByRole('textbox').first().fill(t);
    };
    await mas('Sí o No', '¿Precinto en su sitio?');
    await h.locator('.mt-ed').getByRole('button', { name: 'No', exact: true }).click();
    await mas('Número', 'Presión');
    await h.getByLabel('Unidad').fill('bar');
    await h.getByLabel('Mínimo').fill('12,5');
    await h.getByLabel('Máximo').fill('17');
    await mas('Elegir una opción', 'Estado');
    await h.getByLabel('Opciones').fill('Bueno\nRegular\nMalo');
    await h.getByRole('button', { name: 'Subir: Estado' }).click();
    ok((await nombres()).join() === '¿Precinto en su sitio?,Estado,Presión', 'se reordena con las flechas: ' + (await nombres()).join());
    await h.locator('.mt-nom[aria-expanded=true]').click();
    await h.locator('[data-b]').nth(2).locator('.mt-asa').dragTo(h.locator('[data-b]').nth(0));
    ok(await hasta(async () => (await nombres())[0] === 'Presión', 5000), 'se reordena arrastrando: ' + (await nombres()).join());
    await L.foto(p, 'r4-ficha');
    await h.getByRole('button', { name: 'Crear ficha' }).click();
    await avisa(p, 'Ficha guardada');
    const fila = p.locator('.mt-per', { hasText: 'Prueba de extintores' });
    ok(await si(fila), 'tipo creado');
    await L.va(p, 'planificacion');
    await L.mas(p, 'Preventivo');
    await h.getByLabel('Ficha', { exact: true }).selectOption({ label: 'Prueba de extintores' });
    await h.getByLabel('Día', { exact: true }).fill('2027-01-19');
    await h.getByRole('switch', { name: /Se repite/ }).click();
    await h.getByLabel('Se repite', { exact: true }).last().selectOption({ label: 'Cada mes' });
    const tercer = h.getByRole('button', { name: /^el tercer martes$/i });
    ok(await si(tercer), 'ofrece «El tercer martes»');
    await tercer.click();
    const f = await h.locator('.mt-prox').innerText();
    ok(f.includes('16 de febrero') && f.includes('16 de marzo'), 'próximas fechas correctas: ' + f.replace(/\n/g, ' | '));
    await h.locator('button.abre').click();
    await h.getByRole('switch', { name: 'Iago Pena' }).click();
    await L.foto(p, 'r4-serie');
    await h.getByRole('button', { name: 'Crear la serie' }).click();
    await avisa(p, 'Serie creada: 12 trabajos');
    ok(true, '12 trabajos creados');
    await L.va(p, 'series');
    ok(await si(fila.getByText('Iago Pena')), 'la serie sale con su técnico');
    await fila.click();
    await h.getByRole('button', { name: 'El día 19' }).click();
    await h.locator('footer').getByRole('button', { name: 'Guardar' }).click();
    sal(await avisa(p, /añadidos|cambiados/));
    await L.sinEl(p.locator('section.ficha'));
    await fila.click();
    ok(await si(h.getByText('pasa a')), 'el cambio queda anotado');
    await h.getByRole('button', { name: 'Quitar la serie' }).click();
    sal(await capa(p).locator('p').first().innerText());
    await capa(p).getByLabel('Motivo').fill('Prueba terminada');
    await capa(p).getByRole('button', { name: 'Quitar', exact: true }).click();
    sal(await avisa(p, 'Serie quitada'));
    ok(await L.sinEl(fila), 'la serie desaparece');
    await L.va(p, 'fichas');
    await fila.click();
    await h.getByRole('button', { name: 'Retirar la ficha' }).click();
    await capa(p).getByRole('button', { name: 'Retirar' }).click();
    await avisa(p, 'retirada');
    ok(await L.sinEl(fila), 'tipo retirado');
    await p.getByRole('button', { name: /^Ver las retiradas/ }).click();
    ok(await si(fila), 'y se puede recuperar desde las retiradas');
    return c;
  },
  async mueve(b) {
    const [c, p] = await oficina(b, 'planificacion'),
      D = await enSemana(p),
      h = ficha(p);
    for (let i = 0; i < 4; i++) {
      const antes = await p.locator('.fecha .cen b').innerText();
      await p.getByRole('button', { name: 'Semana siguiente' }).click();
      await hasta(async () => (await p.locator('.fecha .cen b').innerText()) !== antes);
      await L.quieta(p);
    }
    const x = D(1).locator('.carta', { hasText: 'Limpieza de pozos' }).first();
    await x.waitFor();
    const k = await x.getAttribute('data-k'),
      en = (n) => D(n).locator(`[data-k="${k}"]`);
    await x.dragTo(D(4).locator('header'));
    sal(await avisa(p, 'viernes'));
    ok(await si(en(4)), 'movido a cuatro semanas vista');
    await p.locator('.toast').hover();
    const dd = k.split('_')[1];
    ok(await hasta(async () => !(val(await L.fs(`aeropuertos/VGO/trabajos/${k}`), 'previsto') ?? dd).startsWith(dd)), 'llega al servidor');
    ok((await en(4).count()) === 1 && !(await en(1).count()), 'sigue ahí tras guardarse');
    await p.locator('.toast').getByRole('button', { name: 'Deshacer' }).click();
    ok(await si(en(1)), 'deshacer lo devuelve');
    await en(1).focus();
    await p.keyboard.press('Alt+ArrowRight');
    ok(await si(en(2)), 'con el teclado pasa al día siguiente');
    await en(2).focus();
    await p.keyboard.press('Alt+ArrowLeft');
    ok(await si(en(1)), 'y vuelve');
    await L.mas(p, 'Preventivo');
    await h.getByLabel('Ficha', { exact: true }).selectOption({ label: 'Limpieza de pozos' });
    await h.getByLabel('Día', { exact: true }).fill(dd);
    await h.locator('footer .b1').click();
    ok(await si(capa(p).getByText('Ya hay uno ese día')), 'avisa de que ya hay uno');
    sal(await capa(p).locator('p').first().innerText());
    await capa(p).getByRole('button', { name: 'Crear otro' }).click();
    ok(await hasta(async () => (await D(1).locator('.carta', { hasText: 'Limpieza de pozos' }).count()) === 2), 'duplicado solo si se confirma');
    await L.sinEl(p.locator('section.ficha'));
    await en(1).click();
    ok(await si(h.getByRole('tab', { name: 'Datos' })), 'se abre la ficha de un trabajo lejano');
    await L.pes(p, 'Ejecución');
    ok(await si(h.getByText('Pozo 1, ¿limpio?')), 'con lo que hay que mirar');
    await L.pes(p, 'Datos');
    await h.getByRole('button', { name: 'Cambiar toda la serie' }).click();
    ok(await si(p.getByRole('dialog', { name: /^Cambiar la serie: Limpieza de pozos/ })), 'y desde ella, su serie');
    await L.foto(p, 'r4-lejos');
    return c;
  },
  async aseos(b) {
    const [c, p] = await tecnico(b),
      f = ficha(p);
    let toques = 0;
    const t = async (l) => {
      await l.click();
      toques++;
    };
    await t(L.de(p, 't-aseos').locator('.num'));
    for (const n of ['Pilas', 'Secamanos']) await t(f.getByRole('button', { name: `${n}: Bien` }));
    await t(f.getByRole('button', { name: 'Cisternas: no aplica' }));
    await f.getByRole('button', { name: 'Añadir material' }).first().click();
    await f.getByRole('combobox', { name: 'Ubicación' }).click();
    await f.locator('.sugiere li button').first().click();
    await f.getByRole('combobox', { name: 'Material', exact: true }).or(f.getByRole('textbox', { name: 'Material', exact: true })).first().click();
    await f.locator('.sugiere li button').first().click();
    await f.getByLabel('Unidades').fill('4');
    await f.getByRole('button', { name: 'Apuntar' }).click();
    const puesto = f.locator('.dl', { hasText: '4 ud' });
    ok(await si(puesto), 'el material puesto queda con su sitio');
    sal((await puesto.innerText()).replace(/\n/g, ' '));
    await f.getByRole('button', { name: 'Añadir material' }).first().click();
    await f.getByRole('combobox', { name: 'Material', exact: true }).or(f.getByRole('textbox', { name: 'Material', exact: true })).first().click();
    await f.locator('.sugiere li button').nth(1).click();
    await f.getByRole('button', { name: 'Apuntar' }).click();
    const altos = () => f.locator('.preguntas .dl > div').evaluateAll((l) => l.map((x) => x.offsetHeight));
    ok((await hasta(async () => (await altos()).length === 2)) && Math.max(...(await altos())) - Math.min(...(await altos())) <= 1, `dos materiales, dos filas iguales y sin huecos (${await altos()})`);
    await L.foto(p, 'r4-aseos');
    await t(pie(p));
    await p.locator('.disp:not(:disabled)').waitFor();
    await t(p.locator('.disp'));
    await pie(p).filter({ hasText: 'Completar' }).waitFor();
    await t(pie(p));
    ok(await hasta(async () => val(await L.fs('aeropuertos/VGO/trabajos/t-aseos'), 'estado') === 'completado'), 'completado, ' + toques + ' toques');
    ok(toques <= 7, 'en siete toques como mucho');
    await L.va(p, 'hoy');
    ok(await hasta(async () => (await L.de(p, 't-aseos').locator('.pil').innerText()) === 'Hecho'), 'y en Hoy sale hecho');
    return c;
  },
  async medida(b) {
    const [c, p] = await tecnico(b),
      f = ficha(p),
      i = f.getByRole('textbox', { name: /^Temperatura/ }),
      m = f.locator('[data-mot]');
    await L.de(p, 't-calor').locator('.num').click();
    await c.setOffline(true);
    await i.fill('41,5');
    ok(await si(f.getByText('Bajo el mínimo')), 'avisa bajo el mínimo');
    await m.fill('Caldera parada');
    await m.blur();
    await f.getByRole('button', { name: /normalidad\?: No/ }).click();
    ok(await hasta(async () => /foto/i.test(await pie(p).innerText())), 'después pide la foto');
    await L.foto(p, 'r4-medida');
    await c.setOffline(false);
    ok(await hasta(async () => JSON.stringify(await L.fs('aeropuertos/VGO/trabajos/t-calor')).includes('Caldera parada')), 'llega al servidor al volver la conexión');
    await p.reload();
    await f.waitFor();
    ok(await hasta(async () => (await i.inputValue()) === '41,5' && (await m.inputValue()) === 'Caldera parada'), 'lo anotado sin cobertura ha llegado');
    return c;
  },
  async plano(b) {
    // El de esta semana o la que viene, por su clave: con muchos datos hay varios con el mismo nombre
    const t = (await L.lista('aeropuertos/VGO/trabajos'))
      .filter((x) => val(x, 'tipo') === 'tp-hierba' && val(x, 'abierto') && val(x, 'previsto') >= new Date().toISOString().slice(0, 10) && !/^vol-/.test(val(x, 'id')))
      .sort((x, y) => val(x, 'previsto').localeCompare(val(y, 'previsto')))[0];
    const [c, p] = await tecnico(b),
      f = ficha(p);
    ok(await planoGuardado(p), 'el plano se guarda solo en el móvil');
    await c.setOffline(true);
    await p.locator('.pegada button', { hasText: 'Semana' }).click();
    const dia = p.locator(`section[aria-label*=" ${Number(val(t, 'previsto').slice(8))} de "] .dia-t`);
    if (!(await dia.count())) await p.getByRole('button', { name: 'Semana siguiente' }).click();
    await dia.click();
    await L.de(p, val(t, 'id')).locator('.num').click();
    ok(await si(f.locator('.foto.plano img')), 'plano visible sin cobertura y sin haberlo abierto antes');
    await f.locator('.foto.plano').click();
    const im = p.locator('.plano-v img'),
      tr = () => im.evaluate((e) => e.style.transform);
    await im.waitFor();
    ok(await hasta(() => im.evaluate((e) => e.complete && e.naturalWidth > 1000)), 'imagen entera cargada');
    await p.getByRole('button', { name: 'Acercar' }).click();
    await p.getByRole('button', { name: 'Acercar' }).click();
    await hasta(async () => (await tr()).includes('2.56'), 5000);
    const t1 = await tr(),
      r = await p.locator('.plano-v').boundingBox();
    await p.mouse.move(r.x + 200, r.y + 300);
    await p.mouse.down();
    await p.mouse.move(r.x + 120, r.y + 260, { steps: 4 });
    await p.mouse.up();
    const t2 = await tr();
    sal(t1, t2);
    ok(t1 !== t2 && t1.includes('2.56'), 'acerca y arrastra');
    await p.screenshot({ path: V + 'r4-plano.png' });
    await p.getByRole('button', { name: 'Entero' }).click();
    ok(await hasta(async () => (await tr()).includes('scale(1)'), 5000), 'vuelve entero');
    await p.keyboard.press('Escape');
    ok((await L.sinEl(p.locator('.plano-v'))) && (await p.locator('section.ficha').count()) === 1, 'Escape cierra solo el plano');
    await f.getByRole('button', { name: 'Ver las 4 zonas' }).click();
    ok((await f.locator('.zonas>div').count()) === 4, 'tabla de zonas');
    return c;
  },
  async pdf(b) {
    const [c, p] = await oficina(b, 'historico');
    await p.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: 'Preventivos' }).click();
    await p.locator('.fa[data-k]').first().waitFor();
    await L.quieta(p);
    const baja = async (n, h) => {
      const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), h()]);
      await d.saveAs(V + n + '.pdf');
      const x = fs.readFileSync(V + n + '.pdf');
      ok(x.subarray(0, 5).toString() === '%PDF-' && x.length > 5000, `${n}: ${d.suggestedFilename()}, ${x.length} bytes`);
      return x.length;
    };
    const informe = () => p.getByRole('button', { name: 'Informe', exact: true }).click(),
      todos = await baja('r4-todos', informe);
    await p.getByRole('button', { name: /^Filtros/ }).click();
    await ficha(p).getByLabel('Tipo').selectOption('Ruta de aseos');
    await ficha(p).locator('footer .b1').click();
    await L.sinEl(p.locator('section.ficha'));
    ok(await hasta(async () => (await p.locator('.fa[data-k]').count()) > 0 && (await p.locator('.fa[data-k]').allInnerTexts()).every((x) => /Ruta de aseos/.test(x))), 'filtra por tipo');
    ok((await baja('r4-aseos', informe)) < todos, 'el informe filtrado es más corto');
    await p.locator('.fa[data-k]', { hasText: 'Completado' }).first().click();
    await ficha(p).waitFor();
    await L.pes(p, 'Datos');
    await baja('r4-uno', () => ficha(p).getByRole('button', { name: /^Ficha en PDF/ }).click());
    return c;
  },
  async semana(b) {
    const [c, p] = await tecnico(b),
      va = async (n) => {
        const antes = await p.locator('.fecha .cen b').innerText();
        await p.getByRole('button', { name: n, exact: true }).click();
        await hasta(async () => (await p.locator('.fecha .cen b').innerText()) !== antes);
        await p.locator('.dia-t').first().waitFor();
      },
      tot = async () => (await p.locator('.dia-t').allInnerTexts()).map((x) => Number(/\d+ de (\d+)/.exec(x)?.[1] ?? /(\d+) (?:previsto|pendiente|sin hacer)/.exec(x)?.[1] ?? 0)).reduce((a, x) => a + x, 0);
    await L.va(p, 'semana');
    await p.locator('.dia-t').first().waitFor();
    ok((await p.locator('.dia-t').count()) === 7, 'siete días');
    sal('esta', await tot());
    for (let i = 0; i < 3; i++) await va('Semana anterior');
    ok(await hasta(async () => (await tot()) > 5), 'semanas anteriores: hace tres, ' + (await tot()));
    await p.locator('.dia-t').first().click();
    ok(await si(p.locator('.tar[data-k]')), 'al tocar un día salen sus trabajos');
    await L.foto(p, 'r4-semana');
    await va('Ir a esta semana');
    for (let i = 0; i < 4; i++) await va('Semana siguiente');
    ok(await hasta(async () => (await tot()) > 5), 'dentro de cuatro: ' + (await tot()));
    return c;
  },
  /** Hoy y Semana cuentan igual, y lo que nadie ha puesto para hoy no hincha la cuenta */
  async cuenta(b) {
    const [c, p] = await tecnico(b),
      deHoy = () => p.locator('.dia-t', { hasText: 'Hoy' });
    await p.locator('.tar[data-k]').first().waitFor();
    const n = Number(await p.getByRole('button', { name: /Para hoy/i }).first().innerText().then((x) => /\d+/.exec(x)[0]));
    ok(!(await p.locator('.tar', { hasText: 'Sin fecha' }).filter({ hasText: /\bHoy\b/ }).count()), 'lo que no tiene fecha no dice que es para hoy');
    await L.va(p, 'semana');
    await deHoy().waitFor();
    const x = (await deHoy().innerText()).replace(/\n/g, ' ');
    ok(n > 0 && new RegExp(`\\d+ de ${n}\\b`).test(x), `Hoy y Semana cuentan lo mismo: ${n}, ${x}`);
    return c;
  },
  /** Lo rechazado se ve y se arregla sin salir de la ficha; tocar el estado que ya tiene no hace nada */
  async rechazo(b) {
    const [c, p] = await tecnico(b),
      f = ficha(p),
      M = 'Falta un dato que pide la oficina';
    let corta = true;
    await c.route('**/api/operacion', (r) => (corta ? r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'datos', mensaje: M }) }) : r.continue()));
    await L.de(p, 't-luz').locator('.num').click();
    await f.getByRole('radio', { name: 'En curso' }).click();
    const franja = f.getByRole('button', { name: /No se ha podido enviar/ });
    ok(await si(franja), 'la ficha dice que no se ha podido enviar');
    const antes = p.url();
    await franja.click();
    ok(await si(f.getByText(M)), 'y al tocarlo sale el motivo');
    ok(p.url() === antes, 'sin salir de la ficha');
    await L.foto(p, 'r4-rechazo');
    corta = false;
    await f.getByRole('button', { name: /^Abrir: / }).click();
    await f.getByRole('button', { name: 'Reintentar' }).click();
    ok(await hasta(async () => val(await L.fs('aeropuertos/VGO/trabajos/t-luz'), 'estado') === 'curso'), 'al reintentar llega al servidor');
    ok(await hasta(async () => !(await franja.count()) && (await p.locator('section.ficha').count()) === 1 && p.url() === antes), 'y se queda en la ficha, ya sin aviso');
    // El mensaje de antes espera mientras el puntero esté encima: se aparta y se deja ir
    await p.mouse.move(2, 2);
    await hasta(async () => !(await p.locator('.toast').count()), 12000);
    const v = val(await L.fs('aeropuertos/VGO/trabajos/t-luz'), 'version');
    await f.getByRole('radio', { name: 'En curso' }).click();
    await p.waitForTimeout(2500);
    ok(val(await L.fs('aeropuertos/VGO/trabajos/t-luz'), 'version') === v && !(await p.locator('.toast', { hasText: /en curso/i }).count()), 'tocar el estado que ya tiene no lo guarda otra vez');
    await c.setOffline(true);
    await f.getByRole('radio', { name: 'Pendiente' }).click();
    ok(/Se enviará solo/.test(await avisa(p, /pendiente/i)), 'sin cobertura dice que se enviará solo');
    await c.setOffline(false);
    ok(await hasta(async () => val(await L.fs('aeropuertos/VGO/trabajos/t-luz'), 'estado') === 'previsto'), 'y sale al volver');
    c.errs.splice(0, c.errs.length, ...c.errs.filter((e) => !/status of 400/.test(e)));
    return c;
  },
  /** Lo apuntado sin cobertura en un trabajo que otra persona cierra se lee entero, se avisa y se puede mandar como mensaje */
  async cerrado(b) {
    const R = 'aeropuertos/VGO/trabajos/x-cerrado',
      t = (stringValue) => ({ stringValue }),
      m = (fields) => ({ mapValue: { fields } }),
      por = { por: t('marta'), nombre: t('Marta Souto') },
      luz = (await L.fs('aeropuertos/VGO/trabajos/t-luz')).fields,
      deja = (mas = {}) => L.ponfs(R, { ...luz, id: t('x-cerrado'), numero: t('0974'), titulo: t('Cuadro de la cinta'), estado: t('previsto'), abierto: { booleanValue: true }, fotos: m({}), ...mas }),
      cambia = async (x) => L.pon(R, { ...x, version: { integerValue: String(Number(val(await L.fs(R), 'version') || 1) + 1) } }),
      cierra = () => cambia({ estado: t('completado'), abierto: { booleanValue: false }, cerrado: luz.previsto, completado: m({ ...por, en: t(new Date().toISOString()), dia: luz.previsto }) }),
      NOTA = 'Falta cambiar el cuadro, hay un cable pelado';
    await deja();
    const [c, p] = await tecnico(b),
      F = ficha(p),
      H = F,
      ver = p.locator('.toast').getByRole('button', { name: 'Ver' }),
      apunta = async () => {
        await L.abreF(p, 'x-cerrado');
        await c.setOffline(true);
        await F.getByLabel('Nota').last().fill(NOTA);
        await F.getByLabel('Nota').last().blur();
        await F.locator('input[type=time]').first().fill('08:00');
        await F.locator('input[type=time]').first().blur();
        await F.getByRole('button', { name: 'Añadir material' }).click();
        await F.getByLabel('Material').last().fill('Tubo LED');
        await F.getByRole('button', { name: 'Apuntar', exact: true }).click();
        await F.locator('.lista, .filas, .ap', { hasText: 'Tubo LED' }).first().waitFor();
      };
    await L.de(p, 'x-cerrado').waitFor();
    await apunta();
    await L.cierra(p);
    await cierra();
    await c.setOffline(false);
    ok(/^3 cambios no se han podido enviar/.test(await avisa(p, 'no se han podido enviar')), 'al volver la red dice cuántos no han entrado');
    await L.foto(p, 'r8-cerrado-aviso');
    await ver.click();
    const fila = p.locator('.envi');
    ok((await hasta(async () => (await fila.count()) === 1)) && /0974 · 3 cosas/.test(await fila.innerText()) && /Ya lo completó Marta Souto/.test(await fila.innerText()), '«Ver» lleva a una sola fila, con el motivo');
    await fila.getByRole('button', { name: /^Abrir: / }).click();
    const lee = async () => (await H.locator('.env-l').innerText()).replace(/\s+/g, ' ');
    ok(((v) => [NOTA, '08:00', '1 × Tubo LED'].every((x) => v.includes(x)))(await lee()), 'se lee todo lo que se escribió: ' + (await lee()));
    ok((await H.locator('footer .b1').innerText()) === 'Mandar como mensaje' && (await H.getByRole('button', { name: 'Reintentar' }).count()) === 1, 'lo principal es mandarlo como mensaje; Reintentar sigue estando');
    await L.foto(p, 'r8-cerrado-ventana');
    await H.getByRole('button', { name: 'Copiar' }).click();
    ok((await p.evaluate(() => navigator.clipboard.readText())).includes(NOTA), 'y se puede copiar');
    await H.getByRole('button', { name: 'Abrir el trabajo' }).click();
    await F.getByRole('button', { name: /No se ha podido enviar/ }).waitFor();
    await F.getByRole('tab', { name: 'Datos' }).click();
    ok(/Completado/.test(await F.locator('.dl', { hasText: 'Estado' }).first().innerText()) && !(await F.getByText('No enviado').count()) && (await F.locator('.franja-r').count()) === 1, 'en Datos se ve el estado de verdad y el aviso sale una vez');
    await L.foto(p, 'r8-cerrado-datos');
    await F.getByRole('button', { name: /No se ha podido enviar/ }).click();
    await F.getByRole('button', { name: /^Abrir: / }).click();
    await F.getByRole('button', { name: 'Mandar como mensaje' }).click();
    await avisa(p, 'Mandado a la conversación');
    const textos = async () => Object.values((await L.fs(R)).fields.comentarios?.mapValue?.fields ?? {}).map((x) => x.mapValue.fields.texto.stringValue);
    ok((await textos()).some((x) => [NOTA, 'Tubo LED', '08:00'].every((y) => x.includes(y))), 'el mensaje llega al servidor con todo: ' + (await textos()).join(' / ').replace(/\n/g, ' '));
    ok(await L.sinEl(p.locator('.cab .bdeg.mal')), 'y no queda nada rechazado');
    // Si lo reabren, se puede reintentar y entra todo
    await deja({ version: { integerValue: '40' }, comentarios: m({}) });
    await p.goto(L.URLB + '#/hoy');
    await L.de(p, 'x-cerrado').waitFor();
    await apunta();
    await L.cierra(p);
    await cierra();
    await c.setOffline(false);
    await avisa(p, 'no se han podido enviar');
    await cambia({ estado: t('previsto'), abierto: { booleanValue: true }, completado: { nullValue: null }, cerrado: t('') });
    await ver.click();
    await fila.getByRole('button', { name: /^Abrir: / }).click();
    ok(await si(H.getByText(/Ahora sí se puede enviar: pulsa Reintentar/)), 'si lo reabren, lo dice');
    await H.locator('footer .b1', { hasText: 'Reintentar' }).click();
    ok(/3 cambios enviados/.test(await avisa(p, 'enviados')), 'al reintentar dice cómo ha ido');
    ok(val(await L.fs(R), 'informe') === NOTA && val(await L.fs(R), 'horaInicio') === '08:00', 'y llega a la ficha');
    await c.close();
    // En la oficina: al resolver uno de los que han chocado, la ventana sigue con los demás; y de baja, quien puede recuperarlo sabe cómo
    await deja({ version: { integerValue: '60' } });
    const [d, q] = await oficina(b, 'trabajos/x-cerrado'),
      G = ficha(q);
    await G.getByRole('tab', { name: 'Ejecución' }).click();
    await G.getByLabel('Nota').last().waitFor();
    await d.setOffline(true);
    await G.getByLabel('Nota').last().fill('Nota del jefe');
    await G.getByLabel('Nota').last().blur();
    await G.locator('input[type=time]').first().fill('07:15');
    await G.locator('input[type=time]').first().blur();
    await cambia({ informe: t('Nota de Marta'), horaInicio: t('09:00'), tocado: m(Object.fromEntries(['informe', 'horaInicio'].map((k) => [k, m({ ...por, en: t(new Date().toISOString()) })]))) });
    await d.setOffline(false);
    ok(/^2 cambios no se han podido enviar/.test(await avisa(q, 'no se han podido enviar')), 'en la oficina también se avisa');
    await G.getByRole('button', { name: /No se ha podido enviar/ }).click();
    const E = q.locator('.envi');
    ok(await hasta(async () => (await E.count()) === 2), 'dos choques, dos filas');
    await L.foto(q, 'r8-choques');
    await E.first().getByRole('button', { name: /^Abrir: / }).click();
    await q.getByRole('button', { name: 'Poner lo mío' }).click();
    await avisa(q, 'Enviado. Queda 1 sin enviar');
    ok((await E.count()) === 1 && (await si(q.getByRole('dialog', { name: 'Envíos' }))), 'tras «Poner lo mío» la ventana sigue, con el que queda');
    await E.first().getByRole('button', { name: /^Abrir: / }).click();
    await q.getByRole('button', { name: 'Poner lo mío' }).click();
    ok(await L.sinEl(q.getByRole('dialog', { name: 'Envíos' })), 'y se cierra al acabar');
    ok(await hasta(async () => val(await L.fs(R), 'informe') === 'Nota del jefe' && val(await L.fs(R), 'horaInicio') === '07:15'), 'con lo suyo puesto');
    // Si no, lo de antes y lo de ahora saldrían en un solo aviso
    await avisa(q, /Enviado$/);
    await d.setOffline(true);
    await G.getByLabel('Nota').last().fill('Nota para después');
    await G.getByLabel('Nota').last().blur();
    await cambia({ baja: m({ ...por, en: t(new Date().toISOString()), motivo: t('Repetida') }), abierto: { booleanValue: false } });
    await d.setOffline(false);
    ok(/^1 cambio no se ha podido enviar/.test(await avisa(q, 'no se ha podido enviar')), 'uno solo, en singular');
    await L.va(q, 'envios');
    await E.getByRole('button', { name: /^Abrir: / }).click();
    ok((await si(G.getByText(/Ábrelo y recupéralo; después pulsa Reintentar/))) && !(await G.getByText(/Habla con la oficina/).count()), 'de baja: a quien puede recuperarlo se le dice cómo');
    ok((await G.locator('.env-l').innerText()).includes('Nota para después'), 'y se lee lo escrito');
    await L.foto(q, 'r8-baja-jefe');
    await G.getByRole('button', { name: 'Descartar' }).click();
    await capa(q).getByRole('button', { name: 'Descartar' }).click();
    ok(await L.sinEl(E), 'y se descarta');
    await L.quita(R);
    return d;
  },
  async nuevaserie(b) {
    const [c, p] = await oficina(b, 'series'),
      f = ficha(p),
      l = () => L.lista('aeropuertos/VGO/series');
    await p.locator('.mt-ser').first().waitFor();
    const antes = (await l()).length;
    await L.mas(p);
    ok((await f.locator('h1').innerText()) === 'Nueva serie' && (await pie(p).innerText()).trim() === 'Crear la serie', '«Nueva serie» abre una serie, no un mantenimiento');
    ok((await f.locator('.mt-prox').count()) === 1 && !(await f.getByRole('switch').count()), 'con cada cuánto desde el principio');
    await pie(p).click();
    ok((await si(f.getByText('Elige qué ficha se repite'))) && (await hasta(() => p.evaluate(() => document.activeElement?.tagName === 'SELECT'), 4000)) && (await l()).length === antes, 'sin ficha no se crea, y lleva al campo');
    await f.getByLabel('Ficha *').selectOption({ index: 1 });
    await f.getByLabel('Nombre', { exact: true }).fill('Serie de prueba');
    await pie(p).click();
    ok(await hasta(async () => (await l()).some((x) => val(x, 'titulo') === 'Serie de prueba')), 'y queda creada');
    ok(await si(p.locator('.mt-ser', { hasText: 'Serie de prueba' })), 'y sale en la lista');
    return c;
  },
  async estrecho(b) {
    let c;
    for (const ancho of [360, 390]) {
      c = await L.ctx(b, { ancho });
      const p = await L.tecnico(c, 'Iago');
      await L.va(p, 'buscar');
      await p.locator('input[type=search]').fill('Temperatura del agua');
      await p.locator('.tar .num').first().click();
      await L.pes(p, 'Ejecución');
      const i = ficha(p).locator('.con-pil input').first();
      for (const [v, t] of [['41', 'Bajo el mínimo'], ['141,5', 'Dentro de límite'], ['1-2', 'No es un número']]) {
        await i.fill(v);
        await ficha(p).locator('.pil-m .pil', { hasText: t }).first().waitFor();
        const r = await i.evaluate((x) => {
          const c = (y) => y.getBoundingClientRect(),
            caja = x.closest('.con-na'),
            pil = c(caja.querySelector('.pil')),
            na = c(caja.lastElementChild),
            campo = c(x.closest('.ent')),
            tapa = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
          return !tapa(pil, na) && pil.right <= campo.right && x.scrollWidth <= x.clientWidth;
        });
        ok(r, `a ${ancho}, «${t}» no pisa el N/A ni se sale`);
      }
      await i.fill('');
      if (ancho === 360) continue;
      // Del buscador al último año: en todo lo que lleva la persona, no solo en incidencias
      await p.goto('about:blank');
      await L.va(p, 'buscar');
      await p.locator('input[type=search]').fill('Ruta de aseos');
      await p.getByRole('button', { name: 'Buscar en el último año' }).click();
      ok(await si(p.locator('.fa', { hasText: 'Ruta de aseos' }), 15000), 'el último año encuentra también preventivos');
    }
    // Con la letra al 130 %, las tarjetas crecen a la vez y nada se sale de la suya
    const [c2, p2] = await oficina(b, 'mantenimientos');
    await p2.setViewportSize({ width: 820, height: 1180 });
    await p2.locator('.man').first().waitFor();
    await L.quieta(p2);
    const A = await p2.evaluate(() => {
      const l = [...document.querySelectorAll('.man, .man *')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]);
      for (const [e, n] of l) if (e.style) e.style.fontSize = n * 1.3 + 'px';
      return [...document.querySelectorAll('.man')].map((m) => {
        const r = m.getBoundingClientRect();
        return { alto: Math.round(r.height), sale: [...m.querySelectorAll('*')].some((e) => ((q) => q.right > r.right - 6 || q.bottom > r.bottom - 6)(e.getBoundingClientRect())) };
      });
    });
    ok(A.length > 3 && A.every((x) => x.alto === A[0].alto && !x.sale), `con la letra al 130 % las ${A.length} tarjetas miden lo mismo y nada se sale`);
    // La última vez y la próxima: enteras, sin pisarse y puestas igual en todas. Solo una tableta agranda la letra
    const c3 = await L.ctx(b, { ancho: 820, alto: 1180, extra: { isMobile: true, hasTouch: true } }),
      p3 = await L.oficina(c3);
    for (const ap of ['VGO', 'IBZ']) {
      await L.aer(p3, ap);
      await L.va(p3, 'mantenimientos');
      await p3.locator('.man dd').first().waitFor();
      await L.sinEl(p3.locator('.man .mt-esp'));
      for (const ancho of [712, 768, 820, 1024]) for (const letra of [100, 115, 130]) {
        await p3.setViewportSize({ width: ancho, height: 1180 });
        await p3.evaluate((x) => document.documentElement.style.setProperty('-webkit-text-size-adjust', x + '%', 'important'), letra);
        await p3.waitForTimeout(150);
        const F = await p3.locator('.man').evaluateAll((l) => l.map((m) => {
          const [a, b] = [...m.querySelectorAll('dd')].map((x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect(); }), k = m.getBoundingClientRect(), junto = b.top < a.bottom - 1;
          return { alto: m.offsetHeight, junto, bien: (!junto || b.left - a.right >= 8) && Math.max(a.right, b.right) <= k.right - 12 };
        }));
        if (!(F.length > 3 && F.every((x) => x.bien && x.junto === F[0].junto && x.alto === F[0].alto))) ok(false, `${ap} a ${ancho} y ${letra} %: ${JSON.stringify(F)}`);
      }
      ok(true, `${ap}: las fechas de cada mantenimiento, comprobadas de 712 a 1024 y hasta el 130 %`);
    }
    await c3.close();
    await L.va(p2, 'series');
    await p2.setViewportSize({ width: 1024, height: 800 });
    await p2.locator('.mt-ser').first().waitFor();
    ok(await p2.locator('.mt-ser b.una').evaluateAll((l) => l.length > 3 && l.every((x) => x.scrollWidth <= x.clientWidth)), 'a 1024 el nombre de cada serie se lee entero');
    await c2.close();
    return c;
  },
  async limites(b) {
    const [c, p] = await oficina(b, 'limites', 'oficina@ejemplo.test'),
      maximo = p.getByLabel(/^Máximo de Manómetro 1, Presión/),
      barra = p.locator('.guarda-c');
    await maximo.fill('x');
    await barra.getByRole('button', { name: 'Guardar' }).click();
    ok(await si(p.getByText('Hay algo mal escrito')), 'un límite mal escrito no se guarda');
    await maximo.fill(LM);
    await p.getByLabel(/^Mínimo de Manómetro 2, Presión/).fill('0,' + (1 + (new Date().getSeconds() % 9)) + (1 + (new Date().getMinutes() % 9)));
    ok(await si(barra.getByText('2 cambios sin guardar')), 'dice cuántos cambios hay');
    await barra.getByRole('button', { name: 'Guardar' }).click();
    await avisa(p, 'Límites guardados');
    ok((await L.sinEl(barra)) && (await hasta(async () => (await maximo.inputValue()) === LM)), 'límite guardado');
    await enSemana(p);
    await p.getByRole('button', { name: 'Semana siguiente' }).click();
    await L.quieta(p);
    await p.locator('.sems .carta', { hasText: 'Presión' }).first().click();
    await L.pes(p, 'Ejecución');
    ok(await si(ficha(p).getByText(new RegExp(`(Hasta|a) ${LM} bar`))), 'el trabajo pendiente ya lo lleva');
    await L.cierra(p);
    await L.va(p, 'festivos');
    await p.getByLabel('Día', { exact: true }).fill('2027-02-02');
    await p.getByLabel('Nombre', { exact: true }).fill('Prueba local');
    await p.getByRole('button', { name: 'Añadir', exact: true }).click();
    const que = await avisa(p, 'cambian de día');
    ok(/[1-9]\d* trabajos? cambian? de día/.test(que), que);
    await p.getByRole('button', { name: /^Quitar Prueba local/ }).click();
    await capa(p).getByRole('button', { name: 'Quitar', exact: true }).click();
    ok(await L.sinEl(p.getByRole('button', { name: /^Quitar Prueba local/ })), 'y al quitarlo vuelven');
    return c;
  },
};
(async () => {
  const b = await L.abre();
  try {
    const e = limpia((await R[process.argv[2]](b)).errs);
    if (e.length) ok(false, 'consola: ' + e.join(' | '));
  } catch (e) {
    sal('FALLO', e.message.slice(0, 400));
    for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: V + 'r4-MAL-' + process.argv[2] + '.png' });
    process.exitCode = 1;
  }
  await b.close();
})();
