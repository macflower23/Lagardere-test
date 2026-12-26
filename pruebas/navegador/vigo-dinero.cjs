// El dinero de Vigo: presupuesto, certificación, precios, albaranes y contrato. Y el técnico y la oficina que no ven importes.
const L = require('./base.cjs'),
  fsn = require('fs'),
  { fs, val, hasta, si, codigo } = L,
  r = L.cuenta(),
  { ok } = r;
const ve = (p, t, ms = 20000) => si(p.getByText(t), ms),
  ficha = (p) => p.locator('section.ficha').last(),
  capa = (p) => p.locator('dialog[open]').last();
const of = async (b, k, { ancho = 1440, correo } = {}) => {
  const c = await L.ctx(b, { ancho, alto: 900, extra: { acceptDownloads: true } }),
    p = await L.oficina(c, correo);
  p.setDefaultTimeout(30000);
  await L.aer(p, 'VGO');
  await L.va(p, k);
  return [c, p];
};
/** Cómo se llama lo que tiene el foco */
const foco = (p) => p.evaluate(() => { const e = document.activeElement; return (e.getAttribute('aria-label') ?? e.innerText ?? '').trim(); });
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]>>endobj\ntrailer<</Root 1 0 R>>',
);
const pdf = (name) => ({ name, mimeType: 'application/pdf', buffer: PDF });
/** Baja un archivo y comprueba que es un PDF de verdad */
const baja = async (p, boton, guarda) => {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 25000 }), boton.click()]),
    f = await d.path();
  if (guarda) fsn.copyFileSync(f, `${__dirname}/capturas/${guarda}`);
  return { bien: fsn.readFileSync(f).subarray(0, 5).toString() === '%PDF-' && fsn.statSync(f).size > 2000, que: `${d.suggestedFilename()} ${fsn.statSync(f).size}` };
};
/** Lo que pone un PDF, seguido */
const texto = async (f) => {
  const { PDFDocument, PDFRawStream } = require('pdf-lib'),
    d = await PDFDocument.load(fsn.readFileSync(f));
  let t = '';
  for (const [, o] of d.context.enumerateIndirectObjects())
    if (o instanceof PDFRawStream)
      try {
        t += [...require('zlib').inflateSync(o.contents).toString('latin1').matchAll(/<([0-9A-F]+)>\s*Tj/g)].map((x) => `${Buffer.from(x[1], 'hex').toString('latin1')} `).join('');
      } catch {
        /* Una imagen */
      }
  return t;
};
const R = {
  async informes(b) {
    // Un informe es del aeropuerto en que se pidió, aunque mientras se prepara se pase al otro
    const [c, p] = await of(b, 'documentos'),
      caja = (t) => p.locator('.an-doc', { hasText: t }).first(),
      franja = p.locator('.sinred:visible'),
      parcial = p.locator('.sinred.parte'),
      toast = (t) => p.locator('.toast', { hasText: t });
    const pideYcambia = async (t, a) => {
      await caja(t).waitFor();
      const [d] = await Promise.all([
        p.waitForEvent('download', { timeout: 60000 }),
        p.evaluate(([t, a]) => {
          [...[...document.querySelectorAll('.an-doc')].find((x) => x.querySelector('h2').textContent === t).querySelectorAll('button')].find((x) => /Descargar/.test(x.textContent)).click();
          if (a) [...document.querySelectorAll('.aer button')].find((x) => x.getClientRects().length && x.textContent.includes(a)).click();
        }, [t, a]),
      ]);
      return [d.suggestedFilename(), await texto(await d.path())];
    };
    for (const [ap, otro, sigla, t, suyo] of [['VGO', 'Ibiza', 'IBZ', 'Incidencias', 'Incidencias completadas en Vigo'], ['VGO', 'Ibiza', 'IBZ', 'Preventivos', 'Aeropuerto de Vigo'], ['IBZ', 'Vigo', 'VGO', 'Vegetación', 'Aeropuerto de Ibiza'], ['IBZ', 'Vigo', 'VGO', 'Limpieza', 'Aeropuerto de Ibiza']]) {
      await L.aer(p, ap);
      await L.va(p, 'documentos');
      const [n, x] = await pideYcambia(t, otro);
      ok(`${t}: con el otro aeropuerto ya a la vista`, await si(p.locator('.aer [aria-pressed=true]:visible', { hasText: sigla }), 5000));
      ok(`${t}: el PDF es del aeropuerto en que se pidió`, x.includes(suyo) && !x.includes(ap === 'VGO' ? 'Ibiza' : 'Vigo'), x.slice(0, 90));
      if (ap === 'IBZ') ok(`${t}: se titula como su apartado de Ibiza`, x.trim().startsWith(t) && !x.includes('Preventivos'), `${n} · ${x.slice(0, 40)}`);
    }
    // Sin conexión, de un mes con datos sueltos no se dan cuentas ni se saca un informe
    for (const ap of ['VGO', 'IBZ']) {
      await L.aer(p, ap);
      await L.va(p, 'inicio');
      await p.locator('.cas,.res').first().waitFor();
    }
    await L.aer(p, 'VGO');
    await L.va(p, 'historico');
    const nota = p.locator('.fecha small:visible').first(),
      informe = p.locator('.lienzo').getByRole('button', { name: 'Informe', exact: true });
    ok('Con red, Histórico cuenta lo cerrado', await hasta(async () => /^\d+ cerrad/.test(await nota.innerText())), await nota.innerText());
    await c.setOffline(true);
    for (const ap of ['VGO', 'IBZ']) {
      await L.aer(p, ap);
      await L.va(p, 'incidencias');
      await franja.first().waitFor();
      const arriba = await franja.first().boundingBox();
      for (const k of ap === 'VGO' ? ['historico', 'preventivos'] : ['historico']) {
        await L.va(p, k);
        if (k === 'preventivos') await p.getByRole('button', { name: 'Mes anterior' }).click().catch(() => {});
        if (!(await si(parcial, 20000))) { ok(`Sin red, ${ap} ${k}: se dice que es parcial`, k === 'preventivos'); continue; }
        await L.quieta(p);
        const y = await parcial.boundingBox();
        ok(`Sin red, ${ap} ${k}: un solo aviso, en el sitio de siempre`, (await franja.count()) === 1 && Math.abs(y.y - arriba.y) < 1 && y.height === arriba.height, `${arriba.y}/${arriba.height} ${y.y}/${y.height}`);
        await L.foto(p, `v-sinred-${k}-${ap}`);
        if (k !== 'historico') continue;
        ok(`Sin red, ${ap}: Histórico no cuenta lo cerrado`, !/\d/.test(await nota.innerText()), await nota.innerText());
        await informe.click();
        ok(`Sin red, ${ap}: el informe dice que necesita conexión`, (await si(toast('El informe necesita conexión'), 5000)) && !(await p.getByRole('menu').count()));
        await p.locator('.fil:visible').click();
        const F = p.locator('[role=dialog]').last();
        ok(`Sin red, ${ap}: Filtros sin cuentas`, (await si(F.getByRole('button', { name: 'Ver', exact: true }), 5000)) && !/\(\d+\)/.test(await F.innerText()) && !/\d+ en estas fechas/.test(await F.innerText()), (await F.innerText()).replace(/\s+/g, ' ').slice(0, 160));
        await F.locator('.cierra').click();
      }
    }
    await c.setOffline(false);
    // Descartar los textos del informe se dice, y el foco queda en un sitio con nombre
    await L.aer(p, 'IBZ');
    await L.va(p, 'partes');
    await p.locator('.an-doc6 .cel', { hasText: 'Del mes' }).click();
    const hueco = p.getByLabel('Consideraciones');
    await hueco.fill('Una frase que no se guarda');
    await p.getByRole('button', { name: 'Descartar' }).press('Enter');
    ok('Partes: se dice que se han descartado los textos', await si(toast('Cambios descartados'), 5000));
    ok('Partes: el foco queda en los textos, con su nombre', (await foco(p)) === 'Textos del informe' && (await hueco.inputValue()) === '', await foco(p));
    return c;
  },
  async permisos(b) {
    // Aprobar y planificar son permisos distintos: con «aprobar» e «importes» basta para aprobar, y no para tocar cifras
    const ruta = 'aeropuertos/VGO/miembros/jefe',
      era = (await fs(ruta)).fields.permisos;
    ok('se queda sin planificar', await L.pon(ruta, { permisos: { arrayValue: { values: ['trabajar', 'importes', 'aprobar'].map((stringValue) => ({ stringValue })) } } }));
    let c;
    try {
      let p;
      [c, p] = await of(b, 'presupuestos/t-persiana');
      const F = ficha(p),
        B = (n) => F.getByRole('button', { name: n, exact: true });
      await L.pes(p, 'Económica');
      ok('sin planificar, aprueba y rechaza', (await si(B('Aprobar'))) && (await si(B('Rechazar'))));
      ok('y no toca cifras, documentos ni mes', !(await F.getByRole('button', { name: /^(Poner|Cambiar|Sin oferta|Con oferta|Añadir documento)/ }).count()));
      await B('Aprobar').click();
      await codigo(p);
      ok('el servidor lo acepta', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-persiana'), 'presupuesto') === 'interno'));
      ok('puede anotar el sí de AENA y no el envío', (await si(F.locator('.pasos li', { hasText: 'Aprobado por AENA' }).getByRole('button', { name: 'Anotar' }))) && !(await F.locator('.pasos li', { hasText: 'Enviado a AENA' }).getByRole('button').count()));
      await B('Retirar: Aprobación interna').click();
      await capa(p).getByLabel('Motivo').fill('Era una prueba');
      await capa(p).getByRole('button', { name: 'Retirar', exact: true }).click();
      ok('y retirarlo', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-persiana'), 'presupuesto') === 'aprobar'), val(await fs('aeropuertos/VGO/trabajos/t-persiana'), 'presupuesto'));
    } finally {
      await L.pon(ruta, { permisos: era });
    }
    return c;
  },
  async mes(b) {
    // El mes puesto a mano se quita volviendo a «El que le toca»
    const [c, p] = await of(b, 'presupuestos/t-b4'),
      F = ficha(p),
      mes = async () => val(await fs('aeropuertos/VGO/importes/t-b4'), 'mes') ?? '',
      pone = async (ops, motivo) => {
        await F.getByRole('button', { name: 'Cambiar el mes', exact: true }).click();
        await capa(p).getByLabel('Mes', { exact: true }).selectOption(ops);
        await capa(p).getByLabel('Motivo', { exact: true }).fill(motivo);
        await capa(p).getByRole('button', { name: 'Guardar' }).click();
      };
    await L.pes(p, 'Económica');
    await pone('no', 'Entra en el fijo');
    ok('no se cobra', await hasta(async () => (await mes()) === 'no'));
    await L.sinEl(p.locator('dialog[open]', { hasText: '¿Cuándo se cobra?' }));
    await pone('', '');
    ok('vuelve al que le toca', await hasta(async () => !(await mes())), await mes());
    return c;
  },
  async presupuesto(b) {
    const [c, p] = await of(b, 'presupuestos/t-techo'),
      F = ficha(p),
      B = (n) => F.getByRole('button', { name: n, exact: true });
    await L.pes(p, 'Económica');
    await B('Sin oferta').focus();
    await p.keyboard.press('Enter');
    ok('sin subcontrata', await ve(F, 'Sin subcontrata'));
    ok('lo anuncia', await si(p.locator('.toast', { hasText: 'Sin subcontrata' })));
    ok('y el foco sigue en su botón', await hasta(async () => (await foco(p)) === 'Con oferta', 5000), await foco(p));
    await B('Poner: Coste y venta').click();
    await capa(p).getByLabel('Coste', { exact: true }).fill('200');
    await capa(p).getByLabel('Venta', { exact: true }).fill('2x');
    await capa(p).getByRole('button', { name: 'Guardar' }).click();
    ok('importe mal escrito avisa', await ve(p, 'Escribe el importe así'));
    await capa(p).getByLabel('Venta', { exact: true }).fill('250,50');
    await L.foto(p, 'e-cifras');
    await capa(p).getByRole('button', { name: 'Guardar' }).click();
    ok('margen', await ve(F, '50,50 €'));
    // Sin oferta solo cabe el presupuesto: se elige el archivo directamente, sin menú
    const [ch] = await Promise.all([p.waitForEvent('filechooser'), F.getByRole('button', { name: 'Añadir documento' }).click()]);
    await ch.setFiles(pdf('Presupuesto techo.pdf'));
    const sube = Date.now();
    ok('queda por aprobar', (await si(B('Aprobar'), 45000)) && (await si(F.getByRole('region', { name: 'Pasos' }).getByText('Por aprobar'))), `${Math.round((Date.now() - sube) / 100) / 10} s`);
    ok('y en la tarjeta', await hasta(async () => /por aprobar/i.test(await p.locator('.fact[data-k="t-techo"]').innerText())));
    await F.getByRole('button', { name: /Presupuesto techo/ }).first().click();
    ok('el PDF se ve', await si(p.locator('.paginas canvas')));
    await L.foto(p, 'e-pdf');
    await p.keyboard.press('Escape');
    await L.sinEl(p.locator('.paginas'));
    await B('Aprobar').focus();
    await p.keyboard.press('Enter');
    await codigo(p);
    ok('aprobado', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-techo'), 'presupuesto') === 'interno'));
    ok('y el foco pasa al paso siguiente, no a cerrar', await hasta(async () => (await foco(p)) === 'Retirar: Aprobación interna', 5000), await foco(p));
    const paso = (t) => F.locator('.pasos li', { hasText: t });
    ok('cada botón dice de qué paso es', new Set(await F.locator('.pasos button').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label') ?? x.textContent))).size === (await F.locator('.pasos button').count()));
    await paso('Enviado a AENA').getByRole('button', { name: 'Anotar' }).click();
    await capa(p).getByRole('button', { name: 'Guardar' }).click();
    ok('enviado', await hasta(async () => /\d\d\/\d\d\/\d{4}/.test(await paso('Enviado a AENA').innerText())));
    await paso('Aprobado por AENA').getByRole('button', { name: 'Anotar' }).click();
    await capa(p).getByRole('button', { name: 'Guardar' }).click();
    ok('aprobado por AENA', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-techo'), 'presupuesto') === 'aena'));
    await L.foto(p, 'e-aena');
    await L.cierra(p);
    // Desde la tarjeta: «Aprobar» lleva a la pestaña Económica
    await p.locator('.fact[data-k="t-persiana"] .b2').click();
    ok('la tarjeta abre Económica', await hasta(async () => (await ficha(p).getByRole('tab', { name: 'Económica' }).getAttribute('aria-selected')) === 'true'));
    await ficha(p).locator('footer').getByRole('button', { name: 'Rechazar' }).click();
    await capa(p).getByLabel('Motivo').fill('Falta desglose');
    await capa(p).getByRole('button', { name: 'Rechazar', exact: true }).click();
    ok('rechazado con motivo', await ve(ficha(p), 'Falta desglose'));
    return c;
  },
  async nuevo(b) {
    // «Crear presupuesto» lo deja abierto, en «Preparar» y en su lista; también si se crea sin conexión y se cierra la app antes de que salga
    const [c, p] = await of(b, 'presupuestos'),
      crea = async (t) => { await L.mas(p, 'Presupuesto'); await ficha(p).getByLabel(/^Qué pasa/).fill(t); await ficha(p).getByRole('button', { name: 'Crear presupuesto' }).click(); },
      carta = (q, t) => q.locator('.fact[data-k]', { hasText: t }),
      suyo = async (t) => { const x = (await L.lista('aeropuertos/VGO/trabajos')).find((y) => val(y, 'titulo') === t); return x && val(x, 'presupuesto'); };
    await crea('Presupuesto con red');
    ok('se abre su ficha en Económica, ya con sus pasos', await si(ficha(p).getByRole('region', { name: 'Pasos' }), 15000), (await ficha(p).innerText()).replace(/\s+/g, ' ').slice(0, 160));
    ok('nadie tiene que abrirlo a mano', !(await ficha(p).getByRole('button', { name: 'Abrir presupuesto' }).count()));
    ok('y se dice', await si(p.locator('.toast', { hasText: 'Presupuesto creado' }), 5000), await p.locator('.toast').innerText({ timeout: 500 }).catch(() => 'nada'));
    await L.foto(p, 'e-nuevo');
    await L.cierra(p);
    ok('sale en la lista, por preparar', (await si(carta(p, 'Presupuesto con red'), 10000)) && /Preparar/i.test(await carta(p, 'Presupuesto con red').innerText()));
    await c.setOffline(true);
    await crea('Presupuesto sin red');
    ok('sin conexión se dice qué va a pasar', await si(p.locator('.toast', { hasText: 'El presupuesto se creará solo al enviarse' }), 8000), await p.locator('.toast').innerText({ timeout: 500 }).catch(() => 'nada'));
    await L.foto(p, 'e-nuevo-sinred');
    await p.close();
    const q = await c.newPage();
    await q.goto(L.URLB + '#/presupuestos');
    await q.waitForSelector('.app', { timeout: 45000 });
    await q.waitForTimeout(1500);
    ok('todavía no ha salido', (await suyo('Presupuesto sin red')) === undefined);
    await c.setOffline(false);
    ok('al volver la conexión se crea y se abre solo', await hasta(async () => (await suyo('Presupuesto sin red')) === 'oferta', 30000), `${await suyo('Presupuesto sin red')}`);
    ok('y sale en la lista', await si(carta(q, 'Presupuesto sin red'), 15000));
    return c;
  },
  async certificacion(b) {
    const [c, p] = await of(b, 'certificacion'),
      B = (n, exact = true) => p.getByRole('button', { name: n, exact }),
      tot = async () => (await p.locator('#tot').getAttribute('aria-label')) ?? '',
      suma = (x) => hasta(async () => (await tot()).startsWith(x)),
      carta = (t) => p.locator('.fact', { hasText: t }),
      campo = (n) => p.getByRole('textbox', { name: n, exact: true }).or(p.getByRole('combobox', { name: n, exact: true }));
    ok('el total del mes', await suma('6.461,30'), await tot());
    await B('Emitir · quedan 2').click({ force: true });
    ok('no deja emitir con dudas', (await p.locator('.cierre').getAttribute('aria-expanded')) === 'true' && !(await p.getByRole('dialog').count()));
    await carta('Electroválvula').getByRole('button', { name: 'Poner precio' }).click();
    await p.keyboard.type('31,2');
    await p.keyboard.press('Enter');
    ok('precio puesto en la línea', (await ve(carta('Electroválvula'), '62,40 €')) && (await suma('6.523,70')), await tot());
    await L.mas(p, 'Penalización');
    await campo('Concepto').fill('Prueba');
    await campo('Importe').fill('mal');
    await B('Guardar').click();
    ok('importe mal escrito avisa', await ve(p, 'Escribe el importe así'));
    await campo('Importe').fill('10');
    await B('Guardar').click();
    ok('penalización resta', await suma('6.513,70'), await tot());
    await B('Quitar: Prueba').click();
    ok('quitarla la devuelve', await suma('6.523,70'));
    await B('Deshacer').click();
    ok('y deshacer la vuelve a poner', await suma('6.513,70'), await tot());
    await L.mas(p, 'Material de preventivos');
    await campo('Material').fill('lati');
    await p.locator('.sugiere li button').first().click();
    await campo('Cantidad').fill('2');
    await L.foto(p, 'e-linea');
    await B('Guardar').click();
    ok('material con precio de lista', (await ve(carta('Latiguillo'), '7,70 €')) && (await suma('6.521,40')), await tot());
    await p.getByRole('button', { name: /^Pasar a \w+: Sustitución de la barandilla/ }).click();
    ok('pasa al mes que viene', await L.sinEl(carta('barandilla')));
    ok('lista para emitir', await si(B('Emitir')));
    ok('total 5.000−130+392,50+7,70+864', await suma('6.134,20'), await tot());
    await L.foto(p, 'e-lista');
    await B('Emitir').click();
    await p.getByRole('dialog').getByRole('button', { name: 'Emitir', exact: true }).click();
    await codigo(p);
    ok('emitida', await si(B('Reabrir'), 20000));
    await L.foto(p, 'e-emitida');
    const d = await baja(p, B('PDF'), 'emitida.pdf');
    ok('PDF', d.bien, d.que);
    ok('y el foco se queda en su botón', await hasta(async () => (await foco(p)) === 'PDF', 5000), await foco(p));
    const tocan = p.getByRole('button', { name: /^(Quitar:|Pasar a|Poner precio)/ });
    ok('no se puede tocar', await L.sinEl(tocan, 5000), (await tocan.allInnerTexts()).join());
    await p.locator('button.mas:visible').click();
    ok('ni se le añade nada', (await si(p.locator('.crear .opt', { hasText: 'Albarán' }))) && !(await p.locator('.crear .opt', { hasText: /Penalización|Regularización|Material de preventivos/ }).count()));
    await p.keyboard.press('Escape');
    await L.sinEl(p.locator('.crear'));
    await B('Reabrir').click();
    await p.getByRole('dialog').getByRole('button', { name: 'Reabrir' }).click();
    ok('pide el motivo', await ve(p, 'Escríbelo para continuar'));
    await p.getByRole('dialog').getByLabel('Motivo').fill('Error en penalización');
    await p.getByRole('dialog').getByRole('button', { name: 'Reabrir' }).click();
    await codigo(p);
    ok('reabierta', await si(B('Emitir'), 20000));
    ok('guarda lo emitido', await hasta(async () => (await L.lista(`aeropuertos/VGO/certificaciones/${new Date().toISOString().slice(0, 7)}/emisiones`)).length >= 1));
    // El mes pasado ya está emitido
    await B('Mes anterior').click();
    ok('el mes emitido se mira, no se cambia', (await ve(p, 'Emitida el')) && !(await p.getByRole('button', { name: /^(Quitar:|Pasar a|Poner precio)/ }).count()));
    // Ir a mirar un precio no cambia el mes
    const nota = () => p.locator('.fac-h .cen').innerText(),
      era = await nota();
    await L.va(p, 'precios');
    await p.locator('.precio').first().waitFor();
    await L.va(p, 'certificacion');
    ok('al volver de Precios sigue el mes elegido', await hasta(async () => (await nota()) === era, 8000), `${era} / ${await nota()}`.replace(/\n/g, ' '));
    // En el móvil, sin mes anterior con el que comparar, no queda un hueco al lado del último sumando
    await p.setViewportSize({ width: 360, height: 740 });
    for (let i = 0; i < 9 && (await p.locator('.total .cel').count()) !== 3; i++) {
      await B('Mes anterior').click();
      await p.waitForTimeout(400);
    }
    const an = await p.locator('.total .cel').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().width));
    ok('tres sumandos llenan sus dos renglones', an.length === 3 && Math.abs(an[2] - an[0] - an[1]) < 8, an.map(Math.round).join());
    const alto = await p.locator('.fac-h button.b1,.fac-h button.b2').evaluateAll((l) => l.map((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].filter((x) => x.width > 1 && x.height < 40).map((x) => Math.round((x.top + x.bottom) / 8))).size; }));
    ok('«Borrador» y «Emitir», en un renglón', alto.length === 2 && alto.every((n) => n <= 1), alto.join());
    return c;
  },
  async precios(b) {
    const [c, p] = await of(b, 'precios'),
      B = (n) => p.getByRole('button', { name: n, exact: true }),
      campo = (n) => p.getByRole('textbox', { name: n, exact: true }).or(p.getByRole('combobox', { name: n, exact: true })),
      fila = (t) => p.locator('.precio', { hasText: t });
    await L.mas(p, 'Nuevo material');
    await campo('Material').fill('Aaa junta de prueba');
    await B('Guardar').click();
    ok('material nuevo, sin precio', await si(p.getByRole('region', { name: 'Sin precio', exact: true }).locator('.precio', { hasText: 'Aaa junta' })));
    const x = fila('Aaa junta').locator('input');
    await x.fill('abc');
    await p.keyboard.press('Enter');
    ok('precio mal escrito avisa', await si(fila('Aaa junta').locator('.mal')));
    const falla = fila('Aaa junta').locator('.falla');
    ok('y dice cómo se escribe, atado a su campo', /12,50/.test(await falla.innerText()) && (await x.getAttribute('aria-invalid')) === 'true' && (await x.getAttribute('aria-describedby')) === (await falla.getAttribute('id')));
    await p.waitForTimeout(6000);
    ok('y ahí sigue hasta corregirlo', await falla.isVisible());
    await L.foto(p, 'e-precio-mal');
    await x.fill('1,25');
    ok('al corregirlo se quita', await L.sinEl(falla));
    await p.keyboard.press('Enter');
    ok('precio puesto, con su fecha', await hasta(async () => /Desde \d\d\/\d\d\/\d{4}/.test(await fila('Aaa junta').innerText())));
    await p.getByLabel('Buscar material').fill('aaa jun');
    ok('busca', await hasta(async () => (await p.locator('.precio').count()) === 1));
    // Con un nombre en dos renglones, las demás filas crecen con él
    await p.getByLabel('Buscar material').fill('');
    for (const width of [1440, 390, 360]) {
      await p.setViewportSize({ width, height: 900 });
      const h = async () => [...new Set(await p.locator('.precio').evaluateAll((l) => l.map((x) => Math.round(x.getBoundingClientRect().height))))];
      ok(`a ${width}, todas las filas de la misma altura`, await hasta(async () => (await h()).length === 1, 4000), (await h()).join());
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    // Contrato: se guarda todo de una vez y se puede descartar
    await L.va(p, 'contrato');
    const E = p.getByLabel('Expediente'),
      era = await E.inputValue(),
      barra = p.locator('.guarda-c');
    ok('sin cambios no hay barra', !(await barra.count()));
    await E.fill('EXP 1');
    await barra.getByRole('button', { name: 'Descartar' }).click();
    ok('descarta', (await E.inputValue()) === era && (await L.sinEl(barra)));
    await E.fill('EXP 999/26');
    await barra.getByRole('button', { name: 'Guardar' }).click();
    await codigo(p);
    ok('contrato guardado', await hasta(async () => val(await fs('aeropuertos/VGO/reservado/contrato'), 'expediente') === 'EXP 999/26'));
    return c;
  },
  async albaran(b) {
    const [c, p] = await of(b, 'albaranes'),
      B = (n) => p.getByRole('button', { name: n, exact: true }),
      campo = (n) => p.getByRole('textbox', { name: n, exact: true }).or(p.getByRole('combobox', { name: n, exact: true })),
      carta = p.locator('.fact', { hasText: 'Tornillería' }),
      F = ficha(p);
    await L.mas(p, 'Albarán');
    ok('se puede dejar sin guardar', await si(F.locator('footer').getByRole('button', { name: 'Cancelar' })));
    await campo('Título').fill('Tornillería');
    await campo('Proveedor').fill('Ferretería de prueba');
    await campo('Importe sin IVA').fill('19,9');
    await campo('Añadir incidencia').fill('grifo');
    await L.foto(p, 'e-alb');
    await p.locator('.sugiere li button').first().click();
    ok('incidencia puesta', (await F.locator('.con-x').count()) === 1);
    await B('Guardar').click();
    ok('albarán creado', await si(carta));
    ok('importe', await ve(carta, '19,90 €'));
    // El mismo código que lleva el PDF; al buscar valen el entero y el corto
    const cod = (await carta.locator('.num').innerText()).trim();
    ok('se llama como en el PDF', /^ALB-\d{4}$/.test(cod) && (await L.lista('aeropuertos/VGO/albaranes')).some((x) => val(x, 'codigo') === cod), cod);
    for (const q of [cod, cod.replace('ALB-', 'A-')]) {
      await p.getByLabel('Buscar albarán').fill(q);
      ok(`se encuentra por ${q}`, await hasta(async () => (await p.locator('.fact').count()) === 1 && (await carta.count()) === 1, 5000));
    }
    await p.getByLabel('Buscar albarán').fill('');
    await L.sinEl(p.locator('section.ficha'));
    await carta.locator('.num').click();
    await F.locator('input[type=file]').setInputFiles([pdf('Uno.pdf'), { name: 'Datos.csv', mimeType: 'text/csv', buffer: Buffer.from('Ref;Unid\nA;2\n') }]);
    ok('dos archivos', await hasta(async () => (await F.getByRole('button', { name: /^(?!Quitar).*(Uno\.pdf|Datos\.csv)/ }).count()) === 2));
    await F.getByRole('button', { name: /^(?!Quitar).*Datos\.csv/ }).click();
    ok('la hoja se ve', await si(p.locator('.hoja-d td')));
    await L.foto(p, 'e-hoja');
    await p.keyboard.press('Escape');
    await L.sinEl(p.locator('.hoja-d'));
    await L.foto(p, 'e-alb2');
    await F.getByRole('button', { name: 'Dar de baja' }).click();
    await capa(p).getByRole('button', { name: 'Dar de baja' }).click();
    ok('baja', await L.sinEl(carta));
    await B('Deshacer').click();
    ok('recupera', await si(carta));
    await p.getByRole('button', { name: /^Informe de albaranes/ }).click();
    const d = await baja(p, B('Descargar'), 'albaranes.pdf');
    ok('informe', d.bien, d.que);
    await L.va(p, 'historico');
    await p.locator('.fa[data-k]').first().waitFor();
    await B('Informe').click();
    const e = await baja(p, p.locator('.menu [role^=menuitem]', { hasText: 'Incidencias' }), 'evidencias.pdf');
    ok('evidencias', e.bien, e.que);
    await p.getByLabel('Buscar trabajo').fill('4501322');
    ok('busca por aviso', await hasta(async () => (await p.locator('.fa[data-k]').count()) === 1));
    return c;
  },
  async sinimportes(b) {
    // Quien no tiene el permiso no ve ni una cifra, ni la pide, ni le deja la dirección escrita a mano
    const pide = [],
      [c, p] = await of(b, 'inicio', { correo: 'oficina@ejemplo.test' });
    p.on('request', (x) => /importes|reservado|certificaciones/.test(x.url() + (x.postData() ?? '')) && pide.push(x.url().slice(0, 120)));
    ok('el menú no lleva a lo que no puede ver', !(await p.locator('aside.barra').getByRole('button', { name: /Certificación|Lista de precios|Precios/ }).count()));
    for (const k of ['inicio', 'incidencias', 'presupuestos', 'albaranes', 'estadisticas', 'historico', 'documentos', 'certificacion', 'precios', 'contrato']) {
      await L.va(p, k);
      const t = await p.locator('body').innerText();
      ok(`${k}: sin cifras`, !/€|\d,\d\d\b/.test(t) && !(await p.locator('#tot,.guarda-c').count()), (/.*€.*/.exec(t) ?? [''])[0].slice(0, 80));
    }
    await L.va(p, 'incidencias/t-persiana');
    await ficha(p).waitFor();
    ok('la ficha no tiene Económica', (await ficha(p).getByRole('tab').count()) === 2 && !(await ficha(p).getByRole('tab', { name: 'Económica' }).count()));
    ok('ni una cifra en la ficha', !/€|Coste|Venta/.test(await ficha(p).innerText()));
    await L.cierra(p);
    await L.va(p, 'albaranes');
    await L.mas(p, 'Albarán').catch(() => {});
    ok('el albarán nuevo no pide importe', (await si(p.getByRole('textbox', { name: 'Título', exact: true }))) && !(await p.getByRole('textbox', { name: 'Importe sin IVA', exact: true }).count()));
    ok('ni se le piden al servidor', !pide.length, [...new Set(pide)].slice(0, 3).join(' '));
    return c;
  },
  async tecnico(b) {
    const c = await L.ctx(b),
      p = await L.tecnico(c, 'Marta Souto', 'VGO'),
      F = ficha(p);
    p.setDefaultTimeout(30000);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await p.waitForTimeout(900);
    await L.de(p, 't-puerta').locator('.num').click();
    await F.waitFor();
    for (const t of ['Datos', 'Ejecución']) {
      await L.pes(p, t);
      const x = await F.innerText();
      ok(`el técnico no ve dinero en ${t}`, !/€|Coste|Venta|resupuesto/.test(x), (x.match(/.*(€|Coste|Venta|resupuesto).*/) ?? [''])[0]);
    }
    ok('ni la pestaña', !(await F.getByRole('tab', { name: 'Económica' }).count()));
    await c.setOffline(true);
    await p.waitForFunction(() => !navigator.onLine);
    await F.getByRole('button', { name: 'Añadir material' }).click();
    await F.getByRole('combobox', { name: 'Material', exact: true }).fill('memb');
    await F.locator('.sugiere li button').first().click();
    await F.getByRole('textbox', { name: 'Cantidad', exact: true }).fill('1,5');
    await F.getByRole('button', { name: 'Apuntar' }).scrollIntoViewIfNeeded();
    await L.foto(p, 'e-tmat');
    await F.getByRole('button', { name: 'Apuntar' }).click();
    ok('material sin cobertura', await ve(F.locator('.apt', { hasText: 'Material usado' }), 'Membrana de fluxor'));
    await F.getByLabel('Empieza').fill('09:10');
    await F.getByLabel('Termina').fill('10:40');
    await F.getByLabel('Nota', { exact: true }).fill('Bisagra cambiada');
    await F.getByLabel('Termina').focus();
    ok('suma horas', await ve(F, '1 h 30 min'));
    await L.foto(p, 'e-thoras');
    const q = F.getByRole('combobox', { name: 'Mensaje', exact: true });
    await q.click();
    await q.pressSequentially('Mira esto @iag');
    await F.locator('.elige button', { hasText: 'Iago' }).first().waitFor();
    await L.foto(p, 'e-tmenc');
    await F.locator('.elige button', { hasText: 'Iago' }).first().click();
    await F.getByRole('button', { name: 'Enviar', exact: true }).click();
    ok('el mensaje sale ya', await ve(F, /Mira esto @Iago/));
    await c.setOffline(false);
    ok(
      'todo llega',
      await hasta(async () => {
        const d = JSON.stringify(await fs('aeropuertos/VGO/trabajos/t-puerta'));
        return /Membrana/.test(d) && /09:10/.test(d) && /Bisagra/.test(d) && /Mira esto/.test(d);
      }, 25000),
    );
    const c2 = await L.ctx(b),
      i = await L.tecnico(c2, 'Iago Pena'),
      campana = i.locator('.cab').getByRole('button', { name: /^Notificaciones/ });
    ok('aviso al nombrado', await hasta(async () => /[1-9]\d* sin ver/.test(await campana.getAttribute('aria-label'))));
    await campana.click();
    const suya = i.locator('.cajon .opt', { hasText: 'te nombra' });
    ok('dice quién le nombra', await si(suya));
    await L.foto(i, 'e-avisos');
    await suya.first().click();
    ok('abre su ficha', await hasta(async () => /Puerta que no/.test(await ficha(i).innerText().catch(() => ''))));
    ok('abrir lo limpia', await hasta(async () => !(await L.lista('personas/iago/avisos')).some((d) => val(d, 'trabajo') === 't-puerta')));
    c.errs.push(...c2.errs.filter((x) => !/localStorage/.test(x)));
    return c;
  },
};
(async () => {
  const b = await L.abre();
  // De uno en uno: el código de 6 cifras no vale dos veces.
  await L.corre(
    b,
    Object.fromEntries(
      Object.entries(R).map(([k, f]) => [
        k,
        async () => {
          const c = await f(b),
            e = c.errs.filter((x) => !/ERR_INTERNET|localStorage|Could not reach|webchannel|40[0139]/i.test(x));
          if (e.length) {
            r.mal++;
            console.log('CONSOLA', k, e.slice(0, 4));
          }
          await c.close();
        },
      ]),
    ),
    r,
    true,
  );
  process.exitCode = r.mal ? 1 : 0;
})();
