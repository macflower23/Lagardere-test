// Lo que estrena el diseño nuevo: Kanban, Deshacer, filtros que se recuerdan, repartir y mover en Planificación,
// las direcciones de antes, Configuración, las pestañas de la ficha y los paneles de la cabecera.
const L = require('./base.cjs'),
  VG = require('./mapa.cjs'),
  { fs, val, hasta, si, sinEl } = L,
  r = L.cuenta(),
  { ok } = r;
const ficha = (p) => p.locator('section.ficha').last(),
  capa = (p) => p.locator('dialog[open]').last(),
  toast = (p, t) => p.locator('.toast', { hasText: t }),
  HOY = new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid' }).format(new Date()),
  dia = (n) => new Date(Date.parse(HOY) + n * 864e5).toISOString().slice(0, 10),
  tras = (p) => p.url().split('#/')[1] ?? '';
const of = async (b, ap, ruta, { ancho = 1440, correo, mapa = false } = {}) => {
  const c = await (mapa ? VG.nuevo : L.ctx)(b, { ancho, alto: 900 }),
    p = await L.oficina(c, correo);
  p.setDefaultTimeout(30000);
  await L.aer(p, ap);
  await L.va(p, ruta);
  return [c, p];
};
const T = (ap, id) => fs(`aeropuertos/${ap}/trabajos/${id}`),
  estado = async (id) => val(await T('VGO', id), 'estado'),
  previsto = async (ap, id) => val(await T(ap, id), 'previsto'),
  tecnicos = async (ap, id) => Object.keys((await T(ap, id)).fields?.tecnicos?.mapValue?.fields ?? {});
const R = {
  async kanban(b) {
    const [c, p] = await of(b, 'VGO', 'incidencias'),
      cel = (t) => p.locator('.total .cel', { hasText: t }).locator('b'),
      vista = (t) => p.locator('.vis button', { hasText: t }),
      busca = p.locator('.busca input'),
      grupo = (t) => p.locator('main section').filter({ has: p.locator('.fase', { hasText: t }) }),
      en = (t) => grupo(t).locator('article[data-k="t-techo"]');
    await vista('Kanban').click();
    const total = Number(await p.locator('.total .n b').innerText()),
      suma = async () => (await p.locator('.fase').allInnerTexts()).reduce((a, x) => a + Number(/\d+\s*$/.exec(x.trim())?.[0] ?? /(\d+)/.exec(x.replace(/^\d+\s/, ''))?.[1] ?? 0), 0);
    ok('Kanban: entre todos los grupos suman el total', await hasta(async () => (await suma()) === total, 5000), `${await suma()} de ${total}`);
    await L.foto(p, 'n-kanban');
    await busca.fill('Placa de techo');
    ok('Kanban: la tarjeta está en su grupo', await si(en('Pendiente')));
    const antes = Number(await cel('En curso').innerText());
    await en('Pendiente')
      .getByRole('button', { name: /^Pasar a En curso/ })
      .click();
    ok('Kanban: la flecha la pasa de grupo', await si(en('En curso')));
    ok('Kanban: llega al servidor', await hasta(async () => (await estado('t-techo')) === 'curso'));
    ok('Kanban: las celdas de arriba cuentan el cambio', await hasta(async () => Number(await cel('En curso').innerText()) === antes + 1));
    await toast(p, 'en curso').hover();
    await toast(p, 'en curso').getByRole('button', { name: 'Deshacer' }).click();
    ok('Deshacer: vuelve a su grupo', await si(en('Pendiente')));
    ok('Deshacer: también en el servidor', await hasta(async () => (await estado('t-techo')) === 'previsto'));
    // Con el teclado, y deshacer también
    await en('Pendiente')
      .getByRole('button', { name: /^Pasar a En curso/ })
      .focus();
    await p.keyboard.press('Enter');
    await si(en('En curso'));
    await toast(p, 'en curso').hover();
    await p.locator('main.lienzo').click({ position: { x: 5, y: 5 } });
    await p.keyboard.press('Control+z');
    ok('Deshacer: con Ctrl y Z', (await si(en('Pendiente'))) && (await hasta(async () => (await estado('t-techo')) === 'previsto')));
    // Plegar un grupo se recuerda
    await busca.fill('');
    const fase = grupo('Pendiente').locator('.fase');
    await fase.click();
    ok('Kanban: un grupo se pliega', (await fase.getAttribute('aria-expanded')) === 'false' && !(await grupo('Pendiente').locator('article').count()));
    await L.va(p, 'historico');
    await L.va(p, 'incidencias');
    ok('Se recuerdan la vista y el grupo plegado', (await hasta(async () => (await vista('Kanban').getAttribute('aria-pressed')) === 'true')) && (await fase.getAttribute('aria-expanded')) === 'false');
    await fase.click();
    ok('y se vuelve a abrir', await si(grupo('Pendiente').locator('article')));
    return c.errs;
  },
  async filtros(b) {
    const [c, p] = await of(b, 'VGO', 'incidencias'),
      abre = p.getByRole('button', { name: /^Filtros/ }),
      n = async () => Number(await p.locator('.total .n b').innerText()),
      tarjetas = () => p.locator('article.act').count(),
      F = ficha(p);
    const total = await n();
    await abre.click();
    await F.getByLabel('Categoría').selectOption({ index: 1 });
    const cat = await F.getByLabel('Categoría').evaluate((e) => e.selectedOptions[0].textContent),
      ver = F.locator('footer .b1'),
      dice = Number(/\d+/.exec(await ver.innerText())?.[0]);
    ok('Filtros: el botón dice cuántas quedan', dice >= 0 && dice <= total, `${cat}: ${await ver.innerText()}`);
    ok('Filtros: detrás no cambia nada hasta pulsar', (await n()) === total);
    await ver.click();
    await sinEl(p.locator('section.ficha'));
    ok('Filtros: queda lo que había dicho', await hasta(async () => (await tarjetas()) === Math.min(60, dice), 8000), `${await tarjetas()} de ${dice}`);
    const puesto = p.locator('.puestos button', { hasText: cat.replace(/ \(\d+\)$/, '') });
    ok('Filtros: se ve cuál hay puesto', await si(puesto));
    await L.va(p, 'mantenimientos');
    await L.va(p, 'historico');
    await L.va(p, 'incidencias');
    ok('Filtros: siguen puestos al volver', (await si(puesto)) && (await hasta(async () => (await tarjetas()) === Math.min(60, dice), 8000)));
    await L.aer(p, 'IBZ');
    await L.aer(p, 'VGO');
    await L.va(p, 'incidencias');
    ok('Filtros: y al cambiar de aeropuerto y volver', await si(puesto));
    await puesto.click();
    ok('Filtros: se quitan de uno en uno', (await sinEl(puesto)) && (await hasta(async () => (await tarjetas()) === Math.min(60, total), 8000)));
    // Las celdas de arriba filtran, y el total las quita
    const cel = p.locator('.total .cel', { hasText: 'Sin material' });
    await cel.click();
    const k = Number(await cel.locator('b').innerText());
    ok('Celdas: filtran al tocarlas', (await cel.getAttribute('aria-pressed')) === 'true' && (await hasta(async () => (await tarjetas()) === k, 8000)), `${await tarjetas()} de ${k}`);
    await p.locator('.total .n').click();
    ok('Celdas: el total las quita', (await cel.getAttribute('aria-pressed')) === 'false');
    await p.locator('.busca input').fill('zzzz');
    ok('Sin resultados ofrece quitar los filtros', (await sinEl(p.locator('article.act'), 8000)) && (await si(p.getByRole('button', { name: /Quitar/ }))));
    await p.getByRole('button', { name: /Quitar/ }).first().click();
    ok('y al quitarlos vuelve todo', await si(p.locator('article.act')));
    return c.errs;
  },
  async repartir(b) {
    // «Repartir» elige lo que nadie lleva; se asigna de una vez y se deshace de una vez
    const [c, p] = await of(b, 'IBZ', 'planificacion');
    await p.locator('.dia').waitFor();
    const falta = p.locator('.falta'),
      reparte = falta.getByRole('button', { name: 'Repartir' }),
      n = Number(/(\d+) sin técnico/.exec(await falta.innerText())?.[1]);
    ok('Repartir: el día dice cuántos no tienen técnico', n > 0, String(n));
    await reparte.click();
    const F = ficha(p);
    ok('Repartir: los elige todos', (await si(F.getByText(new RegExp(`^${n} trabajos?`)))) || n === 1, (await F.locator('header p').innerText()).trim());
    await F.getByRole('radio', { name: /^\S*\s*Neus|Neus/ }).click();
    await L.foto(p, 'n-repartir');
    await F.getByRole('button', { name: 'Asignar' }).click();
    ok('Repartir: dice para quién', await si(toast(p, /para Neus|: Neus/)), await toast(p, /Neus/).innerText().catch(() => ''));
    ok('Repartir: ya no queda nada sin técnico', await sinEl(falta.getByText(/sin técnico/)));
    await toast(p, /Neus/).hover();
    await toast(p, /Neus/).getByRole('button', { name: 'Deshacer' }).click();
    ok('Repartir: deshacer los deja como estaban', await si(falta.getByText(`${n} sin técnico`)));
    // Elegir varios y cambiarlos de día
    if (await p.locator('.elegidos').count()) await p.locator('.elegidos').getByRole('button', { name: 'Cancelar' }).click();
    await sinEl(p.locator('.elegidos'), 5000);
    await p.getByRole('button', { name: /^Seleccionar/ }).first().click();
    const E = p.locator('.elegidos'),
      filas = p.locator('article.tra[data-k]:not(.hecho)');
    const ids = await filas.evaluateAll((l) => l.map((x) => x.dataset.k));
    const dos = [];
    for (const id of ids) {
      const t = await T('IBZ', id);
      if (val(t, 'previsto') === HOY && val(t, 'abierto') && ['desbroce', 'corte', undefined].includes(val(t, 'labor')) && !t.fields.fotos?.mapValue?.fields) dos.push(id);
      if (dos.length === 2) break;
    }
    for (const id of dos) await p.locator(`article.tra[data-k="${id}"]`).first().locator('button').first().click();
    ok('Elegir varios: la barra los cuenta', await si(E.getByText(/^2\b/)), await E.innerText().then((x) => x.replace(/\n/g, ' ')));
    await E.getByRole('button', { name: /Día/ }).click();
    await F.getByRole('radio', { name: /^Mañana/ }).click();
    await F.locator('footer .b1').click();
    ok('Elegir varios: pasan a mañana a la vez', await hasta(async () => (await Promise.all(dos.map((k) => previsto('IBZ', k)))).every((x) => x === dia(1))), dos.join());
    ok('y salen del día', await sinEl(p.locator(`article.tra[data-k="${dos[0]}"]`)));
    await toast(p, 'pasan a mañana').hover();
    await toast(p, 'pasan a mañana').getByRole('button', { name: 'Deshacer' }).click();
    ok('Elegir varios: un solo Deshacer los devuelve', await hasta(async () => (await Promise.all(dos.map((k) => previsto('IBZ', k)))).every((x) => x === HOY)));
    return c.errs;
  },
  async arrastrar(b) {
    const [c, p] = await of(b, 'IBZ', 'planificacion');
    await p.locator('.pes button', { hasText: 'Semana' }).or(p.getByRole('button', { name: 'Semana', exact: true })).first().click();
    await p.getByRole('button', { name: 'Semana siguiente' }).click();
    const col = (n) => p.locator('.sems section.col').nth(n),
      lunes = dia(8 - (new Date(HOY).getUTCDay() || 7));
    await hasta(async () => (await col(0).locator('header b').innerText()) === String(Number(lunes.slice(8))));
    await L.quieta(p);
    const mueve = col(0).locator('.carta[draggable=true]').first();
    await mueve.waitFor();
    const id = await mueve.getAttribute('data-k'),
      en = (n) => col(n).locator(`[data-k="${id}"]`),
      d = (n) => new Date(Date.parse(lunes) + n * 864e5).toISOString().slice(0, 10);
    const hechos = async (n) => col(n).locator('header small').innerText(),
      antes = [await hechos(0), await hechos(2)];
    await mueve.dragTo(col(2).locator('header'));
    // La columna enseña siete: si la nueva cae más abajo, se despliega
    const mas = col(2).locator('.cartas .b2');
    if (!(await si(en(2), 4000)) && (await mas.count())) await mas.click();
    ok('Arrastrar: cambia de columna', await si(en(2)), id);
    ok('Arrastrar: el servidor lo sabe', await hasta(async () => (await previsto('IBZ', id)) === d(2)), d(2));
    ok('Arrastrar: los dos días cuentan el cambio', (await hechos(0)) !== antes[0] && (await hechos(2)) !== antes[1], `${antes.join(' | ')} → ${await hechos(0)} | ${await hechos(2)}`);
    await p.locator('.toast').hover();
    await p.locator('.toast').getByRole('button', { name: 'Deshacer' }).click();
    ok('Arrastrar: se deshace', await hasta(async () => (await previsto('IBZ', id)) === lunes));
    await en(0).waitFor();
    await en(0).click({ button: 'right' });
    const menu = p.locator('.menu');
    ok('Botón derecho: salen las opciones', (await si(menu.getByText('Cambiar de día'))) && (await menu.getByText('Quitar de este día').count()) === 1);
    await menu.getByText(/Cambiar de técnico|Poner técnico/).click();
    // Quien ya lo lleva sale puesto: se elige lo otro
    const lo = (await tecnicos('IBZ', id)).join(),
      otro = lo === 'neus' ? '' : 'neus';
    await ficha(p)
      .getByRole('radio', { name: otro ? /Neus/ : /Sin técnico/ })
      .click();
    await ficha(p).locator('footer .b1').click();
    ok('Botón derecho: cambia de técnico', await hasta(async () => (await tecnicos('IBZ', id)).join() === otro), `${lo || 'nadie'} → ${otro || 'nadie'}`);
    // El mes: se ve todo y al tocar un día se abre
    await p.locator('.pes button', { hasText: 'Mes' }).or(p.getByRole('button', { name: 'Mes', exact: true })).first().click();
    await p.locator('.mes button').first().waitFor();
    ok('Mes: todos los días del mes', (await p.locator('.mes button:visible').count()) >= 28, String(await p.locator('.mes button:visible').count()));
    await L.foto(p, 'n-mes');
    return c.errs;
  },
  async direcciones(b) {
    // Los enlaces de antes, los de los avisos del móvil y los guardados, siguen llevando a su sitio
    const [c, p] = await of(b, 'VGO', 'inicio', { mapa: true }),
      tit = () => p.locator('main.lienzo h1').first().innerText(),
      va = async (ruta, casa) => {
        await p.goto(L.URLB + '#/' + ruta);
        return hasta(async () => casa.test((await tit().catch(() => '')) + ' ' + (await p.locator('aside.barra [aria-current=page], .pes [aria-selected=true], main [aria-current=page]').allInnerTexts()).join(' ')), 8000);
      };
    for (const [de, a] of [
      ['trabajos', /Incidencias/],
      ['calendario', /Actuaciones|Incidencias/],
      ['planificacion', /Actuaciones|Incidencias/],
      ['ajustes', /Cuenta/],
      ['configuracion', /Cuenta/],
      ['tipos', /Mantenimientos/],
      ['resumen', /Resumen/],
      ['facturas', /Certificación|Facturas/],
      ['informes', /Histórico|Informes/],
      ['noexiste', /Resumen/],
    ])
      ok('Vigo, #/' + de, await va(de, a), (await tit().catch(() => '')) + ' en ' + tras(p));
    await p.goto(L.URLB + '#/calendario');
    ok('Vigo, #/calendario abre el calendario', await si(p.locator('.fecha .cen b')));
    for (const de of ['trabajos/t-techo', 'incidencias/t-techo', 'inicio/t-techo']) {
      await p.goto(L.URLB + '#/' + de);
      ok(`Vigo, #/${de} abre su ficha`, (await si(ficha(p))) && /techo/i.test(await ficha(p).locator('h1').innerText()));
      await p.keyboard.press('Escape');
      await sinEl(p.locator('section.ficha'));
    }
    await L.aer(p, 'IBZ');
    for (const [de, a] of [
      ['trabajos', /Avisos/],
      ['calendario', /Planificación/],
      ['incidencias', /Actuaciones|Desbroce/],
      ['mapa', /Plano/],
      ['revisiones', /Revisiones|Actuaciones/],
    ])
      ok('Ibiza, #/' + de, await va(de, a), (await tit().catch(() => '')) + ' en ' + tras(p));
    // El botón «atrás» cierra la ficha antes que la pantalla
    await L.va(p, 'revisiones');
    await p.locator('article.fact .num').first().click();
    await ficha(p).waitFor();
    await p.goBack();
    ok('Atrás cierra la ficha y no la pantalla', (await sinEl(p.locator('section.ficha'))) && tras(p).startsWith('revisiones'), tras(p));
    return c.errs;
  },
  async configuracion(b) {
    const [c, p] = await of(b, 'VGO', 'cuenta', { correo: 'oficina@ejemplo.test' });
    const claves = async () => p.locator('main.lienzo h1').first().innerText();
    for (const [k, t, algo] of [
      ['cuenta', /Cuenta/, /oficina@ejemplo\.test/],
      ['envios', /Envíos/, /enviado|enviar/i],
      ['mis-avisos', /Notificaciones/, /Vigo/],
      ['aspecto', /Aspecto/, /Automático/],
      ['fichas', /Fichas/, /Ruta de aseos/],
      ['series', /Series/, /Ruta de aseos/],
      ['limites', /Límites/, /Mínimo/],
      ['festivos', /Festivos/, /Nombre/],
    ]) {
      await L.va(p, k);
      ok(`Configuración: ${k}`, t.test((await claves()) + (await p.locator('main.lienzo').innerText())) && (await si(p.locator('main.lienzo').getByText(algo))));
    }
    for (const k of ['contrato', 'personas', 'copias', 'uso']) {
      await L.va(p, k);
      ok(`Configuración: ${k} no es para quien no puede`, !(await p.getByRole('button', { name: /Hacer ahora|Dar acceso|Guardar/ }).count()) && !(await p.locator('aside.barra', { hasText: /Personas|Copias/ }).count()));
    }
    // El aspecto cambia al momento y se queda al recargar
    await L.va(p, 'aspecto');
    const fondo = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor),
      claro = await fondo();
    await p.getByRole('button', { name: 'Oscuro' }).click();
    ok('Aspecto: oscuro al momento', await hasta(async () => (await fondo()) !== claro, 5000), `${claro} → ${await fondo()}`);
    await p.reload();
    await p.locator('main.lienzo').waitFor();
    ok('Aspecto: se queda al recargar', await hasta(async () => (await fondo()) !== claro, 8000));
    await p.getByRole('button', { name: 'Automático' }).click();
    // Los avisos que uno quiere
    await L.va(p, 'mis-avisos');
    const s = p.getByRole('switch').first(),
      era = await s.getAttribute('aria-checked');
    await s.click();
    ok('Notificaciones: el interruptor se guarda', await hasta(async () => (await s.getAttribute('aria-checked')) !== era && (await s.isEnabled())));
    await p.reload();
    ok('Notificaciones: sigue así al recargar', (await si(s)) && (await hasta(async () => (await s.getAttribute('aria-checked')) !== era)));
    await s.click();
    await hasta(async () => (await s.getAttribute('aria-checked')) === era && (await s.isEnabled()));
    return c.errs;
  },
  async pestanas(b) {
    const [c, p] = await of(b, 'VGO', 'incidencias'),
      F = ficha(p),
      tabs = () => F.getByRole('tab').allInnerTexts(),
      puesta = () => F.getByRole('tab', { selected: true }).innerText();
    await L.de(p, 't-techo').locator('.num').click();
    ok('Ficha: tres pestañas con importes', (await si(F.getByRole('tab').first())) && (await tabs()).join() === 'Datos,Económica,Ejecución', (await tabs()).join());
    ok('Ficha: la oficina entra en Datos', (await puesta()) === 'Datos');
    await F.getByRole('tab', { name: 'Datos' }).focus();
    await p.keyboard.press('ArrowRight');
    ok('Ficha: las flechas cambian de pestaña', (await puesta()) === 'Económica', await puesta());
    await L.pes(p, 'Ejecución');
    const uno = await F.locator('h1').innerText();
    await F.getByRole('button', { name: 'Siguiente' }).click();
    ok('Ficha: Siguiente pasa a otra', await hasta(async () => (await F.locator('h1').innerText()) !== uno || !(await F.innerText()).includes('0243')));
    ok('Ficha: y se queda en la misma pestaña', (await puesta()) === 'Ejecución');
    await F.getByRole('button', { name: 'Anterior' }).click();
    ok('Ficha: Anterior vuelve', await hasta(async () => (await F.locator('h1').innerText()) === uno));
    await p.keyboard.press('Escape');
    ok('Ficha: Escape la cierra', await sinEl(p.locator('section.ficha')));
    // Paneles de la cabecera
    await p.keyboard.press('Control+k');
    ok('Buscador: se abre con Ctrl y K', await si(p.locator('.busco')));
    await p.keyboard.type('techo');
    await p.locator('.busco .opt', { hasText: /techo/i }).first().click();
    ok('Buscador: abre lo que se busca', (await si(F)) && /techo/i.test(await F.locator('h1').innerText()));
    await L.cierra(p);
    for (const n of ['Mis tareas', 'Notificaciones']) {
      await p.locator('header.cab').getByRole('button', { name: new RegExp('^' + n) }).click();
      ok(`${n}: se abre a un lado`, await si(p.getByRole('dialog', { name: n })));
      await p.keyboard.press('Escape');
      ok(`${n}: Escape lo cierra`, await sinEl(p.locator('.cajon')));
    }
    const c2 = await L.ctx(b, { ancho: 1440, alto: 900 }),
      o = await L.oficina(c2, 'oficina@ejemplo.test');
    o.setDefaultTimeout(30000);
    await L.va(o, 'incidencias');
    await L.abreF(o, 't-techo');
    ok('Ficha: sin permiso de importes no hay Económica', (await ficha(o).getByRole('tab').allInnerTexts()).join() === 'Datos,Ejecución');
    ok('Ficha: ni un euro en toda la ventana', !/€/.test(await ficha(o).innerText()));
    const t = await L.tecnico(await L.ctx(b), 'Iago');
    t.setDefaultTimeout(30000);
    await L.de(t, 't-aseos').locator('.num').click();
    ok('Ficha: el técnico entra en Ejecución', (await si(ficha(t))) && (await ficha(t).getByRole('tab', { selected: true }).innerText()) === 'Ejecución' && (await ficha(t).getByRole('tab').count()) === 2);
    return c.errs;
  },
};
(async () => {
  const b = await L.abre();
  // Las que cambian los mismos trabajos, de una en una
  await L.corre(b, Object.fromEntries(Object.entries(R).map(([k, f]) => [k, () => f(b)])), r, true);
  process.exitCode = r.mal ? 1 : 0;
})();
