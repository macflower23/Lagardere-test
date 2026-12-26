// Ibiza en la oficina: cambiar el plano, las reglas, entregar partes, el logotipo, una ficha con tabla y corregir un día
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
  fact = (p, z) => p.locator('article.fact').filter({ has: p.locator('.num', { hasText: new RegExp(`^${z}$`) }) }),
  avisa = (p, t) => p.locator('.toast', { hasText: t }).waitFor({ timeout: 45000 });
const of = async (b) => {
  const c = await V.nuevo(b, {
      ancho: 1440,
      alto: 900,
      extra: { deviceScaleFactor: 1 },
    }),
    p = await L.oficina(c);
  p.setDefaultTimeout(30000);
  await L.aer(p, 'IBZ');
  p.C = c;
  return p;
};
const revisiones = async (p, z = '') => {
  await L.va(p, 'revisiones');
  await p.locator('.busca input').fill(z);
};
const zona = async (p, z) => {
  await revisiones(p, z);
  await fact(p, z).locator('.num').click();
  await ficha(p).getByRole('button', { name: 'Ver en el plano' }).waitFor();
};
/** Partes, en el documento que se diga */
const partes = async (p, doc) => {
  await L.va(p, 'partes');
  await p.getByRole('group', { name: 'Documento' }).getByRole('button', { name: doc }).click();
  await p.locator('.an-parte').first().waitFor();
  await L.quieta(p);
};
const R = {
  async contorno(b) {
    const p = await of(b);
    await zona(p, 'Z-11');
    const sup = async () => /([\d.,]+\s(?:m²|ha))/.exec(await ficha(p).locator('header').innerText())?.[1];
    const a = await sup();
    await p.getByRole('button', { name: 'Editar', exact: true }).click();
    await p.getByRole('button', { name: 'Contorno' }).click();
    await p.locator('.plena .mapa svg circle').first().waitFor();
    await L.quieta(p);
    await p.waitForTimeout(600); // el plano termina de encuadrar
    await p.screenshot({ path: __dirname + '/capturas/r6_cont.png' });
    const pt = await p.evaluate(() => {
      const c = [...document.querySelectorAll('.plena .mapa svg circle[fill="#488B53"]')].map((e) => e.getBoundingClientRect()); // los puntos del contorno, no los letreros
      const m = c[0];
      return m && [m.x + m.width / 2, m.y + m.height / 2, c.length];
    });
    console.log('   puntos', pt);
    await p.mouse.move(pt[0], pt[1]);
    await p.mouse.down();
    await p.mouse.move(pt[0] - 70, pt[1] + 20, { steps: 8 }); // en diagonal exacta la superficie no cambiaría
    await p.mouse.up();
    ok(await hasta(() => p.locator('.plena').getByRole('button', { name: 'Restaurar' }).isEnabled(), 5000), 'el punto se arrastra');
    await p.screenshot({ path: __dirname + '/capturas/r6_cont2.png' });
    await p.locator('.plena').getByRole('button', { name: 'Seguir' }).click();
    await p.getByRole('button', { name: 'Mover nombre' }).click();
    await p.locator('.plena h1', { hasText: 'Sitio del nombre' }).waitFor();
    await L.quieta(p);
    await p.waitForTimeout(600);
    const m = await p.locator('.plena .mapa').boundingBox();
    await p.mouse.click(m.x + m.width / 2 + 20, m.y + m.height / 2 + 10);
    await L.sinEl(p.locator('.plena'));
    await ficha(p).getByRole('button', { name: 'Guardar', exact: true }).click();
    await avisa(p, 'Cambios guardados');
    await hasta(async () => (await p.locator('section.ficha').count()) === 1 && (await sup()) !== a);
    const d = await sup();
    ok(a && d && a !== d, `cambiar el contorno cambia la superficie: ${a} → ${d}`);
    await p.getByRole('button', { name: 'Editar', exact: true }).click();
    await p.getByRole('button', { name: 'Quitar del plano' }).click();
    await capa(p).getByLabel('Motivo').fill('Prueba');
    await capa(p).getByRole('button', { name: 'Quitar', exact: true }).click();
    await avisa(p, 'Quitada del plano');
    await revisiones(p, 'Z-11');
    ok(await L.sinEl(fact(p, 'Z-11')), 'se quita del plano');
  },
  async reglas(b) {
    const p = await of(b);
    await revisiones(p);
    await fact(p, 'Z-01').waitFor();
    // Cómo está cada zona, cuando ya ha llegado también lo del mes
    const n = async () => (await p.locator('.total .cel').allInnerTexts()).concat(await p.locator('article.fact').allInnerTexts()).join('|').replace(/\s+/g, ' ');
    const estable = async () => {
      await L.quieta(p);
      let x = '',
        y = await n();
      while (x !== y) {
        x = y;
        await p.waitForTimeout(1200);
        y = await n();
      }
      return y;
    };
    const a = await estable();
    const cambia = async (v) => {
      await L.va(p, 'mapa');
      await p.getByRole('button', { name: 'Capas' }).click();
      await p.getByRole('button', { name: 'Reglas de desbroce' }).click();
      const i = p.getByLabel('Lo desbrozado cuenta durante'),
        w = await i.inputValue();
      await i.fill(v);
      await ficha(p).getByRole('button', { name: 'Guardar' }).click();
      return w;
    };
    const w = await cambia('0,5');
    const alerta = ficha(p).locator('[role=alert],.falla,.nota.p-rojo');
    ok(await si(alerta), 'un plazo de medio día no vale y lo dice: ' + (await alerta.first().innerText().catch(() => 'no')));
    await p.getByLabel('Lo desbrozado cuenta durante').fill('7');
    await ficha(p).getByRole('button', { name: 'Guardar' }).click();
    await avisa(p, 'Reglas guardadas');
    await revisiones(p);
    ok((await estable()) !== a, 'las reglas cambian el estado de las zonas');
    await cambia(w);
    await avisa(p, 'Reglas guardadas');
    await revisiones(p);
    const z = await estable(),
      dif = a.split('|').filter((x, i) => x !== z.split('|')[i]);
    ok(z === a, 'y al volver a como estaban, igual que antes' + (dif.length ? ': ' + dif.join(' / ') : ''));
    // Lo mismo, desde Configuración
    await L.va(p, 'limites');
    await p.getByRole('button', { name: /Reglas de desbroce/ }).click();
    ok((await p.getByLabel('Lo desbrozado cuenta durante').inputValue()) === w, 'y son las mismas en Configuración');
  },
  async entrega(b) {
    const p = await of(b);
    await partes(p, /Limpieza/);
    const f = p.locator('.an-parte', { hasText: 'Por entregar' }).last(),
      t = await f.locator('b').first().innerText(),
      F = p.locator('.an-parte').filter({ has: p.locator('b', { hasText: new RegExp('^' + t + '$') }) }),
      dice = (x) => hasta(async () => x.test(await F.innerText()));
    await f.click();
    ok(await si(p.locator('.docu .paginas canvas')), 'se ve antes de entregarlo');
    await p.locator('.docu').getByRole('button', { name: 'Marcar entregado' }).click();
    ok(await dice(/Entregado/), 'marcar entregado: ' + t);
    await L.sinEl(p.locator('.docu'));
    const id = 'm-tv-limpieza-' + HOY.slice(0, 8) + String(parseInt(t.replace(/\D+/g, ''))).padStart(2, '0');
    // La dirección de antes, con el trabajo detrás, abre su ficha
    await p.goto(L.URLB + '#/trabajos/' + id);
    const reabre = ficha(p).locator('footer').getByRole('button', { name: 'Reabrir' });
    await reabre.click();
    await capa(p).getByLabel('Motivo').fill('Faltaba una fila');
    await capa(p).getByRole('button', { name: 'Reabrir' }).click();
    await L.sinEl(reabre);
    await partes(p, /Limpieza/);
    ok(await dice(/Sin cerrar/), 'reabierto, sale sin cerrar');
    await p.goto(L.URLB + '#/trabajos/' + id);
    await ficha(p).locator('footer .b1').waitFor();
    await L.pes(p, 'Ejecución');
    const pie = ficha(p).locator('footer .b1');
    if (!(await hasta(async () => /Completar/.test(await pie.innerText()), 3000))) {
      await ficha(p).getByRole('button', { name: 'Sin foto' }).click();
      await capa(p).getByLabel('Motivo').fill('No hace falta');
      await capa(p).locator('.b1').click();
      await hasta(async () => /Completar/.test(await pie.innerText()));
    }
    await pie.click();
    await L.sinEl(p.locator('section.ficha'));
    await partes(p, /Limpieza/);
    ok(await dice(/Cambió después/), 'cerrado otra vez, avisa de que cambió: ' + (await F.innerText()).replace(/\s+/g, ' '));
    await F.click();
    await p.locator('.menu [role^=menuitem]', { hasText: /Ver el entregado/ }).click();
    ok(await si(p.locator('.docu .paginas canvas')), 'el entregado se sigue viendo');
    await p.screenshot({ path: __dirname + '/capturas/r6_viejo.png' });
    await p.locator('.docu').getByRole('button', { name: 'Quitar' }).click();
    await capa(p).getByRole('button', { name: 'Quitar', exact: true }).last().click();
    ok(await dice(/Por entregar/), 'quitar el entregado');
  },
  async logo(b) {
    const p = await of(b);
    await L.va(p, 'partes');
    await p.getByRole('button', { name: /^Datos de los documentos/ }).click();
    await ficha(p).locator('input[type=file]').setInputFiles(__dirname + '/../../publico/icono-512.png');
    ok(await si(p.getByText('Cargado. Sale arriba')), 'el logotipo se carga');
    await ficha(p).locator('footer .b1').click();
    await L.sinEl(p.locator('section.ficha'));
    await p.getByRole('group', { name: 'Documento' }).getByRole('button', { name: /RGS02/ }).click();
    await p.locator('.an-parte:not(:disabled)', { hasText: /Por entregar|Entregado/ }).first().click();
    ok(await si(p.locator('.docu .paginas canvas'), 45000), 'y el documento sale con él (ver captura)');
    await L.foto(p, 'r6_logo');
  },
  async tabla(b) {
    const p = await of(b),
      f = ficha(p);
    await L.va(p, 'fichas');
    await L.mas(p);
    await f.getByLabel('Nombre *').fill('Repaso inventado');
    await f.getByLabel('Qué añades').selectOption({ label: 'Tabla' });
    await f.locator('.mt-mas .b2').click();
    const e = f.locator('.mt-ed');
    await e.locator('textarea.mt-alta').fill('A1; Puerta norte\nA2; Puerta sur; sin luz');
    await e.locator('input').first().fill('Puertas');
    await p.screenshot({ path: __dirname + '/capturas/r6_tabla.png' });
    await f.getByRole('button', { name: 'Crear ficha' }).click();
    await avisa(p, 'Ficha guardada');
    ok(await si(p.locator('.mt-per', { hasText: 'Repaso inventado' })), 'ficha nueva con tabla');
    await p.locator('.mt-per', { hasText: 'Repaso inventado' }).click();
    ok(await si(f.getByText('Puertas')), 'y al abrirla está su tabla');
    const t = (await L.lista('aeropuertos/IBZ/tipos')).find((x) => val(x, 'nombre') === 'Repaso inventado');
    ok(/Puerta norte/.test(JSON.stringify(t)) && /Puerta sur/.test(JSON.stringify(t)), 'con sus dos filas');
    await p.screenshot({ path: __dirname + '/capturas/r6_tabla2.png' });
  },
  async dia(b) {
    const p = await of(b);
    await L.va(p, 'historico');
    await p.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: 'Vegetación' }).click();
    await p.getByRole('button', { name: /^Filtros/ }).click();
    await ficha(p).getByLabel('Situación').selectOption('hechos');
    await ficha(p).locator('footer .b1').click();
    await L.sinEl(p.locator('section.ficha'));
    await p.locator('.fa[data-k]', { hasText: /Desbroce Z-/ }).first().click();
    const t = await ficha(p).locator('h1').first().innerText();
    await L.pes(p, 'Ejecución');
    await ficha(p).locator('.hecho-el').getByRole('button', { name: 'Cambiar' }).click();
    const D = new Date(Date.parse(HOY) - 6 * 864e5).toISOString().slice(0, 10);
    await capa(p).getByLabel('Fecha').fill(D);
    await capa(p).locator('.b1').click();
    const visto = D.split('-').reverse().join('/');
    ok(await si(ficha(p).getByText('Hecho el ' + visto)), 'la ficha dice el día corregido');
    const z = t.match(/[ZVT]-\d+/)[0];
    await zona(p, z);
    ok(await hasta(async () => (await ficha(p).locator('.fa').allInnerTexts()).join(' ').includes(visto)), `corregir el día (${visto}) llega al historial de ${z}`);
  },
};
(async () => {
  const b = await L.abre();
  const todas = q.length ? q : Object.keys(R);
  const haz = (l) =>
    Promise.all(
      l.map(async (k) => {
        try {
          await R[k](b);
          console.log(k, 'hecho');
        } catch (e) {
          mal++;
          console.log('MAL', k, e.message.slice(0, 450));
          let i = 0;
          for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${__dirname}/capturas/r6_mal_${k}_${i++}.png` }).catch(() => {});
        }
      }),
    );
  await haz(todas.filter((k) => k !== 'reglas'));
  await haz(todas.filter((k) => k === 'reglas')); // sola: compara el estado de todas las zonas antes y después
  console.log(mal ? `${mal} fallos` : 'todo bien');
  await b.close();
})();
