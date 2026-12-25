// Recorridos completos contra el emulador
const L = require('./base.cjs'),
  crypto = require('crypto'),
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
const fs = async (path) => {
  const r = await fetch('http://127.0.0.1:8080/v1/projects/demo-saidres/databases/(default)/documents/' + path, { headers: { authorization: 'Bearer owner' } });
  return r.json();
};
const val = (d, k) => {
  const f = d.fields?.[k];
  return f && Object.values(f)[0];
};
const hasta = async (f, ms = 15000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (await f()) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
};
(async () => {
  const b = await L.abre();
  const pruebas = {
    async foto() {
      // foto en <=4 toques desde Hoy
      const c = await L.ctx(b),
        p = await L.tecnico(c, 'Iago Pena');
      let n = 0;
      const toca = async (l) => {
        await l.click();
        n++;
      };
      await toca(p.locator('.tar', { hasText: 'Luminaria' }).locator('.cb'));
      await p.waitForSelector('.disp:not(:disabled)');
      await p.screenshot({ path: V + 'r-cam.png' });
      await toca(p.locator('.disp'));
      await p.locator('.ficha footer', { hasText: 'Completar' }).waitFor();
      await p.waitForTimeout(400);
      await p.screenshot({ path: V + 'r-foto.png' });
      await toca(p.locator('.ficha footer button'));
      await p.waitForTimeout(350);
      await p.screenshot({ path: V + 'r-hecho.png' });
      await p.waitForSelector('.toast');
      ok('trabajo con foto en ' + n + ' toques', n <= 4);
      ok('llega al servidor', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-luz'), 'estado') === 'completado'));
      await p.waitForTimeout(500);
      await p.screenshot({ path: V + 'r-tras.png' });
      await p.getByRole('button', { name: 'Deshacer' }).click();
      ok('deshacer', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-luz'), 'estado') !== 'completado'));
      ok('deshacer se ve', await hasta(async () => (await p.locator('.tar', { hasText: 'Luminaria' }).locator('button.cb').count()) === 1));
      return c.errs;
    },
    async sinred() {
      // sin cobertura, se cierra la pestaña y se reabre
      const c = await L.ctx(b),
        p = await L.tecnico(c, 'Iago Pena');
      await p.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true));
      await p.waitForTimeout(800);
      await c.setOffline(true);
      await p.waitForTimeout(300);
      await p.locator('.tar', { hasText: 'Separador' }).locator('.cb').click();
      await p.locator('.disp:not(:disabled)').click();
      const F = p.locator('.ficha');
      await F.locator('footer', { hasText: 'Faltan 4' }).waitFor();
      await F.getByLabel('Lodo en el A', { exact: true }).fill('12');
      for (const x of ['A', 'B']) await F.getByRole('button', { name: `limpio el ${x}?: Sí` }).click();
      await F.getByRole('button', { name: 'Lodo en el B: no aplica' }).click();
      await F.locator('footer', { hasText: 'Completar' }).waitFor();
      await F.locator('footer button').click();
      await p.waitForSelector('.toast');
      await p.waitForTimeout(500);
      await p.screenshot({ path: V + 'r-sinred.png' });
      ok('sin red: por enviar', (await p.locator('.pie i').innerText()) === '6', await p.locator('.pie i').innerText());
      await p.close();
      const q = await c.newPage();
      await q.goto(L.URLB);
      ok('abre sin cobertura', !!(await q.waitForSelector('.cab', { timeout: 15000 }).catch(() => null)));
      await q.waitForTimeout(1500);
      await q.screenshot({ path: V + 'r-reabre.png' });
      ok(
        'conserva los envíos',
        (await q
          .locator('.pie i')
          .innerText()
          .catch(() => '')) === '6',
      );
      ok('trabajo sigue hecho', (await q.locator('.tar', { hasText: 'Separador' }).locator('span.cb').count()) === 1);
      await c.setOffline(false);
      ok('se envía solo', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-grasas'), 'estado') === 'completado', 30000));
      ok('sin pendientes', await hasta(async () => (await q.locator('.pie i').count()) === 0));
      const d = await fs('aeropuertos/VGO/trabajos/t-grasas');
      {
        const r = d.fields.respuestas.mapValue.fields;
        ok('las cuatro respuestas llegan', Object.keys(r).length === 4 && JSON.stringify(r).includes('"12"'));
      }
      ok('una sola foto', Object.keys(d.fields.fotos.mapValue.fields).length === 1);
      await q.locator('.tar', { hasText: 'Separador' }).locator('.abre').click();
      await q.waitForTimeout(1200);
      ok(
        'la foto se ve',
        await q
          .locator('.foto img')
          .evaluate((x) => x.naturalWidth > 100)
          .catch(() => false),
      );
      return c.errs.filter((x) => !/ERR_INTERNET|localStorage|Could not reach|webchannel/i.test(x));
    },
    async ruta() {
      // comprobaciones y medida con motivo
      const c = await L.ctx(b),
        p = await L.tecnico(c, 'Iago Pena');
      await p.locator('.pila .tar', { hasText: 'Ruta de aseos' }).filter({ hasText: '11:30' }).locator('.abre').click();
      const pie = p.locator('.ficha footer button');
      await p.getByRole('button', { name: 'Sin foto' }).click();
      await p.getByLabel('Motivo').fill('Sin luz');
      await p.getByRole('button', { name: 'Guardar' }).click();
      ok('pide comprobaciones', await hasta(async () => /Faltan 3/.test(await pie.innerText()), 4000), await pie.innerText());
      for (const k of ['Pilas', 'Cisternas']) await p.getByRole('button', { name: k + ': Bien' }).click();
      await p.getByRole('button', { name: 'Secamanos: Mal' }).click();
      await p.waitForTimeout(200);
      await p.screenshot({ path: V + 'r-comp.png' });
      ok('ya se puede completar', /Completar/.test(await pie.innerText()));
      await p.getByRole('button', { name: 'Cerrar' }).first().click();
      await p.waitForTimeout(400);
      await p.locator('.pila .tar', { hasText: 'Temperatura' }).filter({ hasText: '09:00' }).locator('.abre').click();
      await p.getByRole('button', { name: 'Sin foto' }).click();
      await p.getByLabel('Motivo').fill('Vapor');
      await p.getByRole('button', { name: 'Guardar' }).click();
      ok('pide la medida', await hasta(async () => /Faltan 2/.test(await pie.innerText()), 4000), await pie.innerText());
      await p.getByRole('button', { name: /normalidad\?: Sí/ }).click();
      await p.getByLabel('Temperatura', { exact: true }).fill('41,5');
      await p.waitForTimeout(200);
      await p.screenshot({ path: V + 'r-med.png' });
      ok('pide el motivo', /motivo/.test(await pie.innerText()), await pie.innerText());
      await p.locator('[data-mot]').fill('Caldera parada');
      ok('sin salir del campo', /Completar/.test(await pie.innerText()));
      await pie.click();
      ok(
        'medida guardada',
        await hasta(async () => {
          const d = await fs('aeropuertos/VGO/trabajos/t-calor');
          return val(d, 'estado') === 'completado' && JSON.stringify(d.fields.respuestas).includes('41.5');
        }),
      );
      return c.errs;
    },
    async personas() {
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c);
      await p.locator('.seg button', { hasText: 'VGO' }).click();
      await p.waitForTimeout(500);
      await p.screenshot({ path: V + 'r-vgo.png' });
      await p.locator('nav button', { hasText: 'Personas' }).click();
      await p.getByLabel('Código').fill(totp(SEC));
      await p.getByRole('button', { name: 'Confirmar' }).click();
      await p.waitForSelector('.gente');
      await p.waitForTimeout(300);
      await p.screenshot({ path: V + 'r-gente.png' });
      await p.getByRole('button', { name: 'Nueva persona' }).click();
      await p.getByLabel('Nombre y apellidos').fill('Uxía Lago');
      await p.waitForTimeout(400);
      await p.screenshot({ path: V + 'r-alta.png' });
      await p.getByRole('button', { name: 'Dar de alta' }).click();
      await p.locator('.qr').waitFor();
      await p.waitForTimeout(400);
      await p.screenshot({ path: V + 'r-inv.png' });
      await p.getByRole('button', { name: 'Copiar enlace' }).click();
      const u = await p.evaluate(() => navigator.clipboard.readText());
      ok('invitación', /invitacion/.test(u));
      const m = await L.ctx(b),
        t = await m.newPage();
      await t.goto(u);
      await t.getByText('Elige un PIN').waitFor();
      await t.screenshot({ path: V + 'r-pin.png' });
      for (const x of '481592') await t.getByRole('button', { name: x, exact: true }).click();
      await t.getByText('Repite').waitFor();
      for (const x of '481592') await t.getByRole('button', { name: x, exact: true }).click();
      ok('entra con su PIN nuevo', !!(await t.waitForSelector('.cab', { timeout: 15000 }).catch(() => null)));
      await t.waitForTimeout(800);
      await t.screenshot({ path: V + 'r-uxia.png' });
      await t.locator('.pie button', { hasText: 'Más' }).click();
      await t.getByRole('button', { name: 'Cerrar sesión' }).click();
      ok(
        'sale',
        !!(await t
          .getByText('Escribe tu PIN')
          .waitFor({ timeout: 15000 })
          .then(
            () => 1,
            () => 0,
          )),
      );
      for (const x of '111111') await t.getByRole('button', { name: x, exact: true }).click();
      ok(
        'PIN malo avisa',
        !!(await t
          .locator('.mal')
          .waitFor({ timeout: 8000 })
          .then(
            () => 1,
            () => 0,
          )),
        await t
          .locator('.mal')
          .innerText()
          .catch(() => ''),
      );
      await t.screenshot({ path: V + 'r-malo.png' });
      for (const x of '481592') await t.getByRole('button', { name: x, exact: true }).click();
      await t.waitForSelector('.cab');
      await p.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await p.waitForTimeout(500);
      await p.locator('.it', { hasText: 'Uxía' }).click();
      await p.getByRole('button', { name: 'Quitar acceso' }).click();
      await p.getByRole('button', { name: 'Quitar', exact: true }).click();
      ok(
        'la baja la echa al momento',
        !!(await t
          .getByText(/No tienes acceso|Escribe tu PIN/)
          .waitFor({ timeout: 12000 })
          .then(
            () => 1,
            () => 0,
          )),
      );
      await t.waitForTimeout(400);
      await t.screenshot({ path: V + 'r-baja.png' });
      return [...c.errs, ...m.errs];
    },
    async choque() {
      // dos personas cambian lo mismo
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c, 'oficina@ejemplo.test');
      await p.locator('.it', { hasText: 'Puerta que no' }).click();
      await p.getByRole('button', { name: 'Abrir incidencia' }).click();
      await p.getByRole('button', { name: 'Editar' }).click();
      await p.getByRole('textbox', { name: 'Lugar', exact: true }).fill('Sala B');
      const o = await L.ctx(b, { ancho: 1440, alto: 900 }),
        q = await L.oficina(o);
      await q.locator('.seg button', { hasText: 'VGO' }).click();
      await q.locator('.it', { hasText: 'Puerta que no' }).click();
      await q.getByRole('button', { name: 'Abrir incidencia' }).click();
      await q.getByRole('button', { name: 'Editar' }).click();
      await q.getByRole('textbox', { name: 'Lugar', exact: true }).fill('Sala A');
      await q.getByRole('button', { name: 'Guardar cambios' }).click();
      ok('primer cambio', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'lugar') === 'Sala A'));
      await p.locator('.choque').waitFor();
      await p.getByRole('button', { name: 'Guardar cambios' }).click();
      await p.waitForTimeout(600);
      ok('no pisa el cambio ajeno', val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'lugar') === 'Sala A');
      await p.screenshot({ path: V + 'r-ch1.png' });
      await p.getByRole('button', { name: 'Poner lo mío' }).click();
      await p.getByRole('button', { name: 'Guardar cambios' }).click();
      ok('poner lo mío', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'lugar') === 'Sala B'));
      // El mismo choque, pero sin red: se resuelve en la lista de envíos
      await p.waitForTimeout(500);
      await c.setOffline(true);
      await p.getByRole('button', { name: 'Editar' }).click();
      const z = p.getByRole('textbox', { name: 'Zona', exact: true });
      await z.fill('Zona de Carmen');
      await p.getByRole('button', { name: 'Guardar cambios' }).click();
      await q.waitForTimeout(500);
      await q.getByRole('button', { name: 'Editar' }).click();
      await q.getByRole('textbox', { name: 'Zona', exact: true }).fill('Zona del jefe');
      await q.getByRole('button', { name: 'Guardar cambios' }).click();
      ok('gana quien tiene red', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'zona') === 'Zona del jefe'));
      await c.setOffline(false);
      await p.waitForTimeout(400);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(500);
      await p.locator('.pil-b').click();
      ok(
        'avisa del choque',
        !!(await p
          .locator('.choque')
          .waitFor({ timeout: 20000 })
          .then(
            () => 1,
            () => 0,
          )),
      );
      await p.waitForTimeout(300);
      await p.screenshot({ path: V + 'r-ch2.png' });
      await p.getByRole('button', { name: 'Poner lo mío' }).click();
      ok('se resuelve', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'zona') === 'Zona de Carmen'));
      return [...c.errs, ...o.errs];
    },
  };
  const q = process.argv.slice(2);
  await Promise.all(
    Object.entries(pruebas)
      .filter(([k]) => !q.length || q.includes(k))
      .map(async ([k, f]) => {
        try {
          const e = await f();
          if (e.length) console.log(k, 'consola', [...new Set(e)]);
        } catch (e) {
          mal++;
          console.log('MAL ', k, e.message.split('\n').slice(0, 4).join(' '));
          let i = 0;
          for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: V + `x-${k}-${i++}.png` }).catch(() => {});
        }
      }),
  );
  console.log('fallos', mal);
  await b.close();
})();
