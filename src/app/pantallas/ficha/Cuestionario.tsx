// La ficha de un preventivo: qué mirar, medir y fotografiar, en el orden que puso la oficina.
import { useEffect, useId, useReducer, useRef, useState, type ReactNode } from 'react';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { celda, claveR, conNa, lleva, vacias, malas, fueraDeLimite, type Bloque, type Columna, type Fila, type Respuesta } from '../../../comun/fichas.ts';
import { fotosDe, gastosDe, visibles } from '../../../comun/operaciones.ts';
import type { Foto as FotoT } from '../../../comun/tipos.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { ficha, nuevoId, opera, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Campo, Datos, llano, Pil, Pregunta, Seg, Sugiere } from '../../piezas.tsx';
import { diHecho } from '../estados.tsx';
import { FormTrabajo } from './FormTrabajo.tsx';
import { leeBorrador, useAlIrse, useAnadir, useBorrador, useCampo } from './borrador.ts';
import { Mete } from './Fotos.tsx';
import { Plano } from './VerPlano.tsx';

/** Lo que hay escrito y aún no se ha guardado. Cuenta desde el primer momento, sin tener que salir del campo. */
export interface Borrador { valor: number | string | null; motivo: string; pideMotivo: boolean; /** Tal y como está escrito en el campo */ texto: string }
export type Borradores = Record<string, Borrador>;
export const sinGuardar = (t: Vista, borr: Borradores) => t.bloques.flatMap((b) => {
  const x = borr[b.id], r = t.respuestas[b.id];
  return x && x.valor !== null && x.valor !== '' && !x.pideMotivo && (claveR(r) !== x.valor || (r?.motivo ?? '') !== x.motivo.trim()) ? [{ b, valor: x.valor, motivo: x.motivo.trim(), antes: claveR(r) }] : [];
});
/** El trabajo como quedaría con lo escrito: para saber qué falta. */
export const conBorradores = (t: Vista, borr: Borradores): Vista => {
  const l = Object.entries(t.respuestas).filter(([k]) => borr[k] === undefined || t.respuestas[k]!.na || (borr[k].valor !== null && borr[k].valor !== '' && !borr[k].pideMotivo));
  return { ...t, respuestas: { ...Object.fromEntries(l), ...Object.fromEntries(sinGuardar(t, borr).map((x) => [x.b.id, { valor: x.valor } as Respuesta])) } };
};
export const guardaR = (t: Vista, b: Bloque, valor: number | string | null, mas: { na?: boolean; motivo?: string; donde?: string } = {}) => opera('responder', t.id, { bloque: b.id, valor, antes: claveR(t.respuestas[b.id]), ...mas });

interface P { t: Vista; b: Bloque; fijo: boolean; /** Lo que quedó a medias la última vez */ previo?: Borrador | undefined; escribe: (id: string, b: Borrador | null) => void }
const NoAplica = ({ t, b, escribe }: P) => { const na = !!t.respuestas[b.id]?.na; return <button type="button" className={na ? 'on p-gris' : ''} aria-pressed={na} aria-label={`${b.texto}: no aplica`} onClick={() => { escribe(b.id, null); void guardaR(t, b, null, na ? {} : { na: true }); }}>N/A</button>; };
const limites = (b: Bloque) => (b.min !== undefined && b.max !== undefined ? `De ${numero(b.min)} a ${numero(b.max)} ${b.unidad ?? ''}` : b.min !== undefined ? `${numero(b.min)} ${b.unidad ?? ''} o más` : b.max !== undefined ? `Hasta ${numero(b.max)} ${b.unidad ?? ''}` : '').trim();
/** Número o texto. Se guarda al salir del campo o de la ficha. Lo que no vale, o está sin su motivo, queda a medias para la vuelta. */
function Escrito({ t, b, fijo, previo, escribe }: P) {
  const r = t.respuestas[b.id], esN = b.clase === 'numero', pinta = (x: Respuesta | undefined) => (!x || x.na ? '' : typeof x.valor === 'number' ? numero(x.valor) : x.valor), [v, ponV] = useState(previo?.texto ?? pinta(r)), [mot, ponMot] = useState(previo?.motivo || (r?.motivo ?? '')), toca = useRef(!!previo), id = useId();
  const n = esN ? leeNumero(v) : v.trim() || null, f = fueraDeLimite(b, n), raro = esN && v.trim() !== '' && n === null, na = !!r?.na && !toca.current, lim = limites(b);
  useEffect(() => { if (!toca.current) { ponV(pinta(r)); ponMot(r?.motivo ?? ''); } }, [r?.valor, r?.motivo, r?.na]);
  useEffect(() => { if (toca.current) escribe(b.id, { valor: n, motivo: f ? mot : '', pideMotivo: !!f && !mot.trim(), texto: v }); }, [v, mot, f]);
  const guarda = () => {
    if (!toca.current || raro || (f && !mot.trim())) return;
    toca.current = false;
    if (n !== claveR(r) || (f ? mot.trim() : '') !== (r?.motivo ?? '')) void guardaR(t, b, n, f ? { motivo: mot } : {}).then((k) => { if (k) escribe(b.id, null); else toca.current = true; }); else escribe(b.id, null);
  };
  useAlIrse(() => { if (!fijo) guarda(); });
  const pon = (x: string) => { toca.current = true; ponV(x); }, dentro = lim && typeof n === 'number', dice = raro ? 'raro' : f || (dentro ? 'bien' : ''), yo = useRef<HTMLDivElement>(null);
  // Si la pastilla sale debajo del campo, que no quede tapada por el pie mientras se escribe.
  useEffect(() => { if (dice && yo.current?.contains(document.activeElement)) yo.current.scrollIntoView({ block: 'nearest' }); }, [dice]);
  return (
    <div className="preg">
      {b.riesgo && <p className="riesgo"><Ic n="alerta" />NO ENTRAR · Revisar a distancia</p>}
      <label htmlFor={id}>{b.texto}{(lim || (b.ayuda && b.clase !== 'largo')) && <small>{[lim, b.clase !== 'largo' && b.ayuda].filter(Boolean).join(' · ')}</small>}</label>
      {b.clase === 'largo' ? <textarea id={id} className="ent alta" data-pto={b.id} placeholder={fijo ? 'Sin respuesta' : b.ayuda || 'Escríbelo aquí'} value={v} maxLength={2000} disabled={fijo} onChange={(e) => pon(e.target.value)} onBlur={guarda} />
        : <div className={conNa(b) && !fijo ? 'con-na' : ''}><div className="con-pil" ref={yo}><span className={`ent med${raro || f ? ' mal' : ''}${esN ? '' : ' txt'}`}><input id={id} data-pto={b.id} size={1} inputMode={esN ? 'decimal' : undefined} autoComplete="off" placeholder={na ? 'No aplica' : fijo ? 'Sin respuesta' : esN ? 'Anota la lectura' : 'Escríbelo aquí'} value={v} maxLength={200} disabled={fijo} aria-invalid={raro || !!f} style={esN && v ? { width: `${v.length + 1}ch` } : undefined} onChange={(e) => pon(esN ? e.target.value.replace(/[^\d.,-]/g, '') : e.target.value)} onBlur={guarda} />
          {b.unidad && <em>{b.unidad}</em>}</span><span className="pil-m" aria-live="polite">{raro ? <Pil c="rojo" i="alerta">No es un número</Pil> : f ? <Pil c="rojo" i="alerta">{f === 'bajo' ? 'Bajo el mínimo' : 'Sobre el máximo'}</Pil> : dentro ? <Pil c="verde" i="ok">Dentro de límite</Pil> : null}</span></div>
          {conNa(b) && !fijo && <NoAplica {...{ t, b, fijo }} escribe={(k, x) => { toca.current = false; escribe(k, x); }} />}</div>}
      {f && <Campo t="Motivo">{(k) => <input id={k} data-mot={b.id} value={mot} placeholder="Qué ha pasado" maxLength={300} disabled={fijo} onChange={(e) => { toca.current = true; ponMot(e.target.value); }} onBlur={guarda} />}</Campo>}
    </div>
  );
}
/** Lo respondido cuando ya no se puede tocar: solo eso, sin las opciones que no se eligieron. */
const Dicho = ({ b, r, c = 'gris', i, children }: { b: Bloque; r: Respuesta | undefined; c?: string; i?: Icono; children?: ReactNode }) => <div className="preg dicho"><p>{b.texto}{r?.donde && <small>{r.donde}</small>}</p>{r?.na ? <Pil c="gris">No aplica</Pil> : children ? <Pil c={c} {...(i && { i })}>{children}</Pil> : <span className="t-mut">Sin respuesta</span>}</div>;
/** Sí o No, y Bien o Mal. Volver a tocar lo borra. */
function Toca({ t, b, fijo, escribe }: P) {
  const r = t.respuestas[b.id], v = r?.na ? null : r?.valor, ops = b.clase === 'sino' ? ([['si', 'Sí', b.malo === 'si' ? 'rojo' : 'verde'], ['no', 'No', b.malo === 'no' ? 'rojo' : b.malo ? 'verde' : 'azul']] as const) : ([['bien', 'Bien', 'verde'], ['mal', 'Mal', 'rojo']] as const), donde = useCampo(`${t.id}|${b.id}|donde`, r?.donde ?? '', (x, antes) => !fijo && !!v && (x.trim() === antes || guardaR(t, b, v, { donde: x })));
  if (fijo) { const o = ops.find(([k]) => k === v); return <Dicho b={b} r={r} {...(o && { c: o[2], i: o[2] === 'rojo' ? 'alerta' as const : 'ok' as const })}>{o?.[1]}</Dicho>; }
  return (
    <div className="preg"><p>{b.texto}</p><div className={`sn${conNa(b) ? ' tres' : ''}`} role="group" aria-label={b.texto}>
      {ops.map(([k, n, c]) => <button type="button" key={k} data-pto={b.id} className={v === k ? `on p-${c}` : ''} aria-pressed={v === k} aria-label={`${b.texto}: ${n}`} onClick={() => void guardaR(t, b, v === k ? null : k, donde.x.trim() ? { donde: donde.x } : {})}>{v === k && <Ic n={c === 'rojo' ? 'alerta' : 'ok'} />}{n}</button>)}{conNa(b) && <NoAplica {...{ t, b, fijo, escribe }} />}</div>
      {b.donde && v && <Campo t="¿Dónde?">{(id) => <input id={id} value={donde.x} maxLength={200} placeholder="Si hace falta" autoComplete="off" onChange={(e) => donde.pon(e.target.value)} onBlur={donde.sale} />}</Campo>}</div>
  );
}
const Elige = ({ t, b, fijo }: P) => { const v = t.respuestas[b.id]?.valor, o = b.opciones ?? []; if (fijo) return <Dicho b={b} r={t.respuestas[b.id]} c="verde" i="ok">{v}</Dicho>; return <div className="preg"><p>{b.texto}</p><div className={`elige e${o.some((x) => x.length > 20) ? 1 : o.length === 3 ? 3 : 2}`} role="group" aria-label={b.texto}>{o.map((x) => <button type="button" key={x} data-pto={b.id} aria-pressed={v === x} onClick={() => void guardaR(t, b, v === x ? null : x)}>{v === x && <Ic n="ok" />}{x}</button>)}</div></div>; };

const SITIO = { lugar: '', nombre: '', cantidad: '1' };
/** Dónde, qué y cuánto se ha puesto: la ruta de aseos. */
export function PorSitios({ t, b, fijo }: { t: Vista; b: Bloque; fijo: boolean }) {
  const l = gastosDe(t), [d, pon] = useBorrador(`${t.id}|${b.id}`, SITIO), [mal, ponMal] = useState<['n' | 'c', string] | null>(null), [quita, ponQuita] = useState(''), { caja, abre, pasa, quitado } = useAnadir(l.length, !!d.nombre);
  const mete = async () => {
    const c = leeNumero(d.cantidad);
    if (!d.nombre.trim()) return ponMal(['n', 'Escribe qué material has puesto']);
    if (c === null || c <= 0) return ponMal(['c', 'La cantidad no es válida']);
    if (await opera('gastar', t.id, { gasto: nuevoId(), nombre: d.nombre, cantidad: c, lugar: d.lugar })) { pon({ ...d, nombre: '', cantidad: '1' }); ponMal(null); pasa(false); }
  };
  const busca = (o: string[] | undefined, v: string) => (o ?? []).filter((x) => llano(x).includes(llano(v)) && x !== v), g = l.find(([k]) => k === quita)?.[1];
  return (
    <div className="preg" ref={caja}>
      {b.texto && <p>{b.texto}</p>}
      {l.length > 0 && <Datos c="p plano" l={l.map(([k, x]) => [<>{x.nombre}<small>{x.lugar || 'Sin ubicación'}</small></>, <>{numero(x.cantidad)} ud{!fijo && <button type="button" className="quita-d" aria-label={`Quitar ${x.nombre}, ${x.lugar ?? ''}`} onClick={() => ponQuita(k)}><Ic n="x" /></button>}</>])} />}
      {!l.length && fijo && <p className="t-mut">Sin material.</p>}
      {!fijo && (abre ? <><Sugiere t="Ubicación" lista otros={{ placeholder: 'Elige una o escríbela' }} v={d.lugar} pon={(lugar) => pon({ ...d, lugar })} busca={(v) => busca(b.lugares, v)} elige={(lugar) => pon({ ...d, lugar })} texto={(x) => x} max={6} todas={b.lugares} />
        <Sugiere t="Material" lista otros={{ placeholder: 'Elige uno o escríbelo' }} mal={mal?.[0] === 'n' ? mal[1] : ''} v={d.nombre} pon={(nombre) => { ponMal(null); pon({ ...d, nombre }); }} busca={(v) => busca(b.opciones, v)} elige={(nombre) => { ponMal(null); pon({ ...d, nombre }); }} texto={(x) => x} todas={b.opciones} />
        <Campo t="Unidades" mal={mal?.[0] === 'c' ? mal[1] : ''}>{(id) => <input id={id} inputMode="decimal" autoComplete="off" value={d.cantidad} onChange={(e) => { ponMal(null); pon({ ...d, cantidad: e.target.value }); }} />}</Campo><div className="dos"><button type="button" className="b2" onClick={() => { ponMal(null); pon({ ...SITIO, lugar: d.lugar }); pasa(false); }}>Cancelar</button><button type="button" className="b1" onClick={() => void mete()}>Apuntar</button></div></>
        : <button type="button" className="b2 mas-m" onClick={() => pasa(true)}><Ic n="mas" />Añadir material</button>)}
      {g && <Pregunta t="¿Quitar el material?" texto={`${numero(g.cantidad)} × ${g.nombre}${g.lugar ? `, ${g.lugar}` : ''}`} b="Quitar" haz={() => { quitado.current = true; void opera('gastar', t.id, { gasto: quita, nombre: g.nombre, cantidad: null }); }} cierra={() => ponQuita('')} />}
    </div>
  );
}
/* ---------- Tablas: los partes con muchas filas iguales ---------- */
type Cambios = Record<string, { valor: number | string | null; antes: number | string | null }>;
/** Lo escrito en una casilla de número que no se puede guardar */
const noVale = (c: Columna, x: string) => { if (c.clase !== 'numero' || !x.trim()) return false; const n = leeNumero(x); return n === null || n < 0; };
/** `k`: su borrador. `mira`: ha pasado a valer o a no valer, y lo dice la fila. */
function CeldaN({ k, v, c, f, fijo, pon, mira }: { k: string; v: number | string | null; c: Columna; f: Fila; fijo: boolean; pon: (v: number | string | null) => unknown; mira: () => void }) {
  const { x, pon: escribe, sale } = useCampo(k, typeof v === 'number' ? numero(v) : (v ?? ''), (y) => { if (fijo || noVale(c, y)) return false; const n = c.clase === 'numero' ? leeNumero(y) : y.trim() || null; return n === v || pon(n); }), raro = noVale(c, x), ya = useRef(raro);
  useEffect(() => { if (ya.current !== raro) { ya.current = raro; mira(); } }, [raro]);
  return <span className={c.unidad ? 'unid' : 'solo'}><input aria-label={`${f.a}: ${c.texto}`} inputMode={c.clase === 'numero' ? 'decimal' : undefined} autoComplete="off" maxLength={200} value={x} placeholder={c.clase === 'numero' ? '0' : c.texto} disabled={fijo} aria-invalid={raro} aria-describedby={raro ? `${k}-mal` : undefined} onChange={(e) => escribe(c.clase === 'numero' ? e.target.value.replace(/[^\d.,]/g, '') : e.target.value)} onBlur={sale} />{c.unidad && <b>{c.unidad}</b>}</span>;
}
function Opciones({ v, c, f, fijo, pon }: { v: number | string | null; c: Columna; f: Fila; fijo: boolean; pon: (v: string | null) => void }) {
  return <span className="ops-t" role="group" aria-label={`${f.a}: ${c.texto}`}>{c.opciones!.map((o, i) => { if (fijo && v !== o) return null; const n = c.nombres?.[i] ?? o, icono = c.opciones!.length === 2 && c.opciones!.some((k) => k.length > 1); return <button type="button" key={o} className={o === c.malo ? 'mal' : i ? 'neutro' : 'bien'} disabled={fijo} aria-pressed={v === o} aria-label={`${f.a}, ${c.texto.toLowerCase()}: ${n}`} title={n} onClick={() => pon(v === o ? null : o)}>{icono ? <Ic n={o === c.malo ? 'x' : 'ok'} /> : o}</button>; })}</span>;
}
type Ver = 'todas' | 'faltan' | 'mal';
const NINGUNA: ReadonlySet<string> = new Set();
/** Con pocas columnas se rellena en la misma línea. Con más, cada fila se abre al tocarla. */
export function Tabla({ t, b, fijo }: { t: Vista; b: Bloque; fijo: boolean }) {
  const s = useEstado(), F = b.filas ?? [], C = b.columnas ?? [], notas = C.filter((c) => c.clase === 'corto'), cols = C.filter((c) => c.clase !== 'corto'), junto = cols.reduce((a, c) => a + (c.clase === 'numero' ? 2 : c.opciones!.length), 0) <= 4, [ab, ponAb] = useState(''), [avisa, ponAvisa] = useState<Fila | null>(null), [ver, ponVer] = useState<Ver>('todas'), [fijas, ponFijas] = useState<ReadonlySet<string>>(NINGUNA), caja = useRef<HTMLDivElement>(null), [, mira] = useReducer((n: number) => n + 1, 0);
  // La fila que se abre se ve entera, también la última antes del pie.
  useEffect(() => { if (ab) caja.current?.querySelector('.fila-t:has(.mas-t)')?.scrollIntoView({ block: 'nearest' }); }, [ab]);
  const r = (f: Fila, c: Columna) => claveR(t.respuestas[celda(b, f.id, c.id)]), de = (f: Fila) => C.filter((c) => lleva(f, c)), VA = vacias(b, t.respuestas), MA = malas(b, t.respuestas), sin = new Set(VA.map((x) => x.f.id)), mal = new Set(MA.map((x) => x.f.id)), puedeAvisar = puedo('trabajar', s) && !!ficha(s)?.modulos.includes(t.modulo === 'limpieza' ? 'limpieza' : 'vegetacion');
  const manda = (cambios: Cambios) => opera('tabla', t.id, { bloque: b.id, cambios });
  const pon = (f: Fila, c: Columna, valor: number | string | null) => {
    const ca: Cambios = { [celda(b, f.id, c.id)]: { valor, antes: r(f, c) } }, p = c.pone, otra = p && C.find((x) => x.id === p.col);
    if (otra && lleva(f, otra)) { const y = r(f, otra); if (valor && valor !== c.opciones![0] && y === null) ca[celda(b, f.id, otra.id)] = { valor: p.texto, antes: null }; else if ((!valor || valor === c.opciones![0]) && y === p.texto) ca[celda(b, f.id, otra.id)] = { valor: null, antes: y }; }
    return manda(ca);
  };
  /** Solo rellena lo vacío, y con la primera opción. Lo ya anotado no se toca. */
  const V = F.flatMap((f) => cols.filter((c) => c.clase === 'elige' && lleva(f, c) && r(f, c) === null).map((c) => celda(b, f.id, c.id) + '|' + c.opciones![0]!));
  const todas = async () => {
    const l = V.map((x) => { const i = x.indexOf('|'); return [x.slice(0, i), x.slice(i + 1)] as const; });
    if (await manda(Object.fromEntries(l.map(([k, valor]) => [k, { valor, antes: null }])))) diHecho(`${l.length} casillas marcadas`, 'ok', { nombre: 'Deshacer', haz: () => void manda(Object.fromEntries(l.map(([k, antes]) => [k, { valor: null, antes }]))) });
  };
  /** Para cada casilla escrita a mano: su borrador, que es donde sigue lo que no vale. */
  const escrita = (f: Fila, c: Columna) => { const k = `${t.id}|${celda(b, f.id, c.id)}`; return { key: c.id, k, c, f, fijo, mira, v: r(f, c), pon: (v: number | string | null) => pon(f, c, v) }; }, rara = (f: Fila) => (fijo ? undefined : cols.find((c) => lleva(f, c) && noVale(c, leeBorrador(escrita(f, c).k, ''))));
  // Las filas de un filtro se fijan al tocarlo: si la completada se quitara, la siguiente subiría debajo del dedo y un doble toque la marcaría sin mirarla. La cuenta del botón sí va al momento.
  const son = (k: Ver) => (k === 'faltan' ? sin : k === 'mal' ? mal : NINGUNA), filtra = (k: Ver) => { ponVer(k); ponFijas(son(k)); };
  if (!fijas.size && son(ver).size) ponFijas(son(ver));
  const G: { g: string; l: Fila[] }[] = [];
  for (const f of F.filter((x) => ver === 'todas' || fijas.has(x.id))) { const g = f.grupo ?? ''; if (G.at(-1)?.g !== g) G.push({ g, l: [] }); G.at(-1)!.l.push(f); }
  const pendiente = (f: Fila) => (cols.every((c) => !lleva(f, c) || r(f, c) === null) ? 'Sin mirar' : `Falta: ${VA.filter((x) => x.f.id === f.id).map((x) => x.c.texto.toLowerCase()).join(', ')}`);
  /** Solo lo que no está como debe: con todo escrito, las filas no se distinguen. */
  const resumen = (f: Fila) => {
    const l = cols.filter((c) => lleva(f, c)), raras = l.filter((c) => c.clase === 'elige' && r(f, c) !== null && r(f, c) !== c.opciones![0]);
    if (l.every((c) => r(f, c) === null)) return 'Sin mirar';
    return raras.map((c) => `${c.texto}: ${(c.nombres?.[c.opciones!.indexOf(String(r(f, c)))] ?? String(r(f, c))).toLowerCase()}`).join(' · ') || (sin.has(f.id) ? 'A medias' : 'Todo bien');
  };
  return (
    <div className="tabla-p" data-tabla={b.id} ref={caja}>
      <Seg nombre="Qué filas se ven" v={ver} pon={filtra} ops={[['todas', `Todas ${F.length}`], ['faltan', `Faltan ${sin.size}`], ['mal', `Mal ${mal.size}`]]} />
      {!fijo && V.length > 1 && <button type="button" className="b2" onClick={() => void todas()}><Ic n="ok" />Marcar lo que falta como bien</button>}
      {G.map(({ g, l }) => <div className="grupo-t" key={g}>{g && <h3 className="subt">{g}</h3>}{l.map((f) => {
        const m = mal.has(f.id), falta = sin.has(f.id), nota = notas.map((c) => r(f, c)).filter(Boolean).join('. '), dentro = !junto || de(f).some((c) => c.clase === 'corto') || (!notas.length && !!f.sub) || (m && puedeAvisar), abierta = dentro && ab === f.id, no = rara(f);
        return <div key={f.id} className={`fila-t${m ? ' f-mal' : ''}`}>
          <div className="lin-t"><button type="button" className="nom-t" data-pto={falta ? b.id : undefined} aria-expanded={dentro ? abierta : undefined} onClick={() => ponAb(abierta ? '' : f.id)}><strong>{f.a}</strong><span>{no ? <em className="no-num" id={escrita(f, no).k + '-mal'} role="alert"><Ic n="alerta" />{junto ? '' : `${no.texto}: `}No es un número</em> : nota || (junto ? f.sub || (falta ? pendiente(f) : m ? 'Mal' : 'Bien') : resumen(f))}</span></button>
            {junto ? cols.filter((c) => lleva(f, c)).map((c) => (c.clase === 'numero' ? <span className="num-t" key={c.id}><CeldaN {...escrita(f, c)} /></span> : <Opciones key={c.id} {...{ c, f, fijo }} v={r(f, c)} pon={(v) => pon(f, c, v)} />)) : <span className={`marca-f ${m ? 'rojo' : falta ? 'gris' : 'verde'}`}><Ic n={m ? 'alerta' : falta ? (abierta ? 'arriba' : 'abajo') : 'ok'} /></span>}</div>
          {abierta && <div className="mas-t">{!junto && cols.filter((c) => lleva(f, c)).map((c) => <div className="col-t" key={c.id}><span>{c.texto}</span>{c.clase === 'numero' ? <span className="num-t"><CeldaN {...escrita(f, c)} /></span> : <Opciones {...{ c, f, fijo }} v={r(f, c)} pon={(v) => pon(f, c, v)} />}</div>)}
            {de(f).filter((c) => c.clase === 'corto').map((c) => <CeldaN {...escrita(f, c)} />)}
            {!notas.length && f.sub && <p className="t-mut">{f.sub}</p>}{m && puedeAvisar && <button type="button" className="b2" onClick={() => ponAvisa(f)}><Ic n="alerta" />Crear un aviso de esto</button>}</div>}
        </div>; })}</div>)}
      {!G.length && <p className="t-mut">{ver === 'faltan' ? 'No falta ninguna.' : 'Ninguna está mal.'}</p>}
      {avisa && <FormTrabajo con={{ categoria: t.modulo === 'limpieza' ? 'Limpieza' : 'FOVS', lugar: avisa.a, titulo: MA.filter((x) => x.f.id === avisa.id).map((x) => `${x.c.texto} de ${avisa.a}: ${(x.c.nombres?.[x.c.opciones!.indexOf(x.c.malo!)] ?? x.c.malo)!.toLowerCase()}`).join('. ') }} cierra={() => ponAvisa(null)} />}
    </div>
  );
}
interface C { t: Vista; corrige?: boolean; fijo: boolean; borr: Borradores; escribe: P['escribe']; camara: (b: Bloque) => void; foto: (f: FotoT, i: number) => ReactNode }
export function Cuestionario({ t, fijo, corrige = false, borr, escribe, camara, foto }: C) {
  const V = visibles(t), fotos = fotosDe(t), G: { t: string; l: Bloque[] }[] = [];
  for (const b of V) if (b.clase === 'titulo') G.push({ t: b.texto, l: [] }); else { if (!G.length) G.push({ t: V.every((x) => x.clase === 'material') ? 'Material' : b.clase === 'tabla' && b.texto ? b.texto : 'Revisión', l: [] }); G.at(-1)!.l.push(b); }
  const uno = (b: Bloque) => {
    const p = { t, b, fijo, escribe };
    if (b.clase === 'sino' || b.clase === 'comprobar') return <Toca key={b.id} {...p} />;
    if (b.clase === 'numero' || b.clase === 'corto' || b.clase === 'largo') return <Escrito key={b.id} {...p} previo={fijo ? undefined : borr[b.id]} />;
    if (b.clase === 'tabla') return <Tabla key={b.id} t={t} b={b} fijo={fijo && !corrige} />;
    if (b.clase === 'elige') return <Elige key={b.id} {...p} />;
    if (b.clase === 'material') return <PorSitios key={b.id} t={t} b={b} fijo={fijo} />;
    if (b.clase === 'imagen') return <Plano key={b.id} tipo={t.tipo ?? ''} b={b} />;
    if (b.clase === 'foto') { const l = fotos.map(([, f], i) => [f, i] as const).filter(([f]) => f.bloque === b.id); return <div className="preg" key={b.id}><p>{b.texto || 'Foto'}</p>{l.length || !fijo ? <div className="fotos">{!fijo && <Mete pto={b.id} aria={`Añadir foto: ${b.texto || 'foto'}`} haz={() => camara(b)} />}{l.map(([f, i]) => foto(f, i))}</div> : <span className="t-mut">Sin foto</span>}</div>; }
    return b.clase === 'subtitulo' ? <h3 className="subt" key={b.id}>{b.texto}</h3> : <p className="saltos" key={b.id}>{b.texto}</p>;
  };
  // Las filas de sus tablas y las demás preguntas, juntas: con solo unas, el apartado parecería terminado.
  const hechas = (l: Bloque[]) => {
    const T = l.filter((b) => b.clase === 'tabla'), P = l.filter((b) => !['subtitulo', 'texto', 'imagen', 'tabla', 'material', 'titulo'].includes(b.clase)), de = T.reduce((n, b) => n + (b.filas?.length ?? 0), P.length);
    const faltan = T.reduce((n, b) => n + new Set(vacias(b, t.respuestas).map((v) => v.f.id)).size, P.filter((b) => (b.clase === 'foto' ? !fotos.some(([, f]) => f.bloque === b.id) : !t.respuestas[b.id])).length);
    return T.length || de > 1 ? `${de - faltan} de ${de}` : '';
  };
  return <>{G.map((g, i) => <Apt key={i} i={g.l.some((b) => b.clase === 'numero') ? 'calor' : 'ok'} t={g.t} c="preguntas" n={hechas(g.l)}>{g.l.map(uno)}{!g.l.length && <p className="t-mut">Sin nada que rellenar.</p>}</Apt>)}</>;
}
