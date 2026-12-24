// La ficha de un preventivo: qué mirar, medir y fotografiar, en el orden que puso la oficina.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { leeNumero, numero } from '../../comun/dinero.ts';
import { celda, claveR, conNa, lleva, vacias, malas, fueraDeLimite, type Bloque, type Columna, type Fila, type Respuesta } from '../../comun/fichas.ts';
import { fotosDe, gastosDe, visibles } from '../../comun/operaciones.ts';
import type { Foto as FotoT } from '../../comun/tipos.ts';
import { Ic } from '../iconos.tsx';
import { di, ficha, nuevoId, opera, puedo, useEstado, type Vista } from '../nucleo.ts';
import { Apt, Campo, llano, Pregunta, Sugiere } from '../piezas.tsx';
import { FormTrabajo } from './FormTrabajo.tsx';
import { Plano } from './Plano.tsx';

/** Lo que hay escrito y aún no se ha guardado. Cuenta desde el primer momento, sin tener que salir del campo. */
export interface Borrador { valor: number | string | null; motivo: string; pideMotivo: boolean }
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

interface P { t: Vista; b: Bloque; fijo: boolean; escribe: (id: string, b: Borrador | null) => void }
const NoAplica = ({ t, b, fijo, escribe }: P) => { const na = !!t.respuestas[b.id]?.na; return <button type="button" className="na" disabled={fijo} aria-pressed={na} aria-label={`${b.texto}: no aplica`} onClick={() => { escribe(b.id, null); void guardaR(t, b, null, na ? {} : { na: true }); }}>N/A</button>; };
/** Número o texto. Se guarda al salir del campo. */
function Escrito({ t, b, fijo, escribe }: P) {
  const r = t.respuestas[b.id], esN = b.clase === 'numero', pinta = (x: Respuesta | undefined) => (!x || x.na ? '' : typeof x.valor === 'number' ? numero(x.valor) : x.valor), [v, ponV] = useState(pinta(r)), [mot, ponMot] = useState(r?.motivo ?? ''), toca = useRef(false);
  const n = esN ? leeNumero(v) : v.trim() || null, f = fueraDeLimite(b, n), raro = esN && v.trim() !== '' && n === null, na = !!r?.na && !toca.current;
  useEffect(() => { if (!toca.current) { ponV(pinta(r)); ponMot(r?.motivo ?? ''); } }, [r?.valor, r?.motivo, r?.na]);
  useEffect(() => { if (toca.current) escribe(b.id, { valor: n, motivo: f ? mot : '', pideMotivo: !!f && !mot.trim() }); }, [n, mot, f]);
  const guarda = () => {
    if (!toca.current || raro || (f && !mot.trim())) return;
    toca.current = false;
    if (n !== claveR(r) || (f ? mot.trim() : '') !== (r?.motivo ?? '')) void guardaR(t, b, n, f ? { motivo: mot } : {}).then(() => escribe(b.id, null)); else escribe(b.id, null);
  };
  const lim = [b.min !== undefined && `Mínimo ${numero(b.min)}`, b.max !== undefined && `Máximo ${numero(b.max)}`].filter(Boolean).join(' · '), pon = (x: string) => { toca.current = true; ponV(x); };
  return (
    <div className={`punto ${b.riesgo ? 'riesgo' : ''}`}>
      {b.riesgo && <p className="cel rojo"><Ic n="alerta" />NO ENTRAR · Revisar a distancia</p>}
      {b.clase === 'largo' ? <Campo t={b.texto}>{(id) => <textarea id={id} data-pto={b.id} placeholder={b.ayuda} value={v} maxLength={2000} disabled={fijo} onChange={(e) => pon(e.target.value)} onBlur={guarda} />}</Campo>
        : <div className={conNa(b) ? 'conna' : ''}><Campo t={b.texto}>{(id) => <span className={b.unidad ? 'unid' : 'solo'}><input id={id} data-pto={b.id} inputMode={esN ? 'decimal' : undefined} autoComplete="off" placeholder={na ? 'No aplica' : b.ayuda || (esN ? '0,0' : '')} value={v} maxLength={200} disabled={fijo} aria-invalid={raro} onChange={(e) => pon(esN ? e.target.value.replace(/[^\d.,-]/g, '') : e.target.value)} onBlur={guarda} />{b.unidad && <b>{b.unidad}</b>}</span>}</Campo>
          {conNa(b) && <NoAplica {...{ t, b, fijo, escribe }} />}</div>}
      {(lim || raro) && <p aria-live="polite" className={`cel ${raro || f ? 'rojo' : typeof n === 'number' ? 'verde' : ''}`}>{raro ? <><Ic n="alerta" />No es un número</> : f ? <><Ic n="alerta" />{f === 'bajo' ? 'Bajo el mínimo' : 'Sobre el máximo'}, {numero(f === 'bajo' ? b.min! : b.max!)} {b.unidad}</> : typeof n === 'number' ? <><Ic n="ok" />Dentro de límite</> : `${lim} ${b.unidad ?? ''}`}</p>}
      {f && <Campo t="Motivo">{(id) => <input id={id} data-mot={b.id} value={mot} placeholder="Qué ha pasado" maxLength={300} disabled={fijo} onChange={(e) => { toca.current = true; ponMot(e.target.value); }} onBlur={guarda} />}</Campo>}
    </div>
  );
}
/** Sí o No, y Bien o Mal. Volver a tocar lo borra. */
function Toca({ t, b, fijo, escribe }: P) {
  const r = t.respuestas[b.id], v = r?.na ? null : r?.valor, ops = b.clase === 'sino' ? ([['si', 'Sí', b.malo === 'si' ? 'mal' : 'bien'], ['no', 'No', b.malo === 'no' ? 'mal' : b.malo ? 'bien' : 'neutro']] as const) : ([['bien', 'Bien', 'bien'], ['mal', 'Mal', 'mal']] as const), [donde, ponDonde] = useState(r?.donde ?? '');
  useEffect(() => { ponDonde(r?.donde ?? ''); }, [r?.donde]);
  return (
    <div className="punto"><div className="toca" role="group" aria-label={b.texto}><span>{b.texto}</span>
      {ops.map(([k, n, c]) => <button type="button" key={k} data-pto={b.id} className={c} disabled={fijo} aria-pressed={v === k} aria-label={`${b.texto}: ${n}`} onClick={() => void guardaR(t, b, v === k ? null : k)}>{b.clase === 'sino' ? n : <Ic n={k === 'bien' ? 'ok' : 'x'} />}</button>)}{conNa(b) && <NoAplica {...{ t, b, fijo, escribe }} />}</div>
      {b.donde && v && <Campo t="¿Dónde?">{(id) => <input id={id} value={donde} maxLength={200} disabled={fijo} placeholder="Si hace falta" autoComplete="off" onChange={(e) => ponDonde(e.target.value)} onBlur={() => { if (donde.trim() !== (r?.donde ?? '')) void guardaR(t, b, v, { donde }); }} />}</Campo>}</div>
  );
}
const Elige = ({ t, b, fijo }: P) => { const v = t.respuestas[b.id]?.valor; return <div className="punto"><span className="rot">{b.texto}</span><div className="elige" role="group" aria-label={b.texto}>{b.opciones?.map((o) => <button type="button" key={o} data-pto={b.id} disabled={fijo} aria-pressed={v === o} onClick={() => void guardaR(t, b, v === o ? null : o)}>{o}</button>)}</div></div>; };

/** Dónde, qué y cuánto se ha puesto: la ruta de aseos. */
export function PorSitios({ t, b, fijo }: { t: Vista; b: Bloque; fijo: boolean }) {
  const l = gastosDe(t), [d, pon] = useState({ lugar: '', nombre: '', cantidad: '1' }), [abre, ponAbre] = useState(false), [mal, ponMal] = useState(''), [quita, ponQuita] = useState('');
  const mete = async () => {
    const c = leeNumero(d.cantidad);
    if (!d.nombre.trim()) return ponMal('Escribe qué material has puesto');
    if (c === null || c <= 0) return ponMal('La cantidad no es válida');
    if (await opera('gastar', t.id, { gasto: nuevoId(), nombre: d.nombre, cantidad: c, lugar: d.lugar })) { pon({ ...d, nombre: '', cantidad: '1' }); ponMal(''); ponAbre(false); }
  };
  const busca = (o: string[] | undefined, v: string) => (o ?? []).filter((x) => llano(x).includes(llano(v)) && x !== v), g = l.find(([k]) => k === quita)?.[1];
  return (
    <div className="punto">
      {b.texto && <span className="rot">{b.texto}</span>}
      {l.length > 0 && <ul className="gastos">{l.map(([k, x]) => <li key={k}><b>{numero(x.cantidad)}</b><span>{x.nombre}<small>{x.lugar || 'Sin ubicación'}</small></span>{!fijo && <button aria-label={`Quitar ${x.nombre}, ${x.lugar ?? ''}`} onClick={() => ponQuita(k)}><Ic n="x" /></button>}</li>)}</ul>}
      {!l.length && fijo && <p className="nadie">Sin material.</p>}
      {!fijo && (abre ? <><Sugiere t="Ubicación" v={d.lugar} pon={(lugar) => pon({ ...d, lugar })} busca={(v) => busca(b.lugares, v)} elige={(lugar) => pon({ ...d, lugar })} texto={(x) => x} max={6} todas={b.lugares} />
        <Sugiere t="Material" v={d.nombre} pon={(nombre) => { ponMal(''); pon({ ...d, nombre }); }} busca={(v) => busca(b.opciones, v)} elige={(nombre) => { ponMal(''); pon({ ...d, nombre }); }} texto={(x) => x} todas={b.opciones} />
        <div className="dos"><Campo t="Unidades">{(id) => <input id={id} inputMode="decimal" autoComplete="off" value={d.cantidad} onChange={(e) => pon({ ...d, cantidad: e.target.value })} />}</Campo><button className="b1 abajo" onClick={() => void mete()}>Apuntar</button></div>{mal && <p className="mal" role="alert">{mal}</p>}</>
        : <button className="b2" onClick={() => ponAbre(true)}><Ic n="mas" />Añadir material</button>)}
      {g && <Pregunta t="¿Quitar el material?" texto={`${numero(g.cantidad)} × ${g.nombre}${g.lugar ? `, ${g.lugar}` : ''}`} b="Quitar" haz={() => opera('gastar', t.id, { gasto: quita, nombre: g.nombre, cantidad: null })} cierra={() => ponQuita('')} />}
    </div>
  );
}
/* ---------- Tablas: los partes con muchas filas iguales ---------- */
type Cambios = Record<string, { valor: number | string | null; antes: number | string | null }>;
function CeldaN({ v, c, f, fijo, pon }: { v: number | string | null; c: Columna; f: Fila; fijo: boolean; pon: (v: number | string | null) => void }) {
  const pinta = typeof v === 'number' ? numero(v) : (v ?? ''), [x, ponX] = useState(pinta), toca = useRef(false), n = c.clase === 'numero' ? leeNumero(x) : x.trim() || null, raro = c.clase === 'numero' && !!x.trim() && (n === null || Number(n) < 0);
  useEffect(() => { if (!toca.current) ponX(pinta); }, [pinta]);
  return <span className={c.unidad ? 'unid' : 'solo'}><input aria-label={`${f.a}: ${c.texto}`} inputMode={c.clase === 'numero' ? 'decimal' : undefined} autoComplete="off" maxLength={200} value={x} placeholder={c.clase === 'numero' ? '0' : c.texto} disabled={fijo} aria-invalid={raro} onChange={(e) => { toca.current = true; ponX(c.clase === 'numero' ? e.target.value.replace(/[^\d.,]/g, '') : e.target.value); }} onBlur={() => { if (!toca.current || raro) return; toca.current = false; if (n !== v) pon(n); }} />{c.unidad && <b>{c.unidad}</b>}</span>;
}
function Opciones({ v, c, f, fijo, pon }: { v: number | string | null; c: Columna; f: Fila; fijo: boolean; pon: (v: string | null) => void }) {
  return <span className="ops-t" role="group" aria-label={`${f.a}: ${c.texto}`}>{c.opciones!.map((o, i) => { const n = c.nombres?.[i] ?? o, icono = c.opciones!.length === 2 && c.opciones!.some((k) => k.length > 1); return <button type="button" key={o} className={o === c.malo ? 'mal' : i ? 'neutro' : 'bien'} disabled={fijo} aria-pressed={v === o} aria-label={`${f.a}, ${c.texto.toLowerCase()}: ${n}`} title={n} onClick={() => pon(v === o ? null : o)}>{icono ? <Ic n={o === c.malo ? 'x' : 'ok'} /> : o}</button>; })}</span>;
}
/** Con pocas columnas se rellena en la misma línea. Con más, cada fila se abre al tocarla. */
export function Tabla({ t, b, fijo }: { t: Vista; b: Bloque; fijo: boolean }) {
  const s = useEstado(), F = b.filas ?? [], C = b.columnas ?? [], notas = C.filter((c) => c.clase === 'corto'), cols = C.filter((c) => c.clase !== 'corto'), junto = cols.reduce((a, c) => a + (c.clase === 'numero' ? 2 : c.opciones!.length), 0) <= 4, [ab, ponAb] = useState(''), [avisa, ponAvisa] = useState<Fila | null>(null), [ver, ponVer] = useState<'todas' | 'faltan' | 'mal'>('todas');
  const r = (f: Fila, c: Columna) => claveR(t.respuestas[celda(b, f.id, c.id)]), de = (f: Fila) => C.filter((c) => lleva(f, c)), VA = vacias(b, t.respuestas), MA = malas(b, t.respuestas), sin = new Set(VA.map((x) => x.f.id)), mal = new Set(MA.map((x) => x.f.id)), puedeAvisar = puedo('trabajar', s) && !!ficha(s)?.modulos.includes(t.modulo === 'limpieza' ? 'limpieza' : 'vegetacion');
  const manda = (cambios: Cambios) => opera('tabla', t.id, { bloque: b.id, cambios });
  const pon = (f: Fila, c: Columna, valor: number | string | null) => {
    const ca: Cambios = { [celda(b, f.id, c.id)]: { valor, antes: r(f, c) } }, p = c.pone, otra = p && C.find((x) => x.id === p.col);
    if (otra && lleva(f, otra)) { const y = r(f, otra); if (valor && valor !== c.opciones![0] && y === null) ca[celda(b, f.id, otra.id)] = { valor: p.texto, antes: null }; else if ((!valor || valor === c.opciones![0]) && y === p.texto) ca[celda(b, f.id, otra.id)] = { valor: null, antes: y }; }
    void manda(ca);
  };
  /** Solo rellena lo vacío, y con la primera opción. Lo ya anotado no se toca. */
  const V = F.flatMap((f) => cols.filter((c) => c.clase === 'elige' && lleva(f, c) && r(f, c) === null).map((c) => celda(b, f.id, c.id) + '|' + c.opciones![0]!));
  const todas = async () => {
    const l = V.map((x) => { const i = x.indexOf('|'); return [x.slice(0, i), x.slice(i + 1)] as const; });
    if (await manda(Object.fromEntries(l.map(([k, valor]) => [k, { valor, antes: null }])))) di(`${l.length} casillas marcadas`, 'ok', { nombre: 'Deshacer', haz: () => void manda(Object.fromEntries(l.map(([k, antes]) => [k, { valor: null, antes }]))) });
  };
  const G: { g: string; l: Fila[] }[] = [];
  for (const f of F.filter((x) => ver === 'todas' || x.id === ab || (ver === 'faltan' ? sin : mal).has(x.id))) { const g = f.grupo ?? ''; if (G.at(-1)?.g !== g) G.push({ g, l: [] }); G.at(-1)!.l.push(f); }
  const resumen = (f: Fila) => { const l = cols.filter((c) => lleva(f, c)).map((c) => { const v = r(f, c); return v === null ? null : `${c.texto}: ${(c.nombres?.[c.opciones?.indexOf(String(v)) ?? -1] ?? (typeof v === 'number' ? numero(v) : v)).toString().toLowerCase()}`; }); return l.every((x) => !x) ? 'Sin mirar' : l.some((x) => !x) ? 'A medias' : l.join(' · '); };
  return (
    <div className="tabla-p" data-tabla={b.id}>
      <div className="seg-t"><button type="button" aria-pressed={ver === 'todas'} onClick={() => ponVer('todas')}><b>{F.length}</b>Todas</button><button type="button" aria-pressed={ver === 'faltan'} onClick={() => ponVer('faltan')}><b>{sin.size}</b>Faltan</button><button type="button" aria-pressed={ver === 'mal'} onClick={() => ponVer('mal')}><b className={mal.size ? 'mal' : ''}>{mal.size}</b>Mal</button></div>
      {!fijo && V.length > 1 && <button type="button" className="b2" onClick={() => void todas()}><Ic n="ok" />Marcar lo que falta como bien</button>}
      {G.map(({ g, l }) => <div className="grupo-t" key={g}>{g && <h3 className="subt">{g}</h3>}{l.map((f) => {
        const m = mal.has(f.id), falta = sin.has(f.id), nota = notas.map((c) => r(f, c)).filter(Boolean).join('. '), abierta = ab === f.id;
        return <div key={f.id} className={`fila-t ${m ? 'mala' : falta ? 'falta' : 'hecha'}`}>
          <div className="lin-t"><button type="button" className="nom-t" data-pto={falta ? b.id : undefined} aria-expanded={abierta} onClick={() => ponAb(abierta ? '' : f.id)}><strong>{f.a}</strong><span>{nota || (junto ? f.sub || (falta ? 'Sin mirar' : m ? 'Mal' : 'Bien') : resumen(f))}</span></button>
            {junto ? cols.filter((c) => lleva(f, c)).map((c) => (c.clase === 'numero' ? <span className="num-t" key={c.id}><CeldaN {...{ c, f, fijo }} v={r(f, c)} pon={(v) => pon(f, c, v)} /></span> : <Opciones key={c.id} {...{ c, f, fijo }} v={r(f, c)} pon={(v) => pon(f, c, v)} />)) : <span className={`marca-f ${m ? 'rojo' : falta ? 'gris' : 'verde'}`}><Ic n={m ? 'alerta' : falta ? (abierta ? 'arriba' : 'abajo') : 'ok'} /></span>}</div>
          {abierta && <div className="mas-t">{!junto && cols.filter((c) => lleva(f, c)).map((c) => <div className="col-t" key={c.id}><span>{c.texto}</span>{c.clase === 'numero' ? <span className="num-t"><CeldaN {...{ c, f, fijo }} v={r(f, c)} pon={(v) => pon(f, c, v)} /></span> : <Opciones {...{ c, f, fijo }} v={r(f, c)} pon={(v) => pon(f, c, v)} />}</div>)}
            {de(f).filter((c) => c.clase === 'corto').map((c) => <CeldaN key={c.id} {...{ c, f, fijo }} v={r(f, c)} pon={(v) => pon(f, c, v)} />)}
            {!notas.length && f.sub && <p className="que">{f.sub}</p>}{m && puedeAvisar && <button type="button" className="b2" onClick={() => ponAvisa(f)}><Ic n="alerta" />Crear un aviso de esto</button>}</div>}
        </div>; })}</div>)}
      {!G.length && <p className="nadie">{ver === 'faltan' ? 'No falta ninguna.' : 'Ninguna está mal.'}</p>}
      {avisa && <FormTrabajo con={{ categoria: t.modulo === 'limpieza' ? 'Limpieza' : 'FOVS', lugar: avisa.a, titulo: MA.filter((x) => x.f.id === avisa.id).map((x) => `${x.c.texto} de ${avisa.a}: ${(x.c.nombres?.[x.c.opciones!.indexOf(x.c.malo!)] ?? x.c.malo)!.toLowerCase()}`).join('. ').slice(0, 160) }} cierra={() => ponAvisa(null)} />}
    </div>
  );
}
interface C { t: Vista; corrige?: boolean; fijo: boolean; escribe: P['escribe']; camara: (b: Bloque) => void; foto: (f: FotoT, i: number) => ReactNode }
export function Cuestionario({ t, fijo, corrige = false, escribe, camara, foto }: C) {
  const V = visibles(t), fotos = fotosDe(t), G: { t: string; l: Bloque[] }[] = [];
  for (const b of V) if (b.clase === 'titulo') G.push({ t: b.texto, l: [] }); else { if (!G.length) G.push({ t: V.every((x) => x.clase === 'material') ? 'Material' : b.clase === 'tabla' && b.texto ? b.texto : 'Revisión', l: [] }); G.at(-1)!.l.push(b); }
  const uno = (b: Bloque) => {
    const p = { t, b, fijo, escribe };
    if (b.clase === 'sino' || b.clase === 'comprobar') return <Toca key={b.id} {...p} />;
    if (b.clase === 'numero' || b.clase === 'corto' || b.clase === 'largo') return <Escrito key={b.id} {...p} />;
    if (b.clase === 'tabla') return <Tabla key={b.id} t={t} b={b} fijo={fijo && !corrige} />;
    if (b.clase === 'elige') return <Elige key={b.id} {...p} />;
    if (b.clase === 'material') return <PorSitios key={b.id} t={t} b={b} fijo={fijo} />;
    if (b.clase === 'imagen') return <Plano key={b.id} tipo={t.tipo ?? ''} b={b} />;
    if (b.clase === 'foto') { const l = fotos.map(([, f], i) => [f, i] as const).filter(([f]) => f.bloque === b.id); return <div className="punto" key={b.id}><span className="rot">{b.texto || 'Foto'}</span><div className="dos fotos">{l.map(([f, i]) => foto(f, i))}{!fijo ? <button type="button" className="mete" data-pto={b.id} aria-label={`Añadir foto: ${b.texto || 'foto'}`} onClick={() => camara(b)}><Ic n={l.length ? 'mas' : 'foto'} />Añadir</button> : !l.length && <span className="cel">Sin foto</span>}</div></div>; }
    return b.clase === 'subtitulo' ? <h3 className="subt" key={b.id}>{b.texto}</h3> : <p className="que" key={b.id}>{b.texto}</p>;
  };
  return <>{G.map((g, i) => <Apt key={i} i="ok" t={g.t} c="puntos-l">{g.l.map(uno)}{!g.l.length && <p className="nadie">Sin nada que rellenar.</p>}</Apt>)}</>;
}
