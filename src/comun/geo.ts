// Medidas sobre el terreno. Los puntos van seguidos, latitud y longitud: [lat, lng, lat, lng…].
export type Puntos = number[];
export interface Sitio { lat: number; lng: number }
type XY = [number, number];

const R = 111_320, RAD = Math.PI / 180;
export const pares = (p: Puntos): Sitio[] => Array.from({ length: Math.floor(p.length / 2) }, (_, i) => ({ lat: p[i * 2]!, lng: p[i * 2 + 1]! }));
/** Metros al este y al norte de un origen. A escala de aeropuerto el error es despreciable. */
export const aMetros = (s: Sitio, o: Sitio): XY => [(s.lng - o.lng) * R * Math.cos(o.lat * RAD), (s.lat - o.lat) * R];
export const deMetros = ([x, y]: XY, o: Sitio): Sitio => ({ lat: o.lat + y / R, lng: o.lng + x / (R * Math.cos(o.lat * RAD)) });
const areaXY = (l: XY[]) => { let a = 0; for (let i = 0; i < l.length; i++) { const [x1, y1] = l[i]!, [x2, y2] = l[(i + 1) % l.length]!; a += x1 * y2 - x2 * y1; } return Math.abs(a / 2); };
const enXY = (p: Puntos) => { const l = pares(p), o = l[0]!; return { o, xy: l.map((s) => aMetros(s, o)) }; };
export const superficie = (p: Puntos): number => (p.length < 6 ? 0 : areaXY(enXY(p).xy));
export const longitud = (p: Puntos): number => { const { xy } = enXY(p); let m = 0; for (let i = 1; i < xy.length; i++) m += Math.hypot(xy[i]![0] - xy[i - 1]![0], xy[i]![1] - xy[i - 1]![1]); return m; };
const dentroXY = ([px, py]: XY, l: XY[]) => { let d = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [xi, yi] = l[i]!, [xj, yj] = l[j]!; if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) d = !d; } return d; };
export const dentro = (s: Sitio, p: Puntos): boolean => p.length >= 6 && dentroXY([s.lng, s.lat], pares(p).map((q) => [q.lng, q.lat]));
export const centro = (p: Puntos): Sitio => { const l = pares(p), n = l.length || 1; return { lat: l.reduce((a, s) => a + s.lat, 0) / n, lng: l.reduce((a, s) => a + s.lng, 0) / n }; };

/** Un sitio cómodo para el nombre: dentro del contorno y lejos de los bordes. */
export function sitioNombre(p: Puntos, linea = false): Sitio {
  const { o, xy } = enXY(p);
  if (linea) {
    let falta = longitud(p) / 2;
    for (let i = 1; i < xy.length; i++) { const a = xy[i - 1]!, b = xy[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d >= falta && d > 0) return deMetros([a[0] + ((b[0] - a[0]) * falta) / d, a[1] + ((b[1] - a[1]) * falta) / d], o); falta -= d; }
    return o;
  }
  const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const borde = ([px, py]: XY) => { let m = Infinity; for (let i = 0; i < xy.length; i++) { const a = xy[i]!, b = xy[(i + 1) % xy.length]!, dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy)); } return m; };
  let mejor: XY = aMetros(centro(p), o), d = dentroXY(mejor, xy) ? borde(mejor) : -1;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) { const q: XY = [x0 + (w * i) / 16, y0 + (h * j) / 16]; if (dentroXY(q, xy)) { const b = borde(q); if (b > d * 1.05) { d = b; mejor = q; } } }
  return deMetros(mejor, o);
}

/* ---------- Malla de cuadros para pintar lo desbrozado ---------- */
/** Lado del cuadro, en metros. En zonas enormes crece para no pasar de dos mil cuadros. */
export const LADO = 20;
const MAX_CUADROS = 2000;
export interface Cuadro { k: string; m2: number; puntos: Puntos; medio: Sitio }
export interface Malla { cuadros: Cuadro[]; en: (s: Sitio) => string | null }

const recorta = (l: XY[], f: (p: XY) => number): XY[] => {
  const s: XY[] = [];
  for (let i = 0; i < l.length; i++) { const a = l[i]!, b = l[(i + 1) % l.length]!, fa = f(a), fb = f(b); if (fa >= 0) s.push(a); if (fa >= 0 !== fb >= 0) { const t = fa / (fa - fb); s.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } }
  return s;
};
const memo = new Map<string, Malla>();
/** La malla sale solo del contorno, alineada con su lado más largo: el mismo contorno da siempre los mismos cuadros. */
export function malla(p: Puntos): Malla {
  const clave = p.join(), ya = memo.get(clave);
  if (ya) return ya;
  const { o, xy } = enXY(p);
  let largo = -1, ang = 0;
  for (let i = 0; i < xy.length; i++) { const a = xy[i]!, b = xy[(i + 1) % xy.length]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l > largo) { largo = l; ang = Math.atan2(dy, dx); } }
  const c = Math.cos(ang), s = Math.sin(ang), gira = ([x, y]: XY): XY => [x * c + y * s, y * c - x * s], vuelve = ([u, v]: XY): XY => [u * c - v * s, u * s + v * c];
  const uv = xy.map(gira), us = uv.map((q) => q[0]), vs = uv.map((q) => q[1]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const lado = Math.max(LADO, Math.sqrt(((u1 - u0) * (v1 - v0)) / MAX_CUADROS)), cols = Math.max(1, Math.ceil((u1 - u0) / lado)), filas = Math.max(1, Math.ceil((v1 - v0) / lado)), cuadros: Cuadro[] = [];
  for (let f = 0; f < filas; f++) for (let k = 0; k < cols; k++) {
    const a = u0 + k * lado, b = Math.min(u1, a + lado), d = v0 + f * lado, e = Math.min(v1, d + lado);
    const q = recorta(recorta(recorta(recorta(uv, (z) => z[0] - a), (z) => b - z[0]), (z) => z[1] - d), (z) => e - z[1]), m2 = areaXY(q);
    if (q.length < 3 || m2 < 0.01) continue;
    const puntos = q.flatMap((z) => { const w = deMetros(vuelve(z), o); return [w.lat, w.lng]; });
    cuadros.push({ k: `${f}_${k}`, m2, puntos, medio: deMetros(vuelve([q.reduce((x, z) => x + z[0], 0) / q.length, q.reduce((x, z) => x + z[1], 0) / q.length]), o) });
  }
  const hay = new Set(cuadros.map((x) => x.k));
  const m: Malla = { cuadros, en: (w) => { const [u, v] = gira(aMetros(w, o)), k = `${Math.floor((v - v0) / lado)}_${Math.floor((u - u0) / lado)}`; return hay.has(k) ? k : null; } };
  if (memo.size > 400) memo.clear();
  memo.set(clave, m);
  return m;
}
/** Cuadros que no cuentan porque los lleva otra zona más pequeña dibujada encima. */
export const tapados = (p: Puntos, encima: Puntos[]): string[] => { const m = superficie(p), l = encima.filter((q) => superficie(q) < m); return l.length ? malla(p).cuadros.filter((c) => l.some((q) => dentro(c.medio, q))).map((c) => c.k) : []; };

/** «3:0-5,7;4:2» en vez de cientos de claves sueltas. */
export function junta(ks: Iterable<string>): string {
  const F = new Map<number, number[]>();
  for (const k of ks) { const [f, c] = k.split('_').map(Number) as [number, number]; F.set(f, [...(F.get(f) ?? []), c]); }
  return [...F].sort(([a], [b]) => a - b).map(([f, l]) => { l.sort((a, b) => a - b); const r: string[] = []; for (let i = 0; i < l.length; i++) { const a = l[i]!; while (l[i + 1] === l[i]! + 1) i++; r.push(l[i] === a ? `${a}` : `${a}-${l[i]}`); } return `${f}:${r.join()}`; }).join(';');
}
export function separa(t: string): Set<string> {
  const s = new Set<string>();
  for (const f of t ? t.split(';') : []) { const [n, r] = f.split(':') as [string, string]; for (const x of r.split(',')) { const [a, b = a] = x.split('-').map(Number) as [number, number?]; for (let i = a; i <= b! && s.size < 4000; i++) s.add(`${n}_${i}`); } }
  return s;
}
/** Dos personas pintan la misma zona: de lo mío solo se lleva lo que he cambiado yo, encima de lo que ya haya. */
export function mezcla(antes: string, mio: string, actual: string): string {
  if (antes === actual) return mio;
  const A = separa(antes), M = separa(mio), R = separa(actual);
  for (const k of M) if (!A.has(k)) R.add(k);
  for (const k of A) if (!M.has(k)) R.delete(k);
  return junta(R);
}
export const esJunto = (v: unknown): v is string => typeof v === 'string' && v.length < 30_000 && /^(\d{1,4}:\d{1,4}(-\d{1,4})?(,\d{1,4}(-\d{1,4})?)*(;(?!$)|$))*$/.test(v);

/* ---------- Un sitio suelto, como texto ---------- */
export const ponSitio = (s: Sitio): string => `${s.lat.toFixed(6)},${s.lng.toFixed(6)}`;
export function leeSitio(v: unknown): Sitio | null {
  const m = typeof v === 'string' ? /^(-?\d{1,2}\.\d{1,8}),(-?\d{1,3}\.\d{1,8})$/.exec(v) : null;
  return m && Math.abs(Number(m[1])) <= 90 && Math.abs(Number(m[2])) <= 180 ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
}
export const esPuntos = (v: unknown, minimo: number): v is Puntos => Array.isArray(v) && v.length % 2 === 0 && v.length >= minimo * 2 && v.length <= 400 && v.every((x, i) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= (i % 2 ? 180 : 90));
