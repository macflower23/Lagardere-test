// El Resumen: solo lo del aeropuerto elegido, y cada número es el de la lista que abre.
const L = require('./base.cjs'),
  V = require('./mapa.cjs'),
  { hasta, si } = L;
let mal = 0;
const ok = (c, t) => {
  console.log(c ? '  bien' : '  MAL ', t);
  if (!c) mal++;
};
const SITIO = { Vigo: 'VGO', Ibiza: 'IBZ' };
(async () => {
  const b = await L.abre();
  try {
    const c = await V.nuevo(b, { ancho: 1440, alto: 900 }),
      p = await L.oficina(c);
    p.setDefaultTimeout(30000);
    const h1 = () => p.locator('.lienzo h1.sr').first().innerText(),
      cuenta = (t) => /(\d+) de (\d+) hechos/.exec(t ?? '')?.[0] ?? 'nada',
      portada = async (ap) => {
        await L.va(p, 'inicio');
        await L.aer(p, SITIO[ap]);
        await p.waitForFunction(() => document.querySelectorAll('.barr button').length === 7 && document.querySelector('.cas b') && !/…/.test(document.querySelector('.res').textContent));
        await L.quieta(p);
      };
    for (const [ap, otro] of [
      ['Vigo', 'Ibiza'],
      ['Ibiza', 'Vigo'],
    ]) {
      await portada(ap);
      const ver = p.locator('.aten .ver');
      if ((await ver.getAttribute('aria-expanded')) !== 'true') await ver.click();
      await p.locator('.conts button').first().waitFor();
      // Hasta que no han contestado todas las consultas, no se compara nada
      ok(await hasta(async () => !/…/.test(await p.locator('.conts').innerText()), 20000), `${ap}: todas las cuentas cargadas`);
      const t = await p.locator('.lienzo').innerText();
      ok(!t.includes(otro) && !(ap === 'Ibiza' ? /Preventivos|Incidencias|Presupuestos/ : /Desbroce|Zonas|Vallado/).test(t), `${ap}: nada de ${otro}`);
      const lineas = await p.locator('.conts button:enabled').evaluateAll((l) => l.map((x) => ({ t: x.querySelector('span').textContent, n: x.querySelector('b').textContent })));
      ok(lineas.length > 2, `${ap}: ${lineas.length} cosas que piden atención`);
      for (const x of lineas) {
        await portada(ap);
        await p.locator('.conts button', { hasText: x.t }).first().click();
        const F = p.locator('section.ficha');
        await hasta(async () => (await F.count()) || (await h1().catch(() => 'Resumen')) !== 'Resumen');
        await L.quieta(p);
        if (/certificar/i.test(x.t)) ok((await h1()) === 'Certificación', `${ap}, ${x.t}: abre la certificación`);
        else if (await F.count()) {
          const n = await F.locator('.filas > *').evaluateAll((l) => l.reduce((a, f) => a + +(/(\d+) sin hacer/.exec(f.textContent)?.[1] ?? 1), 0));
          ok(n === +x.n, `${ap}, ${x.t}: ${x.n} en la portada, ${n} en la ventana`);
          await L.cierra(p);
        } else {
          for (let i = 0; i < 6 && (await p.locator('.lienzo .mas-l').count()); i++) await p.locator('.lienzo .mas-l').first().click();
          const n = await p.locator('.lienzo article[data-k]').count(),
            celda = p.locator('.total .cel[aria-pressed=true] b');
          ok(n === +x.n && (!(await celda.count()) || (await celda.first().innerText()) === x.n || x.t === 'Sin técnico'), `${ap}, ${x.t}: ${x.n} en la portada, ${n} en ${await p.locator('aside.barra nav [aria-current=page]').last().innerText()}`);
        }
      }
      // El globo de la cabecera, la banda y la ventana de «Mis tareas» dicen lo mismo
      await portada(ap);
      const banda = (await p.locator('.aten .arr p b').innerText()).trim(),
        tareas = p.locator('.cab').getByRole('button', { name: /^Mis tareas/ });
      ok((await tareas.getAttribute('aria-label')).includes(banda), `${ap}: ${banda} en la banda y en Mis tareas`);
      await tareas.click();
      const filas = p.locator('.cajon .filas').first().locator('.opt');
      // Los presupuestos llegan un momento después que los trabajos
      await L.hasta(async () => (await filas.count()) >= lineas.length, 15000);
      const razones = await filas.count();
      ok(razones >= lineas.length, `${ap}: Mis tareas tiene las mismas razones (${razones})`);
      await p.keyboard.press('Escape');
      await L.sinEl(p.locator('.cajon'));
      // Hoy y un día de la semana: la misma cuenta aquí y en la planificación
      const acceso = p.locator('.res > .acceso'),
        hoy = cuenta(await acceso.innerText());
      await acceso.click();
      ok(await hasta(async () => (await h1()) === 'Planificación' || (await p.locator('.tira').count()) > 0), `${ap}: Hoy abre el día`);
      await p.locator('.tira button').first().waitFor();
      const dice = (k) => p.locator('.tira button').evaluateAll((l, k) => (l.find((x) => (k === 'hoy' ? /hoy/.test(x.ariaLabel) : x.ariaLabel.includes(` ${k},`))) ?? {}).ariaLabel, k);
      ok(await hasta(async () => cuenta(await dice('hoy')) === hoy, 20000), `${ap}: hoy, ${hoy} también en la planificación (${await dice('hoy')})`);
      await portada(ap);
      // En rojo, los mismos días aquí y en la planificación
      const rojos = await p.locator('.barr button').evaluateAll((l) => l.flatMap((x, i) => (x.querySelector('.t-rojo') ? [i] : [])).join());
      const d = p.locator('.barr button').nth(1),
        de = await d.getAttribute('aria-label'),
        num = /\d+/.exec(de)[0];
      await d.click();
      await p.locator('.tira button').first().waitFor();
      ok(await hasta(async () => new RegExp(`\\b${num}\\b`).test(await p.locator('.fecha .cen b').innerText()), 20000), `${ap}: el martes abre el ${num}`);
      ok(await hasta(async () => cuenta(await dice(num)) === cuenta(de), 20000), `${ap}: ${de}; en la planificación, ${await dice(num)}`);
      const suyos = () => p.locator('.tira button').evaluateAll((l) => l.flatMap((x, i) => (x.querySelector('em.t-rojo') ? [i] : [])).join());
      ok(await hasta(async () => (await suyos()) === rojos, 20000), `${ap}: quedó mal los mismos días (${rojos || 'ninguno'}; en la planificación, ${(await suyos()) || 'ninguno'})`);
    }
    // Al entrar en un aeropuerto no sale una cifra a medias: el globo y la banda dan solo la buena, y a la vez
    await portada('Vigo');
    await p.evaluate(() => {
      window.pasos = [];
      const m = () => {
        const g = document.querySelector('.cab .t3 .globo')?.textContent ?? '',
          b = document.querySelector('.aten .arr p b')?.textContent ?? '',
          x = `${document.querySelector('.barra .aer [aria-pressed=true]').textContent.trim().slice(-3)} ${g}/${Number(b) > 99 ? '99+' : b}`;
        if (window.pasos.at(-1) !== x) window.pasos.push(x);
        requestAnimationFrame(m);
      };
      m();
    });
    for (const ap of ['Ibiza', 'Vigo', 'Ibiza']) await portada(ap);
    const pasos = await p.evaluate(() => window.pasos);
    ok(['VGO', 'IBZ'].every((ap) => new Set(pasos.filter((x) => x.startsWith(ap) && !x.endsWith(' /'))).size === 1) && pasos.every((x) => { const [g, n] = x.slice(4).split('/'); return g === n; }), `ninguna cifra a medias al cambiar de aeropuerto (${pasos.join(' · ')})`);
    // Lo abierto se recuerda al volver
    await portada('Vigo');
    ok((await p.locator('.aten .ver').getAttribute('aria-expanded')) === 'true', 'la banda sigue abierta al volver');
    await p.locator('.cas button', { hasText: 'Incidencias' }).click();
    ok(await si(p.getByRole('heading', { name: 'Estado de las incidencias' })), 'cada casilla cambia las barras de debajo');
    const e = c.errs.filter((x) => !/reading 'waiting'/.test(x)); // aquí no hay aplicación instalada: el mapa va sin ella
    if (e.length) ok(false, 'consola: ' + [...new Set(e)].join(' | '));
  } catch (e) {
    mal++;
    console.log('MAL', e.message.slice(0, 400));
    for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: __dirname + '/capturas/x-inicio.png' }).catch(() => {});
  }
  console.log(mal ? `${mal} fallos` : 'todo bien');
  await b.close();
})();
