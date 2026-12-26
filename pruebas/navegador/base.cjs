const { chromium } = require('playwright');
const URLB = process.env.URL_APP ?? 'http://127.0.0.1:5173/';
const MOVIL = {
  id: 'movil-de-pruebas',
  secreto: 'secreto-del-movil-de-pruebas',
  personas: [
    { uid: 'iago', nombre: 'Iago Pena' },
    { uid: 'marta', nombre: 'Marta Souto' },
    { uid: 'neus', nombre: 'Neus Ferrer' },
  ],
};
require('node:fs').mkdirSync(__dirname + '/capturas', { recursive: true });
exports.URLB = URLB;
/** En un equipo sin ninguna red aparte de la suya, el navegador se cree siempre sin conexión: entonces lo decimos nosotros. */
let aislado = false;
exports.abre = async () => {
  const b = await chromium.launch({
      args: ['--lang=es-ES', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    }),
    p = await b.newPage();
  aislado = !(await p.evaluate(() => navigator.onLine));
  await p.close();
  return b;
};
const conRed = async (c) => {
  const corta = c.setOffline.bind(c),
    pon = (sin) => {
      window.sinRed = sin;
      Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => !window.sinRed });
    };
  await c.addInitScript(pon, false);
  c.setOffline = async (sin) => {
    await corta(sin);
    await c.addInitScript(pon, sin);
    for (const p of c.pages())
      await p.evaluate((x) => {
        window.sinRed = x;
        dispatchEvent(new Event(x ? 'offline' : 'online'));
      }, sin);
  };
};
exports.ctx = async (b, { ancho = 390, alto = 844, oscuro = false, movil = ancho < 700, extra = {} } = {}) => {
  const c = await b.newContext({
    viewport: { width: ancho, height: alto },
    colorScheme: oscuro ? 'dark' : 'light',
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    hasTouch: movil,
    permissions: ['camera', 'clipboard-write', 'clipboard-read'],
    ...extra,
  });
  if (aislado) await conRed(c);
  const errs = [];
  c.errs = errs;
  c.on('page', (p) => {
    p.on('pageerror', (e) => errs.push('ERR ' + e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errs.push('CON ' + m.text().slice(0, 300));
    });
  });
  return c;
};
exports.tecnico = async (c, nombre, ap) => {
  await c.addInitScript((m) => {
    try {
      if (!localStorage.getItem('saidres-movil')) localStorage.setItem('saidres-movil', JSON.stringify(m));
    } catch {
      /* Un marco sin almacén no es la app */
    }
  }, MOVIL);
  const p = await c.newPage();
  await p.goto(URLB);
  await p.getByRole('button', { name: 'Acceso de técnicos' }).click();
  await p.getByRole('button', { name: nombre }).click();
  for (const d of '274915') await p.getByRole('button', { name: d, exact: true }).click();
  await p.waitForSelector('.cab', { timeout: 45000 });
  // Con un solo aeropuerto no hay nada que elegir.
  const boton = p.locator(`.cab .aer button[data-ap="${ap || '-'}"]`);
  if (await boton.count()) await boton.click();
  await p.waitForSelector('.tar[data-k]', { timeout: 45000 });
  return p;
};
exports.oficina = async (c, correo = 'jefe@ejemplo.test') => {
  const p = await c.newPage();
  await p.goto(URLB);
  await p.waitForSelector('.entra button');
  await p.getByLabel('Correo').fill(correo);
  await p.getByLabel('Contraseña', { exact: true }).fill('prueba-local-1');
  await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await p.waitForSelector('.app,.tec', { timeout: 45000 });
  await p.goto(URLB + '#/trabajos');
  return p;
};

/* Segundo paso, con el secreto inventado de las pruebas */
const cr = require('node:crypto');
const b32 = (s) => {
  let b = '';
  for (const c of s) b += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from(b.match(/.{8}/g).map((x) => parseInt(x, 2)));
};
const totp = (k, d = 0) => {
  const m = Buffer.alloc(8);
  m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + d));
  const h = cr.createHmac('sha1', b32(k)).update(m).digest(),
    o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
};
exports.totp = (d = 0) => totp('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', d);
/** Escribe el código si se pide. El mismo no vale dos veces: si no lo da por bueno, prueba con el de al lado y luego con el siguiente. */
exports.codigo = async (p) => {
  const campo = p.getByRole('textbox', { name: 'Código', exact: true });
  for (const d of [0, 1, -1, 1, 1]) {
    if (!(await si(campo, 3000))) return;
    await campo.fill(totp('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', d));
    await p
      .getByRole('button', { name: 'Confirmar' })
      .click({ timeout: 4000 })
      .catch(() => {});
    await hasta(async () => !(await campo.count()) || (await campo.inputValue().catch(() => '')) === '', 9000);
    if (await campo.count()) await p.waitForTimeout(d === 1 ? 12000 : 300);
  }
};

/* Lo que usan todos los recorridos */
const EMU = 'http://127.0.0.1:8080/v1/projects/demo-saidres/databases/(default)/documents/',
  AUT = { authorization: 'Bearer owner', 'content-type': 'application/json' };
/** Un documento del emulador, tal y como quedó en el servidor */
exports.fs = async (ruta) => (await fetch(EMU + ruta, { headers: AUT })).json();
/** Deja un documento del emulador con estos campos, para probar lo que la semilla no trae */
exports.ponfs = async (ruta, fields) => {
  const r = await fetch(EMU + ruta, { method: 'PATCH', headers: AUT, body: JSON.stringify({ fields }) });
  if (!r.ok) throw new Error(`No se ha podido preparar ${ruta}: ${r.status}`);
};
/** Todos los de una colección */
exports.lista = async (ruta) => {
  const l = [];
  let t = '';
  do {
    const x = await (await fetch(`${EMU}${ruta}?pageSize=300${t && '&pageToken=' + t}`, { headers: AUT })).json();
    l.push(...(x.documents ?? []));
    t = x.nextPageToken;
  } while (t);
  return l;
};
exports.val = (d, k) => {
  const f = d.fields?.[k];
  return f && Object.values(f)[0];
};
/** Cambia campos de un documento del emulador, como si lo hubiera hecho el servidor */
exports.pon = async (ruta, fields) => (await fetch(`${EMU}${ruta}?${Object.keys(fields).map((k) => 'updateMask.fieldPaths=' + k).join('&')}`, { method: 'PATCH', headers: AUT, body: JSON.stringify({ fields }) })).ok;
/** Quita un documento del emulador: lo que un recorrido puso para probar */
exports.quita = async (ruta) => (await fetch(EMU + ruta, { method: 'DELETE', headers: AUT })).ok;
/** Repite hasta que se cumpla. Dice si ha llegado a cumplirse. */
const hasta = (exports.hasta = async (f, ms = 30000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (await f()) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return !!(await f());
});
/** Sale en la pantalla dentro del plazo */
const si = (exports.si = (l, ms = 30000) =>
  l
    .first()
    .waitFor({ timeout: ms })
    .then(
      () => true,
      () => false,
    ));
/** Ya no está */
exports.sinEl = (l, ms = 30000) => hasta(async () => !(await l.count()), ms);
/** Lo suave ya ha terminado: ni se carga nada ni queda una animación a medias */
const quieta = (exports.quieta = (p, ms = 20000) =>
  p
    .waitForFunction(() => !document.querySelector('.hue,[aria-busy=true]') && !document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity), null, { timeout: ms })
    .catch(() => {}));
exports.foto = async (p, nombre, mas = {}) => {
  await quieta(p, 2500);
  await p.screenshot({ path: `${__dirname}/capturas/${nombre}.png`, ...mas });
};
/** Aeropuerto: en el lateral con pantalla grande y en la cabecera en el móvil */
exports.aer = async (p, ap) => {
  const b = p.locator(`.aer button[data-ap="${ap}"]:visible`).first();
  if (await b.count()) await b.click();
  await quieta(p);
};
/** Algo de la cuenta: en el ordenador, en la cabecera; en el móvil y la tableta, dentro del globo con las iniciales */
exports.cuenta = async (p, que) => {
  const suelto = p.locator('.cab').getByRole('button', { name: new RegExp(`^${que}`) });
  if (await suelto.count()) return void (await suelto.first().click());
  await p.locator('.cab .ava.yo:visible').click();
  await p.locator('.menu.cae').getByRole('menuitem', { name: new RegExp(`^${que}`) }).click();
};
/** Una dirección de la app, ya cargada */
exports.va = async (p, ruta) => {
  // Cerrar una hoja da un paso atrás en el historial: irse antes de que acabe lo mandaría de vuelta
  await hasta(() => p.evaluate(() => !history.state?.capa), 2000);
  await p.goto(URLB + '#/' + ruta);
  await quieta(p);
};
/** La tarjeta de un trabajo, por su clave: los nombres se repiten */
exports.de = (p, id) => p.locator(`[data-k="${id}"]:visible`).first();
/** Abre la ficha de un trabajo y, si se dice, en una pestaña */
exports.abreF = async (p, id, pes) => {
  await p.goto(`${URLB}#/${(new URL(p.url()).hash.slice(2) || 'trabajos').split('/')[0]}/${id}`);
  await p.locator('section.ficha').last().waitFor();
  if (pes) await exports.pes(p, pes);
};
exports.pes = async (p, nombre) => p.locator('section.ficha').last().getByRole('tab', { name: nombre }).click();
exports.cierra = async (p) => {
  const n = await p.locator('section.ficha').count();
  await p.locator('section.ficha .cierra').last().click();
  await hasta(async () => (await p.locator('section.ficha').count()) < n, 5000);
};
/** El «+» de la pantalla. Con varias cosas que crear, hay que decir cuál. */
exports.mas = async (p, opcion) => {
  await p.locator('button.mas:visible').first().click();
  if (opcion) await p.locator('.crear .opt', { hasText: opcion }).first().click();
};
/** Apunta cada comprobación y cuenta las que fallan */
exports.cuenta = () => {
  const r = { mal: 0, ok: null };
  r.ok = (n, c, x = '') => {
    console.log(c ? 'BIEN' : 'MAL ', n, x);
    if (!c) r.mal++;
    return !!c;
  };
  return r;
};
/** Pasa las pruebas a la vez, o solo las que se pidan. Al fallar una, guarda cómo estaban sus pantallas. */
exports.corre = async (b, pruebas, r, seguidas = false) => {
  const q = process.argv.slice(2).filter((x) => pruebas[x]),
    una = async ([k, f]) => {
      try {
        const e = await f();
        if (e?.length) console.log(k, 'consola', [...new Set(e)]);
      } catch (e) {
        r.mal++;
        console.log('MAL ', k, e.message.split('\n').slice(0, 5).join(' '));
        let i = 0;
        for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${__dirname}/capturas/x-${k}-${i++}.png` }).catch(() => {});
      }
    },
    l = Object.entries(pruebas).filter(([k]) => !q.length || q.includes(k));
  if (seguidas) for (const x of l) await una(x);
  // Seis a la vez: con más, el equipo no da para tantas pantallas y se agotan las esperas
  else await Promise.all(Array.from({ length: 6 }, async () => { while (l.length) await una(l.shift()); }));
  console.log('fallos', r.mal);
  await b.close();
};
