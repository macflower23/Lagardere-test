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
const col2 = (p, n) => p.locator('.sems section.col').nth(n);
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
      reparte = falta.getByRole('button', { name: /^Repartir \d+ sin técnico$/ }),
      cuantos = async () => Number(/(\d+) sin técnico/.exec(await falta.innerText())?.[1]);
    // Los trabajos llegan por tandas: la cifra vale cuando deja de cambiar
    let n = -1;
    await hasta(async () => { await L.quieta(p); const a = await cuantos(); await p.waitForTimeout(700); n = await cuantos(); return n > 0 && n === a; });
    ok('Repartir: el día dice cuántos no tienen técnico', n > 0, String(n));
    await reparte.click();
    const F = ficha(p);
    ok('Repartir: los elige todos', (await si(F.getByText(new RegExp(`^${n} trabajos?`)))) || n === 1, (await F.locator('header p').innerText()).trim());
    await F.getByRole('radio', { name: /^\S*\s*Neus|Neus/ }).click();
    await L.foto(p, 'n-repartir');
    await F.getByRole('button', { name: 'Asignar' }).click();
    // Con el puntero encima, el mensaje espera a que se compruebe lo demás
    await toast(p, /Neus/).hover({ force: true });
    ok('Repartir: dice para quién', await si(toast(p, /para Neus|: Neus/)), await toast(p, /Neus/).innerText().catch(() => ''));
    ok('Repartir: ya no queda nada de hoy sin técnico', await sinEl(reparte));
    ok('Repartir: lo que sigue abierto de antes se dice y se puede repartir', (await si(falta.getByText(/avisos siguen abiertos/))) && (await si(falta.getByRole('button', { name: /^Repartir \d+ de antes$/ }))));
    await toast(p, /Neus/).getByRole('button', { name: 'Deshacer' }).click();
    ok('Repartir: deshacer los deja como estaban', await si(falta.getByRole('button', { name: `Repartir ${n} sin técnico` })));
    // Elegir varios y cambiarlos de día
    if (await p.locator('.elegidos').count()) await p.locator('.elegidos').getByRole('button', { name: 'Cancelar' }).click();
    await sinEl(p.locator('.elegidos'), 5000);
    await p.getByRole('button', { name: /^Seleccionar/ }).first().click();
    const E = p.locator('.elegidos'),
      filas = p.locator('article.tra[data-k]:not(.hecho)');
    await L.quieta(p);
    const ids = await filas.evaluateAll((l) => l.map((x) => x.dataset.k));
    const dos = [];
    for (const id of ids) {
      const t = await T('IBZ', id);
      if (val(t, 'previsto') === HOY && val(t, 'abierto') && ['desbroce', 'corte', undefined].includes(val(t, 'labor')) && !/"(limpieza|rgs03)"/.test(JSON.stringify(t.fields.bloques)) && !t.fields.fotos?.mapValue?.fields) dos.push(id);
      if (dos.length === 2) break;
    }
    for (const id of dos) await p.locator(`article.tra[data-k="${id}"]`).first().locator('button').first().click();
    ok('Elegir varios: la barra los cuenta', await si(E.getByText(/^2\b/)), await E.innerText().then((x) => x.replace(/\n/g, ' ')));
    await E.getByRole('button', { name: /Día/ }).click();
    await F.getByRole('radio', { name: /^Mañana/ }).click();
    await F.locator('footer .b1').click();
    // Con el puntero encima, el mensaje espera: el envío puede tardar más que él
    // y baja al irse la barra de lo elegido: hasta entonces no vale ponerlo.
    await sinEl(p.locator('.elegidos'));
    await toast(p, 'pasan a mañana').hover();
    ok('Elegir varios: pasan a mañana a la vez', await hasta(async () => (await Promise.all(dos.map((k) => previsto('IBZ', k)))).every((x) => x === dia(1))), dos.join());
    ok('y salen del día', await sinEl(p.locator(`article.tra[data-k="${dos[0]}"]`)));
    await toast(p, 'pasan a mañana').getByRole('button', { name: 'Deshacer' }).click();
    ok('Elegir varios: un solo Deshacer los devuelve', await hasta(async () => (await Promise.all(dos.map((k) => previsto('IBZ', k)))).every((x) => x === HOY)));
    return c.errs;
  },
  async hoja(b) {
    // Lo que promete la hoja del día: cifras que cuadran, nada escondido y lo que se crea, en su sitio
    let [c, p] = await of(b, 'IBZ', 'planificacion');
    await p.locator('.dia').waitFor();
    await L.quieta(p);
    const F = ficha(p),
      apt = (t) => p.locator('.dia section.apt', { has: p.getByRole('heading', { name: t, exact: true }) }),
      mal = [];
    // Cada cuenta es la de sus filas, y lo de otros días va aparte con la suya
    for (const x of await p.locator('.dia > div section.apt').all()) {
      const t = await x.locator('.ap h2').innerText(),
        n = /de (\d+)/.exec(await x.locator('.ap > b').innerText().catch(() => '')),
        filas = (await x.locator('article.tra').count()) - (await x.locator('.de-otros article.tra').count());
      if (n && Number(n[1]) !== filas) mal.push(`${t}: ${n[1]} y ${filas} filas`);
      for (const o of await x.locator('.de-otros').all()) {
        const m = Number(/(\d+)$/.exec(await o.locator('h3').innerText())[1]);
        if (m <= 5 && m !== (await o.locator('article.tra').count())) mal.push(`${t}, de otros días: ${m}`);
      }
    }
    ok('Hoja: cada cifra es la de las filas que lista', !mal.length, mal.join(' · '));
    const suma = (await p.locator('.dia > div section.apt .ap > b').allInnerTexts()).reduce((a, x) => a + Number(/de (\d+)/.exec(x)?.[1] ?? 0), 0),
      total = Number(/de (\d+)/.exec(await p.locator('.falta .fn b').innerText())[1]);
    ok('Hoja: los apartados suman lo del resumen', suma === total, `${suma} y ${total}`);
    const caja = async (l) => (await l.evaluateAll((X) => X.map((x) => Math.round(x.getBoundingClientRect().left)))).filter((x, i, a) => a.indexOf(x) === i);
    ok('Hoja: los botones de añadir caen en la misma vertical', (await caja(p.locator('.dia button.add'))).length === 1, String(await caja(p.locator('.dia button.add'))));
    // Escape cierra la ventana y no pierde lo elegido; el segundo sí, y el foco sigue en la última fila tocada
    await p.getByRole('button', { name: 'Seleccionar varios' }).click();
    await p.locator('article.tra [role=checkbox]').nth(0).click();
    const seg = await p.locator('article.tra:has([role=checkbox])').nth(1).getAttribute('data-k');
    await p.locator('article.tra [role=checkbox]').nth(1).click();
    ok('Elegir: se anuncia cuántos van', await si(p.locator('p[role=status]', { hasText: /^2 elegidos\. Abajo/ }).first()).catch(() => false) || (await p.locator('p[role=status]').allInnerTexts()).some((x) => /^2 elegidos/.test(x)));
    await p.locator('.elegidos').getByRole('button', { name: 'Técnico' }).click();
    await F.waitFor();
    await p.keyboard.press('Escape');
    ok('Escape en una ventana conserva lo elegido', (await sinEl(p.locator('dialog[open]'))) && (await si(p.locator('.elegidos').getByText(/^2\b/))));
    await p.keyboard.press('Escape');
    ok('El siguiente Escape deja de elegir y el foco sigue en la fila', (await sinEl(p.locator('.elegidos'))) && (await hasta(() => p.evaluate((k) => document.activeElement?.closest('[data-k]')?.dataset.k === k, seg), 8000)));
    // Quien no puede con todo sale igual, y se le da lo que puede
    await p.locator('.falta').getByRole('button', { name: /^Repartir/ }).click();
    const parcial = F.getByRole('radio').filter({ hasText: /Puede con \d+ de \d+/ }).first();
    ok('Repartir: quien no puede con todo dice con cuántos', await si(parcial), await parcial.innerText().catch(() => ''));
    const [puede, de] = /Puede con (\d+) de (\d+)/.exec(await parcial.innerText()).slice(1).map(Number);
    await parcial.click();
    await F.getByRole('button', { name: `Asignar ${puede}` }).click();
    ok('y deja elegido lo que falta', await si(p.locator('.elegidos').getByText(new RegExp(`^${de - puede} elegidos? `))), await p.locator('.elegidos').innerText().then((x) => x.split('\n')[0]));
    await p.locator('.toast').last().hover();
    await p.locator('.toast').last().getByRole('button', { name: 'Deshacer' }).click();
    await p.locator('.elegidos').getByRole('button', { name: 'Cancelar' }).click();
    // Un desbroce a medias no pasa por hecho del todo; una altura dice sus centímetros
    await p.getByRole('button', { name: 'Día anterior' }).click();
    ok('Hecho a medias: dice cuánto', await si(apt('Desbroces').locator('.pil', { hasText: /^Hecho · \d+ %$/ }).first()), await apt('Desbroces').innerText().catch(() => ''));
    ok('y los metros de verdad', await si(apt('Desbroces').getByText(/ de [\d.]+ m²/).first()));
    for (let i = 0; i < 2; i++) await p.getByRole('button', { name: 'Día anterior' }).click();
    ok('Una altura no parece un desbroce', (await si(apt('Checklist diario').getByText(/^Altura Z-/).first())) && (await si(apt('Checklist diario').locator('.pil', { hasText: /^\d+ cm, límite \d+$/ }).first())));
    // Resumen del día: se abre ahí mismo
    await p.getByRole('button', { name: 'Resumen del día' }).click();
    ok('Resumen del día: abre el PDF sin salir', (await si(p.locator('dialog.docu canvas, .docu canvas').first())) && tras(p) === 'planificacion', tras(p));
    await p.locator('.docu').getByRole('button', { name: 'Cerrar' }).click();
    // El control del mes, aunque se hiciera otro día
    const ant = new Date(Date.UTC(Number(HOY.slice(0, 4)), Number(HOY.slice(5, 7)) - 2, 20)).toISOString().slice(0, 10);
    await p.locator('.fecha input[type=date]').evaluate((x, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, ant);
    ok('Control del mes: hecho otro día, se ve todo el mes', await si(apt('Checklist mensual').locator('.pil', { hasText: 'Hecho el 10/' }).first()), await p.locator('.dia').innerText().then((x) => x.slice(0, 200)));
    ok('y no ofrece crear otro', !(await p.getByRole('button', { name: /Añadir en Checklist mensual/ }).count()));
    // Una zona puesta otro día lo dice y se puede traer
    await p.getByRole('button', { name: 'Ir a hoy' }).click();
    await p.getByRole('button', { name: 'Día siguiente' }).click();
    await p.getByRole('button', { name: /^Añadir en Desbroces/ }).click();
    const ya = F.getByRole('checkbox').filter({ hasText: /Ya puesta el/ }).first();
    ok('Zonas: dice la que ya está puesta otro día', await si(ya), await ya.innerText().catch(() => ''));
    ok('y va después de las libres', await F.getByRole('checkbox').evaluateAll((l) => { const y = l.map((x) => /Ya puesta/.test(x.textContent)); return y.indexOf(true) > y.lastIndexOf(false) - 1; }));
    await ya.click();
    ok('Zonas: ofrece traerla en vez de repetirla', await si(p.getByRole('button', { name: /^Pasarla al/ })));
    await p.getByRole('button', { name: 'Cancelar', exact: true }).last().click();
    await F.getByRole('button', { name: /^Listo/ }).click();
    // Fotos de un día sin parte: cámara directa y el parte nace al guardar
    const lejos = dia(120);
    await p.locator('.fecha input[type=date]').evaluate((x, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, lejos);
    await p.locator('section[aria-label="Parte de trabajos"]').waitFor();
    if (await p.locator('section.renglon[aria-label="Parte de trabajos"]').count()) {
      await p.getByRole('button', { name: /^Añadir en Parte de trabajos/ }).click();
      await p.getByRole('button', { name: 'Hacer la foto' }).click();
      ok('Fotos: sin parte ese día, la primera lo crea', await si(apt('Parte de trabajos').locator('.minis .foto').first()));
    } else ok('Fotos: sin parte ese día, la primera lo crea', false, 'ese día ya tenía parte');
    // El control de un mes sin él se crea de un toque, para todo el mes
    // La serie de la semilla empieza hoy: este mes solo lo tiene si hoy es día 1
    await p.getByRole('button', { name: 'Ir a hoy' }).click();
    const crea = p.getByRole('button', { name: /^Añadir en Checklist mensual/ });
    if (HOY.endsWith('-01')) ok('Control: hoy ya está puesto', await sinEl(crea));
    else if (await si(crea, 6000)) {
      await crea.click();
      const Q = ficha(p);
      await Q.getByText('¿Quién lo hace?').first().waitFor();
      ok('Control: ningún aviso tapa la ventana que pregunta quién lo hace', !(await toast(p, 'RGS03').count()));
      await Q.getByRole('radio', { name: /Marta Souto/ }).click();
      await Q.getByRole('button', { name: 'Asignar' }).click();
      ok('Control: se crea de un toque y dice su nombre y a quién le toca', await si(toast(p, /RGS03: creado, Marta Souto/)));
      // Con el puntero encima, el mensaje espera a que se compruebe lo demás
      await toast(p, /RGS03/).hover();
      const id = await apt('Checklist mensual').locator('article.tra').getAttribute('data-k');
      ok('y es del día 1 al último', await hasta(async () => (await previsto('IBZ', id)) === `${HOY.slice(0, 7)}-01`) && /-(28|29|30|31)$/.test(val(await T('IBZ', id), 'hasta')));
      await toast(p, /RGS03/).getByRole('button', { name: 'Deshacer' }).click();
      ok('y se deshace', await si(crea));
    } else ok('Control: se ofrece donde no lo hay', false);
    await L.foto(p, 'n-hoja');
    const errs = c.errs;
    // Semana: rótulos y nada a un día pasado
    [c, p] = await of(b, 'IBZ', 'planificacion');
    await p.getByRole('button', { name: 'Semana', exact: true }).click();
    await p.locator('.sems .carta').first().waitFor();
    ok('Semana: cada apartado con su rótulo', (await p.locator('.sems h3').count()) >= 3, (await p.locator('.sems h3').allInnerTexts()).join());
    const deHoy = p.locator('.col.hoy .carta[draggable=true]').first(),
      id = await deHoy.getAttribute('data-k');
    await deHoy.focus();
    await p.keyboard.press('Alt+ArrowLeft');
    ok('Semana: a un día que ya ha pasado no se lleva nada', (await si(toast(p, /ya ha pasado/))) && (await previsto('IBZ', id)) === HOY);
    // En el móvil de Vigo, el módulo va en los filtros
    const [c2, m] = await of(b, 'VGO', 'incidencias', { ancho: 390 });
    await m.locator('.vis button', { hasText: 'Calendario' }).click();
    await m.locator('.dia').waitFor();
    ok('Vigo en el móvil: sin el conmutador de módulo', !(await m.getByRole('group', { name: 'Qué se ve' }).isVisible()));
    await m.getByRole('button', { name: /^Filtros/ }).click();
    await ficha(m).getByLabel('Qué se ve').selectOption({ label: 'Preventivos' });
    await ficha(m).getByRole('button', { name: /^Ver \d+/ }).click();
    ok('y se cambia en Filtros', (await si(m.getByRole('button', { name: 'Quitar el filtro Preventivos' }))) && (await sinEl(m.getByRole('heading', { name: 'Incidencias', exact: true }))));
    return [...errs, ...c.errs, ...c2.errs];
  },
  async varios(b) {
    // Lo que dura varios días se ve en todos, y quien lo lleva no está libre
    const ruta = 'aeropuertos/IBZ/trabajos/',
      base = (await L.lista('aeropuertos/IBZ/trabajos')).find((x) => val(x, 'labor') === 'actuacion' && val(x, 'abierto')),
      texto = (v) => ({ stringValue: v }),
      alta = (id, titulo, de, a, tecnicos) => L.pon(ruta + id, { ...base.fields, id: texto(id), titulo: texto(titulo), previsto: texto(de), hasta: texto(a), hora: texto(''), tecnicos: { mapValue: { fields: tecnicos } } }),
      pon = (p, d) => p.locator('.fecha input[type=date]').evaluate((x, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, d),
      modo = (p, t) => p.locator('.herr').getByRole('button', { name: t, exact: true }).click(),
      // Un miércoles de dentro de cinco semanas: la semana entera es futura
      mie = dia(35 + 3 - (new Date(HOY).getUTCDay() || 7)),
      mas = (n) => new Date(Date.parse(mie) + n * 864e5).toISOString().slice(0, 10);
    await alta('nv-obra', 'Zanja de prueba', mas(-1), mas(1), { marta: texto('Marta Souto') });
    await alta('nv-sola', 'Acopio de prueba', mie, mas(1), {});
    await alta('nv-uno', 'Señal de prueba', mie, '', {});
    try {
      const [c, p] = await of(b, 'IBZ', 'planificacion');
      await p.locator('.dia').waitFor();
      await pon(p, mie);
      const lat = p.locator('.lateral');
      ok('Varios días: quien lo lleva sale en «Quién lleva qué»', await si(lat.getByRole('button', { name: /^Marta Souto, .*sigue 1/i })), (await lat.innerText()).replace(/\n/g, ' · '));
      ok('Varios días: el que no tiene a nadie está entre los que hay que repartir', await hasta(async () => {
        const n = Number(/Repartir (\d+) sin técnico/.exec(await lat.innerText())?.[1]), h = Number(/de (\d+)/.exec(await p.locator('.falta .fn b').innerText())?.[1]);
        return n >= 2 && h >= 1;
      }), (await lat.innerText()).replace(/\n/g, ' · '));
      await p.locator('.falta').getByRole('button', { name: /^Repartir/ }).click();
      ok('Varios días: al repartir se ve que Marta sigue ocupada', await si(ficha(p).getByRole('radio', { name: /Marta/ }).filter({ hasText: /sigue con uno/i })), (await ficha(p).innerText()).replace(/\n/g, ' · '));
      await p.keyboard.press('Escape');
      await sinEl(p.locator('section.ficha'));
      await p.keyboard.press('Escape');
      await sinEl(p.locator('.elegidos'));
      await L.quieta(p);
      // El resumen se puede ver de un día que aún no ha llegado, y el foco vuelve a su botón
      const res = p.getByRole('button', { name: 'Resumen del día' });
      await res.focus();
      await p.keyboard.press('Enter');
      ok('Resumen del día: también de un día futuro', await si(p.locator('.docu canvas').first()));
      await p.keyboard.press('Escape');
      ok('y al cerrarlo el foco vuelve a su botón', await hasta(() => res.evaluate((x) => x === document.activeElement), 5000), await p.evaluate(() => document.activeElement?.textContent?.slice(0, 60)));
      // Hecho antes de su día: se dice y no desaparece
      const uno = p.locator('article.tra[data-k="nv-uno"]');
      await uno.locator('.hecho').click();
      ok('Hecho antes de su día: el mensaje dice cuándo y para cuándo estaba', await si(toast(p, /hecho hoy, .*Estaba para el miércoles/)), await p.locator('.toast').last().innerText().catch(() => ''));
      await p.locator('.toast').last().hover({ force: true });
      ok('y la fila sigue ahí, con su fecha', await si(uno.locator('.pil:visible', { hasText: 'Hecho el ' })));
      await p.locator('.toast').last().getByRole('button', { name: 'Deshacer' }).click();
      ok('y se deshace', await hasta(async () => val(await T('IBZ', 'nv-uno'), 'abierto') === true));
      // La semana: una franja de lado a lado, y desde el teclado el foco sigue a la carta
      await modo(p, 'Semana');
      const franja = p.locator('.tramos .carta', { hasText: 'Zanja de prueba' }), col = (n) => col2(p, n);
      ok('Semana: la franja va del martes al jueves', (await si(franja)) && (await (async () => { const f = await franja.boundingBox(), a = await col(1).boundingBox(), z = await col(3).boundingBox(); return Math.abs(f.x - a.x) < 3 && Math.abs(f.x + f.width - z.x - z.width) < 3; })()));
      const carta = p.locator('.carta[data-k="nv-uno"]');
      await carta.focus();
      await p.keyboard.press('Alt+ArrowRight');
      ok('Semana: Alt y flecha lo pasa de día', await hasta(async () => (await previsto('IBZ', 'nv-uno')) === mas(1)));
      await p.keyboard.press('Control+z');
      ok('Semana: Ctrl Z lo devuelve y el foco se queda en su carta', (await hasta(async () => (await previsto('IBZ', 'nv-uno')) === mie)) && (await hasta(() => carta.evaluate((x) => x === document.activeElement), 5000)), (await previsto('IBZ', 'nv-uno')) + ' ' + (await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 160))));
      const errs = c.errs;
      await c.close();
      // En el móvil: los días que vienen, abiertos; y «Atrás» desde un día vuelve a donde se estaba
      const [c2, m] = await of(b, 'IBZ', 'planificacion', { ancho: 390 });
      await m.locator('.dia').waitFor();
      await pon(m, mie);
      await modo(m, 'Semana');
      ok('Semana en el móvil: lo de varios días sale en el día', await si(col2(m, 2).locator('.carta', { hasText: 'Zanja de prueba' })));
      ok('Semana en el móvil: los días que vienen salen abiertos', (await m.locator('.sems section.col:has(.carta):not(.ab)').count()) === 0);
      await modo(m, 'Mes');
      await m.locator(`.mes [data-dia="${mie}"]`).click();
      await m.locator('.dia').waitFor();
      await m.goBack();
      ok('Atrás desde un día abierto en el mes: vuelve al mes', (await si(m.locator('.mes'))) && tras(m) === 'planificacion', tras(m));
      // Las zonas se ponen con su técnico de una vez
      await modo(m, 'Día');
      await pon(m, mie);
      await m.getByRole('button', { name: /^Añadir en Desbroces/ }).click();
      await ficha(m).getByLabel('Técnico', { exact: true }).selectOption({ label: 'Marta Souto' });
      const libre = ficha(m).getByRole('checkbox', { checked: false }).filter({ hasNotText: /Ya puesta/ }).first(),
        antes = new Set((await L.lista('aeropuertos/IBZ/trabajos')).map((x) => val(x, 'id')));
      await libre.click();
      let puesta;
      ok('Zonas: lo que se pone nace con su técnico', await hasta(async () => (puesta = (await L.lista('aeropuertos/IBZ/trabajos')).find((x) => !antes.has(val(x, 'id')) && val(x, 'previsto') === mie)) && (await tecnicos('IBZ', val(puesta, 'id'))).join() === 'marta'));
      if (puesta) await L.quita(ruta + val(puesta, 'id'));
      return [...errs, ...c2.errs];
    } finally {
      for (const k of ['nv-obra', 'nv-sola', 'nv-uno']) await L.quita(ruta + k);
    }
  },
  async plan(b) {
    // Lo que no se puede perder en la planificación: el sitio de cada trabajo, el mes del RGS03, cuánto lleva cada uno y el foco a la vista
    const ruta = 'aeropuertos/IBZ/trabajos/',
      todos = await L.lista('aeropuertos/IBZ/trabajos'),
      texto = (v) => ({ stringValue: v }),
      rgs = todos.find((x) => val(x, 'abierto') && /"rgs03"/.test(JSON.stringify(x.fields.bloques))),
      obra = todos.find((x) => val(x, 'labor') === 'actuacion' && val(x, 'abierto')),
      errs = [],
      lunes = dia(8 - (new Date(HOY).getUTCDay() || 7)),
      mas = (n) => new Date(Date.parse(lunes) + n * 864e5).toISOString().slice(0, 10),
      // El control de hace dos meses, sin acabar
      m2 = new Date(Date.UTC(Number(HOY.slice(0, 4)), Number(HOY.slice(5, 7)) - 3, 1)).toISOString().slice(0, 10),
      fin2 = new Date(Date.UTC(Number(m2.slice(0, 4)), Number(m2.slice(5, 7)), 0)).toISOString().slice(0, 10);
    await L.pon(ruta + 'np-rgs', { ...rgs.fields, id: texto('np-rgs'), previsto: texto(m2), hasta: texto(fin2) });
    await L.pon(ruta + 'np-viejo', { ...obra.fields, id: texto('np-viejo'), titulo: texto('Atrasado de prueba'), previsto: texto(dia(-2)), hasta: texto('') });
    for (const [id, a, z, quien] of [['np-t4', 1, 4, { marta: texto('Marta Souto'), neus: texto('Neus Ferrer') }], ['np-t2', 2, 3, {}]]) await L.pon(ruta + id, { ...obra.fields, id: texto(id), titulo: texto(`Obra larga de prueba ${id}`), previsto: texto(mas(a)), hasta: texto(mas(z)), tecnicos: { mapValue: { fields: quien } } });
    try {
      const [c, p] = await of(b, 'IBZ', 'planificacion');
      const Q = p.locator('#sin-hacer');
      await Q.locator('article.tra[data-k="np-rgs"]').waitFor();
      await L.quieta(p);
      await Q.locator('article.tra[data-k="np-rgs"] .punt').click();
      ok('RGS03: su menú no ofrece cambiarlo de día', (await si(p.locator('.menu').getByText('Quitar de este día'))) && !(await p.locator('.menu').getByText(/^Pasar|Cambiar de día/).count()));
      await p.keyboard.press('Escape');
      await p.getByRole('button', { name: 'Seleccionar varios' }).click();
      for (const k of ['np-rgs', 'np-viejo']) await p.locator(`article.tra[data-k="${k}"]`).getByRole('checkbox').click();
      await p.locator('.elegidos').getByRole('button', { name: /Día/ }).click();
      ok('RGS03 con otros: se dice que se queda y no se cuenta', (await si(ficha(p).getByText('El control del mes no cambia de fecha.'))) && /Atrasado de prueba/.test(await ficha(p).locator('header').innerText()));
      await ficha(p).getByRole('radio', { name: /^Mañana/ }).click();
      await ficha(p).locator('footer .b1').click();
      ok('RGS03 con otros: solo se mueve lo demás', (await hasta(async () => (await previsto('IBZ', 'np-viejo')) === dia(1))) && (await previsto('IBZ', 'np-rgs')) === m2);
      // La semana que viene: la franja de avisos, la misma cifra que su lunes; las de varios días, del mismo alto
      await p.getByRole('button', { name: 'Semana', exact: true }).click();
      await p.getByRole('button', { name: 'Semana siguiente' }).click();
      const alto = async () => (await p.locator('.tramos .carta').evaluateAll((l) => l.map((x) => Math.round(x.getBoundingClientRect().height)))).filter((x, i, a) => a.indexOf(x) === i);
      ok('Semana: las franjas de varios días miden lo mismo', (await hasta(async () => (await p.locator('.tramos .carta').count()) >= 2)) && (await alto()).length === 1, String(await alto()));
      // Con el tabulador ninguna carta queda debajo de la cabecera fija de su día
      const tapadas = [];
      for (const tecla of ['Tab', 'Shift+Tab']) {
        const C = p.locator('.sems .col .carta');
        await C.nth(tecla === 'Tab' ? 0 : (await C.count()) - 1).focus();
        for (let i = 0; i < 40; i++) {
          const x = await p.evaluate(() => { const e = document.activeElement.closest('.col .carta'); return e && e.getBoundingClientRect().top < e.closest('.col').querySelector('header').getBoundingClientRect().bottom ? e.innerText : ''; });
          if (x) tapadas.push(x.slice(0, 30));
          await p.keyboard.press(tecla);
        }
      }
      ok('Semana con el tabulador: ninguna carta tapada por su cabecera', !tapadas.length, tapadas.join(' · '));
      const fr = p.locator('.franja', { hasText: /avisos? siguen? abiertos?/ }), n = Number(/\d+/.exec(await fr.innerText())?.[0]);
      await fr.click();
      ok('Semana que viene: los avisos abiertos son los que enseña su lunes', await si(p.locator('.falta .ojo', { hasText: new RegExp(`^${n} avisos? siguen? abiertos?`) })), `${n}: ${await p.locator('.falta').innerText().then((x) => x.replace(/\n/g, ' '))}`);
      errs.push(...c.errs);
      await c.close();
      // En el móvil no se esconde ningún dato, el sitio va antes que el peligro y las filas de un grupo son iguales
      for (const ancho of [390, 360]) {
        const [c2, m] = await of(b, 'IBZ', 'planificacion', { ancho });
        await m.locator('.de-otros').first().waitFor();
        await L.quieta(m);
        const mal = await m.evaluate(() => [...document.querySelectorAll('.dia .filas')].filter((g) => g.querySelector(':scope > .tra')).flatMap((g) => { const F = [...g.children], h = new Set(F.map((x) => Math.round(x.getBoundingClientRect().height))); return [...(h.size > 1 ? [`altos ${[...h]}`] : []), ...F.flatMap((x) => [...x.querySelectorAll('.trz')].filter((y) => y.offsetParent && y.scrollHeight > y.clientHeight + 1).map((y) => 'escondido: ' + y.innerText))]; }));
        ok(`Día a ${ancho}: todo a la vista y filas iguales en cada grupo`, !mal.length, mal.join(' · '));
        await m.getByRole('button', { name: 'Seleccionar varios' }).click();
        const aire = await m.evaluate(() => Math.min(...[...document.querySelectorAll('.dia .tra:not(.extra)>button:nth-child(2)')].map((x) => { const t = x.closest('.tra').getBoundingClientRect(); return Math.min(x.firstElementChild.getBoundingClientRect().top - t.top, t.bottom - x.querySelector('.cor').getBoundingClientRect().bottom); })));
        ok(`Día a ${ancho}, al elegir: 10 píxeles de aire en todas las filas`, aire >= 10, aire);
        await m.keyboard.press('Escape');
        const pel = (await m.locator('.dia .tra .cor', { hasText: 'Peligro: Cableado' }).first().innerText()).replace(/\s+/g, ' ');
        ok(`Día a ${ancho}: el sitio, antes que el peligro`, pel.indexOf('Camino exterior') >= 0 && pel.indexOf('Camino exterior') < pel.indexOf('Peligro'), pel);
        errs.push(...c2.errs);
        await c2.close();
      }
      // En Vigo, lo que lleva cada uno no depende de lo que se esté viendo
      const [c3, v] = await of(b, 'VGO', 'incidencias');
      await v.locator('.vis button', { hasText: 'Calendario' }).click();
      await v.locator('.herr').getByRole('button', { name: 'Día', exact: true }).click();
      const lleva = [];
      for (const t of ['Incidencias', 'Todo']) {
        await v.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: t, exact: true }).click();
        await L.quieta(v);
        await v.locator('article.tra .punt').first().click();
        await v.locator('.menu').getByText(/Cambiar de técnico|Poner técnico/).click();
        lleva.push((await ficha(v).getByRole('radio').filter({ hasText: /trabajos? hoy/ }).allInnerTexts()).map((x) => /\d+ trabajos? hoy/.exec(x)?.[0]).join());
        await v.keyboard.press('Escape');
        await sinEl(v.locator('section.ficha'));
      }
      ok('Vigo: «¿Quién lo hace?» cuenta igual con Incidencias que con Todo', !!lleva[0] && lleva[0] === lleva[1], lleva.join(' / '));
      // Sin conexión, un mes que no se había leído no da cifras
      const [c4, o] = await of(b, 'IBZ', 'planificacion', { ancho: 390 });
      await o.locator('.dia').waitFor();
      await L.quieta(o);
      await c4.setOffline(true);
      await o.getByRole('button', { name: 'Mes', exact: true }).click();
      ok('Sin conexión, un mes a medias: se dice y no se da el total', (await si(o.locator('.sinred.parte'), 20000)) && !(await o.locator('.total').count()), await o.locator('main').innerText().then((x) => x.slice(0, 160).replace(/\n/g, ' ')));
      await c4.setOffline(false);
      return [...errs, ...c3.errs, ...c4.errs].filter((x) => !/ERR_|Could not reach|transport/.test(x));
    } finally {
      for (const k of ['np-rgs', 'np-viejo', 'np-t4', 'np-t2']) await L.quita(ruta + k);
    }
  },
  async marcha(b) {
    // Una zona en marcha no se pone dos veces; pasar y deshacer deja lo que había; y la semana y el día, sin nada cortado ni descolocado
    const ruta = 'aeropuertos/IBZ/trabajos/', texto = (v) => ({ stringValue: v }), errs = [], nadie = { mapValue: { fields: {} } }, d0 = dia(150), mas = (n) => new Date(Date.parse(d0) + n * 864e5).toISOString().slice(0, 10),
      pon = async (p, d) => { await p.locator('.fecha input[type=date]').evaluate((x, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, d); await p.waitForTimeout(300); await L.quieta(p); },
      modo = async (p, t) => { await p.locator('.herr').getByRole('button', { name: t, exact: true }).click(); await L.quieta(p); },
      todos = await L.lista('aeropuertos/IBZ/trabajos'), base = todos.find((x) => val(x, 'labor') === 'desbroce' && val(x, 'abierto')), rgs = todos.find((x) => val(x, 'abierto') && /"rgs03"/.test(JSON.stringify(x.fields.bloques))),
      zonas = (await L.lista('aeropuertos/IBZ/zonas')).filter((x) => !val(x, 'baja')), con = new Set(todos.filter((x) => val(x, 'abierto')).map((x) => val(x, 'zonaId'))), libre = (k) => zonas.find((x) => val(x, 'clase') === k && !con.has(val(x, 'id'))),
      Z = libre('area'), V = libre('vallado'), alta = (id, z, labor, a, h) => L.ponfs(ruta + id, { ...base.fields, id: texto(id), zonaId: texto(val(z, 'id')), labor: texto(labor), titulo: texto(`${labor === 'corte' ? 'Corte' : 'Desbroce'} ${val(z, 'codigo')}`), previsto: texto(a), hasta: texto(h), hora: texto(''), tecnicos: nadie }),
      fila = (p, z) => ficha(p).getByRole('checkbox').filter({ hasText: new RegExp(`^${val(z, 'codigo')}\\b`) }), nuevos = async () => (await L.lista('aeropuertos/IBZ/trabajos')).filter((x) => !todos.some((y) => val(y, 'id') === val(x, 'id')) && !/^nm-/.test(val(x, 'id')));
    await alta('nm-zona', Z, 'desbroce', d0, mas(2));
    await alta('nm-tramo', V, 'corte', d0, mas(2));
    try {
      let [c, p] = await of(b, 'IBZ', 'planificacion');
      await p.locator('.dia').waitFor();
      for (const [ap, z] of [['Desbroces', Z], ['Tramos de vallado', V]]) for (const [n, cual] of [[1, 'un día de en medio'], [2, 'el último']]) {
        await pon(p, mas(n));
        await p.getByRole('button', { name: new RegExp(`^Añadir en ${ap}`) }).click();
        const F = fila(p, z);
        ok(`${ap}, ${cual}: dice que está en marcha y sale marcada`, (await si(F.filter({ hasText: /En marcha hasta el/ }), 15000)) && (await F.getAttribute('aria-checked')) === 'true', await F.innerText().catch(() => ''));
        await F.click();
        ok('y al tocarla no crea otra', (await si(toast(p, /está en marcha hasta el/), 5000)) && !(await nuevos()).length);
        await p.keyboard.press('Escape');
        await sinEl(p.locator('section.ficha'));
      }
      // En el plano, lo mismo
      await p.evaluate((d) => sessionStorage.setItem('plano-dia', d), mas(1));
      await L.va(p, 'mapa');
      const O = p.locator('.toca .opt').filter({ hasText: new RegExp(`^${val(Z, 'codigo')}\\b`) });
      await p.locator('.toca .opt').first().waitFor();
      for (let i = 0; i < 5 && !(await O.count()); i++) await p.locator('.toca').getByRole('button', { name: /^Ver/ }).click();
      ok('Plano, un día de en medio: dice que está en marcha y sale marcada', (await si(O.filter({ hasText: /En marcha hasta el/ }), 15000)) && (await O.getAttribute('aria-checked')) === 'true', await O.innerText().catch(() => ''));
      await O.click();
      ok('y al tocarla no la quita', (await si(toast(p, /está en marcha hasta el/), 5000)) && (await O.getAttribute('aria-checked')) === 'true' && (await p.locator('.elegidos').getByRole('button', { name: 'Asignar' }).isDisabled()));
      await p.locator('.elegidos').getByRole('button', { name: 'Cancelar' }).click();
      // Pasarla con un técnico elegido: un solo Deshacer lo devuelve todo
      await alta('nm-zona', Z, 'desbroce', d0, '');
      await L.va(p, 'planificacion');
      await p.locator('.dia').waitFor();
      await pon(p, mas(1));
      await p.getByRole('button', { name: /^Añadir en Desbroces/ }).click();
      await ficha(p).getByLabel('Técnico', { exact: true }).selectOption({ label: 'Marta Souto' });
      await fila(p, Z).filter({ hasText: /Ya puesta/ }).click();
      await p.getByRole('button', { name: /^Pasarla al/ }).click();
      ok('Zonas, pasarla con técnico: el mensaje lo dice', await si(toast(p, /pasa al .*, Marta Souto/)), await p.locator('.toast').last().innerText().catch(() => ''));
      ok('y se guardan los dos', await hasta(async () => (await previsto('IBZ', 'nm-zona')) === mas(1) && (await tecnicos('IBZ', 'nm-zona')).join() === 'marta'));
      await p.locator('.toast').last().getByRole('button', { name: 'Deshacer' }).click();
      ok('Deshacer devuelve el día y la deja sin técnico', await hasta(async () => (await previsto('IBZ', 'nm-zona')) === d0 && !(await tecnicos('IBZ', 'nm-zona')).length));
      errs.push(...c.errs);
      await c.close();
      // Los títulos de los apartados, tengan algo o no, en la misma vertical; y el día elegido enseña el carril de su barra
      for (const ancho of [360, 375, 390, 1440]) {
        [c, p] = await of(b, 'IBZ', 'planificacion', { ancho });
        await p.locator('.dia .renglon h2').first().waitFor();
        const x = await p.evaluate(() => [...new Set([...document.querySelectorAll('.dia .ap h2,.dia .renglon h2')].map((y) => Math.round(y.getBoundingClientRect().left)))]);
        ok(`Día a ${ancho}: todos los títulos empiezan a la vez`, x.length === 1, x.join());
        if (ancho === 1440) ok('Tira: el carril del día elegido no es el de los demás, que en su fondo no se ve', await p.evaluate(() => { const f = (s) => getComputedStyle(document.querySelector(s)).backgroundColor; return f('.tira [aria-current] u') !== f('.tira button:not([aria-current]) u'); }));
        errs.push(...c.errs);
        await c.close();
      }
      // Las franjas de la semana, iguales entre ellas
      const m1 = HOY.slice(0, 8) + '01', m2 = new Date(Date.UTC(Number(HOY.slice(0, 4)), Number(HOY.slice(5, 7)), 0)).toISOString().slice(0, 10);
      if (!HOY.endsWith('-01')) await L.ponfs(ruta + 'nm-rgs', { ...rgs.fields, id: texto('nm-rgs'), previsto: texto(m1), hasta: texto(m2) });
      [c, p] = await of(b, 'IBZ', 'planificacion');
      await modo(p, 'Semana');
      await si(p.locator('.frs .franja').nth(2));
      const FR = [];
      for (const w of [1200, 1280, 1440]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(200); FR.push(await p.locator('.frs .franja').evaluateAll((l) => l.map((x) => { const y = x.getBoundingClientRect(); return `${Math.round(y.width)}×${Math.round(y.height)}`; }))); }
      ok('Semana: las franjas, del mismo ancho y del mismo alto', FR.every((l) => l.length >= 3 && Math.max(...l.map(parseFloat)) - Math.min(...l.map(parseFloat)) <= 1 && new Set(l.map((x) => x.split('×')[1])).size === 1), JSON.stringify(FR));
      errs.push(...c.errs);
      await c.close();
      // Vigo: la semana sin «Sin técnico» ni horas que corten el nombre; el botón de repartir dice de dónde salen; y algo sin día vuelve a quedarse sin él
      const S = (await L.lista('aeropuertos/VGO/trabajos')).filter((x) => val(x, 'modulo') === 'incidencias' && val(x, 'abierto') && !val(x, 'baja')), s0 = S.find((x) => val(x, 'sinFecha') && val(x, 'estado') === 'curso');
      await L.ponfs('aeropuertos/VGO/trabajos/nm-max', { ...S.find((x) => !val(x, 'sinFecha')).fields, id: texto('nm-max'), titulo: texto('Fuga en la fachada'), maximo: { booleanValue: true }, hora: texto('10:00'), previsto: texto(HOY), tecnicos: nadie });
      await L.ponfs('aeropuertos/VGO/trabajos/nm-sin', { ...s0.fields, id: texto('nm-sin'), titulo: texto('Sin día de prueba'), previsto: texto(dia(-59)), tecnicos: { mapValue: { fields: { iago: texto('Iago Pena') } } } });
      [c, p] = await of(b, 'VGO', 'incidencias');
      await p.locator('.vis button', { hasText: 'Calendario' }).click();
      await modo(p, 'Semana');
      const que = (t) => p.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: t, exact: true }).click(), corta = [];
      await que('Todo');
      await p.locator('.carta[data-k="nm-max"]').waitFor();
      for (const w of [1200, 1280, 1366, 1440]) {
        await p.setViewportSize({ width: w, height: 900 });
        await p.waitForTimeout(200);
        corta.push(...(await p.evaluate(() => [...document.querySelectorAll('.sems .carta')].flatMap((x) => { const n = x.querySelector('b.dosl'), y = x.querySelector('.una'), g = document.createRange(); g.selectNodeContents(y); return [...(n.scrollHeight > n.clientHeight + 1 ? [n.innerText] : []), ...(/Sin técnico/.test(y.innerText) && g.getBoundingClientRect().width > y.getBoundingClientRect().width + 0.2 ? ['Sin técnico en ' + n.innerText] : [])]; }))).map((x) => `${w}: ${x}`));
      }
      ok('Vigo, Semana de 1200 a 1440: nombres con hora y «Sin técnico», enteros', !corta.length, corta.join(' · '));
      await modo(p, 'Día');
      const dice = {};
      for (const t of ['Todo', 'Incidencias', 'Preventivos']) { await que(t); await L.quieta(p); dice[t] = (await p.locator('.falta').innerText()).replace(/\n/g, ' '); }
      const reparte = (t) => /Repartir \d+ (.*?)(?: Seleccionar|$)/.exec(dice[t])?.[1];
      ok('Vigo: con Preventivos, el botón de repartir no dice «en curso»', reparte('Preventivos') === 'sin hacer' && !/en curso/.test(dice.Preventivos), dice.Preventivos);
      await que('Todo');
      const A = p.locator('article.tra[data-k="nm-sin"]'), mas9 = p.locator('#g-incidencias-marcha').getByRole('button', { name: /^Ver/ });
      if (await mas9.count()) await mas9.click();
      await A.locator('.punt').click();
      await p.locator('.menu').getByText('Pasar a mañana').click();
      ok('Sin día puesto: pasa a mañana', await hasta(async () => (await previsto('VGO', 'nm-sin')) === dia(1)));
      await p.locator('.toast').last().getByRole('button', { name: 'Deshacer' }).click();
      let y;
      ok('y Deshacer lo deja otra vez sin día', await hasta(async () => { y = await T('VGO', 'nm-sin'); return val(y, 'previsto') === dia(-59) && val(y, 'sinFecha') === true; }), `${val(y, 'previsto')} ${val(y, 'sinFecha')}`);
      ok('y sigue en su grupo, no en «Quedó sin hacer»', (await si(p.locator('#g-incidencias-marcha'))) && !(await p.locator('#sin-hacer article[data-k="nm-sin"]').count()));
      errs.push(...c.errs);
      await c.close();
      return errs.filter((x) => !/ERR_|Could not reach|transport/.test(x));
    } finally {
      for (const k of ['nm-zona', 'nm-tramo', 'nm-rgs']) await L.quita(ruta + k);
      for (const x of await nuevos()) await L.quita(ruta + val(x, 'id'));
      for (const k of ['nm-max', 'nm-sin']) await L.quita('aeropuertos/VGO/trabajos/' + k);
    }
  },
  async cierto(b) {
    // La planificación no afirma lo que aún no sabe, y cada cifra es la de lo que enseña
    const errs = [], ruta = 'aeropuertos/IBZ/trabajos/',
      pon = (p, d) => p.locator('.fecha input[type=date]').evaluate((x, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, d),
      modo = (p, t) => p.locator('.herr').getByRole('button', { name: t, exact: true }).click(),
      mes = (n, d = 1) => new Date(Date.UTC(Number(HOY.slice(0, 4)), Number(HOY.slice(5, 7)) - 1 + n, d)).toISOString().slice(0, 10),
      lento = async (c, p, ms) => { const x = await c.newCDPSession(p); await x.send('Network.enable'); await x.send('Network.emulateNetworkConditions', { offline: false, latency: ms, downloadThroughput: -1, uploadThroughput: -1 }); },
      // Todo lo que se llega a leer en un sitio, aunque dure un parpadeo
      apunta = (p, sel) => p.evaluate((q) => { window.leido = new Set(); const mira = () => { for (const x of document.querySelectorAll(q)) window.leido.add(x.textContent); }; mira(); window.ojo?.disconnect(); window.ojo = new MutationObserver(mira); window.ojo.observe(document.body, { subtree: true, childList: true, characterData: true }); }, sel),
      leido = (p) => p.evaluate(() => [...window.leido]);
    // El control del mes pasado se hizo el día 10: con la red lenta no se llega a decir que no lo hay ni a ofrecer otro
    let [c, p] = await of(b, 'IBZ', 'planificacion');
    await p.locator('.dia').waitFor();
    await lento(c, p, 400);
    await apunta(p, '.renglon[aria-label="Checklist mensual"] p,.renglon[aria-label="Checklist mensual"] button');
    await pon(p, mes(-1, 20));
    await si(p.locator('.dia article.tra .pil:visible', { hasText: 'Hecho el 10/' }));
    ok('Control del mes con la red lenta: no se dice que falta ni se ofrece otro', !(await leido(p)).some((x) => /Sin control|Control/.test(x)) && (await p.locator('.dia .pil:visible', { hasText: 'Hecho el 10/' }).count()) > 0, (await leido(p)).join(' · '));
    errs.push(...c.errs);
    await c.close();
    // Entrar por primera vez en el aeropuerto con la red lenta: la cifra del día sale una vez, entera
    c = await L.ctx(b, { ancho: 1440, alto: 900 });
    await c.addInitScript(() => { try { if (!localStorage.getItem('saidres-ap')) localStorage.setItem('saidres-ap', 'VGO'); } catch { /* Un marco sin almacén no es la app */ } });
    p = await L.oficina(c);
    p.setDefaultTimeout(30000);
    await p.goto(L.URLB + '#/incidencias');
    await p.locator('article.act').first().waitFor();
    // Tan lenta que los módulos llegan a un lado y a otro de los 10 segundos de espera
    await lento(c, p, 5200);
    await apunta(p, '.falta .fn b');
    await p.locator('.aer button[data-ap=IBZ]:visible').first().click();
    await p.goto(L.URLB + '#/planificacion');
    await p.locator('.falta .fn b', { hasText: / de \d+/ }).waitFor({ timeout: 90000 });
    await p.waitForTimeout(6000);
    const cifras = (await leido(p)).filter((x) => /\d/.test(x));
    ok('Con la red lenta, la cifra de hoy no sale a medias', cifras.length === 1, cifras.join(' · '));
    await lento(c, p, 0);
    // La semana filtrada: el foco, el anuncio y las franjas van con el filtro
    await modo(p, 'Semana');
    const fr = p.locator('.franja', { hasText: /sin técnico/ }), n = Number(/\d+/.exec(await fr.innerText())?.[0]);
    await fr.focus();
    await p.keyboard.press('Enter');
    ok('Semana, «Ver solo esos»: el foco pasa a quitar el filtro', await hasta(() => p.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Quitar el filtro Sin técnico'), 4000), await p.evaluate(() => document.activeElement?.textContent));
    ok('y se anuncia cuántos quedan', await si(p.locator('p[role=status]', { hasText: new RegExp(`^${n} trabajos? con ese filtro`) }), 4000).catch(() => false), String(n));
    await p.keyboard.press('Enter');
    ok('Otro Intro lo quita', (await si(fr, 5000)) && !(await p.locator('.puestos').count()));
    // Una semana que pisa dos meses enseña el control del que empieza, se entre por donde se entre
    const uno = [1, 2, 3].map((k) => mes(k)).find((d) => new Date(d).getUTCDay() !== 1), lunes = new Date(Date.parse(uno) - ((new Date(uno).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10), nom = new Intl.DateTimeFormat('es', { month: 'long', timeZone: 'UTC' }).format(new Date(uno)), fc = p.locator('.franja', { hasText: /^Checklist/ }), visto = [];
    for (const d of [lunes, uno]) { await modo(p, 'Día'); await pon(p, d); await L.quieta(p); await modo(p, 'Semana'); await si(fc.filter({ hasText: nom }), 15000); visto.push((await fc.allInnerTexts()).join('|').replace(/\n/g, ' ')); }
    ok('Semana de dos meses: el mismo control desde el lunes que desde el día 1', visto[0] === visto[1] && visto[0].includes(nom), visto.join(' / '));
    await fr.click();
    ok('Semana sin técnico: el control que ya lo tiene no sale', await sinEl(fc, 5000));
    ok('y un día sin ninguno así no pasa por libre', !(await p.locator('.sems .col > header', { hasText: 'Libre' }).count()));
    // Una zona puesta a más de dos semanas también avisa
    const base = (await L.lista('aeropuertos/IBZ/trabajos')).find((x) => val(x, 'labor') === 'desbroce' && val(x, 'abierto') && val(x, 'zonaId')), T = (await L.lista('aeropuertos/IBZ/trabajos')).filter((x) => val(x, 'labor') === 'desbroce' && val(x, 'abierto')).map((x) => val(x, 'zonaId')),
      z = (await L.lista('aeropuertos/IBZ/zonas')).find((x) => val(x, 'clase') === 'area' && !val(x, 'baja') && !T.includes(val(x, 'id')));
    await L.pon(ruta + 'nc-zona', { ...base.fields, id: { stringValue: 'nc-zona' }, zonaId: { stringValue: val(z, 'id') }, titulo: { stringValue: 'Desbroce ' + val(z, 'codigo') }, previsto: { stringValue: dia(75) } });
    errs.push(...c.errs);
    await c.close();
    try {
      [c, p] = await of(b, 'IBZ', 'planificacion');
      await p.locator('.dia').waitFor();
      await pon(p, dia(110));
      await p.getByRole('button', { name: /^Añadir en Desbroces/ }).click();
      const F = ficha(p).getByRole('checkbox').filter({ hasText: new RegExp(`^${val(z, 'codigo')}\\b`) });
      ok('Zonas: la puesta dentro de dos meses y medio lo dice', await si(F.filter({ hasText: /Ya puesta el/ }), 15000), await F.innerText().catch(() => ''));
      ok('y va después de las libres', await ficha(p).getByRole('checkbox').evaluateAll((l) => { const y = l.map((x) => /Ya puesta/.test(x.textContent)); return y.indexOf(true) > y.lastIndexOf(false) - 1; }));
      errs.push(...c.errs);
      await c.close();
      // Cortando la red antes de abrirla, no se sabe si este mes lo tiene
      [c, p] = await of(b, 'IBZ', 'inicio');
      await p.locator('.cas,.res').first().waitFor();
      await hasta(() => p.evaluate(() => Object.keys(localStorage).some((k) => /visto-.*IBZ/.test(k))));
      await c.setOffline(true);
      await p.goto(L.URLB + '#/planificacion');
      const M = p.locator('.dia section[aria-label="Checklist mensual"]');
      if (HOY.endsWith('-01')) ok('Control sin conexión: hoy ya está puesto', true);
      else {
        await apunta(p, '.renglon[aria-label="Checklist mensual"] p,.renglon[aria-label="Checklist mensual"] button');
        ok('Control sin conexión: se dice que no se ha podido comprobar', (await si(M.getByText('No se ha podido comprobar'), 20000)) && !(await leido(p)).some((x) => /Sin control|Control/.test(x)), (await leido(p)).join(' · '));
      }
      await c.setOffline(false);
      errs.push(...c.errs);
      await c.close();
    } finally { await L.quita(ruta + 'nc-zona'); }
    // Un día sin nada, a 820: la caja llega de lado a lado
    [c, p] = await of(b, 'IBZ', 'planificacion', { ancho: 820 });
    await p.locator('.dia').waitFor();
    const vacio = async () => (await p.locator('.falta .fn b').innerText()) === 'Nada previsto';
    await pon(p, mes(-1, 3));
    await L.quieta(p);
    for (let i = 0; i < 20 && !(await vacio()); i++) { await p.getByRole('button', { name: 'Día anterior' }).click(); await L.quieta(p); }
    const [caja, todo] = await Promise.all([p.locator('.falta').boundingBox(), p.locator('.dia').boundingBox()]);
    ok('Día libre a 820: el resumen ocupa todo el ancho', (await vacio()) && Math.abs(caja.width - todo.width) < 2, `${caja.width} de ${todo.width}`);
    errs.push(...c.errs);
    await c.close();
    // Vigo: las que no tienen día se cuentan una vez, y el botón abre justo esas
    [c, p] = await of(b, 'VGO', 'incidencias');
    await p.locator('.vis button', { hasText: 'Calendario' }).click();
    const S = (await L.lista('aeropuertos/VGO/trabajos')).filter((x) => val(x, 'modulo') === 'incidencias' && val(x, 'abierto') && val(x, 'sinFecha') && !val(x, 'baja')), curso = S.filter((x) => val(x, 'estado') === 'curso').length;
    for (const [m, espera] of [['Día', S.length - curso], ['Semana', S.length]]) {
      await modo(p, m);
      const B = p.getByRole('button', { name: /abiertas? sin día puesto$/ });
      ok(`Vigo, ${m}: cuenta las sin día que no se ven ya`, await hasta(async () => Number(/\d+/.exec(await B.innerText().catch(() => ''))?.[0]) === espera, 15000), `${await B.innerText().catch(() => '')}, en la base ${S.length} y ${curso} en curso`);
      await B.click();
      ok(`y abre la lista con esas ${espera}`, await si(p.locator('p[role=status]', { hasText: new RegExp(`^${espera} incidencias?$`) }), 5000), await p.locator('p[role=status]').first().innerText().catch(() => ''));
      await p.locator('.vis button', { hasText: 'Calendario' }).click();
    }
    return [...errs, ...c.errs].filter((x) => !/ERR_|Could not reach|transport/.test(x));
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
    const hechos = async (n) => col(n).locator('header small').first().innerText(),
      antes = [await hechos(0), await hechos(2)];
    await mueve.dragTo(col(2).locator('header'));
    ok('Arrastrar: cambia de columna', await si(en(2)), id);
    ok('Semana: cada día enseña todo lo suyo, sin «Ver más»', !(await p.locator('.sems').getByRole('button', { name: /^Ver / }).count()));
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
    const N = p.locator('.mes button', { has: p.locator('.sin-m') }).first();
    ok('Mes: dice cuántos no tienen técnico', (await si(N)) && new RegExp(`, ${parseInt(await N.locator('.sin-m').innerText(), 10)} sin técnico`).test(await N.getAttribute('aria-label')), await N.getAttribute('aria-label').catch(() => ''));
    ok('Mes: todos los días del mes', (await p.locator('.mes button:visible').count()) >= 28, String(await p.locator('.mes button:visible').count()));
    await L.foto(p, 'n-mes');
    return c.errs;
  },
  async mes(b) {
    // En el Mes, un día se arrastra a otro con lo que tiene por hacer; con el teclado, Alt y las flechas. El parte de limpieza se queda en su día
    const [c, p] = await of(b, 'IBZ', 'planificacion'),
      lunes = dia(8 - (new Date(HOY).getUTCDay() || 7)),
      E = (n) => dia(8 - (new Date(HOY).getUTCDay() || 7) + n),
      suyos = async () => Object.fromEntries((await L.lista('aeropuertos/IBZ/trabajos')).filter((x) => val(x, 'abierto') && !x.fields.baja && !val(x, 'sinFecha')).map((x) => [val(x, 'id'), `${val(x, 'previsto')} ${val(x, 'hasta') ?? ''}`]));
    ok('Extraordinaria: el apartado está también sin ninguna', await (async () => { await p.locator('.tira button').last().click(); await L.quieta(p); const x = p.locator('section[aria-label="Actuación extraordinaria"]'); return (await si(x.getByRole('button', { name: /^Añadir en/ }))) && /Ninguna/.test(await x.innerText()); })());
    await p.locator('.herr').getByRole('button', { name: 'Mes', exact: true }).click();
    if (lunes.slice(0, 7) !== HOY.slice(0, 7)) await p.getByRole('button', { name: 'Mes siguiente' }).click();
    const cas = (d) => p.locator(`.mes [data-dia="${d}"]`),
      de = lunes,
      a = [E(2), E(1), E(-1), HOY].find((d) => d >= HOY && d !== de && d.slice(0, 7) === de.slice(0, 7)),
      cuenta = async (d) => Number(/de (\d+) hechos/.exec(await cas(d).getAttribute('aria-label'))?.[1] ?? 0);
    await hasta(async () => (await cuenta(de)) > 0);
    await L.quieta(p);
    const era = await suyos(), n = [await cuenta(de), await cuenta(a)];
    await cas(de).dragTo(cas(a));
    await p.locator('.toast', { hasText: /pasan? / }).waitFor();
    await hasta(async () => (await cuenta(a)) > n[1]);
    const m = [await cuenta(de), await cuenta(a)];
    ok('Mes: al arrastrar un día sobre otro pasa lo que quedaba', m[1] > n[1] && m[0] + m[1] === n[0] + n[1], `${n} → ${m}`);
    const va = Object.keys(era).filter((k) => era[k].startsWith(de)).length;
    ok('Mes: el servidor lo sabe, y lo oficial se queda en su día', await hasta(async () => { const x = await suyos(), y = Object.keys(era).filter((k) => era[k] !== x[k]); return y.length === m[1] - n[1] && y.length <= va && y.every((k) => x[k].startsWith(a) || x[k].endsWith(a)); }));
    const iguales = (await L.lista('aeropuertos/IBZ/trabajos')).filter((x) => val(x, 'abierto') && !x.fields.baja && val(x, 'previsto') === a && val(x, 'serie')).map((x) => ['modulo', 'tipo', 'punto', 'zonaId', 'lugar'].map((k) => val(x, k)).join());
    ok('Mes: lo de cada día no queda dos veces en el de llegada', new Set(iguales).size === iguales.length && iguales.some((x) => x.includes('tv-fotos')), String(iguales.length));
    await p.keyboard.press('Control+z');
    ok('Mes: un solo Deshacer lo deja todo como estaba', await hasta(async () => JSON.stringify(await suyos()) === JSON.stringify(era)));
    ok('Mes: y las cuentas también', await hasta(async () => (await cuenta(de)) === n[0] && (await cuenta(a)) === n[1]));
    const ayer = dia(-1);
    if (ayer.slice(0, 7) === de.slice(0, 7)) { await cas(de).dragTo(cas(ayer)); await p.waitForTimeout(700); ok('Mes: a un día pasado no se lleva nada', (await cuenta(de)) === n[0]); }
    await cas(de).focus();
    await p.keyboard.press('Alt+ArrowRight');
    ok('Mes: con Alt y la flecha, al día siguiente', await hasta(async () => Object.entries(await suyos()).some(([k, v]) => era[k] !== v && (v.startsWith(E(1)) || v.endsWith(E(1))))));
    await p.keyboard.press('Control+z');
    ok('Mes: y vuelve', await hasta(async () => JSON.stringify(await suyos()) === JSON.stringify(era)));
    // Direcciones guardadas y orden de las pestañas
    await p.evaluate(() => { location.hash = '#/informes'; });
    ok('Ibiza, Informes: Partes, Histórico y Documentos', await hasta(async () => (await p.locator('.pes').first().innerText()).replace(/\s+/g, ' ').trim() === 'Partes Histórico Documentos') && /#\/partes/.test(p.url()));
    await L.aer(p, 'VGO');
    for (const d of ['planificacion', 'calendario']) {
      await L.va(p, 'inicio');
      await p.evaluate((x) => { location.hash = '#/' + x; }, d);
      ok(`Vigo, #/${d}: incidencias y preventivos juntos`, await hasta(async () => (await p.locator('.herr [aria-pressed=true],.herr [aria-checked=true]').allInnerTexts()).join().includes('Todo')));
    }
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
  /** La portada: «atrás» vuelve al paso de antes, lo escrito sigue ahí y cada pantalla empieza por su título */
  async entrada(b) {
    const c = await L.ctx(b, {}),
      p = await c.newPage(),
      boton = (t) => p.getByRole('button', { name: t, exact: true }),
      titulo = () => p.locator('.entra h1').innerText({ timeout: 1000 }).catch(() => 'fuera de la app: ' + p.url()),
      en = async (t) => (await hasta(async () => (await titulo()) === t, 5000)) && (await hasta(() => p.evaluate(() => document.activeElement?.tagName === 'H1'), 2000)),
      atras = () => p.evaluate(() => history.back()),
      nombre = p.getByLabel('Nombre y apellidos'),
      correo = p.getByLabel('Correo electrónico'),
      marca = async (x) => { for (const d of x) await boton(d).click(); },
      puntos = () => p.locator('.puntos .si').count();
    await p.goto(L.URLB);
    await boton('Entrar').waitFor();
    await boton('Solicitar acceso').click();
    ok('Entrada: el foco va al título de lo que se abre', await en('Solicitar acceso'), await titulo());
    await p.keyboard.press('Tab');
    ok('Entrada: y el tabulador sigue por el primer campo', await nombre.evaluate((x) => x === document.activeElement));
    await nombre.fill('Ana de la Prueba');
    await correo.fill('ana@ejemplo.test');
    await p.getByLabel('Contraseña', { exact: true }).fill('una-clave-larga');
    await atras();
    ok('Entrada: atrás vuelve a la portada', await en('Entrar'), await titulo());
    await boton('Solicitar acceso').click();
    ok('Entrada: siguen el nombre y el correo; la contraseña, no', (await en('Solicitar acceso')) && [await nombre.inputValue(), await correo.inputValue(), await p.getByLabel('Contraseña', { exact: true }).inputValue()].join('|') === 'Ana de la Prueba|ana@ejemplo.test|');
    await boton('Volver a la entrada').click();
    await en('Entrar');
    await boton('¿Olvidaste la contraseña?').click();
    ok('Entrada: lo mismo en la contraseña olvidada', (await en('Contraseña olvidada')) && (await correo.inputValue()) === 'ana@ejemplo.test');
    await atras();
    await en('Entrar');
    // El técnico: del PIN repetido al primero, de ahí al nombre y del nombre a la portada
    await boton('Acceso de técnicos').click();
    await en('Acceso de técnicos');
    const dice = p.locator('.ent-t [role=status]');
    await boton('Elegir mi PIN').click();
    ok('Entrada: el PIN tiene su pantalla', (await en('Hola, Ana')) && /Elige tu PIN/.test(await dice.innerText()));
    await marca('582914');
    ok('Entrada: «Repite el PIN» va en un sitio que se lee solo', await hasta(async () => (await dice.innerText()) === 'Repite el PIN', 3000));
    await marca('58');
    await atras();
    ok('Entrada: atrás, del segundo PIN al primero, y en blanco', (await hasta(async () => /Elige tu PIN/.test(await dice.innerText()), 3000)) && (await puntos()) === 0);
    await marca('58');
    await atras();
    ok('Entrada: atrás, del PIN al nombre, que sigue escrito', (await en('Acceso de técnicos')) && (await nombre.inputValue()) === 'Ana de la Prueba');
    await atras();
    ok('Entrada: atrás, del nombre a la portada', await en('Entrar'), await titulo());
    // Volver con el botón gasta los pasos: el atrás de después ya es el del navegador
    await boton('Acceso de técnicos').click();
    await boton('Elegir mi PIN').click();
    await en('Hola, Ana');
    const largo = await p.evaluate(() => history.state?.capa ?? 0);
    await boton('Volver a la entrada').click();
    ok('Entrada: «Volver a la entrada» no deja pasos vacíos', largo === 1 && (await en('Entrar')) && (await hasta(() => p.evaluate(() => !history.state?.capa), 3000)));
    // De verdad: pide acceso, y la espera y su número se leen
    await boton('Acceso de técnicos').click();
    await nombre.fill('Entrada Uno');
    await boton('Elegir mi PIN').click();
    await marca('582914');
    await hasta(async () => (await dice.innerText()) === 'Repite el PIN', 3000);
    await marca('582914');
    ok('Entrada: al enviarlo, el foco va a la espera y con ella su número', (await hasta(async () => (await titulo()) === 'Esperando a la oficina', 20000)) && (await en('Esperando a la oficina')) && (await p.evaluate(() => document.activeElement.getAttribute('aria-describedby').split(' ').some((x) => /\d{4}/.test(document.getElementById(x)?.textContent ?? '')))));
    await atras();
    ok('Entrada: atrás desde la espera, a la portada', await en('Entrar'), await titulo());
    await boton('Solicitar acceso').click();
    await nombre.fill('Entrada Dos con un Nombre y unos Apellidos muy Largos');
    await correo.fill('entrada-dos@ejemplo.test');
    await p.getByLabel('Contraseña', { exact: true }).fill('una-clave-larga');
    await boton('Enviar solicitud').click();
    ok('Entrada: «Solicitud enviada» es el título de su pantalla y se lee', (await hasta(async () => (await titulo()) === 'Solicitud enviada', 20000)) && (await en('Solicitud enviada')));
    // La oficina: todas las solicitudes miden lo mismo, ningún punto cuelga, el correo pedido no parece un campo y descartar se dice
    const [c2, o] = await of(b, 'VGO', 'personas');
    await L.codigo(o);
    const S = o.locator('.per.sol');
    await S.first().waitFor();
    for (const w of [1440, 820, 390, 360]) {
      await o.setViewportSize({ width: w, height: 900 });
      await L.quieta(o);
      const x = await S.evaluateAll((l) => ({ altos: [...new Set(l.map((y) => y.offsetHeight))], puntos: l.some((y) => /^\s*·|·\s*$|·\s*·/.test(y.querySelector('small').textContent)) }));
      ok(`Personas a ${w}: las ${await S.count()} solicitudes miden lo mismo`, x.altos.length === 1 && !x.puntos, x.altos.join());
    }
    await S.filter({ hasText: 'Entrada Dos' }).getByRole('button', { name: 'Dar acceso' }).click();
    const fondo = (n) => ficha(o).getByLabel(n).first().evaluate((x) => getComputedStyle(x).backgroundColor);
    ok('Personas: el correo que pidió no parece un campo que se pueda cambiar', (await ficha(o).getByLabel('Correo').getAttribute('readonly')) !== null && (await fondo('Correo')) !== (await fondo('Nombre y apellidos')));
    await ficha(o).locator('.cierra').click();
    await sinEl(o.locator('section.ficha'));
    for (const n of ['Entrada Uno', 'Entrada Dos']) {
      await S.filter({ hasText: n }).getByRole('button', { name: 'Descartar' }).click();
      await o.locator('dialog[open]').getByRole('button', { name: 'Descartar' }).click();
      ok(`Personas: descartar a ${n} se dice`, (await si(o.locator('.toast', { hasText: 'Solicitud descartada' }), 15000)) && (await sinEl(S.filter({ hasText: n }))));
      await sinEl(o.locator('.toast'), 8000);
    }
    // Con Personas abierta, lo que llega desde otro móvil sale solo, la cifra es la del globo y la ficha abierta no se toca
    const pideSol = (nombre) => p.evaluate((n) => fetch('/api/solicitud', { method: 'POST', body: JSON.stringify({ nombre: n, pin: '730915' }) }).then((x) => x.ok), nombre),
      cifra = async () => +(await o.locator('.total .cel', { hasText: 'Solicitudes' }).locator('b').innerText()),
      globo = async () => ((await o.locator('aside.barra em[aria-label*="acceso"]').count()) ? +(await o.locator('aside.barra em[aria-label*="acceso"]').first().innerText()) : 0),
      quedan = await cifra();
    await o.setViewportSize({ width: 1440, height: 900 });
    await o.locator('.per[data-k=iago]').click();
    await ficha(o).getByLabel('Nombre y apellidos').fill('Iago a medias');
    ok('Personas abierta: llega una solicitud y sale sola, sin tocar la ficha', (await pideSol('Llega Sola')) && (await si(S.filter({ hasText: 'Llega Sola' }), 15000)) && (await ficha(o).getByLabel('Nombre y apellidos').inputValue()) === 'Iago a medias');
    ok('Personas abierta: la cifra es la del globo', await hasta(async () => (await cifra()) === quedan + 1 && (await globo()) === quedan + 1, 8000), `${await cifra()} y ${await globo()}`);
    await ficha(o).getByRole('button', { name: 'Cancelar' }).click();
    await capa(o).getByRole('button', { name: 'Salir', exact: true }).click();
    await sinEl(o.locator('section.ficha'));
    // Con el código caducado no salta la ventana que lo pide: se dice, y se confirma al tocarlo
    for (const x of await L.lista('sesiones')) await L.pon(x.name.split('/documents/')[1], { hasta: { integerValue: '0' } });
    await pideSol('Llega Tarde');
    const hayMas = o.getByRole('button', { name: 'Hay cambios en las solicitudes' });
    ok('Personas con el código caducado: lo dice sin pedirlo', (await si(hayMas, 15000)) && !(await o.getByRole('textbox', { name: 'Código', exact: true }).count()) && (await cifra()) === (await globo()));
    await L.foto(o, 'n-personas-caducado');
    await hayMas.click();
    await L.codigo(o);
    ok('Personas con el código caducado: al confirmar, está', (await si(S.filter({ hasText: 'Llega Tarde' }), 15000)) && (await sinEl(hayMas)));
    for (const n of ['Llega Sola', 'Llega Tarde']) {
      await S.filter({ hasText: n }).getByRole('button', { name: 'Descartar' }).click();
      await o.locator('dialog[open]').getByRole('button', { name: 'Descartar' }).click();
      await sinEl(S.filter({ hasText: n }), 15000);
    }
    ok('Personas: al descartarlas, la cifra vuelve a la de antes', await hasta(async () => (await cifra()) === quedan && (await globo()) === quedan, 10000));
    // Cuenta: quien entra con correo cambia su contraseña desde dentro; quien entra con PIN no tiene
    await L.va(o, 'cuenta');
    await o.getByRole('button', { name: 'Cambiar contraseña' }).click();
    ok('Cuenta: manda el enlace para cambiar la contraseña', await si(o.locator('.toast', { hasText: 'Te llega un correo' }), 15000));
    const t = await L.tecnico(await L.ctx(b, {}), 'Iago Pena');
    await L.va(t, 'mas');
    await t.locator('.opt', { hasText: 'Cuenta' }).first().click();
    ok('Cuenta: con PIN no sale', (await si(ficha(t).getByText('Entra con PIN'))) && !(await ficha(t).getByRole('button', { name: /contraseña/ }).count()));
    return [...c.errs, ...c2.errs].filter((x) => !/ERR_|status of 40[03]/.test(x));
  },
  /** Con el teclado: ir directo al contenido y no perder el sitio al cerrar un trabajo, tarde lo que tarde el servidor */
  async foco(b) {
    const base = (await T('VGO', 'vol-i-14')).fields,
      F = [4, 3, 2, 1].map((n) => 'nf-foco' + n);
    for (const [i, id] of F.entries()) await L.ponfs('aeropuertos/VGO/trabajos/' + id, { ...base, id: { stringValue: id }, numero: { stringValue: `093${4 - i}` }, titulo: { stringValue: `Foco lento ${4 - i}` } });
    // Alta, para que la tarjeta que se va al final siga a la vista: ahí es donde se perdía
    const c = await L.ctx(b, { ancho: 1440, alto: 1100 }),
      p = await L.oficina(c),
      esta = () => p.evaluate(() => (document.activeElement === document.body ? 'nada' : (document.activeElement.closest('[data-k]')?.dataset.k ?? document.activeElement.id)));
    p.setDefaultTimeout(30000);
    await L.aer(p, 'VGO');
    await L.va(p, 'incidencias');
    await p.reload();
    await p.locator('.act').first().waitFor();
    await L.quieta(p);
    await p.keyboard.press('Tab');
    const salta = p.getByRole('link', { name: 'Ir al contenido' });
    ok('Teclado: lo primero es «Ir al contenido», y se ve', (await salta.evaluate((x) => x === document.activeElement && getComputedStyle(x).clipPath === 'none')));
    await p.keyboard.press('Enter');
    ok('Teclado: lleva al contenido sin cambiar de pantalla', (await esta()) === 'contenido' && tras(p) === 'incidencias', tras(p));
    await p.keyboard.press('Tab');
    ok('Teclado: lo siguiente ya es de la pantalla', await p.evaluate(() => !!document.activeElement.closest('main.lienzo')));
    await p.locator('.lienzo .busca input').fill('Foco lento');
    await hasta(async () => (await p.locator('.act').count()) === 4);
    await c.route(/api\/operacion/, async (r) => { await new Promise((x) => setTimeout(x, 2200)); await r.continue(); });
    const id = F[1],
      est = p.locator(`.act[data-k="${id}"] .est`);
    await est.focus();
    await p.keyboard.press('Enter');
    await p.locator('.menu [role=menuitemradio]', { hasText: 'No aplica' }).focus();
    await p.keyboard.press('Enter');
    await p.locator('dialog[open] textarea').fill('Repetida');
    await p.locator('dialog[open]').getByRole('button', { name: 'No aplica' }).focus();
    await p.keyboard.press('Enter');
    ok('Teclado: se cierra', await hasta(async () => (await estado(id)) === 'noaplica', 25000));
    ok('Teclado: y el foco queda en la que ocupa su sitio', (await hasta(async () => (await esta()) === F[2], 8000)) && (await p.waitForTimeout(1800), (await esta()) === F[2]), await esta());
    for (const x of F) await L.quita('aeropuertos/VGO/trabajos/' + x);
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
  async teclado(b) {
    // El menú no se rehace: ni al volver la conexión ni al entrar en una pantalla se pierde el sitio del teclado
    const [c, p] = await of(b, 'VGO', 'inicio'),
      nav = (t) => p.locator('.barra .nav button', { hasText: t }),
      tiene = (l) => l.evaluate((x) => x === document.activeElement);
    await nav('Análisis').focus();
    await p.evaluate(() => dispatchEvent(new Event('online')));
    await p.waitForTimeout(400);
    ok('Menú: el foco sigue tras volver la conexión', await tiene(nav('Análisis')));
    for (const t of ['Facturas', 'Análisis', 'Mantenimientos']) {
      await nav(t).focus();
      await p.keyboard.press('Enter');
      ok(`Menú: Intro abre ${t} y el foco no se va`, (await hasta(async () => (await nav(t).getAttribute('aria-current')) === 'page', 5000)) && (await tiene(nav(t))));
    }
    ok('Cada pantalla tiene su título y se anuncia', (await p.title()) === 'Mantenimientos · Vigo · Saidres' && /Mantenimientos/.test(await p.locator('#voz').textContent()), await p.title());
    // «Dónde»: las flechas marcan, Intro pone y Escape cierra la lista sin cerrar la ventana
    await L.va(p, 'incidencias');
    await L.mas(p, 'Incidencia');
    const w = p.getByRole('combobox', { name: /Dónde/ });
    await w.focus();
    await w.pressSequentially('aseo');
    ok('Dónde: propone sitios', await hasta(async () => (await w.getAttribute('aria-expanded')) === 'true', 5000));
    await p.keyboard.press('ArrowDown');
    const que = await p.locator(`[id="${await w.getAttribute('aria-activedescendant')}"]`).innerText();
    await p.keyboard.press('Enter');
    ok('Dónde: Intro pone lo marcado y el foco sigue', (await hasta(async () => (await w.inputValue()) === que, 5000)) && (await tiene(w)), que);
    await p.keyboard.press('ArrowDown');
    await p.locator('.sugiere ul').waitFor();
    await p.keyboard.press('Escape');
    ok('Dónde: Escape cierra solo la lista', (await sinEl(p.locator('.sugiere ul'), 5000)) && (await ficha(p).count()) === 1 && (await tiene(w)));
    // El sitio elegido la hace distinta de lo que había: al cerrar pregunta
    await p.keyboard.press('Escape');
    if (await si(capa(p).getByText(/sin guardar|Descartar/i).first(), 2000)) await capa(p).locator('footer button').last().click();
    ok('Dónde: y luego se cierra la ventana', await sinEl(p.locator('section.ficha')));
    return c.errs;
  },
  async aeropuertos(b) {
    const [c, p] = await of(b, 'VGO', 'contrato'),
      nav = (t) => p.locator('.barra .nav button', { hasText: t });
    // Lo escrito en Contrato sigue ahí al volver
    const ex = p.getByLabel('Expediente'),
      era = await ex.inputValue();
    await ex.fill('EXP 999/99');
    await nav('Cuenta').click();
    await sinEl(ex);
    await nav('Contrato').click();
    ok('Contrato: lo escrito sigue al volver de otra pantalla', (await ex.inputValue()) === 'EXP 999/99');
    await L.aer(p, 'IBZ');
    await L.va(p, 'revisiones');
    await L.aer(p, 'VGO');
    await L.va(p, 'contrato');
    ok('Contrato: y al volver del otro aeropuerto', (await ex.inputValue()) === 'EXP 999/99');
    await p.getByRole('button', { name: 'Descartar' }).first().click();
    ok('Contrato: Descartar lo deja como estaba', await hasta(async () => (await ex.inputValue()) === era, 5000));
    // Una pantalla que el otro no tiene: a la suya, y al volver, a la de antes; las vistas no se tocan
    await L.va(p, 'incidencias');
    const lista = p.locator('.vis button', { hasText: 'Lista' });
    await lista.click();
    await L.va(p, 'albaranes');
    await L.aer(p, 'IBZ');
    ok('Ibiza no tiene Albaranes: donde se quedó', await hasta(async () => tras(p) === 'revisiones', 5000), tras(p));
    await L.aer(p, 'VGO');
    ok('Vigo vuelve a Albaranes', await hasta(async () => tras(p) === 'albaranes', 5000), tras(p));
    await L.va(p, 'incidencias');
    ok('Incidencias sigue en Lista', (await lista.getAttribute('aria-pressed')) === 'true');
    // Un aviso del otro aeropuerto abre su ficha desde cualquier pantalla
    for (const [i, k] of ['certificacion', 'presupuestos', 'inicio'].entries()) {
      const id = ['t-zona12', 't-plataforma', 'i-fovs'][i],
        s = (stringValue) => ({ stringValue });
      await fetch(`http://127.0.0.1:8080/v1/projects/demo-saidres/databases/(default)/documents/personas/jefe/avisos/prueba-${i}`, {
        method: 'PATCH',
        headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
        body: JSON.stringify({ fields: { ap: s('IBZ'), trabajo: s(id), modulo: s('vegetacion'), tipo: s('mencion'), texto: s('Míralo'), titulo: s('Prueba ' + i), por: s('Carmen Oficina'), en: s(new Date().toISOString()) } }),
      });
      await L.aer(p, 'VGO');
      await L.va(p, k);
      await p.locator('header.cab').getByRole('button', { name: /^Notificaciones/ }).click();
      await p.locator('.cajon .opt', { hasText: 'Prueba ' + i }).first().click();
      ok(`Notificaciones: desde ${k} abre la ficha de Ibiza`, (await si(ficha(p))) && (await p.locator('.barra .aer button[aria-pressed=true]').first().getAttribute('data-ap')) === 'IBZ' && tras(p).endsWith('/' + id), tras(p));
      await L.quieta(p);
      await L.cierra(p);
    }
    // Un enlace del otro aeropuerto lo dice y lo abre allí
    for (const [ap, ruta, otro] of [
      ['IBZ', 'incidencias/t-grifo', 'Vigo'],
      ['IBZ', 'mantenimientos/m:tp-grasas', 'Vigo'],
      ['VGO', 'avisos/t-zona12', 'Ibiza'],
    ]) {
      await L.va(p, 'inicio');
      await L.aer(p, ap);
      await L.va(p, ruta);
      const abre = p.getByRole('button', { name: 'Abrir en ' + otro });
      ok(`${ruta}: dice que está en ${otro}`, await si(abre));
      await abre.click();
      ok('y lo abre allí', (await sinEl(abre)) && (await si(ficha(p).locator('h1'))), `${tras(p)} ${await ficha(p).locator('h1').innerText()}`);
      await L.cierra(p);
    }
    return c.errs;
  },
  async pendiente(b) {
    // Lo que no sale: se cuenta, se dice de qué aeropuerto es y qué es, y se ve desde el otro
    const c = await L.ctx(b, { ancho: 390, alto: 844 }),
      p = await L.tecnico(c, 'Marta', 'VGO');
    p.setDefaultTimeout(30000);
    const corta = (r) => r.abort();
    await c.route(/\/api\/operacion/, corta);
    const tar = p.locator('.tar[data-k]').first(),
      id = await tar.getAttribute('data-k'),
      antes = await estado(id);
    await tar.locator('.num').click();
    const E = ficha(p).locator('.estados');
    await E.getByRole('radio', { name: antes === 'curso' ? 'Pendiente' : 'En curso' }).click();
    if (await si(capa(p).locator('textarea,input').first(), 800)) await capa(p).locator('.b1').click();
    await L.cierra(p);
    const nube = p.locator('header.cab').getByRole('button', { name: /^Envíos/ });
    ok('Sin poder enviar: la nube lo cuenta', await hasta(async () => /1 por enviar/.test(await nube.getAttribute('aria-label'))), await nube.getAttribute('aria-label'));
    ok('Sin poder enviar: la pantalla lo dice', await si(p.locator('.lienzo').getByText(/saldrá sola|saldrán solas/)));
    await L.aer(p, 'IBZ');
    await nube.click();
    const e = p.locator('.envi').first();
    ok('Envíos: dice el aeropuerto y el trabajo', (await si(e)) && /\bVigo\b/.test(await e.innerText()) && (await e.innerText()).includes(val(await T('VGO', id), 'titulo')), (await e.innerText()).replace(/\n/g, ' · '));
    await L.foto(p, 'n-pendiente');
    await c.unroute(/\/api\/operacion/, corta);
    await p.getByRole('button', { name: 'Enviar ahora' }).click();
    ok('Envíos: al enviar llega al servidor', await hasta(async () => (await estado(id)) !== antes));
    ok('Envíos: y se vacía', await si(p.getByText('Todo enviado')));
    return c.errs.filter((x) => !/ERR_FAILED/.test(x));
  },
  async sincargar(b) {
    // Un aeropuerto que no se ha leído nunca en este aparato no da cifras, ni ceros, aunque aquí se haya creado algo
    const cifras = async (p) => (await p.locator('.lienzo :is(.total,.cas,.cel,.fase,.sem-t,.falta,.aten,.puestos)').count()) + (await p.locator('.t3 .globo:visible').count()),
      aviso = (p, t) => p.locator('.lienzo .vac.mal', { hasText: t }),
      aqui = (p) => p.locator('.lienzo section[aria-label="Creado en este aparato"]');
    let c = await L.ctx(b, { ancho: 1440, alto: 900 }),
      p = await L.oficina(c);
    p.setDefaultTimeout(30000);
    await L.aer(p, 'IBZ');
    await L.va(p, 'planificacion');
    await p.locator('.dia').waitFor();
    ok('Sin cargar: Vigo no se ha abierto antes', !(await p.evaluate(() => Object.keys(localStorage).some((k) => /visto-.*VGO/.test(k)))));
    await c.setOffline(true);
    await L.aer(p, 'VGO');
    await p.goto(L.URLB + '#/incidencias');
    ok('Sin cargar: se dice', await si(aviso(p, 'No se han podido cargar las incidencias'), 15000));
    await p.waitForTimeout(1500);
    ok('Sin cargar: y no hay franja encima', !(await p.locator('.lienzo .sinred:visible').count()));
    await p.locator('.mas:visible').click();
    await p.locator('dialog[open] .opt,section.ficha .opt', { hasText: 'Incidencia' }).first().click();
    await ficha(p).getByLabel('Qué pasa').fill('Gotera sin conexión');
    await ficha(p).getByLabel('Dónde').fill('Sala de prueba');
    await ficha(p).locator('footer .b1').click();
    ok('Sin cargar: lo creado sale debajo, por enviar', (await si(aqui(p).locator('article', { hasText: 'Gotera sin conexión' }))) && /Por enviar/.test(await aqui(p).innerText()));
    await sinEl(p.locator('.toast'), 12000);
    await L.foto(p, 'n-sincargar');
    for (const [ruta, t] of [['incidencias', 'las incidencias'], ['preventivos', 'los preventivos'], ['inicio', 'el resumen'], ['mantenimientos', 'los mantenimientos'], ['planificacion', 'No se ha']]) {
      await p.goto(`${L.URLB}#/${ruta}`);
      ok(`Sin cargar, ${ruta}: sigue el aviso y ninguna cifra`, (await si(aviso(p, t), 12000)) && (await cifras(p)) === 0, String(await cifras(p)));
    }
    await p.getByRole('button', { name: /^Mis tareas/ }).first().click();
    ok('Sin cargar, Mis tareas: tampoco', (await si(p.locator('.cajon .vac.mal'))) && !/\d+ pendiente|para hoy/.test(await p.locator('.cajon header').innerText()));
    await p.keyboard.press('Escape');
    await sinEl(p.locator('.cajon'));
    await c.setOffline(false);
    await p.goto(L.URLB + '#/preventivos');
    ok('Al volver la conexión se carga todo', await hasta(async () => Number(await p.locator('.total .n b').innerText({ timeout: 500 }).catch(() => 0)) > 20, 90000));
    ok('y lo creado llega', await hasta(async () => (await L.lista('aeropuertos/VGO/trabajos')).some((d) => val(d, 'titulo') === 'Gotera sin conexión')));
    const errs = c.errs;
    await c.close();
    // El técnico, igual
    c = await L.ctx(b, { ancho: 390 });
    p = await L.tecnico(c, 'Marta Souto');
    p.setDefaultTimeout(30000);
    const otro = /IBZ/.test(await p.locator('.cab .aer [aria-pressed=true]').getAttribute('data-ap')) ? 'VGO' : 'IBZ';
    await c.setOffline(true);
    await L.aer(p, otro);
    ok('Técnico sin cargar: se dice', await si(aviso(p, 'No se han podido cargar los trabajos'), 15000));
    await p.locator('.pegada').getByRole('button', { name: 'Avisar' }).click();
    await ficha(p).getByLabel(/^Qué pasa|^Título|^Qué has visto/).first().fill('Aviso sin conexión');
    await ficha(p).getByLabel(/^Dónde/).first().fill('Sala de prueba').catch(() => {});
    await ficha(p).locator('footer .b1').click();
    ok('Técnico sin cargar: lo suyo sale debajo', await si(aqui(p).locator('.tar', { hasText: 'Aviso sin conexión' })));
    ok('Técnico sin cargar, Hoy: ninguna cifra', (await cifras(p)) === 0 && (await si(aviso(p, 'No se han podido cargar'))));
    await L.foto(p, 'n-sincargar-tec');
    await p.locator('.pegada').getByRole('button', { name: 'Semana' }).click();
    ok('Técnico sin cargar, Semana: no dice «Nada previsto»', (await si(aviso(p, 'No se han podido cargar'))) && !(await p.getByText('Nada previsto').count()));
    await c.setOffline(false);
    return [...errs, ...c.errs].filter((x) => !/ERR_|Could not reach|transport/.test(x));
  },
  async fotos(b) {
    // Ocho fotos de la galería y se cambia de aeropuerto a mitad: llegan las ocho, y a su trabajo
    const c = await L.ctx(b, { ancho: 390 }),
      p = await L.tecnico(c, 'Marta Souto', 'VGO'),
      id = 't-puerta',
      cuantas = async (ap) => Object.values((await T(ap, id)).fields?.fotos?.mapValue?.fields ?? {}).length;
    p.setDefaultTimeout(30000);
    const l = await p.evaluate(async () => {
      const l = [];
      for (let i = 0; i < 8; i++) {
        const c = Object.assign(document.createElement('canvas'), { width: 3600, height: 2700 }), g = c.getContext('2d');
        for (let y = 0; y < 2700; y += 20) for (let x = 0; x < 3600; x += 20) { g.fillStyle = `hsl(${(x * y + i * 45) % 360} 60% 50%)`; g.fillRect(x, y, 20, 20); }
        l.push(c.toDataURL('image/jpeg', 0.9).split(',')[1]);
      }
      return l;
    });
    const antes = await cuantas('VGO'),
      elige = async () => {
        await L.abreF(p, id, 'Ejecución');
        await ficha(p).locator('button.mete:not(.sin):visible').first().click();
        await p.locator('.camara input[multiple]').setInputFiles(l.map((x, i) => ({ name: `f${i}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(x, 'base64') })));
      };
    // Un móvil modesto: da tiempo a irse con casi todas por guardar
    const cdp = await c.newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 8 });
    await elige();
    ok('Fotos: se dice por cuál va', await si(p.getByText(/^Guardando \d de 8/).first(), 5000));
    await L.foto(p, 'n-fotos');
    if (await p.locator('.camara').count()) await p.locator('.camara').getByRole('button', { name: /^(Cancelar|Cerrar)$/ }).last().click();
    await sinEl(p.locator('.camara'));
    ok('Fotos: al cerrar la cámara se dice que sigue', await si(toast(p, /Guardando \d de 8/), 3000));
    await L.cierra(p);
    await L.aer(p, 'IBZ');
    ok('Fotos: ya se está en Ibiza', await hasta(async () => /IBZ/.test(await p.locator('.cab .aer [aria-pressed=true]').getAttribute('data-ap')), 5000));
    ok('Fotos: y aún quedan por guardar', await si(toast(p, /Guardando \d de 8/), 1000));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    ok('Fotos: llegan las ocho a su trabajo de Vigo', await hasta(async () => (await cuantas('VGO')) === antes + 8, 60000), `${(await cuantas('VGO')) - antes} de 8`);
    ok('Fotos: y ninguna a Ibiza', !(await cuantas('IBZ')));
    ok('Fotos: ningún aviso de fallo', !(await toast(p, /ya no existe|no se ha/i).count()));
    return c.errs;
  },
  async documento(b) {
    // Un documento con la red lenta y se cambia de aeropuerto antes de que acabe: se apunta en el trabajo de Vigo
    const [c, p] = await of(b, 'VGO', 'incidencias'),
      id = 't-persiana',
      docs = async () => Object.values((await fs(`aeropuertos/VGO/importes/${id}`)).fields?.presupuesto?.mapValue?.fields?.documentos?.mapValue?.fields ?? {}).map((x) => x.mapValue.fields.nombre.stringValue),
      pdf = (name) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF') });
    let corta = false;
    await p.route('**/api/archivo/permiso', async (r) => { await new Promise((x) => setTimeout(x, 3000)); await (corta ? r.abort() : r.continue()); });
    const anade = async (f) => {
      await L.aer(p, 'VGO');
      await L.va(p, 'incidencias');
      await L.abreF(p, id, 'Económica');
      await ficha(p).getByRole('button', { name: 'Añadir documento' }).waitFor();
      await ficha(p).locator('input[type=file]').setInputFiles(pdf(f));
      await p.waitForTimeout(300);
      await L.cierra(p);
      await L.aer(p, 'IBZ');
    };
    await anade('oferta-lenta.pdf');
    ok('Documento: ya se está en Ibiza', await hasta(async () => /IBZ/.test(await p.locator('.aer [aria-pressed=true]:visible').first().getAttribute('data-ap')), 5000));
    ok('Documento: queda en su trabajo de Vigo', await hasta(async () => (await docs()).includes('oferta-lenta.pdf'), 25000), String(await docs()));
    corta = true;
    await anade('oferta-perdida.pdf');
    ok('Documento: si no llega, se dice cuál', await si(toast(p, 'No se ha guardado oferta-perdida.pdf'), 25000), await p.locator('.toasts,[role=status]').allInnerTexts().then(String));
    return c.errs.filter((x) => !/ERR_|Failed to load/.test(x));
  },
  async sinmes(b) {
    // Sin conexión, un mes que nunca se ha leído entero en este aparato no da cifras ni deja días «libres»
    const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
      p = await L.oficina(c),
      parte = p.locator('.lienzo', { hasText: 'Solo sale lo guardado en este aparato. Puede faltar algo' });
    p.setDefaultTimeout(30000);
    for (const ap of ['VGO', 'IBZ']) {
      await L.aer(p, ap);
      await L.va(p, 'inicio');
      await p.locator('.cas,.res').first().waitFor();
      await L.quieta(p); // sin conexión solo queda lo que haya llegado a leer
    }
    await c.setOffline(true);
    const mira = async (nombre, x) => {
      ok(`Sin red, ${nombre}: se dice que puede faltar algo`, await si(parte, 20000));
      // Lo que lleva cada tarjeta es suyo y se sabe: no cuenta. Tampoco los días de 7 atrás a 14 adelante, que el aparato tiene siempre enteros
      const [t, cifras, cerca] = await p.evaluate((hoy) => { const x = document.querySelector('.lienzo').cloneNode(true), dista = (d) => (Date.parse(d) - Date.parse(hoy)) / 864e5; let cerca = 0, lejos = 0; for (const y of x.querySelectorAll('article,[data-dia]')) if (!y.dataset.dia || (dista(y.dataset.dia) >= -7 && dista(y.dataset.dia) <= 14)) { cerca += /\d+\/\d+|\d+ (hechos?|por hacer|sin hacer)|Faltan \d+/.test(y.textContent); y.remove(); } else lejos += /\d+\/\d+|\d+ (hechos?|por hacer|sin hacer)|Faltan \d+/.test(y.textContent); return [x.textContent, x.querySelectorAll('.total,.cel b').length + lejos, cerca]; }, HOY);
      ok(`Sin red, ${nombre}: sin totales ni «x de y» ni «Libre»`, !cifras && !/\d+ de \d+|\bLibre\b/.test(t), `${cifras} ${/\d+ de \d+|\bLibre\b/.exec(t)?.[0] ?? ''}`);
      if (x !== 'prev') ok(`Sin red, ${nombre}: los días cercanos, que sí se tienen, se cuentan`, cerca > 0, cerca);
      await L.foto(p, `n-sinmes-${x}`);
    };
    const mes = () => p.locator('.lienzo').getByRole('button', { name: 'Mes', exact: true }).first();
    await L.aer(p, 'VGO');
    await p.goto(L.URLB + '#/preventivos');
    await mira('Preventivos', 'prev');
    for (const [ap, n] of [['VGO', 'Mes de Vigo'], ['IBZ', 'Mes de Ibiza']]) {
      await L.aer(p, ap);
      await p.goto(L.URLB + '#/planificacion');
      await mes().click();
      await mira(n, 'mes-' + ap);
    }
    await c.setOffline(false);
    ok('Al volver la conexión, el mes sale entero', await hasta(async () => !(await parte.count()) && (await p.locator('.mes,.lienzo .total').count()) > 0, 60000));
    await L.foto(p, 'n-sinmes-vuelve');
    return c.errs.filter((x) => !/ERR_|Could not reach|transport/.test(x));
  },
  async deshacer(b) {
    // Deshacer un «hecho» lo deja exactamente como estaba, y se dice
    const [c, p] = await of(b, 'IBZ', 'planificacion', { ancho: 1440 });
    await p.locator('.dia').waitFor();
    await L.quieta(p);
    const fila = p.locator('.dia article.tra', { has: p.locator('.te.sin') }).filter({ has: p.getByRole('button', { name: /^Marcar como hecho/ }) }).first(),
      id = await fila.getAttribute('data-k'),
      campos = async () => { const f = (await T('IBZ', id)).fields; return JSON.stringify(['estado', 'motivo', 'tecnicos', 'hecho', 'completado', 'cerrado', 'previsto'].map((k) => f[k] ?? null)); },
      antes = await campos();
    for (const como of ['botón', 'Ctrl Z']) {
      await p.locator(`article.tra[data-k="${id}"] .hecho`).first().click();
      ok(`Deshacer con ${como}: se completa`, await hasta(async () => val(await T('IBZ', id), 'estado') === 'completado'));
      await toast(p, /: hecho/).hover();
      if (como === 'botón') await toast(p, /: hecho/).getByRole('button', { name: 'Deshacer' }).click();
      else await p.keyboard.press('Control+z');
      ok(`Deshacer con ${como}: se anuncia con su nombre`, await si(p.locator('[role=status] .toast', { hasText: /^Deshecho: \S/ }), 3000));
      ok(`Deshacer con ${como}: queda como estaba, sin día ni técnico`, await hasta(async () => (await campos()) === antes, 20000), `${antes} → ${await campos()}`);
    }
    return c.errs;
  },
  async sueltos(b) {
    // El menú de Configuración enseña dónde se está aunque la ventana sea baja; la fecha dice su año si no es este; quien solo mira no ve flechas
    let [c, p] = await of(b, 'VGO', 'cuenta');
    await p.setViewportSize({ width: 1280, height: 720 });
    const dentro = () => p.evaluate(() => { const n = document.querySelector('.barra .nav'), a = n.querySelector('[aria-current]')?.getBoundingClientRect(), r = n.getBoundingClientRect(); return !!a && a.top >= r.top && a.bottom <= r.bottom - (n.classList.contains('sigue') ? 40 : 0); });
    for (const k of ['copias', 'cuenta', 'uso', 'personas']) { await p.goto(`${L.URLB}#/${k}`); ok(`Menú a 720 de alto: ${k} está a la vista`, await hasta(dentro, 4000)); }
    await L.codigo(p);
    await L.aer(p, 'IBZ');
    await L.va(p, 'planificacion');
    const ano = String(Number(HOY.slice(0, 4)) + 1);
    await p.locator('.fecha input[type=date]').evaluate((x, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); }, `${ano}-02-17`);
    ok('Fecha de otro año: lo dice', await si(p.locator('.fecha small', { hasText: ano })), await p.locator('.fecha .cen').innerText());
    const errs = c.errs;
    await c.close();
    [c, p] = await of(b, 'VGO', 'incidencias', { correo: 'visor@ejemplo.test' });
    await p.locator('.vis button', { hasText: 'Kanban' }).click();
    ok('Kanban de quien solo mira: sin flechas', (await si(p.locator('article.act'))) && !(await p.locator('.act .flecha').count()));
    return [...errs, ...c.errs].filter((x) => !/403/.test(x));
  },
  async fallos(b) {
    // El fallo de un formulario sale en su campo; el que no es de ninguno, aparte
    const [c, p] = await of(b, 'VGO', 'presupuestos');
    await p.locator('.fact .num').first().click();
    await L.pes(p, 'Económica');
    await L.quieta(p);
    await ficha(p).getByRole('button', { name: /Poner|Cambiar/ }).first().click();
    const coste = capa(p).getByLabel('Coste'),
      venta = capa(p).getByLabel('Venta'),
      suyo = async (x) => [await x.getAttribute('aria-invalid'), await x.evaluate((e) => document.getElementById(e.getAttribute('aria-describedby'))?.textContent ?? '')].join(' ');
    await coste.fill('abc');
    await venta.focus();
    await p.keyboard.press('Enter');
    ok('Importe mal: sale en su campo, con el foco', (await suyo(coste)) === 'true Escribe el importe así: 1234,50' && (await suyo(venta)) === 'false ' && (await coste.evaluate((x) => x === document.activeElement)), `${await suyo(coste)} | ${await suyo(venta)}`);
    await c.route('**/api/**', (x) => x.abort());
    await coste.fill('12');
    await p.keyboard.press('Enter');
    ok('Fallo del servidor: aparte, sin culpar a un campo', (await si(capa(p).locator('.nota[role=alert]'))) && (await suyo(coste)) === 'false ' && (await suyo(venta)) === 'false ');
    return c.errs.filter((x) => !/ERR_/.test(x));
  },
  async tanda(b) {
    // Deshacer varios dice cuántos
    const [c, p] = await of(b, 'IBZ', 'planificacion');
    await p.getByRole('button', { name: /^Seleccionar/ }).first().click();
    const m = p.locator('.tra .hecho[role=checkbox]');
    await m.first().waitFor();
    const ids = await p.locator('article.tra', { has: p.locator('.hecho[role=checkbox]') }).evaluateAll((l) => l.slice(0, 3).map((x) => x.dataset.k)),
      antes = await Promise.all(ids.map((id) => tecnicos('IBZ', id)));
    for (const i of [0, 1, 2]) await m.nth(i).click();
    await p.locator('.elegidos button', { hasText: 'Técnico' }).click();
    await ficha(p).locator('.opt', { hasText: 'Neus' }).click();
    await ficha(p).locator('.b1').last().click();
    // Con el ratón encima el aviso espera
    await toast(p, /^3 trabajos para/).hover();
    await toast(p, /^3 trabajos para/).getByRole('button', { name: 'Deshacer' }).click();
    ok('Deshacer una tanda dice cuántos', await si(toast(p, /^Deshecho: 3 trabajos$/), 5000), await p.locator('.toast').innerText().catch(() => ''));
    ok('Deshacer una tanda: vuelven todos', await hasta(async () => JSON.stringify(await Promise.all(ids.map((id) => tecnicos('IBZ', id)))) === JSON.stringify(antes)));
    return c.errs;
  },
  async sindatos(b) {
    // Hay red, pero no llega nada: no se dice «enviado» hasta que el servidor lo tiene
    const c = await L.ctx(b),
      p = await L.tecnico(c, 'Iago Pena', 'VGO');
    let como = 'corta';
    await c.route('**/api/operacion', (x) => (como === 'corta' ? x.abort() : como === 'no' ? x.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"datos","mensaje":"No vale"}' }) : x.continue()));
    const avisa = async (t) => {
      await p.locator('.pegada button', { hasText: 'Avisar' }).click();
      await ficha(p).locator('textarea').first().fill(t);
      await p.getByRole('button', { name: 'Enviar aviso' }).click();
      const f = p.locator('.toast', { hasNotText: /^Enviando/ });
      await si(f, 15000);
      const x = await f.innerText().catch(() => '');
      await sinEl(p.locator('.toast'), 9000);
      return x;
    };
    ok('Sin datos, el primer aviso: guardado, no enviado', /^Guardado en este aparato/.test(await avisa('Prueba sin datos 1')));
    ok('Sin datos, el segundo: lo mismo', /^Guardado en este aparato/.test(await avisa('Prueba sin datos 2')));
    como = '';
    ok('Al volver los datos, salen solos', await sinEl(p.locator('.cab .bdeg.mal'), 60000));
    ok('Con datos: enviado', (await avisa('Prueba con datos')) === 'Aviso enviado');
    como = 'no';
    ok('Si el servidor no lo quiere, se dice', /^No se ha aceptado/.test(await avisa('Prueba rechazada')));
    return c.errs.filter((x) => !/ERR_|status of 400/.test(x));
  },
  async enlaces(b) {
    // Un enlace a algo del otro aeropuerto no cambia de aeropuerto por su cuenta, y al abrirlo se queda en su pantalla
    const errs = [];
    for (const [ancho, l] of [[1440, ['mapa/z:z-t1', 'revisiones/z:z-t2', 'avisos/i-avispas']], [390, ['plano/z:z-t1']]]) {
      const c = await VG.nuevo(b, { ancho, alto: 900 }),
        p = ancho > 700 ? await L.oficina(c) : await L.tecnico(c, 'Marta Souto', 'VGO'),
        ap = () => p.evaluate(() => localStorage.getItem('saidres-ap'));
      for (const x of l) {
        await L.aer(p, 'VGO');
        await p.goto(`${L.URLB}#/${x}`);
        ok(`${x} a ${ancho}, desde Vigo: dice que está en Ibiza y no cambia solo`, (await si(ficha(p).getByRole('heading', { name: 'Está en Ibiza' }))) && (await ap()) === 'VGO');
        await ficha(p).getByRole('button', { name: 'Abrir en Ibiza' }).click();
        ok(`${x} a ${ancho}: se abre allí, en su pantalla`, await hasta(async () => (await ap()) === 'IBZ' && tras(p).split('/')[0] === x.split('/')[0] && /Z-0|Avispero/.test(await ficha(p).locator('h1,h2').first().innerText().catch(() => '')), 15000), tras(p));
        await ficha(p).locator('.cierra').click();
        ok(`${x} a ${ancho}: se cierra de una vez`, (await sinEl(p.locator('section.ficha'), 5000)) && tras(p) === x.split('/')[0], tras(p));
      }
      errs.push(...c.errs);
      await c.close();
    }
    return errs.filter((x) => !/reading 'waiting'/.test(x));
  },
  async hojas(b) {
    // El Día, el Mes y Mis tareas dicen lo mismo; con un solo módulo un día no pasa por libre; el foco no se pierde; Deshacer para lo que no ha salido
    const ruta = 'aeropuertos/IBZ/trabajos/', texto = (v) => ({ stringValue: v }), errs = [], todos = await L.lista('aeropuertos/IBZ/trabajos'), extra = todos.find((x) => val(x, 'id') === 'i-extra'), obra = todos.find((x) => val(x, 'labor') === 'actuacion' && val(x, 'abierto')),
      pon = async (p, d) => { await p.locator('.fecha input[type=date]').evaluate((x, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, d); await L.quieta(p); },
      modo = async (p, t) => { await p.locator('.herr').getByRole('button', { name: t, exact: true }).click(); await L.quieta(p); },
      foco = (p) => p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(); return { k: a.closest('[data-k]')?.dataset.k ?? '', t: (a.getAttribute('aria-label') || a.innerText || a.tagName).slice(0, 40), ve: r.top >= 60 && r.bottom <= innerHeight }; }),
      n = (t, re) => Number(re.exec(t.replace(/\n/g, ' '))?.[1]),
      // Un día de más adelante en el que lo que hay ya tiene quien lo haga
      lejos = Array.from({ length: 90 }, (_, i) => dia(20 + i)).find((d) => !todos.some((x) => val(x, 'previsto') === d && !Object.keys(x.fields.tecnicos?.mapValue?.fields ?? {}).length));
    let [c, p] = await of(b, 'IBZ', 'planificacion');
    const cuantos = async (p) => { await modo(p, 'Día'); await p.locator('.falta .ojo:visible').first().waitFor(); const f = await p.locator('.falta').innerText(); await modo(p, 'Mes'); await p.locator('.total').waitFor(); const m = await p.locator('.total').innerText(); await p.getByRole('button', { name: /^Mis tareas/ }).first().click(); await p.locator('.cajon').getByText('Quedó sin hacer').waitFor(); const at = await p.locator('.cajon').innerText(); await p.keyboard.press('Escape'); await sinEl(p.locator('.cajon')); return { dia: n(f, /(\d+) sin hacer/) || 0, sin: n(f, /(\d+) sin técnico/), mes: n(m, /(\d+) Atrasados/), mis: n(at, /Quedó sin hacer\D*(\d+)/), at }; };
    const a = await cuantos(p);
    try {
      await L.ponfs(ruta + 'nh-extra', { ...extra.fields, id: texto('nh-extra'), titulo: texto('Visita de prueba'), previsto: texto(dia(-1)) });
      for (const k of [1, 2]) await L.ponfs(ruta + 'nh-o' + k, { ...obra.fields, id: texto('nh-o' + k), titulo: texto('Obra de prueba ' + k), previsto: texto(lejos), hasta: texto(''), tecnicos: { mapValue: { fields: {} } } });
      await modo(p, 'Día');
      const E = p.locator('.de-otros article.extra[data-k="nh-extra"]');
      await E.waitFor();
      const d = await cuantos(p);
      ok('Una extraordinaria que quedó cuenta en «sin hacer» del Día y en «sin técnico»', d.dia === a.dia + 1 && d.sin === a.sin + 1, JSON.stringify([a.dia, d.dia, a.sin, d.sin]));
      ok('y el Mes cuenta lo mismo', dia(-1).slice(0, 7) !== HOY.slice(0, 7) || d.mes === a.mes + 1, `${a.mes} → ${d.mes}`);
      ok('y Mis tareas también', d.mis === a.mis + 1, `${a.mis} → ${d.mis} ${d.at.replace(/\n/g, ' ').slice(0, 300)}`);
      await modo(p, 'Día');
      const mide = (x) => x.locator('h3').evaluate((h) => { const s = getComputedStyle(h); return [s.fontSize, s.fontWeight, s.color, Math.round(h.getBoundingClientRect().left - h.nextElementSibling.getBoundingClientRect().left)].join(); });
      ok('Su título es igual que el de la de hoy', (await mide(E)) === (await mide(p.locator('.dia article.extra[data-k="i-extra"]'))), await mide(E));
      await p.locator('.falta').getByRole('button', { name: /^Repartir \d+ sin técnico$/ }).first().click();
      ok('y entra en Repartir', await si(ficha(p).getByText(new RegExp(`^${d.sin} trabajos`))));
      await p.keyboard.press('Escape');
      await sinEl(p.locator('section.ficha'));
      ok('y sale elegida', (await E.getByRole('checkbox').getAttribute('aria-checked')) === 'true');
      await p.keyboard.press('Escape');
      await sinEl(p.locator('.elegidos'));
      // Escape desde abajo: se sigue en la misma fila, a la vista
      const S = p.locator('#sin-hacer article.tra').last(), k = await S.getAttribute('data-k');
      await p.getByRole('button', { name: 'Seleccionar varios' }).focus();
      await p.keyboard.press('Enter');
      await S.getByRole('checkbox').focus();
      await p.keyboard.press('Space');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(1700);
      let f = await foco(p);
      ok('Dejar de elegir con Escape: el foco sigue en su fila y se ve', f.k === k && f.ve, JSON.stringify(f));
      await p.getByRole('button', { name: 'Seleccionar varios' }).focus();
      await p.keyboard.press('Enter');
      await S.getByRole('checkbox').focus();
      await p.keyboard.press('Space');
      await p.locator('.elegidos').getByRole('button', { name: /Cancelar/ }).focus();
      await p.keyboard.press('Enter');
      await p.waitForTimeout(1700);
      f = await foco(p);
      ok('y con «Cancelar» también', f.k === k && f.ve, JSON.stringify(f));
      let van = 0;
      p.on('request', (x) => { if (/\/api\/operacion/.test(x.url())) van++; });
      // Al repartir lo último, el foco va a lo que se acaba de repartir
      await pon(p, lejos);
      await p.locator('article.tra[data-k="nh-o1"]').waitFor();
      await p.getByRole('button', { name: 'Seleccionar varios' }).focus();
      await p.keyboard.press('Enter');
      for (const x of ['nh-o1', 'nh-o2']) { await p.locator(`article.tra[data-k="${x}"]`).getByRole('checkbox').focus(); await p.keyboard.press('Space'); }
      await p.locator('.elegidos').getByRole('button', { name: 'Técnico' }).focus();
      await p.keyboard.press('Enter');
      await ficha(p).getByRole('radio', { name: /Neus/ }).focus();
      await p.keyboard.press('Space');
      await ficha(p).locator('footer .b1').focus();
      await p.keyboard.press('Enter');
      await sinEl(p.locator('.elegidos'));
      await p.waitForTimeout(1900);
      f = await foco(p);
      ok('Repartir lo último: el foco queda en lo repartido', f.k === 'nh-o1' && f.ve, JSON.stringify(f));
      ok('y se guarda', await hasta(async () => (await Promise.all(['nh-o1', 'nh-o2'].map((x) => tecnicos('IBZ', x)))).every((x) => x[0] === 'neus')));
      // Con el primer envío de camino, Deshacer para lo que aún no ha salido: lo deshecho no llega a enviarse
      ok('(esas dos sí salieron)', van === 2, String(van));
      van = 0;
      let suelta;
      const espera = new Promise((z) => (suelta = z));
      await p.route(/\/api\/operacion/, async (z) => { await espera; await z.continue(); });
      await modo(p, 'Día'); await pon(p, HOY);
      const B = p.locator('.falta').getByRole('button', { name: /^Repartir \d+ sin técnico$/ }).first(), m = Number(/\d+/.exec(await B.innerText())[0]), ids = todos.filter((y) => val(y, 'previsto') === HOY && val(y, 'abierto') && !Object.keys(y.fields.tecnicos?.mapValue?.fields ?? {}).length).map((y) => val(y, 'id'));
      await B.click();
      await ficha(p).getByRole('radio', { name: /Neus/ }).click();
      await ficha(p).locator('footer .b1').click();
      await toast(p, new RegExp(`^\\D*${m} .*para Neus`)).getByRole('button', { name: 'Deshacer' }).click();
      const otra = p.locator('.falta').getByRole('button', { name: new RegExp(`^Repartir ${m} sin técnico$`) });
      suelta();
      ok('Deshacer un reparto recién hecho: vuelve a estar por repartir', await si(otra));
      await p.waitForTimeout(4000);
      await p.unroute(/\/api\/operacion/);
      ok(`y de ${m} solo sale lo que iba de camino, con su vuelta`, van <= 2 && m >= 4, `${van} envíos`);
      ok('y nadie se queda con ninguno', (await Promise.all(ids.map((y) => tecnicos('IBZ', y)))).every((y) => !y.length));
      // Cada aeropuerto recuerda su día
      await pon(p, dia(3));
      await p.locator('.gente button', { hasText: 'Neus' }).or(p.locator('.falta')).first().waitFor();
      await L.aer(p, 'VGO');
      await L.va(p, 'incidencias');
      await p.locator('.vis button', { hasText: 'Calendario' }).click();
      await modo(p, 'Día');
      await L.aer(p, 'IBZ');
      await L.va(p, 'planificacion');
      ok('Mirar el calendario del otro aeropuerto no mueve este de día', (await p.locator('.fecha input[type=date]').inputValue()) === dia(3), await p.locator('.fecha input[type=date]').inputValue());
      errs.push(...c.errs);
      await c.close();
      // Vigo, con Incidencias: un día con preventivos no está libre
      const V = (await L.lista('aeropuertos/VGO/trabajos')).filter((y) => val(y, 'abierto') && !val(y, 'baja') && !val(y, 'sinFecha')), de = (m2, d2) => V.filter((y) => val(y, 'modulo') === m2 && val(y, 'previsto') === d2 && !val(y, 'hasta')).length, D = Array.from({ length: 13 }, (_, i) => dia(i + 1)).find((d2) => de('preventivos', d2) > 1 && !de('incidencias', d2));
      for (const ancho of [1440, 390]) {
        [c, p] = await of(b, 'VGO', 'incidencias', { ancho });
        await p.locator('.vis button', { hasText: 'Calendario' }).click();
        await modo(p, 'Día');
        await pon(p, D);
        const F = p.locator('.falta');
        ok(`Vigo a ${ancho}: sin incidencias, pero dice los preventivos de ese día`, (await si(F.getByText(`Además, ${de('preventivos', D)} preventivos`))) && /Sin incidencias/.test(await F.innerText()) && !/libre$|Nada previsto/m.test((await F.innerText()).replace('no está libre', '')), await F.innerText().then((y) => y.replace(/\n/g, ' ')));
        for (const t of ['Semana', 'Mes']) { await modo(p, t); ok(`y en ${t} tampoco pasa por libre`, new RegExp(`sin incidencias, ${de('preventivos', D)} preventivos`).test(await p.locator(`[data-dia="${D}"]`).getAttribute('aria-label')), await p.locator(`[data-dia="${D}"]`).getAttribute('aria-label')); }
        await modo(p, 'Día'); await pon(p, D);
        await F.getByRole('button', { name: /^Además/ }).click();
        ok('y al tocarlo sale todo', await si(F.getByText(new RegExp(`de ${de('preventivos', D)}$`)), 8000), await F.innerText().then((y) => y.replace(/\n/g, ' ')));
        errs.push(...c.errs);
        await c.close();
      }
      // La fecha, entera en un renglón y su nota sin cortar; en la semana, también el festivo
      for (const ap of ['IBZ', 'VGO']) {
        [c, p] = await of(b, ap, ap === 'IBZ' ? 'planificacion' : 'incidencias');
        if (ap === 'VGO') await p.locator('.vis button', { hasText: 'Calendario' }).click();
        const mal = [], sig = Number(HOY.slice(0, 4)) + 1;
        for (const [t, l] of [['Día', [dia(1), `${sig}-02-24`, `${sig}-05-01`, `${sig}-01-03`]], ['Semana', [`${HOY.slice(0, 4)}-12-28`, `${sig}-09-22`, `${sig}-11-29`]]]) {
          await modo(p, t);
          for (const d2 of l) {
            await pon(p, d2);
            for (const w of [360, 390, 701, 768, 820, 1024, 1040, 1200, 1206, 1220, 1250, 1280, 1366, 1440, 1540, 1600]) {
              await p.setViewportSize({ width: w, height: 900 });
              await p.evaluate(() => new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 120)));
              const y = await p.evaluate(() => { const q = document.querySelector('.herr .fecha'), h = q.querySelector('b'), s = q.querySelector('small'), /* Solo lo que se ve: el año va también para el lector de pantalla */ t = [...h.children].find((e) => !e.matches('.sr') && e.getBoundingClientRect().width > 2), T = t.getBoundingClientRect(), H = h.getBoundingClientRect(); return [H.height > 30 || T.left < H.left - 1 || T.right > H.right + 1 ? t.innerText : '', s && s.scrollWidth > s.clientWidth ? s.innerText : '', (() => { const a = q.querySelector('.ahora')?.getBoundingClientRect(); return a && T.right > a.left - 4 ? 'toca «Hoy»' : ''; })(), ...[...document.querySelectorAll('.col>header em,.col>header .una')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth).map((e) => e.innerText)].filter(Boolean).join('|'); });
              if (y) mal.push(`${t} ${d2} a ${w}: ${y}`);
            }
          }
        }
        ok(`${ap}: la fecha, su nota y los festivos caben enteros de 360 a 1440`, !mal.length, mal.join(' · '));
        errs.push(...c.errs);
        await c.close();
      }
      // Con la letra al 130 % lo de cada pastilla queda dentro, y las columnas siguen en la misma vertical
      for (const ancho of [712, 820, 1024]) {
        c = await L.ctx(b, { ancho, alto: 1100, extra: { isMobile: true, hasTouch: true } });
        await c.addInitScript(() => addEventListener('DOMContentLoaded', () => { const e = document.createElement('style'); e.textContent = 'html{-webkit-text-size-adjust:130%!important}'; document.head.append(e); }));
        p = await L.oficina(c);
        await L.aer(p, 'IBZ');
        await L.va(p, 'planificacion');
        await p.locator('.de-otros .pil').first().waitFor();
        const y = await p.evaluate(() => [...document.querySelectorAll('.dia .filas')].flatMap((g) => { const P = [...g.querySelectorAll('.tra:not(.extra)>.pil:not(:empty)')], x0 = new Set(P.map((q) => Math.round(q.getBoundingClientRect().left))); return [...(x0.size > 1 ? ['columnas ' + [...x0]] : []), ...P.filter((q) => { const z = document.createRange(); z.selectNodeContents(q); const i = z.getBoundingClientRect(), o = q.getBoundingClientRect(); return i.left < o.left + 2 || i.right > o.right - 2; }).map((q) => q.innerText)]; }));
        ok(`Letra al 130 % a ${ancho}: las pastillas no se salen`, !y.length, y.join(' · '));
        errs.push(...c.errs);
        await c.close();
      }
      return errs.filter((y) => !/ERR_|Could not reach|transport|reading 'waiting'/.test(y));
    } finally { for (const k of ['nh-extra', 'nh-o1', 'nh-o2']) await L.quita(ruta + k); }
  },
  async descartes(b) {
    // Lo que no aplica cuenta en Hechos, en su día y con la misma cifra en todas partes; lo extraordinario de otro día no pide atención; «Cambiar de día» ve lo que empezó antes
    const ruta = 'aeropuertos/IBZ/trabajos/', texto = (v) => ({ stringValue: v }), todos = await L.lista('aeropuertos/IBZ/trabajos'), extra = todos.find((x) => val(x, 'id') === 'i-extra'), obra = todos.find((x) => val(x, 'labor') === 'actuacion' && val(x, 'abierto')),
      sem = (new Date(HOY).getUTCDay() + 6) % 7, D = dia(sem ? -1 : 1), num = Number(D.slice(8)), nom = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][new Date(D).getUTCDay()],
      modo = async (p, t) => { await p.locator('.herr').getByRole('button', { name: t, exact: true }).click(); await L.quieta(p); },
      deX = (t) => /(\d+) de (\d+)/.exec(t.replace(/\s+/g, ' '))?.slice(1).map(Number).join() ?? '0,0',
      mira = async (p) => {
        await L.va(p, 'planificacion'); await modo(p, 'Semana'); await p.locator('.total').waitFor(); await L.quieta(p);
        const cifra = async () => { const t = (await p.locator('.total').innerText()).replace(/\s+/g, ' '), n = (re) => Number(re.exec(t)?.[1] ?? 0); return { total: n(/(\d+) trabajos?/i), hechos: n(/(\d+) Hechos?/i), faltan: n(/(\d+) Por hacer/i), tarde: n(/(\d+) Atrasados?/i) }; };
        const semana = await cifra(), col = deX(await p.locator('.sems section.col').nth((sem || 7) - 1 + (sem ? 0 : -5)).locator('header').innerText());
        await modo(p, 'Mes'); await p.locator('.total').waitFor(); await L.quieta(p);
        const mes = await cifra(), casilla = deX(await p.locator(`.mes [data-dia="${D}"]`).first().evaluate((x) => x.getAttribute('aria-label') + ' ' + x.innerText));
        await modo(p, 'Día'); await L.quieta(p);
        const tira = p.locator('.tira button').nth((sem || 7) - 1 + (sem ? 0 : -5)); await tira.click(); await hasta(async () => !/Buscando|Leyendo/.test(await p.locator('.dia').innerText())); await L.quieta(p);
        const enDia = deX(await tira.innerText()), hoja = (await p.locator('.falta').innerText()).replace(/\s+/g, ' ');
        await L.va(p, 'resumen'); await p.locator('.res').getByText(new RegExp(`^${nom} ${num}`, 'i')).first().waitFor(); await hasta(async () => !/…/.test(await p.locator('.res .barr').innerText())); await L.quieta(p);
        const res = deX((await p.locator('.res').innerText()).replace(/\s+/g, ' ').replace(new RegExp(`^.*?${nom} ${num}( · hoy)?`, 'i'), ''));
        return { semana, mes, col, casilla, tira: enDia, res, hoja };
      };
    const [c, p] = await of(b, 'IBZ', 'planificacion');
    const a = await mira(p), P = (id, x) => L.ponfs(ruta + id, { ...obra.fields, id: texto(id), titulo: texto('Prueba ' + id), sinFecha: { booleanValue: false }, hasta: texto(''), ...x }), no = { estado: texto('noaplica'), abierto: { booleanValue: false }, cerrado: texto(HOY), motivo: texto('Prueba') };
    try {
      await P('nd-no', { previsto: texto(D), ...no });
      await p.reload(); await p.locator('main').waitFor();
      await L.va(p, 'planificacion'); await modo(p, 'Día'); await p.locator('.tira button').nth((sem || 7) - 1 + (sem ? 0 : -5)).click();
      await p.locator('article.tra[data-k="nd-no"]').waitFor();
      const d = await mira(p), mas = (x) => x.split(',').map((y) => Number(y) + 1).join();
      for (const k of ['semana', 'mes']) ok(`Lo que no aplica suma en Hechos (${k})`, (k === 'mes' && D.slice(0, 7) !== HOY.slice(0, 7)) || (d[k].hechos === a[k].hechos + 1 && d[k].total === a[k].total + 1 && d[k].faltan === a[k].faltan && d[k].tarde === a[k].tarde), JSON.stringify([a[k], d[k]]));
      ok('y hechos, por hacer y atrasados suman el total', [d.semana, d.mes].every((x) => x.hechos + x.faltan + x.tarde === x.total), JSON.stringify([d.semana, d.mes]));
      ok('en el día en que estaba previsto', d.col === mas(a.col), `${a.col} → ${d.col}`);
      ok('y Semana, Mes, Día y Resumen dicen lo mismo', new Set([d.col, d.casilla, d.tira, d.res]).size === 1, JSON.stringify([d.col, d.casilla, d.tira, d.res, d.hoja]));
      // Lo extraordinario
      const aten = async () => { await L.va(p, 'resumen'); await p.locator('.aten .arr').waitFor(); await L.quieta(p); return (await p.locator('.aten').innerText()).replace(/\s+/g, ' '); }, X = (id, d) => L.ponfs(ruta + id, { ...extra.fields, id: texto(id), titulo: texto('Extraordinaria ' + id), previsto: texto(d) });
      const n0 = Number(/(\d+) pendiente/.exec(await aten())?.[1]);
      await X('nd-lejos', dia(30));
      await L.va(p, 'actuaciones'); await p.reload(); await p.locator('main').waitFor();
      let t = await aten();
      ok('Una extraordinaria de dentro de un mes no sale en «Requiere atención»', !/actuaciones extraordinarias|nd-lejos/.test(t) && Number(/(\d+) pendiente/.exec(t)?.[1]) === n0, `${n0} · ${t}`);
      await X('nd-ayer', dia(-1));
      await p.locator('.aten .ext', { hasText: '2 actuaciones extraordinarias' }).waitFor();
      t = await aten();
      ok('la que quedó sin hacer, sí', Number(/(\d+) pendiente/.exec(t)?.[1]) >= n0 + 1, `${n0} · ${t}`);
      await p.locator('.aten .ext button').click();
      ok('y se abren esas dos, ni una más', (await hasta(async () => (await p.locator('section.ficha .filas>*').count()) === 2)) && !/nd-lejos/.test(await ficha(p).innerText()), await ficha(p).innerText());
      await p.keyboard.press('Escape');
      // «Cambiar de día» a más de dos semanas
      await P('nd-uno', { previsto: texto(dia(40)) });
      await P('nd-largo', { previsto: texto(dia(36)), hasta: texto(dia(43)) });
      await L.va(p, 'planificacion');
      await p.locator('.fecha input[type=date]').evaluate((x, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, dia(40));
      const F = p.locator('article.tra[data-k="nd-uno"]');
      await F.waitFor();
      ok('El Día enseña lo de varios días que empezó antes', await si(p.locator('article.tra[data-k="nd-largo"]')));
      await F.locator('.punt').click();
      await p.getByRole('menuitem', { name: /Cambiar de día/ }).click();
      const O = p.locator('.dias-e [role=radio]');
      await hasta(async () => /[a-z\d]/i.test(await O.nth(1).locator('em').innerText()));
      const em = await O.locator('em').allInnerTexts(), hay = (n) => todos.filter((x) => (val(x, 'hasta') || val(x, 'previsto')) === dia(n)).length;
      ok('Cambiar de día: el que ocupa uno de varios días que empezó antes no sale «Libre»', !/Libre/.test(em[1]) && (hay(41) > 0 || /varios días/.test(em[1])), em.join(' · '));
      ok('y suma en su último día', Number(/^\d+/.exec(em[3])?.[0]) === hay(43) + 1, `${em[3]} · ${hay(43) + 1}`);
      return c.errs;
    } finally { for (const k of ['nd-no', 'nd-lejos', 'nd-ayer', 'nd-uno', 'nd-largo']) await L.quita(ruta + k); }
  },
  async menus(b) {
    // El menú de una fila nunca tapa el botón que lo abre, y el segundo toque de un doble clic no elige nada
    const errs = [],
      hoyBd = async () => (await L.lista('aeropuertos/IBZ/trabajos')).map((x) => [val(x, 'id'), val(x, 'previsto'), val(x, 'estado'), !!x.fields.baja, JSON.stringify(x.fields.tecnicos)].join()).sort().join('\n'),
      antes = await hoyBd();
    for (const [ancho, alto, letra] of [[1366, 650], [1366, 768], [1280, 800], [820, 700, 130]]) {
      const c = await L.ctx(b, { ancho, alto, extra: letra ? { isMobile: true, hasTouch: true } : {} }),
        p = await L.oficina(c);
      p.setDefaultTimeout(30000);
      await L.aer(p, 'IBZ');
      await L.va(p, 'planificacion');
      await p.locator('.tra .punt').first().waitFor();
      await L.quieta(p);
      if (letra) await p.evaluate((z) => document.documentElement.style.setProperty('-webkit-text-size-adjust', z + '%', 'important'), letra);
      const B = p.locator('.tra .punt'),
        n = await B.count(),
        mal = [];
      for (let i = 0; i < n; i++) {
        await B.nth(i).evaluate((x) => x.scrollIntoView({ block: 'center' }));
        await B.nth(i).click();
        await p.locator('.menu').waitFor();
        const x = await B.nth(i).evaluate((q) => { const y = q.getBoundingClientRect(), m = document.querySelector('.menu').getBoundingClientRect(); return { tapa: m.left < y.right && m.right > y.left && m.top < y.bottom && m.bottom > y.top, fuera: m.top < 0 || m.left < 0 || m.right > innerWidth || m.bottom > innerHeight }; });
        if (x.tapa || x.fuera) mal.push(`${i}${x.tapa ? ' tapa' : ''}${x.fuera ? ' se sale' : ''}`);
        await p.keyboard.press('Escape');
        await sinEl(p.locator('.menu'), 5000);
      }
      ok(`Menú a ${ancho}×${alto}: ninguno de los ${n} tapa su botón`, n > 5 && !mal.length, mal.join(', '));
      if (!letra) {
        for (const i of [1, Math.floor(n / 2)]) {
          await B.nth(i).evaluate((x) => x.scrollIntoView({ block: 'center' }));
          await B.nth(i).dblclick({ delay: 20 });
          await p.waitForTimeout(500);
          ok(`Menú a ${ancho}×${alto}: con doble clic sigue abierto, sin elegir nada`, (await p.locator('.menu').count()) === 1 && !(await p.locator('.toast,.elegidos,section.ficha').count()));
          await p.keyboard.press('Escape');
          await sinEl(p.locator('.menu'), 5000);
        }
      }
      errs.push(...c.errs);
      await c.close();
    }
    // En el móvil sale desde abajo, encima de la lista: dos toques seguidos con el dedo
    const c = await L.ctx(b, { ancho: 390, alto: 844, extra: { isMobile: true, hasTouch: true } }),
      p = await L.oficina(c);
    p.setDefaultTimeout(30000);
    await L.aer(p, 'IBZ');
    await L.va(p, 'planificacion');
    const B = p.locator('.tra .punt').nth(3);
    await B.waitFor();
    await L.quieta(p);
    for (const [y, t] of [[0.55, 'en medio'], [0.75, 'abajo']]) {
      await B.evaluate((x, z) => scrollBy(0, x.getBoundingClientRect().top - innerHeight * z), y);
      const q = await B.boundingBox();
      await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2);
      await p.waitForTimeout(120);
      await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2);
      await p.waitForTimeout(500);
      ok(`Menú en el móvil, botón ${t}: con dos toques sigue abierto, sin elegir nada`, (await p.locator('.menu').count()) === 1 && !(await p.locator('.toast,.elegidos,section.ficha').count()));
      await p.locator('.menu .cierra').tap();
      ok('y un toque después lo cierra', await sinEl(p.locator('.menu'), 5000));
    }
    ok('Menús: en la base no ha cambiado nada', (await hoyBd()) === antes);
    errs.push(...c.errs);
    await c.close();
    return errs;
  },
  async pastilla(b) {
    const errs = [], sigue = async (c) => { errs.push(...c.errs); await c.close(); };
    // La barra de abajo, siempre de lado a lado; el «+», encima; y nada acaba debajo, tampoco con la franja del iPhone
    await Promise.all([['IBZ', ['planificacion', 'mapa', 'desbroce', 'partes', 'cuenta']], ['VGO', ['resumen', 'incidencias', 'certificacion', 'historico', 'limites']]].map(async ([ap, l]) => {
      const c = await L.ctx(b, { ancho: 393, alto: 793, movil: true }),
        p = await L.oficina(c);
      await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 34, left: 0, right: 0 } });
      await L.aer(p, ap);
      for (const k of l) {
        await L.va(p, k);
        await L.quieta(p);
        const mide = () => p.evaluate(() => {
          scrollTo(0, 1e6);
          const caja = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && { a: Math.round(r.left), b: Math.round(r.right), y: Math.round(r.top), f: Math.round(r.bottom) }; };
          const fin = Math.max(...[...document.querySelectorAll('.lienzo :is(button,a,input,p,b,li)')].filter((x) => x.offsetParent && !x.closest('.mapa')).map((x) => x.getBoundingClientRect()).filter((r) => r.height).map((r) => r.bottom));
          return { barra: caja('.past'), mas: caja('button.mas'), fin: Math.round(fin) };
        }), bien = ({ barra: x, mas: m, fin }) => x.a === 8 && x.b === 385 && x.f <= 793 - 34 && (!m || (m.f <= x.y - 8 && m.b === x.b)) && fin <= (m ?? x).y;
        ok(`${ap} ${k}: barra entera, «+» encima y nada debajo`, await hasta(async () => bien(await mide()), 5000), JSON.stringify(await mide()));
      }
      await sigue(c);
    }));
    return errs.filter((x) => !/ERR_|Could not reach|transport/.test(x));
  },
  async planofotos(b) {
    // Un iPhone cierra la página si las fotos del plano se dibujan a miles de píxeles y se encogen después, o si cada una lleva su propia capa
    const errs = [];
    await Promise.all([true, false].map(async (movil) => {
      const c = await VG.nuevo(b, { ancho: movil ? 393 : 1440, alto: 793, movil }),
        p = await L.oficina(c);
      await L.aer(p, 'IBZ');
      if (movil) await p.locator('.past button[aria-label=Plano]').click();
      else await L.va(p, 'mapa');
      await p.locator('.fotos-m img').first().waitFor({ state: 'attached' });
      const mide = () => p.evaluate(() => {
          const f = document.querySelector('.fotos-m'), l = [...f.querySelectorAll('img')], e = (x) => getComputedStyle(x);
          return { n: l.length, listas: l.every((x) => x.naturalWidth && e(x).opacity === '1'), lado: Math.max(...l.map((x) => x.offsetWidth)), capas: [f, ...l].filter((x) => e(x).filter !== 'none' || e(x).willChange !== 'auto' || (e(x).transitionDuration !== '0s' && e(x).transitionProperty !== 'none')).length };
        }), bien = (m) => m.n > 1 && m.listas && m.lado <= 1100 && !m.capas;
      const mira = async (t) => ok(`${movil ? 'móvil' : 'ordenador'}, ${t}: fotos puestas y ligeras`, await hasta(async () => bien(await mide()), 8000), JSON.stringify(await mide()));
      await mira('al abrir');
      for (const [q, veces] of [['Alejar', 5], ['Acercar', 11]]) {
        const x = p.getByRole('button', { name: q, exact: true });
        for (let i = 0; i < veces && (await x.isEnabled()); i++) await x.click();
        await mira(q.toLowerCase());
      }
      errs.push(...c.errs);
      await c.close();
    }));
    return errs.filter((x) => !/ERR_|Could not reach|transport/.test(x));
  },
  async globo(b) {
    const errs = [], sigue = async (c) => { errs.push(...c.errs); await c.close(); };
    // Móvil: todas las zonas en la barra, la cuenta en el globo con las iniciales y los aeropuertos con su nombre, a un toque
    await Promise.all([393, 360].map(async (ancho) => {
      const c = await L.ctx(b, { ancho, alto: 780, movil: true }),
        p = await L.oficina(c);
      for (const [ap, n] of [['IBZ', 7], ['VGO', 6]]) {
        await p.locator(`.cab .aer button[data-ap=${ap}]`).click();
        ok(`${ancho} ${ap}: un toque y se está allí`, await hasta(async () => (await p.locator('.cab .aer [aria-pressed=true]').getAttribute('data-ap')) === ap, 5000));
        await L.quieta(p);
        const x = await p.evaluate(() => { const r = (y) => y.getBoundingClientRect(), B = [...document.querySelectorAll('.past button')], L = B.map((y) => { const g = document.createRange(); g.selectNodeContents([...y.querySelectorAll('span')].find((z) => z.offsetParent)); return r(g); }), C = [...document.querySelector('.cab').children].filter((y) => y.offsetParent).map(r); return { n: B.length, pisa: L.some((y, i) => i && y.left < L[i - 1].right + 1), fuera: L.at(-1).right > r(document.querySelector('.past')).right - 2, cab: C.some((y, i) => (i && y.left < C[i - 1].right) || y.right > innerWidth - 6) }; });
        ok(`${ancho} ${ap}: las ${n} zonas caben en la barra y la cabecera no se pisa`, x.n === n && !x.pisa && !x.fuera && !x.cab, JSON.stringify(x));
      }
      for (const [que, llega] of [['Mis tareas', () => si(p.getByRole('dialog', { name: 'Mis tareas' }))], ['Notificaciones', () => si(p.getByRole('dialog', { name: 'Notificaciones' }))], ['Configuración', () => hasta(async () => tras(p) === 'configuracion')], ['Envíos', () => hasta(async () => tras(p) === 'envios')], ['Cerrar sesión', () => si(p.getByText('¿Cerrar sesión?'))]]) {
        await p.locator('.cab .ava.yo').click();
        await p.locator('.menu.cae').getByRole('menuitem', { name: new RegExp('^' + que) }).click();
        ok(`${ancho}: desde el globo, ${que}`, await llega());
        await p.keyboard.press('Escape');
        await L.quieta(p);
      }
      await sigue(c);
    }));
    return errs.filter((x) => !/ERR_|Could not reach|transport/.test(x));
  },
  async barracambios(b) {
    // Al guardar o descartar, la barra desaparece y el teclado vuelve al último campo tocado
    const R = 'aeropuertos/VGO/reservado/contrato',
      era = (await fs(R)).fields,
      tipos = await L.lista('aeropuertos/VGO/tipos'),
      c = await L.ctx(b, { ancho: 1280, alto: 800 }),
      p = await L.oficina(c);
    p.setDefaultTimeout(30000);
    await L.aer(p, 'VGO');
    const que = () => p.evaluate(() => { const x = document.activeElement; return `${x.tagName} ${x.ariaLabel ?? x.innerText.slice(0, 20)}`; }),
      barra = p.locator('.guarda-c');
    try {
      for (const [k, campo] of [['limites', '.mt-lim input >> nth=5'], ['contrato', '.contr input >> nth=3']])
        for (const boton of ['Descartar', 'Guardar', 'Descartar']) {
          await L.va(p, k);
          const x = p.locator(campo);
          await x.waitFor();
          await x.focus();
          const es = await que();
          await x.press('End');
          await p.keyboard.type('1');
          await barra.waitFor();
          for (let i = 0; i < 90 && !(await p.evaluate((t) => !!document.activeElement.closest('.guarda-c') && document.activeElement.innerText === t, boton)); i++) await p.keyboard.press('Tab');
          await p.keyboard.press('Enter');
          await L.codigo(p);
          await sinEl(barra, 15000);
          const v = [];
          for (const ms of [50, 400, 1600]) { await p.waitForTimeout(ms); v.push(await que()); }
          ok(`${k}, ${boton} con el teclado: el foco vuelve a su campo y ahí se queda`, v.every((y) => y === es), `${es} → ${v.join(' · ')}`);
        }
    } finally {
      await L.ponfs(R, era);
      for (const t of tipos) await L.ponfs(`aeropuertos/VGO/tipos/${val(t, 'id')}`, t.fields);
    }
    // Pedir el código llega como un 403
    return c.errs.filter((x) => !/403/.test(x));
  },
  async vuelvered(b) {
    // Después de un rato sin red, si el primer envío falla al volver, el siguiente sale en segundos y no en minutos
    const c = await L.ctx(b, { ancho: 1280, alto: 800 }),
      p = await L.oficina(c);
    p.setDefaultTimeout(30000);
    await L.aer(p, 'VGO');
    await L.va(p, 'incidencias');
    await p.locator('.act').first().waitFor();
    const era = await T('VGO', 't-techo');
    try {
      await c.setOffline(true);
      await L.de(p, 't-techo').locator('.est').click();
      await p.locator('.menu [role^=menuitem]', { hasText: 'En curso' }).click();
      await p.waitForTimeout(34000);
      let n = 0;
      await p.route('**/api/operacion', (x) => (n++ ? x.continue() : x.abort()));
      const t0 = Date.now();
      await c.setOffline(false);
      const va = await hasta(async () => (await estado('t-techo')) === 'curso', 60000);
      ok('Al volver la red y fallar el primero, lo pendiente sale enseguida', va && n > 1 && Date.now() - t0 < 9000, `${((Date.now() - t0) / 1000).toFixed(1)} s, ${n} intentos`);
      ok('y la app deja de decir que está sin conexión', await sinEl(p.locator('.cab .bdeg.mal'), 5000));
    } finally { await L.ponfs('aeropuertos/VGO/trabajos/t-techo', era.fields); }
    return c.errs.filter((x) => !/ERR_|Could not reach|transport|reading 'waiting'/.test(x));
  },
  async ajenos(b) {
    // «Te asignan» algo que ya se le ha quitado no sale, esté cargado o no y sea del aeropuerto que sea. El globo y la lista, lo mismo
    const s = (x) => ({ stringValue: x }),
      doc = async (ap) => (await L.lista(`aeropuertos/${ap}/trabajos`)).find((x) => val(x, 'abierto') && !val(x, 'baja') && ['actuacion', undefined, ''].includes(val(x, 'labor')) && ['vegetacion', 'incidencias'].includes(val(x, 'modulo'))).fields,
      B = { IBZ: await doc('IBZ'), VGO: await doc('VGO') },
      de = (u) => ({ mapValue: { fields: u ? { [u]: s('Quien sea') } : {} } }),
      L2 = [],
      pon = async (ap, id, uid, suyo) => {
        L2.push([`aeropuertos/${ap}/trabajos/${id}`, `personas/${uid}/avisos/${id}-asignado`]);
        await L.ponfs(`aeropuertos/${ap}/trabajos/${id}`, { ...B[ap], id: s(id), numero: s(`V-97${L2.length}`), titulo: s(`Aviso ${id}`), previsto: s(dia(50)), hasta: s(''), tecnicos: de(suyo && uid) });
        await L.ponfs(`personas/${uid}/avisos/${id}-asignado`, { ap: s(ap), trabajo: s(id), modulo: B[ap].modulo, tipo: s('asignado'), texto: s('Sitio'), titulo: s(`Aviso ${id}`), por: s('Oficina'), en: s(new Date().toISOString()) });
      },
      errs = [];
    try {
      for (const k of ['na-1', 'na-2']) await pon('IBZ', k, 'neus', false);
      await pon('IBZ', 'na-3', 'neus', true);
      for (const ap of ['VGO', 'IBZ']) { await pon(ap, `nb-${ap}-no`, 'jefe', false); await pon(ap, `nb-${ap}-si`, 'jefe', true); }
      const mira = async (p, quien, si2, no) => {
        const globo = p.locator('.cab').getByRole('button', { name: /^Notificaciones,/ }),
          n = async () => Number(/\d+/.exec(await globo.getAttribute('aria-label'))?.[0] ?? 0);
        await L.quieta(p);
        await p.waitForTimeout(2500);
        const g = await n();
        await globo.click();
        const O = p.locator('.cajon .opt.nuevo,.cajon .opt[class*=nuevo]'), T2 = p.locator('.cajon');
        await T2.waitFor();
        for (let i = 0; i < 5 && (await T2.locator('.mas-l').count()); i++) await T2.locator('.mas-l').first().click();
        const t = await T2.innerText();
        ok(`${quien}: salen los suyos`, si2.every((x) => t.includes(`Aviso ${x}`)));
        ok(`${quien}: no salen los que ya no lo son`, no.every((x) => !t.includes(`Aviso ${x}`)), no.filter((x) => t.includes(`Aviso ${x}`)).join());
        ok(`${quien}: el globo dice lo mismo que la lista`, t.includes(`${g} sin ver`), `${g} · ${/\d+ sin ver/.exec(t)?.[0]}`);
        return { g, n, O };
      };
      let c = await L.ctx(b, { ancho: 390, alto: 844 }),
        p = await L.tecnico(c, 'Neus Ferrer');
      p.setDefaultTimeout(30000);
      const { g, n } = await mira(p, 'Técnico, a dos meses', ['na-3'], ['na-1', 'na-2']);
      // Con el aviso a la vista: si se lo quitan ahora, se va; y si se lo dan, sale
      await L.pon('aeropuertos/IBZ/trabajos/na-3', { tecnicos: de('') });
      ok('Se lo quitan: el aviso se va solo', await hasta(async () => (await n()) === g - 1 && !(await p.locator('.cajon').innerText()).includes('Aviso na-3'), 8000), `${g} → ${await n()}`);
      await L.pon('aeropuertos/IBZ/trabajos/na-1', { tecnicos: de('neus') });
      ok('Se lo vuelven a dar: vuelve a salir', await hasta(async () => (await n()) === g && (await p.locator('.cajon').innerText()).includes('Aviso na-1'), 8000));
      errs.push(...c.errs);
      await c.close();
      c = await L.ctx(b, { ancho: 1280, alto: 900 });
      p = await L.oficina(c);
      p.setDefaultTimeout(30000);
      await L.aer(p, 'VGO');
      await mira(p, 'Oficina, con lo del otro aeropuerto', ['nb-VGO-si', 'nb-IBZ-si'], ['nb-VGO-no', 'nb-IBZ-no']);
      errs.push(...c.errs);
      await c.close();
    } finally { for (const x of L2.flat()) await L.quita(x); }
    return errs;
  },
  async permisos(b) {
    // En Ibiza no hay dinero: esos permisos no se ofrecen. A quien ya los tiene no se le pierden al guardar
    const R = 'aeropuertos/IBZ/miembros/neus',
      era = (await fs(R)).fields,
      PM = async () => ((await fs(R)).fields.permisos.arrayValue.values ?? []).map((x) => x.stringValue).sort().join(),
      [c, p] = await of(b, 'IBZ', 'personas');
    try {
      await L.pon(R, { permisos: { arrayValue: { values: ['trabajar', 'importes', 'emitir'].map((x) => ({ stringValue: x })) } } });
      await L.codigo(p);
      const F = ficha(p),
        ofrece = () => F.locator('.apt', { hasText: 'Qué puede hacer' }).getByRole('switch').or(F.locator('.apt', { hasText: 'Qué puede hacer' }).getByRole('checkbox')).evaluateAll((l) => l.map((x) => (x.ariaLabel || x.innerText || x.closest('label')?.innerText || '').split('\n')[0].trim())),
        DIN = /importes|presupuestos|certificaci/i;
      await p.locator('.per[data-k=neus]').click();
      await F.waitFor();
      let l = await ofrece();
      ok('Permisos en Ibiza: solo los que sirven allí', l.length === 3 && !l.some((x) => DIN.test(x)), l.join(' · '));
      await F.getByText('Crear, planificar y asignar').click();
      await F.locator('footer .b1').click();
      await L.codigo(p);
      await sinEl(p.locator('section.ficha'), 15000);
      ok('y al guardar otro no se pierden los que ya tenía', await hasta(async () => (await PM()) === 'emitir,importes,planificar,trabajar', 8000), await PM());
      // Al cambiarle el perfil se ponen los del perfil, como siempre, sin dar dinero a escondidas
      await L.pon(R, { permisos: { arrayValue: { values: [{ stringValue: 'trabajar' }] } } });
      await p.reload();
      await L.codigo(p);
      await p.locator('.per[data-k=neus]').click();
      await F.waitFor();
      await F.getByRole('button', { name: 'Jefe', exact: true }).click();
      await F.locator('footer .b1').click();
      await L.codigo(p);
      await sinEl(p.locator('section.ficha'), 15000);
      ok('Cambiar de perfil no da permisos que no se ven', await hasta(async () => (await PM()) === 'personas,planificar,trabajar', 8000), await PM());
      await L.aer(p, 'VGO');
      await L.va(p, 'personas');
      await L.codigo(p);
      await p.locator('.per[data-k=iago]').click();
      await F.waitFor();
      l = await ofrece();
      ok('Permisos en Vigo: los siete', l.length === 7, l.join(' · '));
    } finally { await L.ponfs(R, era); }
    return c.errs.filter((x) => !/403/.test(x));
  },
  async cabecera(b) {
    // En un iPad apaisado, «Sin conexión» no aprieta el atajo del buscador
    const errs = [];
    for (const ancho of [1024, 1080, 1366]) {
      const [c, p] = await of(b, 'VGO', 'incidencias', { ancho }),
        k = p.locator('.lupa kbd'),
        mide = async () => ({ se: await k.isVisible(), alto: Math.round((await k.boundingBox())?.height ?? 0) });
      const con = await mide();
      await c.setOffline(true);
      await p.locator('.cab .bdeg', { hasText: 'Sin conexión' }).waitFor();
      const sin = await mide(), lupa = await p.locator('.lupa').boundingBox();
      ok(`Cabecera a ${ancho}: el atajo, en un renglón o fuera`, con.se && con.alto === 22 && (sin.se ? sin.alto === 22 : ancho === 1024) && lupa.height === 48, JSON.stringify([con, sin]));
      await c.setOffline(false);
      errs.push(...c.errs);
      await c.close();
    }
    return errs.filter((x) => !/ERR_|Could not reach|transport|reading 'waiting'/.test(x));
  },
  async octava(b) {
    // Enlaces y nombres largos en la ficha, filas de varios días, elegir con filtro, volver del plano y cabecera del técnico
    const URL_L = 'https://drive.ejemplo.test/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456/view?usp=sharing',
      LARGO = 'Fluorescente LED de 120 cm luz fría 18 W',
      errs = [],
      sigue = (c) => { errs.push(...c.errs); return c.close(); };
    {
      const [c, p] = await of(b, 'VGO', 'incidencias/t-techo', { ancho: 390 }), F = ficha(p), cuerpo = () => F.locator('.cuerpo').evaluate((x) => [x.scrollWidth, x.clientWidth]);
      await F.locator('.pes button', { hasText: 'Ejecución' }).click();
      await F.locator('.escribe .ent').fill(`Mira esto ${URL_L}`);
      await F.locator('.escribe button').click();
      await F.locator('.msj', { hasText: 'ejemplo.test' }).waitFor();
      let m = await cuerpo();
      ok('Ficha: un enlace largo en la conversación no la ensancha', m[0] <= m[1] + 1, m.join());
      await F.getByRole('button', { name: 'Añadir material' }).click();
      await F.getByRole('combobox', { name: 'Material' }).or(F.getByLabel('Material', { exact: true })).first().fill(LARGO);
      await F.getByLabel('Cantidad').fill('2');
      await F.getByRole('button', { name: 'Apuntar' }).click();
      const q = F.locator('.dl.mat dd').first();
      await q.waitFor();
      const caja = await q.evaluate((x) => { const g = document.createRange(); g.selectNodeContents(x.firstChild); return [g.getBoundingClientRect().height, x.clientWidth]; });
      m = await cuerpo();
      ok('Ficha: con un material de nombre largo la cantidad va en un renglón', caja[0] < 30 && caja[1] > 60 && m[0] <= m[1] + 1, caja.join());
      await sigue(c);
    }
    {
      const [c, p] = await of(b, 'VGO', 'calendario'), X = p.locator('#sin-hacer .tra', { hasText: 'Temperatura del agua caliente' });
      await p.locator('.herr').getByRole('button', { name: 'Día', exact: true }).click();
      await X.waitFor();
      const t = (await X.innerText()).replace(/\s+/g, ' '), n = Number(/(\d+) sin técnico/.exec(t)?.[1] ?? 0);
      ok('Día: la fila de varios días dice cuántos no tienen a nadie y en cuántos sitios', n > 0 && /\d+ lugares/.test(t), t);
      await X.locator('button').nth(1).click();
      ok('y dentro se ve cuáles', await hasta(async () => (await p.locator('dialog[open],section.ficha').last().innerText()).split('Sin técnico').length - 1 === n));
      await sigue(c);
    }
    {
      const [c, p] = await of(b, 'IBZ', 'planificacion', { mapa: true }), E = p.locator('.elegidos'), G = p.locator('.gente button');
      await p.locator('.herr').getByRole('button', { name: 'Día', exact: true }).click();
      await p.locator('[data-elegir]').first().click();
      const libre = p.locator('.tra', { hasText: 'Sin técnico' }).locator('[role=checkbox]');
      await libre.nth(0).click(); await libre.nth(1).click();
      ok('Elegir: dos', await si(E.getByText('2 elegidos')));
      await G.filter({ hasText: 'Neus' }).click();
      ok('Elegir: lo que esconde el filtro no cuenta ni se puede quitar', (await si(E.getByText('Toca los trabajos'))) && (await E.getByRole('button', { name: 'Quitar' }).isDisabled()));
      await G.filter({ hasText: 'Neus' }).click();
      ok('y al quitar el filtro siguen elegidos', await si(E.getByText('2 elegidos')));
      await p.keyboard.press('Escape');
      const S = p.locator('section[aria-label="Parte de trabajos"]');
      if (/Sin fotos/.test(await S.innerText())) {
        await S.getByRole('button', { name: /Fotos/ }).first().click();
        await p.getByRole('button', { name: 'Hacer la foto' }).click();
        ok('Parte de trabajos: con la foto queda hecho, y se puede deshacer', (await si(S.getByText('1 de 1'), 15000)) && (await si(toast(p, 'hecho').getByRole('button', { name: 'Deshacer' }))));
      }
      const d = p.locator('.tira button').last(), nom = (await d.innerText()).trim().split(/\n/)[0];
      await d.click(); await L.quieta(p);
      await p.getByRole('button', { name: /^Añadir en Desbroces/ }).click();
      await ficha(p).getByRole('button', { name: 'En el plano' }).click();
      await p.locator('.toca').waitFor();
      await p.getByRole('button', { name: 'Terminar' }).click();
      ok('Plano: al terminar se vuelve al día que se planificaba', (await hasta(() => /#\/planificacion/.test(p.url()))) && (await hasta(async () => (await p.locator('.tira [aria-current]').innerText()).startsWith(nom))), p.url());
      await L.va(p, 'mapa');
      await p.locator('.plano .mapa').waitFor();
      for (const w of [744, 768, 1024, 1440]) {
        await p.setViewportSize({ width: w, height: 900 });
        await L.va(p, 'planificacion');
        await p.locator('.herr').getByRole('button', { name: 'Mes', exact: true }).click();
        await p.locator('.mes .ray').first().waitFor(); await L.quieta(p);
        const pisa = await p.locator('.mes button:has(.ray)').evaluateAll((l) => l.filter((x) => { const n = x.querySelector('.sin-m'); if (!n || !n.getClientRects().length) return false; const g = document.createRange(); g.selectNodeContents(n); const a = g.getBoundingClientRect(), y = x.querySelector('.ray').getBoundingClientRect(); return a.right > y.left - 1 && a.top < y.bottom && a.bottom > y.top; }).length);
        ok(`Mes a ${w}: el rayo no tapa la cuenta de sin técnico`, pisa === 0, String(pisa));
      }
      await sigue(c);
    }
    for (const w of [1024, 1280]) {
      const c = await L.ctx(b, { ancho: w, alto: 900, movil: true }), p = await L.tecnico(c, 'Marta Souto'), cab = () => p.locator('.cab > *').evaluateAll((l) => { const c = l[0].parentElement.getBoundingClientRect(); return { fuera: l.some((x) => x.getBoundingClientRect().right > c.right + 1), anchos: l.filter((x) => x.classList.contains('bdeg')).map((x) => Math.round(x.getBoundingClientRect().width)) }; });
      await c.setOffline(true);
      await p.locator('.cab .bdeg.mal').waitFor();
      const m = await cab();
      ok(`Técnico a ${w}, sin red: la cabecera cabe y sus botones son iguales`, !m.fuera && m.anchos.every((x) => x === 48), JSON.stringify(m));
      await c.setOffline(false);
      await sigue(c);
    }
    {
      const c = await L.ctx(b), p = await L.tecnico(c, 'Iago Pena');
      await L.va(p, 'historico');
      for (const t of ['Documentos', 'Histórico']) {
        await p.locator('.pes button', { hasText: t }).click();
        ok(`Técnico: la pestaña ${t} se abre y deja volver`, (await si(p.locator('h1', { hasText: t }))) && (await p.getByRole('button', { name: 'Volver' }).isVisible()));
      }
      await sigue(c);
    }
    return errs.filter((x) => !/ERR_|Could not reach|transport/.test(x));
  },
  async novena(b) {
    // El plano desde el «+», el parte de ayer hecho hoy, quien solo lleva preventivos, «Todo» en el móvil y el foco al medir
    const errs = [], sigue = (c) => { errs.push(...c.errs); return c.close(); }, H = (t) => ({ stringValue: t });
    {
      const [c, p] = await of(b, 'IBZ', 'planificacion', { mapa: true, ancho: 1280 }), actual = () => p.locator('.tira [aria-current]').innerText();
      await p.locator('.herr').getByRole('button', { name: 'Día', exact: true }).click();
      await p.getByRole('button', { name: 'Día anterior' }).click();
      const ayer = await actual();
      await L.va(p, 'desbroce');
      await p.locator('.mas').click();
      await p.locator('.crear .opt', { hasText: 'Desbroce' }).first().click();
      await ficha(p).getByRole('button', { name: 'En el plano' }).click();
      await p.locator('.toca').waitFor();
      ok('Plano desde el «+»: no queda ninguna ventana encima', await sinEl(p.locator('section.ficha'), 5000));
      await p.getByRole('button', { name: 'Terminar' }).click();
      ok('y al terminar se abre el día que se ha planificado, no el último que se miró', (await hasta(() => /#\/planificacion/.test(p.url()))) && (await hasta(async () => (await actual()) !== ayer && (await p.locator('.fecha small').innerText()).includes('Hoy'), 8000)), await actual());
      // El foco, al medir con el teclado, se queda en la zona y a la vista
      await L.va(p, 'revisiones');
      const M = p.locator('article', { has: p.getByRole('button', { name: /^Medir / }) }), k = await M.last().getAttribute('data-k');
      await M.last().getByRole('button', { name: /^Medir / }).focus();
      await p.keyboard.press('Enter');
      await p.locator('#med-cm').fill('41');
      await p.keyboard.press('Enter');
      const ve = () => p.evaluate((k) => { const a = document.activeElement, r = a.getBoundingClientRect(); return a.closest('[data-k]')?.dataset.k === k && r.top >= 0 && r.bottom <= innerHeight; }, k);
      ok('Medir con el teclado: el foco queda en su zona y se ve', await hasta(async () => (await ve()) && (await p.waitForTimeout(1200), await ve()), 12000), k);
      await L.va(p, 'resumen');
      await p.getByRole('button', { name: /^Mis tareas/ }).first().click();
      const F = p.locator('.cajon .opt', { hasText: 'Visita de inspección' }).first();
      ok('Mis tareas: la extraordinaria va la primera de hoy', await hasta(async () => (await p.locator('.cajon .subt:has-text("Para hoy") ~ .filas .opt').first().innerText()).includes('Visita de inspección'), 8000), await F.innerText());
      await sigue(c);
    }
    {
      const [c, p] = await of(b, 'VGO', 'resumen', { ancho: 390 });
      await p.locator('.acceso', { hasText: 'Hoy' }).first().click();
      await p.locator('.fecha .cen b').waitFor(); await L.quieta(p);
      ok('Calendario en el móvil: ver todo no cuenta como filtro', !(await p.getByRole('button', { name: 'Quitar todo' }).count()) && !/\d/.test(await p.getByRole('button', { name: /^Filtros/ }).innerText()));
      await sigue(c);
    }
    {
      const R = 'aeropuertos/VGO/miembros/oficina', era = (await fs(R)).fields.modulos;
      try {
        await L.pon(R, { modulos: { arrayValue: { values: [H('preventivos')] } } });
        const [c, p] = await of(b, 'VGO', 'preventivos', { correo: 'oficina@ejemplo.test' });
        await p.locator('.vis button', { hasText: 'Calendario' }).click();
        await p.locator('.fecha .cen b').waitFor();
        ok('Solo con preventivos: el calendario conserva el buscador y las vistas', (await si(p.locator('.vis button', { hasText: 'Kanban' }))) && (await p.locator('main .busca input').count()) === 1);
        await p.locator('.vis button', { hasText: 'Lista' }).click();
        ok('y se vuelve a la lista', await si(p.getByText('Flujo de actuaciones'), 8000));
        await sigue(c);
      } finally { await L.pon(R, { modulos: era }); }
    }
    {
      const d = dia(-1), id = 'parte-de-ayer', x = (await L.lista('aeropuertos/IBZ/trabajos')).find((x) => val(x, 'tipo') === 'tv-fotos' && val(x, 'abierto') && val(x, 'previsto') > HOY);
      await L.ponfs(`aeropuertos/IBZ/trabajos/${id}`, { ...x.fields, id: H(id), previsto: H(d) });
      {
        // Si otra prueba ya dejó hecho el de hoy, se quita: aquí hace falta uno sin empezar
        for (const y of await L.lista('aeropuertos/IBZ/trabajos')) if (val(y, 'tipo') === 'tv-fotos' && val(y, 'previsto') === HOY) await L.pon(`aeropuertos/IBZ/trabajos/${y.name.split('/').pop()}`, { baja: { mapValue: { fields: { por: H('jefe'), nombre: H('Jefe'), en: H(new Date().toISOString()), motivo: H('Prueba') } } } });
        await L.ponfs('aeropuertos/IBZ/trabajos/parte-de-hoy', { ...x.fields, id: H('parte-de-hoy'), previsto: H(HOY) });
        const [c, p] = await of(b, 'IBZ', 'planificacion', { mapa: true }), S = p.locator('section[aria-label="Parte de trabajos"]');
        await p.locator('.herr').getByRole('button', { name: 'Día', exact: true }).click();
        await S.getByText('0 de 1').waitFor();
        await S.getByRole('button', { name: /^Añadir en Parte/ }).click();
        await p.getByRole('button', { name: 'Hacer la foto' }).click();
        ok('Parte que ya estaba puesto: con su foto también queda hecho', (await si(S.getByText('1 de 1'), 15000)) && (await si(toast(p, 'hecho').getByRole('button', { name: 'Deshacer' }))));
        await sigue(c);
      }
      const c = await L.ctx(b), p = await L.tecnico(c, 'Neus Ferrer');
      await L.va(p, `planificacion/${id}`);
      ok('Parte de un día pasado: la ficha propone su día', await si(ficha(p).getByText(/^Se apunta el /)), await ficha(p).locator('.hecho-el').innerText().catch(() => ''));
      await ficha(p).locator('footer .b1').click();
      await p.getByRole('button', { name: 'Hacer la foto' }).click();
      const F = ficha(p).locator('footer .b1', { hasText: 'Completar' });
      if (await si(F, 8000)) await F.click();
      ok('y queda hecho en su día, no en hoy', await hasta(async () => (await T('IBZ', id)).fields.completado?.mapValue?.fields?.dia?.stringValue === d, 15000), JSON.stringify((await T('IBZ', id)).fields.completado ?? '').slice(0, 120));
      await toast(p, 'hecho').getByRole('button', { name: 'Deshacer' }).click();
      ok('y el técnico lo puede deshacer', await hasta(async () => !!val(await T('IBZ', id), 'abierto'), 15000));
      await sigue(c);
    }
    {
      // «Pasar a hoy» lo atrasado no repite lo de cada día que hoy ya está
      const l = (await L.lista('aeropuertos/IBZ/trabajos')).filter((x) => /papelera/i.test(val(x, 'titulo') ?? '') && val(x, 'serie') && val(x, 'abierto')), x = l[0], pap = async () => (await L.lista('aeropuertos/IBZ/trabajos')).filter((y) => /^pap-/.test(val(y, 'id') ?? '') && val(y, 'previsto') === HOY).length;
      for (const [k, d] of [['pap-hoy', 0], ['pap-1', -1], ['pap-2', -2]]) await L.ponfs(`aeropuertos/IBZ/trabajos/${k}`, { ...x.fields, id: H(k), previsto: H(dia(d)) });
      const [c, p] = await of(b, 'IBZ', 'planificacion');
      await p.locator('.herr').getByRole('button', { name: 'Día', exact: true }).click();
      const F = p.locator('#sin-hacer .tra', { hasText: /papelera/i });
      await F.getByRole('button', { name: /^Más/ }).or(F.locator('button').last()).first().click();
      await p.getByRole('menuitem', { name: 'Pasar a hoy' }).or(p.getByRole('button', { name: 'Pasar a hoy', exact: true })).first().click();
      ok('Pasar a hoy: lo de cada día que hoy ya está no se repite, y se dice', (await si(toast(p, 'no se repite'))) && (await pap()) === 1);
      await sigue(c);
    }
    {
      // En una tableta tumbada, el aviso no tapa la barra del técnico
      const c = await L.ctx(b, { ancho: 1180, alto: 820, movil: true }), p = await L.tecnico(c, 'Iago Pena');
      await L.va(p, 'hoy/t-techo');
      await ficha(p).getByRole('button', { name: 'En curso', exact: true }).or(ficha(p).getByRole('radio', { name: 'En curso' })).first().click();
      await toast(p, /en curso/i).waitFor();
      await p.keyboard.press('Escape');
      await sinEl(p.locator('section.ficha'));
      await L.quieta(p);
      const [a, z] = await Promise.all(['.toast', 'nav.pegada'].map((q) => p.locator(q).last().boundingBox()));
      ok('Técnico a 1180: el aviso queda por encima de la barra', a.y + a.height <= z.y, `${a.y + a.height} y ${z.y}`);
      await sigue(c);
    }
    return errs.filter((x) => !/ERR_|Could not reach|transport/.test(x));
  },
  async detalles(b) {
    // «Atrás» al cambiar de aeropuerto, la pastilla del presupuesto y adónde va el teclado al quitar algo o al volver del plano
    const errs = [], sigue = (c) => { errs.push(...c.errs); return c.close(); }, foco = (p) => p.evaluate(() => { const a = document.activeElement; return a?.getAttribute('aria-label') || a?.dataset.dia || a?.innerText || a?.tagName || ''; });
    {
      const [c, p] = await of(b, 'IBZ', 'resumen', { ancho: 1280 }), aer = (x) => p.locator(`.aer button[data-ap=${x}]:visible`).first().click();
      await L.va(p, 'planificacion');
      await p.locator('.herr').getByRole('button', { name: 'Mes', exact: true }).click();
      const largo = await p.evaluate(() => history.length);
      await p.locator(`[data-dia="${HOY}"]`).click();
      await p.locator('.tira').waitFor();
      await aer('VGO');
      ok('Del Mes a un día y a Vigo: se cambia de aeropuerto', await hasta(() => p.locator('.aer [aria-pressed=true]').first().getAttribute('data-ap').then((t) => /VGO/.test(t)), 8000));
      await p.waitForTimeout(700);
      ok('y no queda un paso suelto que lleve a una pantalla de allí', await p.evaluate(() => !history.state?.vista), String(largo));
      await aer('IBZ');
      await L.va(p, 'planificacion');
      await p.locator('.herr').getByRole('button', { name: 'Mes', exact: true }).click();
      await p.locator(`[data-dia="${HOY}"]`).click();
      await p.locator('.tira').waitFor();
      await p.goBack();
      ok('Sin cambiar de aeropuerto, «atrás» sigue volviendo al Mes', await si(p.locator(`[data-dia="${HOY}"]`), 8000));
      // Al terminar en el plano con el teclado, el foco vuelve al día
      await p.locator('.herr').getByRole('button', { name: 'Día', exact: true }).click();
      await p.getByRole('button', { name: /^Añadir en Desbroc/ }).focus();
      await p.keyboard.press('Enter');
      await ficha(p).getByRole('button', { name: 'En el plano' }).focus();
      await p.keyboard.press('Enter');
      await p.locator('.toca').waitFor();
      await p.getByRole('button', { name: 'Terminar' }).focus();
      await p.keyboard.press('Enter');
      ok('Al volver del plano con el teclado, el foco queda en añadir zonas', await hasta(async () => /^Añadir en Desbroc/.test(await foco(p)), 8000), await foco(p));
      // Quitar un festivo
      await L.va(p, 'festivos');
      const Q = p.locator('.mt-fli button'), F = p.locator('.mt-fes');
      for (const [d, n] of [['2027-08-15', 'Asunción'], ['2027-10-12', 'Fiesta de octubre']]) {
        await F.getByLabel('Día').fill(d);
        await F.getByLabel('Nombre').fill(n);
        await F.getByRole('button', { name: 'Añadir' }).click();
        await p.locator(`[data-fes="${d}"]`).waitFor();
        await hasta(async () => !(await F.getByLabel('Nombre').inputValue()), 10000);
      }
      const N = await Q.count(), k = await Q.nth(N - 1).getAttribute('data-fes');
      await Q.nth(N - 2).focus();
      await p.keyboard.press('Enter');
      await p.getByRole('button', { name: 'Quitar', exact: true }).focus();
      await p.keyboard.press('Enter');
      ok('Festivo quitado con el teclado: el foco va al siguiente', await hasta(() => p.evaluate((x) => document.activeElement?.dataset.fes === x, k), 12000), await foco(p));
      await sigue(c);
    }
    {
      const [c, p] = await of(b, 'VGO', 'presupuestos', { ancho: 1280 });
      await L.va(p, 'fichas');
      await p.locator('.lienzo button', { hasText: 'Ruta de aseos' }).first().click();
      const B = p.locator('.mt-blo .mt-nom');
      if (!(await si(B.first(), 6000))) { ok('Ficha: se abre para editarla', false); await sigue(c); } else {
        const dos = (await B.nth(1).innerText()).split('\n')[0];
        await B.first().click();
        await p.getByRole('button', { name: 'Quitar de la ficha' }).focus();
        await p.keyboard.press('Enter');
        ok('Pregunta quitada: el foco va a la siguiente', await hasta(async () => (await foco(p)).includes(dos), 5000), `${dos} | ${await foco(p)}`);
        await sigue(c);
      }
    }
    return errs.filter((x) => !/ERR_|Could not reach|transport/.test(x));
  },
};
(async () => {
  const b = await L.abre();
  // Las que cambian los mismos trabajos, de una en una
  await L.corre(b, Object.fromEntries(Object.entries(R).map(([k, f]) => [k, () => f(b)])), r, true);
  process.exitCode = r.mal ? 1 : 0;
})();
