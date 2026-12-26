// El plano: foto aérea girada con la pista, zonas, vallados, avisos y lo desbrozado. Se mueve con un dedo, dos, rueda o teclado.
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { diasEntre } from '../comun/fechas.ts';
import { dentro, LADO, malla, pares, separa, sitioNombre, superficie, leeSitio, type Puntos, type Sitio } from '../comun/geo.ts';
import { CATEGORIA, NIVEL, porCuadro, situa, type CategoriaZ, type Nivel, type Zona } from '../comun/vegetacion.ts';
import { Ic, type Icono } from './iconos.tsx';
import { useEstado } from './nucleo.ts';

/* ---------- Cuentas del plano ---------- */
const Z0 = 18, MUNDO = 256 * 2 ** Z0, MIN = 13, MAX = 20.5;
type XY = [number, number];
const mundo = (s: Sitio): XY => { const n = Math.sin((s.lat * Math.PI) / 180); return [((s.lng + 180) / 360) * MUNDO, (0.5 - Math.log((1 + n) / (1 - n)) / (4 * Math.PI)) * MUNDO]; };
const tierra = ([x, y]: XY): Sitio => ({ lng: (x / MUNDO) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / MUNDO))) * 180) / Math.PI });
export interface VistaM { x: number; y: number; z: number }
const guardadas = new Map<string, VistaM>();

export const COLOR_N: Record<Nivel, string> = { limite: '#FF5A52', toca: '#FFB938', pronto: '#62A0FF', bien: '#7BDB4E' };
export const COLOR_C: Record<CategoriaZ, string> = { pista: '#B58CFF', critica: '#36D0E0', tango: '#FFB938', campo: '#7BDB4E', vallado: '#FF86C2', edificios: '#62A0FF', expropiadas: '#C6D0D4', exterior: '#D69A5B', otros: '#FFFFFF' };
export const ICONO_N: Record<Nivel, Icono> = { limite: 'alerta', toca: 'hora', pronto: 'plan', bien: 'ok' };
export type Por = 'estado' | 'categoria';
export interface Pin { id: string; sitio: Sitio; i: Icono; c: string; t: string; haz?: () => void }
export interface Pinta { zona: Zona; S: Set<string>; bloq: Set<string>; con: 'pinta' | 'borra' | 'mueve'; cambia: (k: string[], pon: boolean) => void }
export interface Dibujo { puntos: Puntos; cerrado: boolean; pon?: (p: Puntos) => void; /** Se arrastran los puntos y se añaden otros en medio */ mueve?: boolean }
export interface PropsMapa {
  zonas: Zona[]; por?: Por; sel?: string | null; marcadas?: ReadonlySet<string>; pines?: Pin[]; nombres?: boolean; pinta?: Pinta; dibujo?: Dibujo; yo?: { sitio: Sitio; precision: number } | null;
  toca?: (z: Zona | null, s: Sitio) => void; /** Al abrirse o al cambiar, encuadra esto */ encuadra?: { k: string; puntos: Puntos } | null; /** Lleva el plano hasta esa zona, sin acercarlo, si no se ve entera */ busca?: { k: number; id: string } | null; recuerda?: boolean; children?: ReactNode; quieto?: boolean; nombre?: string;
  /** Tocar el plano dice un sitio, no una zona. Es lo que hace Intro en la cruz: «pone el nombre» */ aqui?: string;
  /** Las que no coinciden con el filtro: se ven apagadas y no se tocan */ tenues?: ReadonlySet<string>; /** «Dónde estoy», con los demás mandos */ mira?: { on: boolean; toca: () => void };
}

/* ---------- Foto aérea del Instituto Geográfico Nacional ---------- */
const capa = (z: number, x: number, y: number) => `https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix=${z}&TileCol=${x}&TileRow=${y}`;
let conCors = true;
const lado = (z: number) => 256 * 2 ** (Z0 - z);
const cuales = ([x0, y0, x1, y1]: [number, number, number, number], z: number): [number, number][] => { const l = lado(z), r: [number, number][] = []; for (let y = Math.floor(y0 / l); y <= Math.floor(y1 / l); y++) for (let x = Math.floor(x0 / l); x <= Math.floor(x1 / l); x++) r.push([x, y]); return r; };
/** Cada foto mide en la página lo que se ve: 256 px, y 1024 la de debajo. Dibujada a tamaño de mapa y encogida después mediría miles, y un iPhone cierra la página. */
const Loseta = memo(function Loseta({ z, x, y, o, n }: { z: number; x: number; y: number; o: XY; /** El detalle de encima, en el que se mide */ n: number }) {
  const [mal, ponMal] = useState(0), l = 256 * 2 ** (n - z), f = 2 ** (n - Z0);
  if (mal > 1) return null;
  return <img src={capa(z, x, y)} alt="" draggable={false} {...(conCors && !mal && { crossOrigin: 'anonymous' as const })} style={{ left: x * l - o[0] * f, top: y * l - o[1] * f, width: l * 1.002, height: l * 1.002 }} onLoad={(e) => e.currentTarget.classList.add('ya')} onError={() => { if (!mal && navigator.onLine) conCors = false; ponMal(mal + 1); }} />;
});
/** Deja en el móvil las fotos de todas las zonas, del aeropuerto entero hasta poder ver un vallado. */
export async function llevaFotos(Z: Zona[]) {
  if (!Z.length || !('caches' in window) || !navigator.serviceWorker?.controller) return;
  const P = Z.flatMap((z) => pares(z.puntos)).map(mundo), xs = P.map((q) => q[0]), ys = P.map((q) => q[1]), m = 200, caja: [number, number, number, number] = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m], c = await caches.open('plano-1');
  for (const z of [14, 15, 16, 17]) for (const [x, y] of cuales(caja, z).slice(0, 220)) { const u = capa(z, x, y); if (await c.match(u)) continue; try { if (!(await fetch(u)).ok) return; } catch { return; } }
}

/* ---------- Dibujo de las zonas ---------- */
const traza = (p: Puntos, o: XY, cierra: boolean) => pares(p).map((s, i) => { const [x, y] = mundo(s); return `${i ? 'L' : 'M'}${(x - o[0]).toFixed(1)} ${(y - o[1]).toFixed(1)}`; }).join('') + (cierra ? 'Z' : '');
const Trama = ({ id, t, c, k }: { id: string; t: Zona['trama']; c: string; k: number }) => <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform={`scale(${1 / k})`}>{t === 'rayas' ? <path d="M-2 12 12-2M-2 2 2-2M8 12l4-4" stroke={c} strokeWidth="2" /> : t === 'puntos' ? <circle cx="5" cy="5" r="1.8" fill={c} /> : <path d="M0 5h10M5 0v10" stroke={c} strokeWidth="1.5" />}</pattern>;
const Formas = memo(function Formas({ zonas, por, sel, marcadas, o, hoy, cuadros, kt, apaga, tenues }: { zonas: Zona[]; por: Por; sel: string | null; marcadas: ReadonlySet<string> | undefined; o: XY; hoy: string; cuadros: boolean; kt: number; apaga: boolean; tenues: ReadonlySet<string> | undefined }) {
  const cfg = useEstado().cfgVeg;
  return <>{zonas.map((z) => {
    if (z.clase === 'senal') return null;
    const n = situa(z, hoy, cfg).nivel, c = por === 'estado' ? COLOR_N[n] : COLOR_C[z.categoria], v = z.clase === 'vallado', d = traza(z.puntos, o, !v), s = sel === z.id, m = !!marcadas?.has(z.id), tr = z.trama !== 'liso' && !v;
    return <g key={z.id} opacity={tenues?.has(z.id) ? 0.2 : apaga && !s ? 0.35 : 1}>
      {tr && <defs><Trama id={`tr-${z.id}`} t={z.trama} c={c} k={kt} /></defs>}
      {!v && <path d={d} fill={tr ? `url(#tr-${z.id})` : c} fillOpacity={m ? 0.62 : tr ? Math.min(1, (z.fuerza / 100) * 2) : z.fuerza / 100} />}
      {!v && (cuadros || (s && !apaga)) && <Hechos z={z} o={o} hoy={hoy} />}
      <path className="hal" d={d} strokeWidth={s || m ? 9 : v ? 7 : 5} /><path className="lin" d={d} stroke={s ? '#fff' : c} strokeWidth={s || m ? 5 : v ? 4 : 2.5} strokeDasharray={(v ? n !== 'bien' : n === 'pronto' && por === 'estado') ? '10 7' : undefined} />
    </g>;
  })}</>;
});
/** Lo desbrozado, más claro cuanto más tiempo hace. */
function Hechos({ z, o, hoy }: { z: Zona; o: XY; hoy: string }) {
  const cfg = useEstado().cfgVeg, l = useMemo(() => { const C = porCuadro(z), F = separa(z.fuera), r = ['', '', '']; if (C.size) for (const q of malla(z.puntos).cuadros) { const h = C.get(q.k); if (!h || F.has(q.k)) continue; const e = diasEntre(h.dia, hoy) / cfg.caduca; if (e < 1) r[Math.min(2, Math.max(0, Math.floor(e * 3)))] += traza(q.puntos, o, true); } return r; }, [z, o, hoy, cfg.caduca]);
  return <>{l.map((d, i) => d && <path key={i} d={d} fill="#4FE01F" fillOpacity={[0.55, 0.38, 0.22][i]} stroke="#103A00" strokeOpacity=".35" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}</>;
}
function Pintado({ p, o, n }: { p: Pinta; o: XY; n: string }) {
  const { zona: z, S, bloq } = p, l = useMemo(() => { const F = separa(z.fuera), r = { si: '', no: '', ya: '' }; for (const q of malla(z.puntos).cuadros) if (!F.has(q.k)) r[S.has(q.k) ? 'si' : bloq.has(q.k) ? 'ya' : 'no'] += traza(q.puntos, o, true); return r; }, [z, o, n, bloq]);
  return <><path d={l.no} fill="#fff" fillOpacity=".1" stroke="#fff" strokeOpacity=".7" strokeWidth="1" vectorEffect="non-scaling-stroke" /><path d={l.ya} fill="#62A0FF" fillOpacity=".45" stroke="#fff" strokeWidth="1" vectorEffect="non-scaling-stroke" /><path d={l.si} fill="#4FE01F" fillOpacity=".7" stroke="#0E3300" strokeWidth="1.2" vectorEffect="non-scaling-stroke" /></>;
}

/** Por dónde se corre un rótulo que no cabe en su sitio, de más cerca a más lejos. */
const SITIOS: XY[] = [0, -44, 44, -88, 88, -150, 150].flatMap((x) => [0, -18, 18, -34, 34].map((y): XY => [x, y])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
export function Mapa({ zonas, por = 'estado', sel = null, marcadas, pines = [], nombres = true, pinta, dibujo, yo, toca, encuadra, busca, recuerda, children, quieto = false, nombre = 'Plano', tenues, mira, aqui }: PropsMapa) {
  const s = useEstado(), caja = useRef<HTMLDivElement>(null), [tam, ponTam] = useState<XY>([0, 0]), cfg = s.cfgVeg.mapa, giro = (cfg.giro * Math.PI) / 180, cos = Math.cos(giro), sin = Math.sin(giro);
  const o = useMemo<XY>(() => mundo(cfg), [cfg.lat, cfg.lng]), [v0, ponV] = useState<VistaM | null>(null), pide = useRef(''), dedos = useRef(new Map<number, { x: number; y: number }>()), arr = useRef<{ x: number; y: number; t: number; movido: boolean; punto: number | null }>({ x: 0, y: 0, t: 0, movido: false, punto: null }), ult = useRef(0), ultK = useRef<string | null>(null), [trazo, ponTrazo] = useState(0), [conT, ponConT] = useState(false), [cogido, ponCogido] = useState<number | null>(null), idA = useId();
  // La vista se guarda respecto al origen de la configuración: si llega después o cambia, se encuadra otra vez.
  const clave = `${s.ap}|${cfg.lat}|${cfg.lng}|${cfg.giro}`, v = v0 ?? { x: 0, y: 0, z: cfg.z }, k = 2 ** (v.z - Z0), W = tam[0], A = tam[1], vv = useRef(v);
  vv.current = v;
  /** Lo que está encuadrado mientras nadie mueva el plano. Si cambia de tamaño se vuelve a encuadrar: el plano entero no se queda cortado. */
  const marco = useRef<'entrada' | 'todo' | Puntos | null>(null), medida = useRef('');
  const pon = useCallback((f: (a: VistaM) => VistaM, que: typeof marco.current = null) => { marco.current = que; ponV((a) => { const n = f(a ?? { x: 0, y: 0, z: cfg.z }), z = Math.min(MAX, Math.max(MIN, n.z)), L = 40_000, r = { x: Math.min(L, Math.max(-L, n.x)), y: Math.min(L, Math.max(-L, n.y)), z }; if (recuerda) { if (que === 'entrada' || que === 'todo') guardadas.delete(clave); else guardadas.set(clave, r); } return r; }); }, [clave, recuerda, cfg.z]);
  useLayoutEffect(() => { const c = caja.current!, m = () => ponTam([c.clientWidth, c.clientHeight]), r = new ResizeObserver(m); m(); r.observe(c); return () => r.disconnect(); }, []);
  const cabe = useCallback((p: Puntos, ancho = 0.82, alto = 0.74): VistaM => {
    const l = pares(p).map((q) => { const [x, y] = mundo(q), a = x - o[0], b = y - o[1]; return [a * cos - b * sin, a * sin + b * cos] as XY; }), xs = l.map((q) => q[0]), ys = l.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return { x: cx * cos + cy * sin, y: -cx * sin + cy * cos, z: Math.min(18.6, Z0 + Math.log2(Math.min((W * ancho) / Math.max(40, x1 - x0), (A * alto) / Math.max(40, y1 - y0)))) };
  }, [W, A, o, cos, sin]);
  /** Al abrir: el aeropuerto entero. En un móvil los nombres se pisarían, así que se empieza por la pista, de cerca. */
  const entrada = (P: Puntos): VistaM => { const todo = cabe(P, 0.9, 0.86), pista = zonas.filter((z) => z.categoria === 'pista').flatMap((z) => z.puntos); if (W > 700) return todo; const c = pista.length ? cabe(pista) : todo; return { x: c.x * 0.6 + todo.x * 0.4, y: c.y * 0.6 + todo.y * 0.4, z: Math.min(17, todo.z + 1.55) }; };
  useEffect(() => {
    if (!W || !A) return;
    const q = `${clave}|${encuadra?.k ?? 'todo'}`, P = zonas.flatMap((z) => z.puntos), M = marco.current, otra = medida.current !== `${W}|${A}`;
    medida.current = `${W}|${A}`;
    if (encuadra && pide.current !== q) { pide.current = q; return pon(() => cabe(encuadra.puntos), encuadra.puntos); }
    if (pide.current.startsWith(clave)) { if (otra && M && (P.length || Array.isArray(M))) pon(() => (M === 'entrada' ? entrada(P) : M === 'todo' ? cabe(P, 0.9, 0.86) : cabe(M)), M); return; }
    const g = recuerda ? guardadas.get(clave) : undefined;
    if (g) { pide.current = q; ponV(g); } else if (P.length) { pide.current = q; pon(() => entrada(P), W > 700 ? 'todo' : 'entrada'); } else ponV((a) => a ?? { x: 0, y: 0, z: cfg.z });
  }, [W, A, encuadra?.k, zonas.length, clave]);
  const aPant = (q: Sitio): XY => { const [x, y] = mundo(q), a = (x - o[0] - v.x) * k, b = (y - o[1] - v.y) * k; return [W / 2 + a * cos - b * sin, A / 2 + a * sin + b * cos]; };
  const aLocal = (px: number, py: number): XY => { const w = vv.current, kk = 2 ** (w.z - Z0), a = (px - W / 2) / kk, b = (py - A / 2) / kk; return [a * cos + b * sin + w.x, -a * sin + b * cos + w.y]; };
  const aSitio = (px: number, py: number): Sitio => { const [x, y] = aLocal(px, py); return tierra([x + o[0], y + o[1]]); };
  const en = (e: { clientX: number; clientY: number }): XY => { const r = caja.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const corre = (dx: number, dy: number) => pon((a) => { const kk = 2 ** (a.z - Z0), x = dx / kk, y = dy / kk; return { ...a, x: a.x - (x * cos + y * sin), y: a.y - (-x * sin + y * cos) }; });
  /** Acercar dejando quieto el punto que se señala. */
  const zoom = (d: number, px = W / 2, py = A / 2) => pon((a) => { const z = Math.min(MAX, Math.max(MIN, a.z + d)), k0 = 2 ** (a.z - Z0), k1 = 2 ** (z - Z0), dx = px - W / 2, dy = py - A / 2, u = dx * cos + dy * sin, w = -dx * sin + dy * cos; return { x: a.x + u / k0 - u / k1, y: a.y + w / k0 - w / k1, z }; });
  useEffect(() => { const c = caja.current!, r = (e: WheelEvent) => { if (quieto) return; e.preventDefault(); const q = en(e); zoom(Math.max(-0.6, Math.min(0.6, -e.deltaY / 320)), q[0], q[1]); }; c.addEventListener('wheel', r, { passive: false }); return () => c.removeEventListener('wheel', r); }, [W, A, quieto]);

  /** La zona más pequeña que hay debajo del dedo; los vallados, con margen. */
  const debajo = (px: number, py: number): Zona | null => {
    const q = aSitio(px, py), Z = zonas.filter((z) => !tenues?.has(z.id)), hay = Z.filter((z) => z.clase === 'area' && dentro(q, z.puntos)).sort((a, b) => superficie(a.puntos) - superficie(b.puntos))[0];
    // Una señal es un punto: se toca antes que lo que tiene debajo.
    const senal = Z.find((z) => { const [x, y] = aPant(nombreEn(z)); return z.clase === 'senal' && Math.hypot(x - px, y - py) < 20; });
    if (senal) return senal;
    let mejor: Zona | null = null, d = 18;
    for (const z of Z) if (z.clase === 'vallado') { const l = pares(z.puntos).map(aPant); for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1]!, l[i]!], x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * x + (py - a[1]) * y) / (x * x + y * y || 1))), m = Math.hypot(px - a[0] - t * x, py - a[1] - t * y); if (m < d) { d = m; mejor = z; } } }
    return mejor ?? hay ?? null;
  };
  const brocha = (px: number, py: number) => { const c = malla(pinta!.zona.puntos).en(aSitio(px, py)); if (!c || c === ultK.current) return; ultK.current = c; pinta!.cambia([c], pinta!.con === 'pinta'); ponTrazo((n) => n + 1); };
  const pintando = !!pinta && pinta.con !== 'mueve', l = dibujo ? pares(dibujo.puntos) : [];
  const metros = (m: number) => (m / 0.4634) * k;
  /** El punto más cercano a ese sitio, y el hueco entre dos: en qué lugar van y a cuánto quedan. */
  const cercano = (q: XY, P: (XY | null)[]) => P.flatMap((a, i) => (a ? [[i, Math.hypot(a[0] - q[0], a[1] - q[1])] as const] : [])).sort((a, b) => a[1] - b[1])[0];
  const punto = (q: XY) => cercano(q, l.map(aPant)), hueco = (q: XY) => cercano(q, l.map((p, i) => { if (i === l.length - 1 && !dibujo!.cerrado) return null; const a = aPant(p), b = aPant(l[(i + 1) % l.length]!); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }));
  const parte = (i: number, q: XY) => { const n = aSitio(...q); dibujo!.pon?.([...dibujo!.puntos.slice(0, i * 2 + 2), n.lat, n.lng, ...dibujo!.puntos.slice(i * 2 + 2)]); return i + 1; };
  /** `lejos`: si no hay nada cerca, el que menos lejos quede. En un hueco pone uno nuevo. */
  const coge = (q: XY, lejos = false) => { const p = punto(q), h = p && p[1] >= 28 ? hueco(q) : undefined; return h && h[1] < 22 ? parte(h[0], q) : p && (lejos || p[1] < 28) ? p[0] : null; };
  const baja = (e: React.PointerEvent) => {
    if (quieto || (e.target as Element).closest('button')) return;
    ponConT(false); ponCogido(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    const q = en(e), D = dedos.current;
    D.set(e.pointerId, { x: q[0], y: q[1] });
    if (D.size > 1) { arr.current.movido = true; arr.current.punto = null; return; }
    arr.current = { x: q[0], y: q[1], t: e.timeStamp, movido: false, punto: dibujo?.mueve ? coge(q) : null };
    ultK.current = null;
    if (pintando) brocha(q[0], q[1]);
  };
  const muevete = (e: React.PointerEvent) => {
    const D = dedos.current, a = D.get(e.pointerId);
    if (!a) return;
    const q = en(e), b = { x: q[0], y: q[1] }, otro = [...D].find(([n]) => n !== e.pointerId)?.[1];
    D.set(e.pointerId, b);
    if (otro) { const d = (p: typeof a) => Math.max(1, Math.hypot(p.x - otro.x, p.y - otro.y)); zoom(Math.log2(d(b) / d(a)), (b.x + otro.x) / 2, (b.y + otro.y) / 2); return corre((b.x - a.x) / 2, (b.y - a.y) / 2); }
    if (Math.hypot(b.x - arr.current.x, b.y - arr.current.y) > 7) arr.current.movido = true;
    if (arr.current.punto !== null && dibujo?.pon) { const n = aSitio(b.x, b.y), i = arr.current.punto * 2; return dibujo.pon([...dibujo.puntos.slice(0, i), n.lat, n.lng, ...dibujo.puntos.slice(i + 2)]); }
    if (pintando) { const p = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6); for (let i = 1; i <= p; i++) brocha(a.x + ((b.x - a.x) * i) / p, a.y + ((b.y - a.y) * i) / p); return; }
    if (arr.current.movido) corre(b.x - a.x, b.y - a.y);
  };
  const sube = (e: React.PointerEvent) => {
    const D = dedos.current, uno = D.size === 1;
    if (!D.delete(e.pointerId) || !uno || arr.current.movido || pintando || arr.current.punto !== null || e.type === 'pointercancel') return;
    const [px, py] = en(e), q = aSitio(px, py);
    if (dibujo && !dibujo.mueve && dibujo.pon) return dibujo.pon([...dibujo.puntos, q.lat, q.lng]);
    if (e.timeStamp - ult.current < 320 && !marcadas) { ult.current = 0; return zoom(1.2, px, py); }
    ult.current = e.timeStamp;
    toca?.(debajo(px, py), q);
  };
  /** Con el teclado se señala con la cruz del centro: es el plano el que se mueve debajo. */
  const modo = quieto ? '' : dibujo?.mueve ? 'coge' : dibujo ? 'punto' : pintando ? 'pinta' : aqui ? 'aqui' : '';
  const pulsa = () => {
    const c: XY = [W / 2, A / 2], q = aSitio(...c), u = l.at(-1);
    if (modo === 'pinta') { ultK.current = null; brocha(...c); } else if (modo === 'aqui') toca?.(debajo(...c), q);
    else if (modo === 'punto') { if (!u || Math.hypot(u.lat - q.lat, u.lng - q.lng) > 1e-7) dibujo!.pon?.([...dibujo!.puntos, q.lat, q.lng]); }
    else ponCogido(cogido === null ? coge(c, true) : null);
  };
  // El punto cogido va con la cruz: primero se lleva la cruz a él y luego la sigue.
  const llevado = useRef<number | null>(null);
  useEffect(() => {
    const p = cogido === null ? undefined : l[cogido];
    if (!p) { llevado.current = null; if (cogido !== null) ponCogido(null); return; }
    if (llevado.current !== cogido) { llevado.current = cogido; const [x, y] = mundo(p); return pon((w) => ({ ...w, x: x - o[0], y: y - o[1] })); }
    const n = aSitio(W / 2, A / 2), i = cogido! * 2;
    if (Math.hypot(n.lat - p.lat, n.lng - p.lng) > 1e-7) dibujo!.pon?.([...dibujo!.puntos.slice(0, i), n.lat, n.lng, ...dibujo!.puntos.slice(i + 2)]);
  }, [cogido, v.x, v.y, v.z]);
  const teclas = (e: React.KeyboardEvent) => {
    if (e.target !== caja.current || quieto) return;
    const n = modo === 'pinta' ? Math.max(12, metros(LADO)) : !modo ? 80 : e.shiftKey ? 8 : 40;
    // Pintando, con Mayúsculas se pinta también por donde se pasa.
    const va = (x: number, y: number) => { if (modo === 'pinta' && e.shiftKey) for (let i = 0, p = Math.ceil(n / 6); i <= p; i++) brocha(W / 2 - (x * n * i) / p, A / 2 - (y * n * i) / p); corre(x * n, y * n); };
    const f: Record<string, () => void> = { '+': () => zoom(0.7), '-': () => zoom(-0.7), ArrowLeft: () => va(1, 0), ArrowRight: () => va(-1, 0), ArrowUp: () => va(0, 1), ArrowDown: () => va(0, -1), ...(modo && { Enter: () => !e.repeat && pulsa(), ' ': () => !e.repeat && pulsa() }), ...(modo === 'punto' && { Backspace: () => dibujo!.pon?.(dibujo!.puntos.slice(0, -2)) }) };
    if (f[e.key]) { e.preventDefault(); ponConT(true); f[e.key]!(); }
  };

  const ayuda = modo === 'punto' ? 'Las flechas mueven el plano. Intro pone un punto en la cruz y Retroceso quita el último' : modo === 'pinta' ? `Las flechas mueven el plano. Intro ${pinta!.con} en la cruz y, con Mayúsculas, las flechas ${pinta!.con === 'pinta' ? 'pintan' : 'borran'} al pasar` : modo === 'aqui' ? `Las flechas mueven el plano. Intro ${aqui} en la cruz` : cogido === null ? 'Las flechas mueven el plano. Intro coge el punto más cercano a la cruz y, sobre uno claro, añade otro' : `Punto ${cogido + 1} de ${l.length}. Las flechas lo mueven e Intro lo suelta`;

  // La foto: el detalle que toca y, debajo, uno más basto que ya suele estar.
  const nf = Math.min(19, Math.max(12, Math.round(v.z + (W < 700 ? 0.3 : 0)))), ef = 2 ** (nf - Z0), losetas = useMemo(() => {
    if (!W || !v0) return [];
    const E = ([[0, 0], [W, 0], [W, A], [0, A]] as XY[]).map(([x, y]) => aLocal(x, y)), c: [number, number, number, number] = [Math.min(...E.map((q) => q[0])) + o[0], Math.min(...E.map((q) => q[1])) + o[1], Math.max(...E.map((q) => q[0])) + o[0], Math.max(...E.map((q) => q[1])) + o[1]];
    return [Math.max(11, nf - 2), nf].flatMap((n) => cuales(c, n).slice(0, 90).map(([x, y]) => ({ z: n, x, y })));
  }, [W, A, v0, o]);
  const kt = 2 ** (Math.round(v.z) - Z0), cerca = v.z >= 16.2;
  const chin = pines.map((p) => aPant(p.sitio));
  const cands = pinta || dibujo ? [] : zonas.flatMap((z) => {
    if ((!nombres && z.clase !== 'senal') || tenues?.has(z.id)) return [];
    const [x, y] = aPant(z.etiqueta ? leeSitio(z.etiqueta)! : nombreEn(z)), u = z.clase === 'senal' ? 99 : z.clase === 'vallado' ? z.medida * 1.24 * k : Math.sqrt(z.medida) * 2.2 * k, m = z.clase === 'area' ? u * 2 : 0, grande = u > 120 && cerca;
    if (x < -m || y < -m || x > W + m || y > A + m) return [];
    return u > 16 || sel === z.id || marcadas?.has(z.id) ? [{ z, x, y, grande, an: grande ? 80 : 17 + z.codigo.length * 4.6, al: grande ? 25 : 15 }] : [];
  });
  // Dos rótulos no se pisan, ni tapan una chincheta o los mandos: se corren dentro de su zona y, si no caben, manda la elegida y luego la más urgente.
  const ocupado: [number, number, number, number][] = [...chin.map(([x, y]): [number, number, number, number] => [x - 18, y - 48, x + 18, y]), ...(quieto ? [] : [[W - 66, 10, W, 18 + 48 * (mira ? 4 : 3)] as [number, number, number, number]]), [0, A - 38, 250, A]], rotulos: typeof cands = [];
  for (const r of cands.sort((a, b) => Number(b.z.id === sel) - Number(a.z.id === sel) || situa(b.z, s.hoy, s.cfgVeg).peso - situa(a.z, s.hoy, s.cfgVeg).peso)) {
    const x0 = Math.max(r.an + 5, Math.min(W - r.an - 5, r.x)), y0 = Math.max(r.al + 5, Math.min(A - r.al - 5, r.y)), suyo = (x: number, y: number) => (Math.abs(x - r.x) < 13 && Math.abs(y - r.y) < 13) || (r.z.clase === 'area' ? [0, -r.al, r.al].some((d) => dentro(aSitio(x, y + d), r.z.puntos)) : Math.abs(x - r.x) < r.an && Math.abs(y - r.y) < r.al + 8);
    const q = SITIOS.map(([dx, dy]): XY => [x0 + dx, y0 + dy]).find(([x, y]) => x > r.an && x < W - r.an && y > r.al && y < A - r.al && !ocupado.some((o) => o[0] < x + r.an && o[2] > x - r.an && o[1] < y + r.al && o[3] > y - r.al) && suyo(x, y));
    if (!q) continue;
    ocupado.push([q[0] - r.an - 1, q[1] - r.al - 2, q[0] + r.an + 1, q[1] + r.al + 2]);
    rotulos.push({ ...r, x: q[0], y: q[1] });
  }
  // Al elegir una zona, o al abrirse el panel que le quita sitio al plano, la zona sigue a la vista.
  const aLaVista = (z: Zona) => { const [x, y] = aPant(z.etiqueta ? leeSitio(z.etiqueta)! : nombreEn(z)); if (x < 70 || y < 40 || x > W - 90 || y > A - 40) { const [a, b] = aLocal(x, y); pon((w) => ({ ...w, x: a, y: b })); } };
  const ancho = useRef(0);
  useEffect(() => { const z = sel && W && v0 ? zonas.find((q) => q.id === sel) : null; if (z && (!marco.current || ancho.current === W)) aLaVista(z); ancho.current = W; }, [sel, W, !!v0]);
  useEffect(() => {
    const z = busca && zonas.find((q) => q.id === busca.id);
    if (!z || !W) return;
    const l = pares(z.puntos).map(aPant), xs = l.map((q) => q[0]), ys = l.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (x0 >= 0 && y0 >= 0 && x1 <= W && y1 <= A) return;
    if (x1 - x0 > W || y1 - y0 > A) return aLaVista(z);
    const [a, b] = aLocal((x0 + x1) / 2, (y0 + y1) / 2);
    pon((w) => ({ ...w, x: a, y: b }));
  }, [busca?.k]);
  const px = l.map(aPant), yoP = yo && aPant(yo.sitio);
  return (
    <div className={`mapa ${modo && modo !== 'coge' ? 'cruz' : ''}${conT ? ' con-t' : ''}`} ref={caja} role={modo ? 'application' : 'group'} aria-label={`${nombre}. Se mueve con las flechas y se acerca con más y menos`} aria-describedby={modo ? idA : undefined} tabIndex={quieto ? -1 : 0} onKeyDown={teclas} onBlur={(e) => { if (e.target === caja.current) { ponConT(false); ponCogido(null); } }} onPointerDown={baja} onPointerMove={muevete} onPointerUp={sube} onPointerCancel={sube}>
      <div className="fotos-m" style={{ transform: `translate(${W / 2}px,${A / 2}px) rotate(${cfg.giro}deg) scale(${k / ef}) translate(${-v.x * ef}px,${-v.y * ef}px)` }}>{losetas.map((q) => <Loseta key={`${q.z}/${q.x}/${q.y}`} {...q} o={o} n={nf} />)}</div>
      {v0 && <svg className="formas" aria-hidden="true"><g transform={`translate(${W / 2} ${A / 2}) rotate(${cfg.giro}) scale(${k}) translate(${-v.x} ${-v.y})`}>
        <Formas zonas={zonas} por={por} sel={sel} marcadas={marcadas} o={o} hoy={s.hoy} cuadros={!pinta && cerca} kt={kt} apaga={!!pinta || !!dibujo} tenues={tenues} />
        {pinta && <Pintado p={pinta} o={o} n={`${trazo}|${pinta.S.size}`} />}
        {dibujo && dibujo.puntos.length > 2 && <><path d={traza(dibujo.puntos, o, dibujo.cerrado)} fill={dibujo.cerrado ? '#fff' : 'none'} fillOpacity=".22" /><path className="hal" d={traza(dibujo.puntos, o, dibujo.cerrado)} strokeWidth="7" /><path className="lin" d={traza(dibujo.puntos, o, dibujo.cerrado)} stroke="#fff" strokeWidth="3" /></>}
      </g>
        {zonas.map((z) => { if (z.clase !== 'senal' || rotulos.some((q) => q.z.id === z.id)) return null; const [x, y] = aPant(nombreEn(z)); return <circle key={z.id} cx={x} cy={y} r="6" fill="#fff" stroke="#0E1716" strokeWidth="3" opacity={tenues?.has(z.id) || pinta || dibujo ? 0.35 : 1} />; })}
        {dibujo?.mueve && px.map((a, i) => { const b = px[(i + 1) % px.length]!; return (i < px.length - 1 || dibujo.cerrado) && <circle key={`m${i}`} cx={(a[0] + b[0]) / 2} cy={(a[1] + b[1]) / 2} r="7" fill="#fff" fillOpacity=".55" stroke="#142021" strokeWidth="1.5" />; })}
        {px.map((a, i) => <circle key={i} cx={a[0]} cy={a[1]} r={dibujo!.mueve ? 11 : 8} fill="#488B53" stroke="#fff" strokeWidth="3" />)}
        {yoP && <><circle cx={yoP[0]} cy={yoP[1]} r={Math.max(14, Math.min(200, (yo.precision / 0.4634) * k))} fill="#2F6FD0" fillOpacity=".18" stroke="#fff" strokeOpacity=".7" /><circle cx={yoP[0]} cy={yoP[1]} r="8" fill="#2F6FD0" stroke="#fff" strokeWidth="3" /></>}
      </svg>}
      {rotulos.map(({ z, x, y, grande }) => { const q = situa(z, s.hoy, s.cfgVeg), n = q.nivel, senal = z.clase === 'senal'; return <button key={z.id} className={`rotulo ${z.id === sel ? 'sel' : ''} ${marcadas?.has(z.id) ? 'puesta' : ''}`} tabIndex={quieto || aqui ? -1 : 0} aria-pressed={marcadas && !senal ? marcadas.has(z.id) : undefined} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) aLaVista(z); }} style={{ pointerEvents: aqui ? 'none' : undefined, transform: `translate(${x}px,${y}px) translate(-50%,-50%)`, ['--c' as string]: senal ? '#fff' : por === 'estado' ? COLOR_N[n] : COLOR_C[z.categoria] }} onClick={() => toca?.(z, { lat: z.puntos[0]!, lng: z.puntos[1]! })} aria-label={`${z.codigo} ${z.nombre}, ${senal ? 'señal' : `${CATEGORIA[z.categoria]}, ${NIVEL[n].nombre}`}`}>
        <b>{marcadas?.has(z.id) ? <Ic n="ok" /> : senal ? <Ic n="nota" /> : por === 'estado' ? <Ic n={ICONO_N[n]} /> : null}{z.codigo}</b>{grande && <span>{z.nombre}</span>}</button>; })}
      {pines.map((p) => { const [x, y] = aPant(p.sitio); return x < -30 || y < -30 || x > W + 30 || y > A + 30 ? null : <button key={p.id} className="chincheta" style={{ transform: `translate(${x}px,${y}px) translate(-50%,-100%)`, ['--c' as string]: p.c }} onClick={p.haz} aria-label={p.t} title={p.t}><i><Ic n={p.i} /></i></button>; })}
      {!quieto && <div className="mandos" role="group" aria-label="Mover el plano"><button type="button" aria-label="Acercar" disabled={v.z >= MAX} onClick={() => zoom(0.8)}><Ic n="mas" /></button><button type="button" aria-label="Alejar" disabled={v.z <= MIN} onClick={() => zoom(-0.8)}><Ic n="menos" /></button><button type="button" aria-label="Ver todo" disabled={!encuadra && !zonas.length} onClick={() => pon(() => (encuadra && !(recuerda && zonas.length) ? cabe(encuadra.puntos) : cabe(zonas.flatMap((z) => z.puntos), 0.9, 0.86)), encuadra ? encuadra.puntos : 'todo')}><Ic n="entero" /></button>{mira && <button type="button" aria-label="Dónde estoy" aria-pressed={mira.on} onClick={mira.toca}><Ic n="mira" /></button>}</div>}
      {modo && <><svg className="cruz-t" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3v15M24 30v15M3 24h15M30 24h15" /><path d="M24 3v15M24 30v15M3 24h15M30 24h15" /><circle cx="24" cy="24" r="2.5" /></svg>
        <p className="ayuda-t" id={idA} role="status">{ayuda}</p></>}
      {children}<small className="credito">PNOA © Instituto Geográfico Nacional</small>
    </div>
  );
}
const nombresEn = new WeakMap<Zona, Sitio>();
const nombreEn = (z: Zona): Sitio => { let s = nombresEn.get(z); if (!s) nombresEn.set(z, (s = z.clase === 'senal' ? { lat: z.puntos[0]!, lng: z.puntos[1]! } : sitioNombre(z.puntos, z.clase === 'vallado'))); return s; };

/** Mi posición, solo en este aparato y mientras se mira el plano. No se envía a ningún sitio. */
export function useSitio(activo: boolean) {
  const [v, pon] = useState<{ sitio: Sitio; precision: number } | null>(null), [mal, ponMal] = useState('');
  useEffect(() => {
    if (!activo) return pon(null);
    if (!navigator.geolocation) return ponMal('Este aparato no da la posición');
    ponMal('');
    const n = navigator.geolocation.watchPosition((p) => { ponMal(''); pon({ sitio: { lat: p.coords.latitude, lng: p.coords.longitude }, precision: p.coords.accuracy }); }, (e) => ponMal(e.code === 1 ? 'La posición está bloqueada. Actívala en los ajustes del navegador' : 'No se encuentra la posición'), { enableHighAccuracy: true, maximumAge: 5000, timeout: 20_000 });
    return () => navigator.geolocation.clearWatch(n);
  }, [activo]);
  return { v, mal };
}
