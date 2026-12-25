// La portada: solo lo del aeropuerto elegido, y cada número es el de la lista que abre.
const L = require('./base.cjs'),
  V = require('./mapa.cjs');
let mal = 0;
const ok = (c, t) => {
  console.log(c ? '  bien' : '  MAL ', t);
  if (!c) mal++;
};
(async () => {
  const b = await L.abre();
  try {
    const p = await L.oficina(await V.nuevo(b, { ancho: 1440, alto: 900 }));
    p.setDefaultTimeout(8000);
    const de = { Vigo: 'VGO', Ibiza: 'IBZ' },
      cuadro = (t) => p.locator(`.cuadro[aria-label="${t}"]`),
      portada = async (ap) => {
        await p.goto(L.URLB + '#/inicio');
        await p.locator('.lado .seg button', { hasText: de[ap] }).click();
        await p.waitForFunction((ap) => document.querySelector('.barra h1')?.textContent === ap && document.querySelectorAll('.dias-i small:not(:empty)').length === 7, ap);
        await p.waitForTimeout(400);
      };
    for (const [ap, otro] of [
      ['Vigo', 'Ibiza'],
      ['Ibiza', 'Vigo'],
    ]) {
      await portada(ap);
      const t = await p.locator('.lienzo').innerText();
      ok(!t.includes(otro) && !(ap === 'Ibiza' ? /Preventivos|Incidencias|Presupuestos/ : /Desbroce|Zonas|Vallado/).test(t), `${ap}: nada de ${otro}`);
      const lineas = await cuadro('Pendiente de ti')
        .locator('button.lin')
        .evaluateAll((l) => l.map((x) => ({ t: x.querySelector('strong').textContent, n: x.querySelector('b').textContent })));
      for (const x of lineas) {
        await portada(ap);
        await cuadro('Pendiente de ti').locator('button.lin', { hasText: x.t }).first().click();
        await p.waitForTimeout(500);
        if (/certific/i.test(x.t)) ok((await p.locator('.barra h1').innerText()) === 'Certificación', `${ap}, ${x.t}: abre la certificación`);
        else if (x.t.startsWith('Zonas')) {
          await p.locator('.kpis [aria-pressed=true] b').waitFor();
          ok((await p.locator('.kpis [aria-pressed=true] b').innerText()) === x.n, `${ap}, ${x.t}: ${x.n} en la portada y en la lista`);
        } else {
          const n = await p.locator('.ficha .filas-h .fila').evaluateAll((l) => l.reduce((a, f) => a + (+(/^(\d+) días$/.exec(f.querySelector('.pil')?.textContent.trim() ?? '')?.[1] ?? 1)), 0));
          ok(n === +x.n, `${ap}, ${x.t}: ${x.n} en la portada, ${n} en la lista`);
        }
        if (await p.locator('.ficha .red').count()) await p.locator('.ficha .red').first().click();
      }
      await portada(ap);
      const hoy = await p.locator('button.cabeza-d .num').innerText();
      await p.locator('button.cabeza-d').click();
      await p.waitForFunction(() => document.querySelector('.barra h1')?.textContent === 'Planificación');
      await p.waitForTimeout(500);
      ok((await p.locator('.cabeza-d .num').innerText()) === hoy, `${ap}: hoy, ${hoy} también en la planificación`);
      await portada(ap);
      const d = p.locator('.dias-i button').nth(1),
        x = await d.locator('small').innerText(),
        num = await d.locator('b').innerText();
      await d.click();
      await p.waitForSelector('.cuadros');
      await p.waitForTimeout(500);
      ok(new RegExp(` ${num} de `).test(await p.locator('.cabeza-d h2').innerText()), `${ap}: el martes abre el ${num} (${x})`);
    }
  } catch (e) {
    mal++;
    console.log('MAL', e.message.slice(0, 400));
  }
  console.log(mal ? `${mal} fallos` : 'todo bien');
  await b.close();
})();
