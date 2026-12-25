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
exports.URLB = URLB;
exports.abre = async () =>
  chromium.launch({
    args: ['--lang=es-ES', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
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
  await p.getByRole('button', { name: nombre }).click();
  for (const d of '274915') await p.getByRole('button', { name: d, exact: true }).click();
  await p.waitForSelector('.cab', { timeout: 15000 });
  // Con un solo aeropuerto no hay nada que elegir.
  const boton = p.locator('.cab .aer button', { hasText: ap || '-' });
  if (await boton.count()) await boton.click();
  await p.waitForSelector('.tar[data-k]', { timeout: 15000 });
  return p;
};
exports.oficina = async (c, correo = 'jefe@ejemplo.test') => {
  const p = await c.newPage();
  await p.goto(URLB);
  await p.waitForSelector('.entra button');
  if (await p.getByRole('button', { name: 'Entrar con correo' }).count()) await p.getByRole('button', { name: 'Entrar con correo' }).click();
  await p.getByLabel('Correo').fill(correo);
  await p.getByLabel('Contraseña', { exact: true }).fill('prueba-local-1');
  await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await p.waitForSelector('.app,.tec', { timeout: 15000 });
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
exports.codigo = async (p) => {
  for (const d of [0, 1, -1]) {
    const campo = p.getByLabel('Código');
    if (
      !(await campo.waitFor({ timeout: 1500 }).then(
        () => 1,
        () => 0,
      ))
    )
      return;
    await campo.fill(totp('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', d));
    await p.getByRole('button', { name: 'Confirmar' }).click();
    await p.waitForTimeout(900);
  }
};
