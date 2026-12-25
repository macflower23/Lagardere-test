const L = require('./base.cjs'),
  V = __dirname + '/capturas/',
  fs = require('fs');
const sal = (...a) => console.log('[' + process.argv[2] + ']', ...a),
  ok = (c, t) => {
    sal(c ? '  bien' : '  MAL ', t);
    if (!c) process.exitCode = 1;
  };
const dia = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
// Distinto cada vez y sin acabar en cero: 6,60 se enseña como 6,6.
const LM = '6,' + (1 + Math.floor(new Date().getSeconds() / 10)) + (1 + (new Date().getSeconds() % 9));
const R = {
  async tipo(b) {
    const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
      p = await L.oficina(c);
    p.setDefaultTimeout(8000);
    await p.locator('.seg button', { hasText: 'VGO' }).first().click();
    await p.goto(L.URLB + '#/mantenimientos');
    await p.getByRole('button', { name: 'Nueva ficha' }).click();
    const h = p.locator('.ficha');
    await h.getByLabel('Nombre', { exact: true }).fill('Prueba de extintores');
    await h.getByLabel('Qué hacer').fill('Mirar la presión y el precinto.');
    const mas = async (k, t) => {
      await h.getByLabel('Añadir').selectOption({ label: k });
      await h.getByRole('button', { name: 'Añadir', exact: true }).click();
      await h.locator('.edita-b').getByRole('textbox').first().fill(t);
    };
    await mas('Sí o No', '¿Precinto en su sitio?');
    await h.locator('.edita-b .seg button', { hasText: 'No' }).click();
    await mas('Número', 'Presión');
    await h.getByLabel('Unidad').fill('bar');
    await h.getByLabel('Mínimo').fill('12,5');
    await h.getByLabel('Máximo').fill('17');
    await mas('Elegir una opción', 'Estado');
    await h.locator('.edita-b textarea').fill('Bueno\nRegular\nMalo');
    await h.getByRole('button', { name: 'Subir Estado' }).click();
    sal('orden', (await h.locator('.nom-b strong').allTextContents()).join());
    ok((await h.locator('.nom-b strong').allTextContents()).join() === '¿Precinto en su sitio?,Estado,Presión', 'se reordena con las flechas');
    await h.locator('.nom-b[aria-expanded=true]').click();
    {
      const m = h.locator('.bloques');
      await m.scrollIntoViewIfNeeded();
      await p.waitForTimeout(200);
      const x = await h.locator('.agarra').nth(2).boundingBox(),
        y = await h.locator('.bloques>li').nth(0).boundingBox();
      await p.mouse.move(x.x + 16, x.y + 30);
      await p.mouse.down();
      await p.mouse.move(x.x + 16, x.y + 15, { steps: 5 });
      await p.mouse.move(y.x + 150, y.y + 30, { steps: 10 });
      await p.mouse.up();
    }
    await p.waitForTimeout(300);
    sal((await h.locator('.nom-b strong').allTextContents()).join());
    ok((await h.locator('.nom-b strong').allTextContents())[0] === 'Presión', 'se reordena arrastrando');
    await h.getByRole('button', { name: 'Guardar ficha' }).click();
    await p.locator('.toast', { hasText: 'Ficha guardada' }).waitFor();
    await p.locator('.fila-p', { hasText: 'Prueba de extintores' }).waitFor();
    ok(true, 'tipo creado');
    await p.goto(L.URLB + '#/planificacion');
    await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Nuevo trabajo' }).click();
    await h.getByLabel('Tipo', { exact: true }).selectOption({ label: 'Prueba de extintores' });
    await h.getByLabel('Previsto').fill('2027-01-19');
    await h.getByLabel('Se repite').selectOption({ label: 'Cada mes' });
    ok((await h.getByRole('button', { name: 'El tercer martes' }).count()) === 1, 'ofrece «El tercer martes»');
    await h.getByRole('button', { name: 'El tercer martes' }).click();
    const f = await h.locator('.fechas').innerText();
    sal(f.replace(/\n/g, ' | '));
    ok(f.includes('16 de febrero') && f.includes('16 de marzo'), 'próximas fechas correctas');
    await h.getByRole('button', { name: 'Iago Pena' }).click();
    await p.screenshot({ path: V + 'r4-serie.png' });
    await h.getByRole('button', { name: 'Crear la serie' }).click();
    await p.locator('.toast', { hasText: 'Serie creada: 12 trabajos' }).waitFor();
    ok(true, '12 trabajos creados');
    await p.goto(L.URLB + '#/mantenimientos');
    await p.getByRole('button', { name: 'Series', exact: true }).click();
    const fila = p.locator('.tipo-l', { hasText: 'Prueba de extintores' });
    await fila.click();
    await h.getByRole('button', { name: 'El día 19' }).click();
    await h.getByRole('button', { name: 'Guardar la serie' }).click();
    await p.locator('.toast', { hasText: /añadidos|cambiados/ }).waitFor();
    sal(await p.locator('.toast').innerText());
    await p.waitForTimeout(500);
    await fila.click();
    await h.getByText('pasa a').waitFor();
    await h.getByRole('button', { name: 'Quitar la serie' }).click();
    const q = p.locator('dialog');
    sal(await q.locator('p').first().innerText());
    await q.getByLabel('Motivo').fill('Prueba terminada');
    await q.getByRole('button', { name: 'Quitar', exact: true }).click();
    await p.locator('.toast', { hasText: 'Serie quitada' }).waitFor();
    sal(await p.locator('.toast').innerText());
    await p.waitForTimeout(500);
    ok((await fila.count()) === 0, 'la serie desaparece');
    await p.getByRole('button', { name: 'Fichas', exact: true }).click();
    await fila.click();
    await h.getByRole('button', { name: 'Retirar la ficha' }).click();
    await q.getByRole('button', { name: 'Retirar' }).click();
    await p.locator('.toast', { hasText: 'retirada' }).waitFor();
    ok(true, 'tipo retirado');
    sal(c.errs);
  },
  async mueve(b) {
    const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
      p = await L.oficina(c);
    p.setDefaultTimeout(8000);
    await p.locator('.seg button', { hasText: 'VGO' }).first().click();
    await p.goto(L.URLB + '#/planificacion');
    await p.getByRole('button', { name: 'Semana', exact: true }).click();
    await p.waitForSelector('.carta');
    for (let i = 0; i < 4; i++) {
      await p.getByRole('button', { name: 'Semana siguiente' }).click();
      await p.waitForTimeout(500);
    }
    const D = (n) => p.locator('.semana .dia').nth(n),
      x = D(1).locator('.carta', { hasText: 'Limpieza de pozos' });
    await x.waitFor();
    const k = await x.getAttribute('data-k');
    await x.dragTo(D(4));
    await p.locator('.toast', { hasText: 'viernes' }).waitFor();
    await D(4).locator(`[data-k="${k}"]`).waitFor();
    ok(true, 'movido a cuatro semanas vista');
    await p.waitForTimeout(1800);
    ok((await D(4).locator(`[data-k="${k}"]`).count()) === 1, 'sigue ahí tras guardarse');
    await p.locator('.toast button').click();
    await D(1).locator(`[data-k="${k}"]`).waitFor();
    ok(true, 'deshacer lo devuelve');
    await p.getByRole('button', { name: 'Nuevo trabajo' }).click();
    const h = p.locator('.ficha');
    await h.getByLabel('Tipo', { exact: true }).selectOption({ label: 'Limpieza de pozos' });
    const dd = k.split('_')[1];
    await h.getByLabel('Previsto').fill(dd);
    await h.getByRole('button', { name: 'Crear trabajo' }).click();
    const q = p.locator('dialog');
    await q.waitFor();
    sal(await q.locator('p').first().innerText());
    await q.getByRole('button', { name: 'Crear otro' }).click();
    await D(1).locator('.carta', { hasText: 'Limpieza de pozos' }).nth(1).waitFor();
    ok(true, 'duplicado solo si se confirma');
    await D(1).locator(`[data-k="${k}"]`).click();
    await p.waitForSelector('.ficha .puntos-l');
    ok(true, 'se abre la ficha de un trabajo lejano');
    await p.getByRole('button', { name: 'Cambiar toda la serie' }).click();
    await p.waitForTimeout(500);
    await p.screenshot({ path: V + 'r4-lejos.png' });
    sal(c.errs);
  },
  async aseos(b) {
    const c = await L.ctx(b),
      p = await L.tecnico(c, 'Iago');
    p.setDefaultTimeout(8000);
    let toques = 0;
    const t = async (l) => {
      await l.click();
      toques++;
    };
    await t(p.locator('.pila .tar', { hasText: 'Ruta de aseos' }).filter({ hasText: '11:30' }).locator('.abre'));
    const f = p.locator('.ficha');
    for (const n of ['Pilas', 'Secamanos']) await t(f.getByRole('button', { name: `${n}: Bien` }));
    await t(f.getByRole('button', { name: 'Cisternas: no aplica' }));
    await f.getByRole('button', { name: 'Añadir material' }).click();
    await f.getByLabel('Ubicación').click();
    await p.waitForTimeout(150);
    await f.locator('.sugiere li button').first().click();
    await f.getByLabel('Material', { exact: true }).click();
    await p.waitForTimeout(150);
    await f.locator('.sugiere li button').first().click();
    await f.getByLabel('Unidades').fill('4');
    await f.getByRole('button', { name: 'Apuntar' }).click();
    await f.locator('.gastos li').waitFor();
    sal(await f.locator('.gastos li').innerText());
    await p.screenshot({ path: V + 'r4-aseos.png' });
    await t(f.locator('footer button'));
    await p.locator('.disp:not(:disabled)').waitFor();
    await t(p.locator('.disp'));
    await p.waitForTimeout(500);
    if (await p.locator('.cam').count()) await p.locator('.cam .mandos button').last().click();
    await f.locator('footer button', { hasText: 'Completar' }).waitFor();
    await t(f.locator('footer button'));
    await p.waitForTimeout(2500);
    const x = p.locator('.pila .tar', { hasText: 'Ruta de aseos' }).filter({ hasText: 'Completado' });
    ok((await x.count()) >= 1 || (await p.locator('.toast').count()) > 0, 'completado, ' + toques + ' toques');
    sal(c.errs.filter((e) => !e.includes('localStorage')));
  },
  async medida(b) {
    const c = await L.ctx(b),
      p = await L.tecnico(c, 'Iago');
    p.setDefaultTimeout(8000);
    await p.locator('.pila .tar', { hasText: 'Temperatura' }).filter({ hasText: '09:00' }).locator('.abre').click();
    const f = p.locator('.ficha');
    await c.setOffline(true);
    const i = f.getByLabel('Temperatura', { exact: true });
    await i.fill('41,5');
    await f.getByText('Bajo el mínimo').waitFor();
    ok(true, 'avisa bajo el mínimo');
    await f.getByLabel('Motivo').fill('Caldera parada');
    await f.getByLabel('Motivo').blur();
    await f.getByRole('button', { name: /normalidad\?: No/ }).click();
    await p.waitForTimeout(400);
    ok(/foto/i.test(await f.locator('footer button').innerText()), 'después pide la foto');
    await p.screenshot({ path: V + 'r4-medida.png' });
    await c.setOffline(false);
    await p.waitForTimeout(3000);
    await p.reload();
    await p.waitForSelector('.ficha');
    await p.waitForTimeout(800);
    ok((await i.inputValue()) === '41,5' && (await f.getByLabel('Motivo').inputValue()) === 'Caldera parada', 'lo anotado sin cobertura ha llegado');
    sal(c.errs.filter((e) => !/localStorage|ERR_INTERNET|Failed to load/.test(e)));
  },
  async plano(b) {
    const c = await L.ctx(b),
      p = await L.tecnico(c, 'Iago');
    p.setDefaultTimeout(8000);
    await p.waitForTimeout(2500);
    await c.setOffline(true);
    await p.locator('.pila .tar', { hasText: 'Altura de la hierba' }).last().locator('.abre').click();
    const f = p.locator('.ficha');
    await f.locator('.foto.plano img').waitFor();
    ok(true, 'plano visible sin cobertura y sin haberlo abierto antes');
    await f.locator('.foto.plano').click();
    const im = p.locator('.plano-v img');
    await im.waitFor();
    ok(await im.evaluate((e) => e.complete && e.naturalWidth > 1000), 'imagen entera cargada');
    await p.getByRole('button', { name: 'Acercar' }).click();
    await p.getByRole('button', { name: 'Acercar' }).click();
    const t1 = await im.evaluate((e) => e.style.transform);
    const r = await p.locator('.plano-v').boundingBox();
    await p.mouse.move(r.x + 200, r.y + 300);
    await p.mouse.down();
    await p.mouse.move(r.x + 120, r.y + 260, { steps: 4 });
    await p.mouse.up();
    const t2 = await im.evaluate((e) => e.style.transform);
    sal(t1, t2);
    ok(t1 !== t2 && t1.includes('2.56'), 'acerca y arrastra');
    await p.screenshot({ path: V + 'r4-plano.png' });
    await p.getByRole('button', { name: 'Entero' }).click();
    ok((await im.evaluate((e) => e.style.transform)).includes('scale(1)'), 'vuelve entero');
    await p.keyboard.press('Escape');
    ok((await p.locator('.plano-v').count()) === 0 && (await f.count()) === 1, 'Escape cierra solo el plano');
    await f.getByRole('button', { name: 'Ver las 4 zonas' }).click();
    ok((await f.locator('.zonas>div').count()) === 4, 'tabla de zonas');
    sal(c.errs.filter((e) => !/localStorage|ERR_INTERNET|Failed to load/.test(e)));
  },
  async pdf(b) {
    const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
      p = await L.oficina(c);
    p.setDefaultTimeout(15000);
    await p.locator('.seg button', { hasText: 'VGO' }).first().click();
    await p.goto(L.URLB + '#/historico');
    await p.getByRole('button', { name: 'Preventivos' }).click();
    await p.waitForSelector('.suelta .it');
    const baja = async (n, h) => {
      const [d] = await Promise.all([p.waitForEvent('download'), h()]);
      await d.saveAs(V + n + '.pdf');
      const x = fs.readFileSync(V + n + '.pdf');
      ok(x.subarray(0, 5).toString() === '%PDF-' && x.length > 5000, `${n}: ${d.suggestedFilename()}, ${x.length} bytes`);
    };
    await baja('r4-todos', () => p.getByRole('button', { name: 'Informe' }).click());
    await p.waitForTimeout(500);
    await p.getByLabel('Tipo').selectOption('Ruta de aseos');
    await p.waitForTimeout(300);
    await baja('r4-aseos', () => p.getByRole('button', { name: 'Informe' }).click());
    await p.locator('.suelta .it', { hasText: 'Completado' }).first().click();
    await p.waitForSelector('.ficha');
    await baja('r4-uno', () => p.getByRole('button', { name: 'Descargar en PDF' }).click());
    sal(c.errs);
  },
  async semana(b) {
    const c = await L.ctx(b),
      p = await L.tecnico(c, 'Iago');
    p.setDefaultTimeout(8000);
    await p.goto(L.URLB + '#/semana');
    await p.waitForSelector('.dias');
    const tot = async () => (await p.locator('.dias i').allTextContents()).map((x) => Number(x.split('/').pop())).reduce((a, x) => a + x, 0);
    sal('esta', await tot());
    for (const n of ['Semana anterior', 'Semana anterior', 'Semana anterior']) {
      await p.getByRole('button', { name: n }).click();
      await p.waitForTimeout(700);
    }
    const a = await tot();
    sal('hace tres', a);
    ok(a > 5, 'semanas anteriores');
    await p.screenshot({ path: V + 'r4-semana.png' });
    await p.locator('.meses .cen').click();
    for (let i = 0; i < 4; i++) {
      await p.getByRole('button', { name: 'Semana siguiente' }).click();
      await p.waitForTimeout(600);
    }
    const d = await tot();
    ok(d > 5, 'dentro de cuatro: ' + d);
    sal(c.errs.filter((e) => !e.includes('localStorage')));
  },
  async limites(b) {
    const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
      p = await L.oficina(c, 'oficina@ejemplo.test');
    p.setDefaultTimeout(8000);
    if (await p.locator('.seg button', { hasText: 'VGO' }).count()) await p.locator('.seg button', { hasText: 'VGO' }).first().click();
    await p.goto(L.URLB + '#/mantenimientos');
    await p.getByRole('button', { name: 'Límites' }).click();
    await p.getByLabel('Máximo de Manómetro 1').fill(LM);
    await p.getByLabel('Mínimo de Manómetro 2').fill('0,' + (1 + (new Date().getSeconds() % 9)) + new Date().getMinutes());
    await p.getByRole('button', { name: 'Guardar 2 cambios' }).click();
    await p.locator('.toast', { hasText: 'Límites guardados' }).waitFor();
    await p.waitForTimeout(800);
    ok((await p.getByLabel('Máximo de Manómetro 1').inputValue()) === LM, 'límite guardado');
    await p.goto(L.URLB + '#/planificacion');
    await p.getByRole('button', { name: 'Semana', exact: true }).click();
    await p.waitForSelector('.carta');
    await p.getByRole('button', { name: 'Semana siguiente' }).click();
    const k = p.locator('.carta', { hasText: 'Presión' }).first();
    await k.click();
    await p
      .locator('.ficha')
      .getByText('Máximo ' + LM + ' bar')
      .waitFor();
    ok(true, 'el trabajo pendiente ya lo lleva');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(400);
    await p.goto(L.URLB + '#/mantenimientos');
    await p.getByRole('button', { name: 'Festivos' }).click();
    await p.getByLabel('Día', { exact: true }).fill('2027-02-02');
    await p.getByLabel('Nombre').fill('Prueba local');
    await p.getByRole('button', { name: 'Añadir', exact: true }).click();
    await p.locator('.toast', { hasText: 'cambian de día' }).waitFor();
    sal(await p.locator('.toast').innerText());
    await p.getByRole('button', { name: 'Quitar Prueba local' }).click();
    await p.locator('dialog').getByRole('button', { name: 'Quitar', exact: true }).click();
    await p.waitForTimeout(1200);
    sal(await p.locator('.toast').innerText(), c.errs);
  },
};
(async () => {
  const b = await L.abre();
  try {
    await R[process.argv[2]](b);
  } catch (e) {
    sal('FALLO', e.message.slice(0, 400));
    for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: V + 'r4-MAL-' + process.argv[2] + '.png' });
    process.exitCode = 1;
  }
  await b.close();
})();
