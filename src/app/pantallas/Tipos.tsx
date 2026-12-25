import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { leeNumero, numero } from '../../comun/dinero.ts';
import { diaSemana, enCorto, enLargo, type Dia } from '../../comun/fechas.ts';
import { COLUMNAS, escribeFilas, leeFilas, MODELO, CLASE, CLASES, COLORES, responde, type Bloque, type Clase, type ColorTipo, type Tipo } from '../../comun/fichas.ts';
import { MODULO, type Modulo } from '../../comun/permisos.ts';
import { estaAtrasado } from '../../comun/operaciones.ts';
import { quienDe } from '../../comun/plan.ts';
import { DIAS, horizonte, nombreRegla, ubicacion, veces, type Serie } from '../../comun/series.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { db } from '../firebase.ts';
import { Ic, Tile } from '../iconos.tsx';
import { di, ficha, nuevoId, trabajos, useEstado, type Vista } from '../nucleo.ts';
import { Apt, Campo, Datos, Hoja, HuecoPc, Kpis, Pil, Pregunta, Seg, Vacio } from '../piezas.tsx';
import { pideD, subeArchivo, useLista, type Vivo } from '../vivo.ts';
import { Fila } from './Dia.tsx';
import { Barra, Chip } from './Oficina.tsx';
import { HojaSerie, lineaSerie, useFestivos } from './Series.tsx';

const nuevoB = () => `b-${nuevoId().slice(0, 13)}`, lineas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
type Edita = Omit<Tipo, 'id' | 'activo' | 'version' | 'cambiado'>;
const VACIO: Omit<Edita, 'modulo'> = { nombre: '', descripcion: '', importante: '', herramienta: '', lugar: '', color: 'azul', fotoOpcional: false, bloques: [] };
export const Marca = ({ c }: { c: string | undefined }) => <i className={`marca-t c-${c ?? 'gris'}`} />;
const Casilla = ({ t, v, pon }: { t: string; v: boolean; pon: (v: boolean) => void }) => <label><input type="checkbox" checked={v} onChange={(e) => pon(e.target.checked)} />{t}</label>;
/** Un texto de varias líneas que guarda una lista: se escribe con libertad y se ordena al salir. */
const Lista = ({ t, v, pon, ej }: { t: string; v: string[]; pon: (v: string[]) => void; ej: string }) => { const [x, ponX] = useState(v.join('\n')); return <Campo t={`${t} (${lineas(x).length})`}>{(id) => <textarea id={id} className="alta" value={x} placeholder={ej} onChange={(e) => { ponX(e.target.value); pon(lineas(e.target.value)); }} />}</Campo>; };
function Limite({ t, v, pon, u }: { t: string; v: number | undefined; pon: (v: number | undefined) => void; u?: string | undefined }) {
  const [x, ponX] = useState(v === undefined ? '' : numero(v)), n = leeNumero(x), mal = x.trim() !== '' && n === null;
  return <Campo t={t}>{(id) => <span className={u ? 'unid' : 'solo'}><input id={id} inputMode="decimal" value={x} placeholder="Sin límite" autoComplete="off" aria-invalid={mal} onChange={(e) => { ponX(e.target.value); const k = leeNumero(e.target.value); if (!e.target.value.trim()) pon(undefined); else if (k !== null) pon(k); }} />{u && <b>{u}</b>}</span>}</Campo>;
}
const sin = <T extends object, K extends keyof T>(o: T, k: K): T => { const { [k]: _, ...r } = o; return r as T; };

function EditaTabla({ b, pon }: { b: Bloque; pon: (c: Partial<Bloque>) => void }) {
  const [antes] = useState(b.filas ?? []), [x, ponX] = useState(() => escribeFilas(antes)), C = b.columnas ?? [], cual = (Object.keys(COLUMNAS) as (keyof typeof COLUMNAS)[]).find((k) => JSON.stringify(COLUMNAS[k].columnas) === JSON.stringify(C));
  return (
    <>{b.modelo ? <p className="nota-e">Se imprime como {MODELO[b.modelo]}. En cada fila se anota: {C.map((c) => c.texto.toLowerCase()).join(', ')}.</p> : <div className="campo"><span className="rot">Qué se anota en cada fila</span><Seg nombre="Qué se anota" v={cual ?? ''} pon={(k) => k && pon({ columnas: COLUMNAS[k].columnas })} ops={Object.entries(COLUMNAS).map(([k, v]) => [k as keyof typeof COLUMNAS, v.nombre] as const)} /></div>}
      <Campo t={`Filas (${b.filas?.length ?? 0})`} ayuda="Una por línea: nombre; aclaración; colores. Una línea acabada en dos puntos abre un grupo.">{(id) => <textarea id={id} className="alta" value={x} placeholder={'Letreros:\nL01; Punto de espera; rojo, blanco'} onChange={(e) => { ponX(e.target.value); pon({ filas: leeFilas(e.target.value, antes, nuevoB) }); }} />}</Campo></>
  );
}
function EditaBloque({ b, pon, quita, tipo, modulo }: { b: Bloque; pon: (b: Bloque) => void; quita: () => void; tipo: string; modulo: Modulo }) {
  const [va, ponVa] = useState(false), c = (x: Partial<Bloque>) => pon({ ...b, ...x }), lim = (k: 'min' | 'max') => (v: number | undefined) => pon(v === undefined ? sin(b, k) : { ...b, [k]: v });
  const sube = async (f: File | undefined) => { if (!f || va) return; ponVa(true); try { const r = await subeArchivo(tipo, f, modulo, 3200); c({ archivo: r.archivo }); di('Imagen subida. Guarda la ficha para usarla'); } catch (e) { di((e as Error).message, 'alerta'); } ponVa(false); };
  const pre = { titulo: 'Título del apartado', subtitulo: 'Subtítulo', texto: 'Texto', imagen: 'Nombre de la imagen', foto: 'Qué hay que fotografiar', material: 'Título' }[b.clase as string] ?? 'Pregunta';
  return (
    <div className="edita-b">
      <Campo t={pre}>{(id) => (b.clase === 'texto' ? <textarea id={id} value={b.texto} maxLength={2000} onChange={(e) => c({ texto: e.target.value })} /> : <input id={id} value={b.texto} maxLength={200} autoComplete="off" onChange={(e) => c({ texto: e.target.value })} />)}</Campo>
      {b.clase === 'numero' && <><Campo t="Unidad">{(id) => <input id={id} value={b.unidad ?? ''} maxLength={12} autoComplete="off" placeholder="cm, ºC, bar" onChange={(e) => c({ unidad: e.target.value })} />}</Campo><div className="dos"><Limite t="Mínimo" v={b.min} pon={lim('min')} u={b.unidad} /><Limite t="Máximo" v={b.max} pon={lim('max')} u={b.unidad} /></div></>}
      {(b.clase === 'numero' || b.clase === 'corto' || b.clase === 'largo') && <Campo t="Ayuda dentro del campo">{(id) => <input id={id} value={b.ayuda ?? ''} maxLength={160} autoComplete="off" onChange={(e) => c({ ayuda: e.target.value })} />}</Campo>}
      {b.clase === 'sino' && <div className="campo"><span className="rot">Respuesta que avisa de un problema</span><Seg nombre="Respuesta que avisa" v={b.malo ?? '-'} pon={(v) => pon(v === '-' ? sin(b, 'malo') : { ...b, malo: v as 'si' | 'no' })} ops={[['-', 'Ninguna'], ['si', 'Sí'], ['no', 'No']]} /></div>}
      {b.clase === 'elige' && <Lista t="Opciones, una por línea" v={b.opciones ?? []} pon={(opciones) => c({ opciones })} ej={'Limpio\nSucio'} />}
      {b.clase === 'material' && <><Lista t="Ubicaciones, una por línea" v={b.lugares ?? []} pon={(lugares) => c({ lugares })} ej="Aseo planta 0" /><Lista t="Materiales, uno por línea" v={b.opciones ?? []} pon={(opciones) => c({ opciones })} ej="Pila AA" /></>}
      {b.clase === 'tabla' && <EditaTabla b={b} pon={c} />}
      {b.clase === 'imagen' && <><label className="b2 sube"><Ic n="imagen" />{va ? 'Subiendo' : b.archivo ? 'Cambiar la imagen' : 'Elegir una imagen'}<input type="file" accept="image/*" disabled={va} onChange={(e) => { void sube(e.target.files?.[0]); e.target.value = ''; }} /></label><Lista t="Zonas del plano: código; nombre" v={(b.tabla ?? []).map((f) => `${f.a}; ${f.b}`)} pon={(l) => c({ tabla: l.map((x) => { const i = x.indexOf(';'); return i < 0 ? { a: '', b: x } : { a: x.slice(0, i).trim(), b: x.slice(i + 1).trim() }; }) })} ej="1; Zona norte" /></>}
      <div className="casillas">{responde(b) || b.clase === 'foto' ? <Casilla t="Obligatorio" v={!b.opcional} pon={(v) => c({ opcional: !v })} /> : null}{b.clase === 'numero' && <Casilla t="Zona de riesgo: avisar de que no se entra" v={!!b.riesgo} pon={(riesgo) => c({ riesgo })} />}{b.clase === 'sino' && <Casilla t="Preguntar también dónde" v={!!b.donde} pon={(donde) => c({ donde })} />}<Casilla t="Ocultar al técnico" v={!!b.oculto} pon={(oculto) => c({ oculto })} /></div>
      <button type="button" className="b2" onClick={quita}><Ic n="x" />Quitar de la ficha</button>
    </div>
  );
}
function Bloques({ l, pon, tipo, modulo }: { l: Bloque[]; pon: (l: Bloque[]) => void; tipo: string; modulo: Modulo }) {
  const [ab, ponAb] = useState(''), [cl, ponCl] = useState<Clase>('sino'), lleva = useRef(''), [sobre, ponSobre] = useState('');
  const mueve = (de: number, a: number) => { if (a < 0 || a >= l.length || de === a || de < 0) return; const x = [...l], [b] = x.splice(de, 1); x.splice(a, 0, b!); pon(x); };
  const mas = () => { const b: Bloque = { id: nuevoB(), clase: cl, texto: '', ...(cl === 'tabla' && { filas: [], columnas: COLUMNAS.estado.columnas }) }; flushSync(() => { pon([...l, b]); ponAb(b.id); }); document.querySelector<HTMLElement>(`[data-b="${b.id}"] .edita-b input,[data-b="${b.id}"] .edita-b textarea`)?.focus(); };
  return (
    <>{l.length > 0 && <ol className="bloques">{l.map((b, i) => (
      <li key={b.id} data-b={b.id} className={`${b.oculto ? 'oculta-b' : ''} ${sobre === b.id ? 'sobre' : ''} ${b.clase === 'titulo' ? 'cab-b' : ''}`} onDragOver={(e) => { if (lleva.current) { e.preventDefault(); if (sobre !== b.id) ponSobre(b.id); } }} onDrop={(e) => { e.preventDefault(); mueve(l.findIndex((x) => x.id === lleva.current), i); ponSobre(''); lleva.current = ''; }}>
        <div className="fila-b"><span className="agarra" draggable onDragStart={(e) => { lleva.current = b.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.id); }} onDragEnd={() => { lleva.current = ''; ponSobre(''); }} aria-hidden="true"><Ic n="mover" /></span>
          <button type="button" className="nom-b" aria-expanded={ab === b.id} onClick={() => ponAb(ab === b.id ? '' : b.id)}><strong>{b.texto || 'Sin nombre'}</strong><span>{CLASE[b.clase]}{b.oculto ? ' · Oculto' : ''}{(responde(b) || b.clase === 'foto') && b.opcional ? ' · Opcional' : ''}</span></button>
          <button type="button" className="red" disabled={!i} aria-label={`Subir ${b.texto}`} onClick={() => mueve(i, i - 1)}><Ic n="arriba" /></button><button type="button" className="red" disabled={i === l.length - 1} aria-label={`Bajar ${b.texto}`} onClick={() => mueve(i, i + 1)}><Ic n="abajo" /></button></div>
        {ab === b.id && <EditaBloque b={b} tipo={tipo} modulo={modulo} pon={(x) => pon(l.map((y) => (y.id === x.id ? x : y)))} quita={() => { const antes = l; pon(l.filter((y) => y.id !== b.id)); di('Quitado de la ficha', 'ok', { nombre: 'Deshacer', haz: () => pon(antes) }); }} />}
      </li>))}</ol>}
      <div className="dos"><Campo t="Añadir">{(id) => <select id={id} value={cl} onChange={(e) => ponCl(e.target.value as Clase)}>{CLASES.map((k) => <option key={k} value={k}>{CLASE[k]}</option>)}</select>}</Campo><button type="button" className="b2 abajo" onClick={mas}><Ic n="mas" />Añadir</button></div></>
  );
}
function HojaTipo({ t, mods, series, cierra }: { t: Tipo | null; mods: Modulo[]; series: number; cierra: () => void }) {
  const s = useEstado(), [id] = useState(t?.id ?? nuevoId()), [v0] = useState(t), [d, ponD] = useState<Edita>(() => (t ? (({ id: _, activo: _a, version: _v, cambiado: _c, ...x }) => x)(t) : { ...VACIO, modulo: mods[0]! })), [mal, ponMal] = useState(''), [va, ponVa] = useState(false), [quita, ponQuita] = useState(false);
  const pon = (c: Partial<Edita>) => { ponMal(''); ponD({ ...d, ...c }); }, c = d.ciclo;
  const guarda = async () => {
    if (va) return;
    const sinN = d.bloques.find((b) => !b.texto.trim() && !['imagen', 'foto', 'material', 'tabla'].includes(b.clase)), sinF = d.bloques.find((b) => b.clase === 'tabla' && !b.filas?.length);
    if (sinF) return ponMal('Escribe al menos una fila en la tabla');
    if (!d.nombre.trim() || sinN) return ponMal(sinN ? `Falta el nombre de un bloque: ${CLASE[sinN.clase].toLowerCase()}` : 'Falta el nombre');
    ponVa(true);
    const { ciclo, ...x } = d, r = await pideD<{ cambiados: number }>('tipo/guardar', { id, version: v0?.version ?? 0, tipo: { ...x, ...(ciclo?.lugares.length && { ciclo: { ...ciclo, empieza: Math.min(ciclo.empieza, ciclo.lugares.length) } }) } });
    ponVa(false);
    if (!r.d) { ponMal(r.mal); return document.querySelector('.ficha .cuerpo')?.scrollTo({ top: 0 }); }
    di(r.d.cambiados ? `Guardado. ${r.d.cambiados} trabajos puestos al día` : 'Ficha guardada'); cierra();
  };
  const activa = async (activo: boolean) => { const r = await pideD('tipo/baja', { id, version: v0!.version, activo }); if (!r.d) return ponMal(r.mal); di(activo ? 'Ficha recuperada' : 'Ficha retirada'); cierra(); };
  const T = (k: 'nombre' | 'descripcion' | 'importante' | 'herramienta' | 'lugar', t: string, max: number, l = false) => <Campo t={t}>{(i) => (l ? <textarea id={i} value={d[k]} maxLength={max} onChange={(e) => pon({ [k]: e.target.value })} /> : <input id={i} value={d[k]} maxLength={max} autoComplete="off" onChange={(e) => pon({ [k]: e.target.value })} />)}</Campo>;
  return (
    <Hoja t={t ? t.nombre : 'Nueva ficha'} sub={t ? `Versión ${t.version}. ${series ? `Se usa en ${series} ${series === 1 ? 'serie' : 'series'}` : 'Sin series'}` : 'La ficha que rellenará el técnico'} cierra={cierra} pie={<button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar ficha</button>}>
      {mal && <p className="aviso rojo alto" role="alert"><Ic n="alerta" />{mal}</p>}
      {t && !t.activo && <p className="aviso ambar"><Ic n="pausa" />Retirado: no se puede usar en trabajos nuevos</p>}
      <Apt i="doc" t="Qué es">
        {!t && mods.length > 1 && <Seg nombre="Módulo" v={d.modulo} pon={(modulo) => pon({ modulo })} ops={mods.map((m) => [m, MODULO[m].nombre] as const)} />}
        {T('nombre', 'Nombre', 120)}{T('descripcion', 'Qué hacer', 4000, true)}{T('importante', 'Importante', 2000, true)}{T('herramienta', 'Herramienta', 160)}
        <div className="campo"><span className="rot">Se puede hacer durante</span><Seg nombre="Duración" v={d.dura ?? 'dia'} pon={(v) => (v === 'dia' ? ponD(sin(d, 'dura')) : pon({ dura: v }))} ops={[['dia', 'Su día'], ['semana', 'La semana'], ['mes', 'El mes']]} /></div>
        <div className="campo"><span className="rot">Color en el calendario</span><div className="elige tres" role="group" aria-label="Color">{(Object.keys(COLORES) as ColorTipo[]).map((k) => <button type="button" key={k} aria-pressed={d.color === k} onClick={() => pon({ color: k })}><Marca c={k} />{COLORES[k]}</button>)}</div></div>
      </Apt>
      <Apt i="lugar" t="Dónde">
        <Seg nombre="Lugar" v={c ? 'rota' : 'fijo'} pon={(v) => (v === 'rota' ? pon({ ciclo: { cada: 'laborable', desde: s.hoy, empieza: 1, lugares: [] } }) : ponD(sin(d, 'ciclo')))} ops={[['fijo', 'Siempre el mismo'], ['rota', 'Va rotando']]} />
        {c ? <><Seg nombre="Cambia" v={c.cada} pon={(cada) => pon({ ciclo: { ...c, cada } })} ops={[['laborable', 'Cada día laborable'], ['mes', 'Cada mes']]} />
          <Lista t="Ubicaciones, una por línea" v={c.lugares} pon={(lugares) => pon({ ciclo: { ...c, lugares } })} ej="Aseo norte" />
          <div className="dos"><Campo t="El día">{(i) => <input id={i} type="date" value={c.desde} onChange={(e) => e.target.value && pon({ ciclo: { ...c, desde: e.target.value } })} />}</Campo><Campo t="Toca la número">{(i) => <input id={i} inputMode="numeric" value={c.empieza || ''} onChange={(e) => pon({ ciclo: { ...c, empieza: Math.min(c.lugares.length || 1, Number(e.target.value.replace(/\D/g, '')) || 0) } })} />}</Campo></div>
          {c.lugares.length > 0 && c.empieza > 0 && <p className="cel verde uno"><span>Hoy toca {ubicacion(c, s.hoy)}</span></p>}</> : T('lugar', 'Lugar', 160)}
      </Apt>
      <Apt i="lista" t="Ficha del técnico" n={d.bloques.length || undefined}><Bloques l={d.bloques} pon={(bloques) => pon({ bloques })} tipo={id} modulo={d.modulo} /></Apt>
      <Apt i="foto" t="Foto" c="casillas"><Casilla t="Hace falta al menos una foto" v={!d.fotoOpcional} pon={(v) => pon({ fotoOpcional: !v })} /></Apt>
      {t && <button className="b2 euros" onClick={() => (t.activo ? ponQuita(true) : void activa(true))}><Ic n={t.activo ? 'x' : 'ok'} />{t.activo ? 'Retirar la ficha' : 'Volver a usarlo'}</button>}
      {quita && <Pregunta t="¿Retirar la ficha?" texto="No se podrá usar en trabajos nuevos. Lo ya hecho se queda igual y se puede recuperar." b="Retirar" haz={() => activa(false)} cierra={() => ponQuita(false)} />}
    </Hoja>
  );
}

function Limites({ T }: { T: Tipo[] }) {
  const L = T.filter((t) => t.activo).flatMap((t) => t.bloques.filter((b) => b.clase === 'numero').map((b) => ({ t, b }))), [e, ponE] = useState<Record<string, { min?: number | undefined; max?: number | undefined }>>({}), [va, ponVa] = useState(false), n = Object.keys(e).length;
  const de = (t: Tipo, b: Bloque) => e[`${t.id}|${b.id}`] ?? { min: b.min, max: b.max };
  const pon = (t: Tipo, b: Bloque, k: 'min' | 'max', v: number | undefined) => { const x = { ...de(t, b), [k]: v }, c = `${t.id}|${b.id}`; if (x.min === b.min && x.max === b.max) ponE(sin(e, c)); else ponE({ ...e, [c]: x }); };
  const guarda = async () => {
    ponVa(true);
    let hechos = 0; const quedan = { ...e };
    for (const t of T) {
      const suyos = Object.keys(e).filter((k) => k.startsWith(`${t.id}|`));
      if (!suyos.length) continue;
      const bloques = t.bloques.map((b) => { const x = e[`${t.id}|${b.id}`]; if (!x) return b; const { min: _, max: _m, ...r } = b; return { ...r, ...(x.min !== undefined && { min: x.min }), ...(x.max !== undefined && { max: x.max }) }; });
      const r = await pideD('tipo/guardar', { id: t.id, version: t.version, tipo: { ...t, bloques } });
      if (!r.d) { ponE(quedan); ponVa(false); return di(`${t.nombre}: ${r.mal}`, 'alerta'); }
      for (const k of suyos) delete quedan[k];
      hechos++;
    }
    ponE({}); ponVa(false); di(`Límites guardados en ${hechos} ${hechos === 1 ? 'ficha' : 'fichas'}`);
  };
  if (!L.length) return <Vacio i="calor" t="Ninguna medida">Cuando una ficha pida un número, aquí se le ponen los límites.</Vacio>;
  return (
    <><div className="tar tab limites"><div className="desl"><table><thead><tr><th>Medida</th><th>Tipo</th><th>Mínimo</th><th>Máximo</th><th>Unidad</th></tr></thead>
      <tbody>{L.map(({ t, b }) => { const x = de(t, b); return <tr key={t.id + b.id + t.version} className={e[`${t.id}|${b.id}`] ? 'tocada' : ''}><td><b>{b.texto}</b></td><td>{t.nombre}</td>{(['min', 'max'] as const).map((k) => <td key={k} data-l={k === 'min' ? 'Mínimo' : 'Máximo'}><Num nombre={`${k === 'min' ? 'Mínimo' : 'Máximo'} de ${b.texto}`} v={x[k]} pon={(v) => pon(t, b, k, v)} /></td>)}<td>{b.unidad}</td></tr>; })}</tbody></table></div></div>
      <div className="pie-l"><p className="nadie">Se aplican a los trabajos que nadie ha empezado. Lo ya medido conserva el límite que tenía.</p><button className="b1" disabled={!n || va} onClick={() => void guarda()}><Ic n="ok" />{n ? `Guardar ${n} ${n === 1 ? 'cambio' : 'cambios'}` : 'Sin cambios'}</button></div></>
  );
}
function Num({ v, pon, nombre }: { v: number | undefined; pon: (v: number | undefined) => void; nombre: string }) {
  const [x, ponX] = useState(v === undefined ? '' : numero(v));
  return <input className="pr" inputMode="decimal" aria-label={nombre} placeholder={nombre.startsWith('Mín') ? 'Sin mínimo' : 'Sin máximo'} value={x} aria-invalid={!!x.trim() && leeNumero(x) === null} onChange={(e) => { ponX(e.target.value); const n = leeNumero(e.target.value); if (!e.target.value.trim()) pon(undefined); else if (n !== null) pon(n); }} />;
}
function FestivosV() {
  const f = useFestivos(), s = useEstado(), [d, pon] = useState({ dia: '', nombre: '' }), [va, ponVa] = useState(false), [quita, ponQuita] = useState(''), dias = f?.dias ?? {}, l = Object.entries(dias).filter(([k]) => k >= `${s.hoy.slice(0, 4)}-01-01`).sort();
  if (f === undefined) return <HuecoPc />;
  const guarda = async (n: Record<string, string>) => { ponVa(true); const r = await pideD<{ cambiados: number; quitados: number; creados: number }>('festivos/guardar', { version: f?.version ?? 0, dias: n }); ponVa(false); if (!r.d) { di(r.mal, 'alerta'); return false; } const c = r.d.cambiados + r.d.quitados + r.d.creados; di(c ? `Guardado. ${c} trabajos cambian de día` : 'Festivos guardados'); return true; };
  return (
    <div className="estrecho"><Apt i="mas" t="Añadir festivo"><div className="dos"><Campo t="Día">{(id) => <input id={id} type="date" value={d.dia} onChange={(e) => pon({ ...d, dia: e.target.value })} />}</Campo><Campo t="Nombre">{(id) => <input id={id} value={d.nombre} maxLength={60} autoComplete="off" onChange={(e) => pon({ ...d, nombre: e.target.value })} />}</Campo></div>
      <button className="b1" disabled={va || !d.dia || !d.nombre.trim()} onClick={() => void guarda({ ...dias, [d.dia]: d.nombre.trim() }).then((ok) => ok && pon({ dia: '', nombre: '' }))}>Añadir</button></Apt>
      <Apt i="plan" t="Festivos" n={l.length}>{l.length ? <ul className="gastos fest">{l.map(([k, n]) => <li key={k}><b>{enCorto(k)}</b><span>{n}<small>{DIAS[diaSemana(k) - 1]!.replace(/^./, (x) => x.toUpperCase())}</small></span><button aria-label={`Quitar ${n}`} disabled={va} onClick={() => ponQuita(k)}><Ic n="x" /></button></li>)}</ul> : <p className="nadie">Ninguno. Los trabajos caerán también en festivo.</p>}</Apt>
      {quita && <Pregunta t="¿Quitar el festivo?" texto={`${dias[quita]}, ${enLargo(quita)}. Los trabajos que se habían movido vuelven a su día.`} b="Quitar" haz={() => { const { [quita]: _, ...r } = dias; void guarda(r); }} cierra={() => ponQuita('')} />}</div>
  );
}
/** Las reglas de acceso van por módulo: se pide uno a uno y se junta. */
function useDeModulos<T>(que: 'tipos' | 'series', mods: Modulo[]): Vivo<T[]> {
  const s = useEstado(), R = `aeropuertos/${s.ap}/${que}`, uno = (m: Modulo | undefined) => useLista<T>(m ? `${que}-${s.ap}-${m}` : null, R, where('modulo', '==', m ?? '')), l = [uno(mods[0]), uno(mods[1]), uno(mods[2])].slice(0, mods.length);
  return { d: l.every((x) => x.d) ? l.flatMap((x) => x.d!) : null, mal: l.some((x) => x.mal) };
}
/** Las últimas veces que se hizo cada uno. Sin respuesta queda sin dato: «Nunca» sería mentira. */
function useUltimos(ids: { id: string; modulo: Modulo }[]): Record<string, Trabajo[] | undefined> {
  const s = useEstado(), k = `${s.ap}|${ids.map((x) => x.id).join()}`, [v, pon] = useState<{ k: string; l: Record<string, Trabajo[] | undefined> }>({ k: '', l: {} });
  useEffect(() => {
    let vive = true;
    void Promise.all(ids.map(async (x) => [x.id, (await getDocs(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', x.modulo), where('tipo', '==', x.id), where('estado', '==', 'completado'), orderBy('previsto', 'desc'), limit(4))).catch(() => null))?.docs.map((d) => d.data() as Trabajo).filter((t) => !t.baja)] as const)).then((l) => vive && pon({ k, l: Object.fromEntries(l) }));
    return () => { vive = false; };
  }, [k]);
  return v.k === k ? v.l : {};
}
interface Mant { t: Tipo; S: Serie[]; falta: Vista[]; ultimos: Trabajo[] | undefined; proximo: Dia | null }
/** El programa: cada cuánto toca cada mantenimiento, cuándo se hizo, cuándo vuelve a tocar y qué quedó sin hacer. */
function Programa({ T, S, edita, editaSerie }: { T: Tipo[]; S: Serie[]; edita: (t: Tipo) => void; editaSerie: (x: Serie) => void }) {
  const s = useEstado(), fest = useFestivos()?.dias ?? {}, A = trabajos(s), act = T.filter((t) => t.activo), ult = useUltimos(act), [sel, ponSel] = useState(''), [f, ponF] = useState<'todos' | 'falta' | 'hoy' | 'bien' | 'sin'>('todos');
  const M = act.map((t): Mant => {
    const suyas = S.filter((x) => x.tipo === t.id), mios = A.filter((x) => x.tipo === t.id), abiertos = mios.filter((x) => x.abierto && x.previsto >= s.hoy).map((x) => x.previsto), regla = suyas.map((x) => veces(x.regla, x.desde, horizonte(s.hoy), fest).find((v) => v.dia > s.hoy)?.dia).filter((x): x is Dia => !!x);
    return { t, S: suyas, falta: mios.filter((x) => estaAtrasado(x, s.hoy)).sort((a, b) => a.previsto.localeCompare(b.previsto)), ultimos: ult[t.id], proximo: [...abiertos, ...regla].sort()[0] ?? null };
  });
  const grupo = (m: Mant) => (m.falta.length ? 'falta' : m.proximo === s.hoy ? 'hoy' : m.S.length || m.proximo ? 'bien' : 'sin'), PILL = { falta: 'rojo', hoy: 'ambar', bien: 'verde', sin: 'gris' }, n = (k: ReturnType<typeof grupo>) => M.filter((m) => grupo(m) === k).length;
  const V = M.filter((m) => f === 'todos' || (f === 'hoy' ? m.proximo === s.hoy : grupo(m) === f)).sort((a, b) => b.falta.length - a.falta.length || (a.proximo ?? '9').localeCompare(b.proximo ?? '9') || a.t.nombre.localeCompare(b.t.nombre, 'es')), x = M.find((m) => m.t.id === sel), quien = x ? quienDe(x.ultimos?.[0] ?? { tecnicos: {} }) : '';
  return (
    <><section className="tar panel"><Kpis v={f} pon={ponF} l={[{ k: 'todos', n: M.length, t: 'Mantenimientos', c: 'sum' }, { k: 'falta', n: n('falta'), t: 'Con días sin hacer', c: 'k-rojo' }, { k: 'hoy', n: M.filter((m) => m.proximo === s.hoy).length, t: 'Tocan hoy', c: 'k-ambar' }, { k: 'bien', n: n('bien'), t: 'Al día', c: 'k-verde' }, { k: 'sin', n: n('sin'), t: 'No se repiten', c: 'k-gris' }]} /></section>
      <section className="tar programa" aria-label="Mantenimientos"><div className="fila-p cab-p" aria-hidden="true"><span>Mantenimiento</span><span>Cada cuánto</span><span>Última vez</span><span>Próxima</span><span>Situación</span></div>
        {V.map((m) => { const g = grupo(m), u = m.ultimos?.[0]; return <button key={m.t.id} className="fila-p" onClick={() => ponSel(m.t.id)}><strong><Marca c={m.t.color} /><span>{m.t.nombre}</span></strong><span data-l="Cada cuánto">{m.S.length ? m.S.map((y) => nombreRegla(y.regla)).join(' y ') : 'No se repite'}</span><span data-l="Última vez">{u ? enCorto(u.completado?.dia ?? u.previsto) : m.ultimos ? 'Nunca' : 'Sin dato'}</span><span data-l="Próxima">{m.proximo === s.hoy ? 'Hoy' : m.proximo ? enCorto(m.proximo) : 'Sin fecha'}</span><Pil c={PILL[g]}>{g === 'falta' ? `${m.falta.length} sin hacer` : g === 'hoy' ? 'Toca hoy' : g === 'bien' ? 'Al día' : 'Puntual'}</Pil></button>; })}
        {!V.length && <p className="nadie vacio-p">{M.length ? 'Ninguno en este filtro' : 'Todavía no hay mantenimientos. Crea el primero con «Nueva ficha».'}</p>}</section>
      {x && <Hoja t={x.t.nombre} sub={x.S.length ? x.S.map((y) => nombreRegla(y.regla)).join(' y ') : 'No se repite'} cierra={() => ponSel('')} pie={<div className="dos"><button className="b2" onClick={() => { ponSel(''); edita(x.t); }}><Ic n="doc" />Editar ficha</button>{x.S[0] && <button className="b1" onClick={() => { ponSel(''); editaSerie(x.S[0]!); }}><Ic n="repite" />Cuándo toca</button>}</div>}>
        <Apt i="plan" t="Situación" c="filas"><Datos l={[['Última vez', x.ultimos?.[0] ? `${enLargo(x.ultimos[0].completado?.dia ?? x.ultimos[0].previsto)}${quien ? `, ${quien}` : ''}` : x.ultimos ? 'Nunca' : 'Sin dato'], ['Próxima', x.proximo ? enLargo(x.proximo) : 'Sin fecha'], x.t.lugar && ['Lugar', x.t.lugar], x.t.ciclo && ['Hoy toca', ubicacion(x.t.ciclo, s.hoy)]]} /></Apt>
        {x.falta.length > 0 && <Apt i="alerta" t="Sin hacer" n={x.falta.length} c="sin-g"><div className="filas-h">{x.falta.map((t) => <Fila key={t.id} t={t} fecha />)}</div></Apt>}
        {!!x.ultimos?.length && <Apt i="ok" t="Últimas veces" c="sin-g"><div className="filas-h">{x.ultimos.map((t) => <Fila key={t.id} t={{ ...t, porEnviar: 0, rechazados: 0 }} fecha />)}</div></Apt>}</Hoja>}</>
  );
}
type V = 'programa' | 'tipos' | 'series' | 'limites' | 'festivos';
export function Mantenimientos() {
  const s = useEstado(), mods: Modulo[] = (ficha(s)?.modulos ?? []).filter((m) => m !== 'incidencias'), [v, pon] = useState<V>('programa'), [ed, ponEd] = useState<Tipo | 'nuevo' | null>(null), [se, ponSe] = useState<Serie | null>(null), [ret, ponRet] = useState(false);
  const tv = useDeModulos<Tipo>('tipos', mods), sv = useDeModulos<Serie>('series', mods);
  const T = [...(tv.d ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), S = (sv.d ?? []).filter((x) => x.activa), de = (id: string) => T.find((t) => t.id === id), VT = T.filter((t) => t.activo !== ret), nR = T.filter((t) => !t.activo).length;
  const nombreS = (x: Serie) => x.titulo || de(x.tipo)?.nombre || 'Sin nombre', vacias = tv.d !== null && sv.d !== null;
  return (
    <main><Barra t="Mantenimientos"><button className="b1" onClick={() => ponEd('nuevo')}><Ic n="mas" />Nueva ficha</button></Barra>
      <div className="lienzo"><Seg nombre="Apartado" v={v} pon={pon} ops={[['programa', 'Programa'], ['tipos', 'Fichas'], ['series', 'Series'], ['limites', 'Límites'], ['festivos', 'Festivos']]} />
        {v === 'festivos' ? <FestivosV /> : tv.mal || sv.mal ? <Vacio i="sinred" t="No se han podido cargar">Comprueba la conexión. Se cargarán solos.</Vacio> : !tv.d ? <HuecoPc /> : v === 'programa' ? (sv.d ? <Programa T={T} S={S} edita={ponEd} editaSerie={ponSe} /> : <HuecoPc />) : v === 'limites' ? <Limites T={T} /> : <div className="gente suelta">
          {v === 'tipos' ? <>{VT.map((t) => { const n = S.filter((x) => x.tipo === t.id).length, m = t.bloques.reduce((a, b) => a + (b.clase === 'tabla' ? (b.filas?.length ?? 0) : responde(b) ? 1 : 0), 0); return <button className="tar it b-gris tipo-l" key={t.id} onClick={() => ponEd(t)}><Tile n="doc" c="p" /><span className="l1 sola"><strong><Marca c={t.color} />{t.nombre}</strong></span><Pil c={n ? 'verde' : 'gris'}>{n ? `${n} ${n === 1 ? 'serie' : 'series'}` : 'Sin series'}</Pil><span className="l2 una"><Chip i="lista">{m} {m === 1 ? 'dato' : 'datos'}</Chip><Chip i="lugar">{t.ciclo ? `Rota entre ${t.ciclo.lugares.length}` : t.lugar || 'Sin lugar'}</Chip></span><span className="l3 der">Versión {t.version}</span></button>; })}
            {!VT.length && (ret ? <p className="tar nada">Ninguno retirado.</p> : <Vacio i="doc" t="Todavía no hay fichas" b="Crear el primero" haz={() => ponEd('nuevo')}>Una ficha dice qué tiene que mirar, medir y fotografiar el técnico.</Vacio>)}
            {(nR > 0 || ret) && <button className="enlace" onClick={() => ponRet(!ret)}>{ret ? 'Ver los que se usan' : `Ver los retirados (${nR})`}</button>}</>
            : <>{S.sort((a, b) => nombreS(a).localeCompare(nombreS(b), 'es')).map((x) => { const tec = Object.values(x.tecnicos).join(', '); return <button className="tar it b-gris tipo-l serie-l" key={x.id} onClick={() => ponSe(x)}><Tile n="repite" c="p" /><span className="l1 sola"><strong><Marca c={de(x.tipo)?.color} />{nombreS(x)}</strong></span><Pil c="azul">En marcha</Pil><span className="l2 una"><Chip i="persona" c={tec ? 'si' : 'no'}>{tec || 'Sin asignar'}</Chip><Chip i="repite">{lineaSerie(x)}</Chip></span><span className="l3 der">Desde {enCorto(x.desde)}</span></button>; })}
              {!S.length && vacias && <Vacio i="repite" t="No hay series en marcha">Se crean con «Nuevo trabajo», eligiendo un mantenimiento y cada cuánto se repite.</Vacio>}</>}</div>}</div>
      {ed && <HojaTipo t={ed === 'nuevo' ? null : ed} mods={mods} series={ed === 'nuevo' ? 0 : S.filter((x) => x.tipo === ed.id).length} cierra={() => ponEd(null)} />}
      {se && de(se.tipo) && <HojaSerie serie={se} tipo={de(se.tipo)!} cierra={() => ponSe(null)} />}</main>
  );
}
