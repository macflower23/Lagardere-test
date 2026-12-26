// Medidas en la página: contraste, letra, zona táctil, cortes, desbordes y altos iguales
window.mide = () => {
  const R = [],
    vis = (e) => {
      const r = e.getBoundingClientRect(),
        c = getComputedStyle(e);
      return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && +c.opacity > 0 && !e.closest('[hidden],.sr');
    };
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (c) => {
    cv.clearRect(0, 0, 1, 1);
    cv.fillStyle = c;
    cv.fillRect(0, 0, 1, 1);
    const d = cv.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const lum = ([r, g, b]) => {
    const f = (x) => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const mix = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  // Lo que está encima de todo: es lo que se mira y lo que se toca
  const ult = (s) => [...document.querySelectorAll(s)].filter(vis).at(-1),
    top = ult('dialog[open]') || ult('.camara,.plena') || ult('.menu') || ult('.crear') || ult('.cajon,.busco') || ult('section.ficha') || document.body;
  if (document.documentElement.scrollWidth > innerWidth + 1) R.push('PAGINA ANCHA ' + document.documentElement.scrollWidth);
  // Lo que agranda la zona de toque sin verse: un ::after o ::before puesto encima
  const mas = (e) => {
    let w = 0,
      h = 0;
    for (const q of ['::before', '::after']) {
      const a = getComputedStyle(e, q);
      if (a.content === 'none' || a.position !== 'absolute') continue;
      w = Math.max(w, parseFloat(a.width) || 0);
      h = Math.max(h, parseFloat(a.height) || 0);
    }
    return [w, h];
  };
  for (const e of top.querySelectorAll('*')) {
    if (!vis(e) || e.closest('svg')) continue;
    const c = getComputedStyle(e),
      t = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const q = (e.className || e.tagName) + '|' + (e.textContent.trim() || e.ariaLabel || '').slice(0, 24),
      r = e.getBoundingClientRect();
    if (t && e.tagName !== 'OPTION') {
      if (parseFloat(c.fontSize) < 12) R.push('LETRA ' + q);
      let fs = [],
        n = e;
      while (n) {
        const k = getComputedStyle(n),
          g = k.backgroundImage.match(/(?:rgba?|color)\([^)]*\)/g);
        if (g && k.backgroundImage.startsWith('linear')) {
          fs.push(g.map(rgb));
          break;
        }
        const x = rgb(k.backgroundColor);
        if (x[3] > 0) fs.push([x]);
        if (x[3] >= 0.999) break;
        n = n.parentElement;
      }
      const hoja = fs.at(-1) || [[255, 255, 255, 1]];
      let min = 99;
      for (let b of hoja) {
        for (const l of fs.slice(0, -1).reverse()) b = mix(l[0], b);
        const f = mix(rgb(c.color), b),
          a = lum(f),
          d = lum(b);
        min = Math.min(min, (Math.max(a, d) + 0.05) / (Math.min(a, d) + 0.05));
      }
      // Lo que no se puede usar, y las vistas de la cámara y del plano, que van sobre una foto
      if (min < 4.5 && !e.closest(':disabled,[aria-disabled=true]') && !e.closest('.mapa')) R.push('CONTRASTE ' + min.toFixed(2) + ' ' + q);
      if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && c.overflow !== 'visible') R.push('CORTE ' + q);
      // Un texto que se sale de su botón o de su celda
      const caja = e.closest('button,.pil,.et,.chip,.cel');
      if (caja && !e.closest('.una,.dosl,.mapa')) {
        const g = document.createRange();
        g.selectNodeContents(e);
        const x = g.getBoundingClientRect(),
          k = caja.getBoundingClientRect();
        if (x.width > 1 && (x.right > k.right + 1 || x.left < k.left - 1)) R.push(`SE SALE ${Math.round(x.width)} de ${Math.round(k.width)} ` + q);
      }
    }
    if (e.matches('button,input:not([type=checkbox]):not([type=file]),select,textarea,label:has(input[type=checkbox])') && !e.disabled) {
      const [aw, ah] = mas(e),
        w = Math.max(r.width, aw),
        h = Math.max(r.height, ah),
        raton = matchMedia('(pointer: fine)').matches,
        // En el ordenador el menú lateral y las barras de la semana van más juntos. Un enlace dentro de una frase mide lo que la frase. El buscador y los campos con su etiqueta alrededor se tocan enteros: mide su caja.
        vale = (raton && h >= 32 && e.closest('aside.barra nav,.barr')) || e.matches('.enl,.rotulo') || (e.matches('input') && e.closest('label,.busca,.unid,.med,.busco')?.getBoundingClientRect().height >= 47.5);
      if ((h < 47.5 || w < 44) && !vale) R.push(`TACTIL ${w | 0}x${h | 0} ` + q);
    }
    if (r.right > innerWidth + 1 && !e.closest('.mapa,.plano-v') && c.position !== 'fixed') {
      let x = e.parentElement; // lo que se desliza a los lados no se sale: se mueve
      while (x && !/auto|scroll/.test(getComputedStyle(x).overflowX)) x = x.parentElement;
      if (!x) R.push('FUERA ' + q);
    }
  }
  // Altos iguales: las tarjetas y las celdas de una misma lista, a la misma anchura
  for (const s of ['.act', '.tar', '.fact', '.man', '.tra', '.carta', '.fa', '.per:not(.sol)', '.cel', '.pes button', '.vis button', '.seg button', '.cas button', '.conts button', '.tira button', '.mes button', '.leyp button', '.pegada button']) {
    const G = new Map();
    for (const x of top.querySelectorAll(s)) {
      if (!vis(x)) continue;
      const r = x.getBoundingClientRect(),
        k = Math.round(r.width) + (x.matches('.extra') ? 'extra' : ''); // la extraordinaria enseña su texto entero: se compara con las suyas
      G.set(k, (G.get(k) ?? new Set()).add(Math.round(r.height)));
      if (x.scrollHeight > x.clientHeight + 1 && getComputedStyle(x).overflow !== 'visible') R.push(`NO CABE ${x.scrollHeight} en ${x.clientHeight} ${s}|${x.textContent.trim().slice(0, 24)}`);
    }
    for (const h of G.values()) if (h.size > 1) R.push('DESIGUAL ' + s + ' ' + [...h]);
  }
  // Las cifras de un total: en medio de su celda o, si un rótulo pide dos renglones, todas a la misma altura
  for (const x of top.querySelectorAll('.total .cel')) {
    if (!vis(x)) continue;
    const r = x.getBoundingClientRect(),
      b = x.querySelector('b').getBoundingClientRect(),
      s = x.querySelector('span').getBoundingClientRect(),
      junto = [...x.parentElement.children].filter((y) => Math.abs(y.getBoundingClientRect().top - r.top) < 2);
    if (!x.closest('.dos') && Math.abs(b.top - r.top - (r.bottom - s.bottom)) > 2) R.push(`DESCENTRADA ${Math.round(b.top - r.top)}/${Math.round(r.bottom - s.bottom)} ${s.width && x.textContent}`);
    if (junto.some((y) => Math.abs(y.querySelector('b').getBoundingClientRect().top - b.top) > 1)) R.push('CIFRAS DESIGUALES ' + x.textContent);
  }
  // Los rótulos de la pastilla, contra su curva y no contra su caja: 4 px de aire por lo menos, y entre uno y otro
  const pas = top === document.body && document.querySelector('.past');
  if (pas && vis(pas)) {
    const c = pas.getBoundingClientRect(),
      k = Math.min(parseFloat(getComputedStyle(pas).borderTopLeftRadius), c.height / 2);
    let antes = null;
    for (const b of pas.querySelectorAll('button')) {
      const n = [...b.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()),
        g = document.createRange();
      g.selectNodeContents(n);
      const t = g.getBoundingClientRect(),
        // La letra no llena su renglón: ni las altas ni la línea de abajo tocan el borde
        aire = Math.min(
          ...[t.left - c.left, c.right - t.right].flatMap((x) =>
            [t.top + 3 - c.top, c.bottom - t.bottom + 3.5].map((y) => (x < k && y < k ? k - Math.hypot(k - x, k - y) : Math.min(x, y)) - 1),
          ),
        );
      if (aire < 4) R.push(`CURVA ${aire.toFixed(1)} ${n.textContent}`);
      if (antes && t.left - antes.right < 4) R.push(`JUNTOS ${(t.left - antes.right).toFixed(1)} ${n.textContent}`);
      antes = t;
    }
  }
  return [...new Set(R)];
};
