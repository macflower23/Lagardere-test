const L = require('./base.cjs'),
  fs = require('fs'),
  crypto = require('crypto'),
  V = __dirname + '/capturas/',
  M = fs.readFileSync(__dirname + '/mide.js', 'utf8');
const b32 = (s) => {
  let b = '';
  for (const c of s) b += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from(b.match(/.{8}/g).map((x) => parseInt(x, 2)));
};
const totp = (k, d) => {
  const m = Buffer.alloc(8);
  m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + d));
  const h = crypto.createHmac('sha1', b32(k)).update(m).digest(),
    o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
};
(async () => {
  const b = await L.abre();
  let tot = 0,
    n = 0;
  const m = async (p, k) => {
    await p.waitForTimeout(900);
    const r = await p.evaluate(M + ';mide()');
    n++;
    tot += r.length;
    await p.screenshot({ path: V + `a-${k}.png` });
    if (r.length) console.log(k, r.slice(0, 12));
  };
  const solo = process.argv[2] || '';
  const T = [];
  for (const osc of [0, 1]) {
    for (const w of [360, 390])
      if (!solo || (solo === 'm' && (!process.argv[3] || process.argv[3] == String(w))))
        T.push(async () => {
          const c = await L.ctx(b, { ancho: w, alto: 844, oscuro: !!osc }),
            k = 'm' + w + (osc ? 'o' : 'c') + '-';
          let p = await c.newPage();
          await p.goto(L.URLB);
          await m(p, k + 'entra');
          await p.getByRole('button', { name: 'Entrar con correo' }).click();
          await m(p, k + 'correo');
          await p.getByRole('button', { name: 'Pedir acceso' }).click();
          await m(p, k + 'pedir');
          await p.close();
          p = await L.tecnico(c, 'Iago Pena');
          await m(p, k + 'hoy');
          await p.locator('.abre', { hasText: '11:30' }).click();
          await m(p, k + 'ruta');
          await p.getByRole('button', { name: 'Sin foto' }).click();
          await m(p, k + 'preg');
          await p.getByRole('button', { name: 'Cancelar' }).click();
          await p.getByRole('button', { name: 'Añadir', exact: true }).click();
          await m(p, k + 'cam');
          await p.getByRole('button', { name: 'Cancelar' }).click();
          await p.getByRole('button', { name: 'Historial' }).click();
          await m(p, k + 'hist');
          await p.getByRole('button', { name: 'Cerrar' }).first().click();
          await p.waitForTimeout(400);
          for (const x of ['Semana', 'Buscar', 'Más']) {
            await p.locator('.pie button', { hasText: x }).click();
            if (x === 'Buscar') await p.getByLabel('Buscar trabajos').fill('agua');
            await m(p, k + x);
          }
          await p.locator('.pie button', { hasText: 'Avisar' }).click();
          await m(p, k + 'avisar');
        });
    for (const [w, h] of [
      [1440, 900],
      [1280, 720],
      [768, 1024],
      [390, 844],
    ])
      if (!solo || solo === 'o')
        T.push(async () => {
          const c = await L.ctx(b, { ancho: w, alto: h, oscuro: !!osc }),
            k = 'o' + w + (osc ? 'o' : 'c') + '-',
            p = await L.oficina(c);
          await p.waitForSelector('.it');
          await p.locator('.seg button', { hasText: 'VGO' }).first().click();
          await p.waitForTimeout(100);
          await p.waitForSelector('.it');
          await m(p, k + 'trab');
          if (w > 1180) await p.getByRole('button', { name: 'Abrir incidencia' }).click();
          else await p.locator('.it').first().click();
          await m(p, k + 'ficha');
          await p.getByRole('button', { name: 'Editar' }).click();
          await m(p, k + 'editar');
          await p.getByRole('button', { name: 'Cerrar' }).last().click();
          await p.waitForTimeout(400);
          await p.getByRole('button', { name: 'Cerrar' }).last().click();
          await p.waitForTimeout(500);
          await p.locator('nav button', { hasText: 'Ajustes' }).click();
          await m(p, k + 'ajustes');
        });
  }
  for (const osc of [0, 1])
    for (const [w, h] of [
      [1440, 900],
      [1280, 720],
      [768, 1024],
      [390, 844],
    ])
      if (solo === 'e' && (!process.argv[3] || process.argv[3] == String(w)))
        T.push(async () => {
          const c = await L.ctx(b, { ancho: w, alto: h, oscuro: !!osc }),
            k = 'e' + w + (osc ? 'o' : 'c') + '-',
            p = await L.oficina(c);
          p.setDefaultTimeout(6000);
          await p.locator('.seg button', { hasText: 'VGO' }).first().click();
          const va = async (r, n, f) => {
            await p.goto(L.URLB + '#/' + r);
            await p.waitForTimeout(500);
            if (f) await f();
            await m(p, k + n);
          };
          const cierra = async () => {
            await p.getByRole('button', { name: 'Cerrar' }).last().click();
            await p.waitForTimeout(400);
          };
          await va('presupuestos', 'pres');
          if (w <= 1180) {
            await p.locator('.it').first().click();
            await m(p, k + 'preshoja');
            await cierra();
          }
          await va('albaranes', 'alb');
          await p.locator('.it').first().click();
          await m(p, k + 'albhoja');
          await cierra();
          await va('certificacion', 'cert');
          await p.getByRole('button', { name: 'Añadir penalización' }).click();
          await m(p, k + 'pen');
          await p.getByRole('button', { name: 'Cancelar' }).click();
          await p.waitForTimeout(300);
          await p
            .locator('.det')
            .last()
            .evaluate((x) => x.scrollIntoView());
          await m(p, k + 'certb');
          await p.locator('.lienzo .seg button', { hasText: 'Precios' }).click();
          await m(p, k + 'precios');
          await p.locator('.lienzo .seg button', { hasText: 'Contrato' }).click();
          await m(p, k + 'contrato');
          await va('historico', 'hist');
          await va('estadisticas', 'est');
          await p.locator('.campana').click();
          await m(p, k + 'avisos');
        });
  for (const osc of [0, 1])
    for (const [w, h] of [
      [1440, 900],
      [1280, 720],
      [768, 1024],
      [390, 844],
    ])
      if (solo === 'q' && process.argv[3] == String(w))
        T.push(async () => {
          const c = await L.ctx(b, { ancho: w, alto: h, oscuro: !!osc }),
            k = 'q' + w + (osc ? 'o' : 'c') + '-',
            p = await L.oficina(c);
          p.setDefaultTimeout(6000);
          await p.locator('.seg button', { hasText: 'VGO' }).first().click();
          const cierra = async () => {
            await p.locator('.ficha .red[aria-label=Cerrar]').last().click();
            await p.waitForTimeout(400);
          };
          for (const [v, z] of [
            ['inicio', '.dias-i'],
            ['planificacion', '.cuadros'],
            ['incidencias', '.it'],
            ['mantenimientos', 'button.fila-p'],
          ]) {
            await p.goto(L.URLB + '#/' + v);
            await p.waitForSelector(z);
            await m(p, k + v);
          }
          await p.locator('button.fila-p').first().click();
          await p.waitForSelector('.ficha');
          await m(p, k + 'programa');
          await cierra();
          await p.goto(L.URLB + '#/planificacion');
          await p.getByRole('button', { name: 'Semana', exact: true }).click();
          await p.waitForSelector('.carta');
          await m(p, k + 'sem');
          await p.locator('.carta', { hasText: 'Altura' }).first().click();
          await p.waitForSelector('.puntos-l');
          await m(p, k + 'ficha');
          await p.locator('.ficha .foto.plano').click();
          await m(p, k + 'plano');
          await p.keyboard.press('Escape');
          await cierra();
          await p.getByRole('button', { name: 'Mes', exact: true }).click();
          await p.waitForSelector('.mes-d button span');
          await m(p, k + 'mes');
          await p.getByRole('button', { name: 'Nuevo trabajo' }).click();
          await p.locator('.ficha').getByLabel('Tipo', { exact: true }).selectOption({ label: 'Limpieza de pozos' });
          await p.locator('.ficha').getByLabel('Se repite').selectOption({ label: 'Cada mes' });
          await m(p, k + 'nuevo');
          await cierra();
          await p.goto(L.URLB + '#/mantenimientos');
          await p.getByRole('button', { name: 'Fichas', exact: true }).click();
          await p.waitForSelector('.tipo-l');
          await m(p, k + 'tipos');
          await p.locator('.tipo-l', { hasText: 'Ruta de aseos' }).click();
          for (const t of ['Pilas', 'Material puesto']) {
            await p.locator('.nom-b', { hasText: t }).first().click();
            await m(p, k + 'tipo-' + t[0]);
          }
          await cierra();
          await p.locator('.tipo-l', { hasText: 'Temperatura' }).click();
          await m(p, k + 'ciclo');
          await cierra();
          await p.getByRole('button', { name: 'Series', exact: true }).click();
          await m(p, k + 'series');
          await p.locator('.tipo-l').first().click();
          await m(p, k + 'serie');
          await cierra();
          await p.getByRole('button', { name: 'Límites' }).click();
          await m(p, k + 'lim');
          await p.getByRole('button', { name: 'Festivos' }).click();
          await m(p, k + 'fest');
          await p.goto(L.URLB + '#/estadisticas');
          await p.getByRole('button', { name: 'Preventivos' }).click();
          await p.waitForSelector('.reparto');
          await m(p, k + 'est');
          await p.goto(L.URLB + '#/historico');
          await p.getByRole('button', { name: 'Preventivos' }).click();
          await p.waitForSelector('.suelta .it');
          await m(p, k + 'his');
        });
  for (const osc of [0, 1])
    for (const w of [360, 390])
      if (solo === 't')
        T.push(async () => {
          const c = await L.ctx(b, { ancho: w, alto: 844, oscuro: !!osc }),
            k = 't' + w + (osc ? 'o' : 'c') + '-',
            p = await L.tecnico(c, 'Iago Pena');
          p.setDefaultTimeout(6000);
          for (const [i, t] of ['Temperatura', 'aseos', 'hierba', 'grasas', 'pozos', 'Presión'].entries()) {
            await p.goto(L.URLB + '#/buscar');
            await p.getByLabel('Buscar trabajos').fill(t);
            await p.locator('.pila .abre').first().click();
            await p.waitForSelector('.ficha');
            await m(p, k + i);
            await p.goto(L.URLB + '#/hoy');
            await p.waitForTimeout(200);
          }
          await p.goto(L.URLB + '#/semana');
          await p.getByRole('button', { name: 'Semana anterior' }).click();
          await m(p, k + 'sem');
        });
  if (!solo || solo === 'p')
    T.push(async () => {
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c);
      await p.waitForSelector('.it');
      await p.locator('.seg button', { hasText: 'VGO' }).first().click();
      await p.locator('nav button', { hasText: 'Personas' }).click();
      await m(p, 'p-codigo');
      for (const d of [0, 1, -1]) {
        await p.getByLabel('Código').fill(totp('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', d));
        await p.getByRole('button', { name: 'Confirmar' }).click();
        if (await p.waitForSelector('.gente', { timeout: 2500 }).catch(() => 0)) break;
      }
      const C = [
        [1440, 900, 'light'],
        [1440, 900, 'dark'],
        [768, 1024, 'light'],
        [390, 844, 'light'],
        [390, 844, 'dark'],
      ];
      const V2 = async (k) => {
        for (const [w, h, e] of C) {
          await p.setViewportSize({ width: w, height: h });
          await p.emulateMedia({ colorScheme: e });
          await m(p, 'p' + w + e[0] + '-' + k);
        }
      };
      await V2('gente');
      await p.locator('.it', { hasText: 'Iago' }).click();
      await V2('persona');
    });
  const VG = require('./mapa.cjs');
  for (const osc of [0, 1])
    for (const [w, h] of [
      [1440, 900],
      [1280, 720],
      [768, 1024],
      [390, 844],
    ])
      if (solo === 'v' && process.argv[3] == String(w))
        T.push(async () => {
          const c = await VG.nuevo(b, {
              ancho: w,
              alto: h,
              oscuro: !!osc,
              extra: { deviceScaleFactor: 1 },
            }),
            k = 'v' + w + (osc ? 'o' : 'c') + '-',
            p = await L.oficina(c);
          p.setDefaultTimeout(7000);
          const cierra = async () => {
              await p.locator('.ficha .red[aria-label=Cerrar]').last().click();
              await p.waitForTimeout(400);
            },
            va = async (r, n, f) => {
              await p.goto(L.URLB + '#/' + r);
              await p.waitForTimeout(700);
              if (f) await f();
              await m(p, k + n);
            };
          await p.locator('.lado .seg button', { hasText: 'IBZ' }).click();
          await p.waitForSelector('.it');
          await m(p, k + 'trab');
          await va('inicio', 'inicio');
          await va('mapa', 'mapa');
          await p.getByRole('button', { name: 'Reglas' }).click();
          await m(p, k + 'reglas');
          await cierra();
          await p.getByRole('button', { name: 'Planificar un día' }).click();
          await m(p, k + 'plani');
          await p.locator('.asigna .b1').click();
          await p.getByRole('button', { name: 'Dibujar', exact: true }).click();
          await p.waitForTimeout(300);
          await p.getByRole('dialog').getByRole('button', { name: /zona/i }).first().click();
          await m(p, k + 'dibuja');
          await p.locator('.plena .red').first().click();
          await p.waitForTimeout(300);
          await va('revisiones', 'rev');
          await p.locator('.zona-f').first().click();
          await m(p, k + 'zona');
          await cierra();
          await va('partes', 'rgs01');
          for (const n of ['Limpieza', 'Informe']) {
            await p.getByRole('group', { name: 'Documento' }).getByRole('button', { name: n, exact: true }).click();
            await m(p, k + n);
          }
          await p.getByRole('button', { name: 'Datos del contrato' }).click();
          await m(p, k + 'contrato');
          await cierra();
          await va('estadisticas', 'est', async () => {
            await p.locator('.sup[aria-expanded]').first().click();
          });
          await va('planificacion', 'cal');
          await p.locator('.aparta', { hasText: 'Desbroces' }).first().locator('header .b2').click();
          await m(p, k + 'ponzonas');
          await cierra();
          await va('avisos', 'avisos');
          await va('mantenimientos', 'mant');
          await p.getByRole('button', { name: 'Fichas', exact: true }).click();
          await m(p, k + 'tipos');
          await p.getByText('Ayudas visuales RGS03').first().click();
          await p.locator('.nom-b').first().click();
          await p.locator('.edita-b').scrollIntoViewIfNeeded();
          await m(p, k + 'tabla');
        });
  for (const osc of [0, 1])
    for (const w of [360, 390])
      if (solo === 'i')
        T.push(async () => {
          const c = await VG.nuevo(b, {
              ancho: w,
              alto: 844,
              oscuro: !!osc,
              extra: { deviceScaleFactor: 1 },
            }),
            k = 'i' + w + (osc ? 'o' : 'c') + '-',
            p = await L.tecnico(c, 'Neus');
          p.setDefaultTimeout(7000);
          const cierra = async () => {
            await p.locator('.ficha .red[aria-label=Cerrar]').last().click();
            await p.waitForTimeout(400);
          };
          await m(p, k + 'hoy');
          for (const [r, n] of [
            ['plano', 'plano'],
            ['revisa', 'revisa'],
            ['semana', 'semana'],
            ['mas', 'mas'],
          ]) {
            await p.goto(L.URLB + '#/' + r);
            await m(p, k + n);
          }
          await p.goto(L.URLB + '#/revisa');
          await p
            .locator('.zona-f')
            .nth(osc * 2 + (w === 390 ? 1 : 0)) // cada sesión, su zona: es la misma persona cuatro veces
            .click();
          await m(p, k + 'zona');
          await p.getByRole('button', { name: 'Apuntar desbroce' }).click();
          await p.waitForSelector('.mini');
          await m(p, k + 'desb');
          await p.getByRole('button', { name: 'Marcar parte' }).click();
          await m(p, k + 'pinta');
          await p.locator('.plena .red').first().click();
          await p.waitForTimeout(300);
          await cierra();
          for (const [id, n] of [
            ['s-tv-limpieza-0_' + new Date().toISOString().slice(0, 10), 'lim'],
            ['s-tv-rgs03-0_2027-01-01', 'rg3'],
            ['s-tv-rgs02-1_2026-12-30', 'rg2'],
          ]) {
            await p.goto(L.URLB + '#/hoy/' + id);
            await p.waitForSelector('.tabla-p');
            await p.locator('.tabla-p').evaluate((x) => x.scrollIntoView());
            await p.locator('.nom-t').first().click();
            await m(p, k + n);
            await cierra();
          }
          await p.locator('.pie button', { hasText: 'Avisar' }).click();
          await p.waitForSelector('.ficha');
          await p.getByRole('button', { name: 'Peligro', exact: true }).click();
          await m(p, k + 'pel');
        });
  const cola = [...T];
  await Promise.all(
    Array.from({ length: solo === 'i' ? 1 : 6 }, async () => {
      while (cola.length) {
        const f = cola.shift();
        try {
          await f();
        } catch (e) {
          tot++;
          console.log('ERROR', e.message.split('\n').slice(0, 3).join(' '));
        }
      }
    }),
  );
  console.log('vistas', n, 'avisos', tot);
  await b.close();
})();
