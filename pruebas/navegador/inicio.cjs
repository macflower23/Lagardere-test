// La portada: cada número tiene que ser el de la lista que abre, en el aeropuerto activo y en el otro.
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
    const portada = async () => {
      await p.goto(L.URLB + '#/inicio');
      await p.waitForFunction(() => document.querySelectorAll('.de-uno').length === 2 && !document.querySelector('.de-uno .esq'));
      await p.waitForTimeout(300);
    };
    await portada();
    const lineas = await p.locator('.de-uno').evaluateAll((l) =>
      l.flatMap((a) =>
        [...a.querySelectorAll('button.lin-i:not(.tr-i):not(:disabled)')].map((x) => ({
          ap: a.getAttribute('aria-label'),
          t: x.querySelector('span:not(.tile)').textContent,
          n: x.querySelector('b').textContent,
        })),
      ),
    );
    for (const x of lineas) {
      await portada();
      await p.locator(`.de-uno[aria-label="${x.ap}"] button.lin-i`, { hasText: x.t }).first().click();
      if (!/^\d+$/.test(x.n)) {
        await p.waitForTimeout(600);
        ok((await p.locator('.barra h1').innerText()) === 'Certificación', `${x.ap}, ${x.t}: abre la certificación`);
        continue;
      }
      const v = p.locator(x.t.startsWith('Zonas') ? '.kpis [aria-pressed=true] b' : '.kpis .sum b');
      await v.waitFor();
      await p.waitForTimeout(600);
      const n = await v.innerText();
      ok(
        n === x.n && (await p.locator('.lado .seg [aria-pressed=true]').innerText()).includes(x.ap),
        `${x.ap}, ${x.t}: ${x.n} en la portada, ${n} en la lista`,
      );
    }
    await portada();
    const otro = p
        .locator('.de-uno')
        .filter({ hasNot: p.locator(`[aria-label="nada"]`) })
        .last(),
      t = await otro.locator('.tr-i strong').first().innerText();
    await otro.locator('.tr-i').first().click();
    await p.locator('.ficha').waitFor();
    await p.waitForTimeout(1200);
    ok((await p.locator('.ficha').innerText()).includes(t), 'abre un trabajo del otro aeropuerto: ' + t);
  } catch (e) {
    mal++;
    console.log('MAL', e.message.slice(0, 400));
  }
  console.log(mal ? `${mal} fallos` : 'todo bien');
  await b.close();
})();
