// Medidas en la página: contraste, letra, zona táctil, cortes y desbordes
window.mide = () => {
  const R = [],
    vis = (e) => {
      const r = e.getBoundingClientRect(),
        c = getComputedStyle(e);
      return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && +c.opacity > 0 && !e.closest('[hidden]');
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
  const top = document.querySelector('dialog[open]') || document.querySelector('.cam') || [...document.querySelectorAll('.ficha')].at(-1) || document.body;
  for (const e of top.querySelectorAll('*')) {
    if (!vis(e) || e.closest('svg')) continue;
    const c = getComputedStyle(e),
      t = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const q = (e.className || e.tagName) + '|' + e.textContent.trim().slice(0, 24);
    if (t) {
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
      const seg = e.closest('.seg [aria-pressed=true]');
      let min = 99;
      if (!seg || !document.querySelector('.seg.est')?.contains(e))
        for (let b of hoja) {
          for (const l of fs.slice(0, -1).reverse()) b = mix(l[0], b);
          const f = mix(rgb(c.color), b),
            a = lum(f),
            d = lum(b);
          min = Math.min(min, (Math.max(a, d) + 0.05) / (Math.min(a, d) + 0.05));
        }
      const disabled = e.closest(':disabled');
      if (min < 4.5 && !disabled && !e.closest('.mov s')) R.push('CONTRASTE ' + min.toFixed(2) + ' ' + q);
      if (e.scrollWidth > e.clientWidth + 1 && c.overflow !== 'visible') R.push('CORTE ' + q);
    }
    if (e.matches('button,input:not([type=checkbox]):not([type=file]),select,textarea,label:has(input[type=checkbox])')) {
      const r = e.getBoundingClientRect();
      if ((r.height < 47.5 || r.width < 44) && !(e.closest('.lado nav') && r.height >= 43.5 && matchMedia('(pointer: fine)').matches) && !e.closest('.bus') && !e.matches('.rotulo')) R.push(`TACTIL ${r.width | 0}x${r.height | 0} ` + q);
    }
    if (e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.lado nav') && !e.closest('.mapa') && c.position !== 'fixed') R.push('FUERA ' + q);
  }
  for (const s of ['.pila .tar', '.it', '.kpis button', '.seg button'])
    for (const g of new Set([...top.querySelectorAll(s)].map((x) => x.parentElement))) {
      const h = new Set(
        [...g.children]
          .filter((x) => x.matches(s.split(' ').at(-1)) && vis(x) && !x.matches('.fija'))
          .map((x) => Math.round(x.getBoundingClientRect().height * 2) / 2 + 'x' + Math.round(x.getBoundingClientRect().width)),
      );
      if (h.size > 1 && !(s === '.kpis button' && innerWidth < 1001)) R.push('DESIGUAL ' + s + ' ' + [...h]);
    }
  return [...new Set(R)];
};
