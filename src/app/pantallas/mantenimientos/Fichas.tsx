// Configuración › Fichas: qué tiene que mirar, medir y fotografiar el técnico en cada mantenimiento.
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { COLUMNAS, escribeFilas, leeFilas, MODELO, CLASE, CLASES, COLORES, responde, type Bloque, type Clase, type ColorTipo, type Tipo } from '../../../comun/fichas.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { ubicacion } from '../../../comun/series.ts';
import { Ic, Tile } from '../../iconos.tsx';
import { di, nuevoId, useEstado } from '../../nucleo.ts';
import { Apt, Busca, Campo, Fallida, Hoja, HuecoPc, llano, NoCoincide, Pregunta, Seg, Vacio } from '../../piezas.tsx';
import { pideD, subeArchivo } from '../../vivo.ts';
import { usaCrear } from '../marco/Crear.tsx';
import { sin, useMantenimientos } from './datos.ts';
import { Marca } from './Marca.tsx';

const nuevoB = () => `b-${nuevoId().slice(0, 13)}`, lineas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
type Edita = Omit<Tipo, 'id' | 'activo' | 'version' | 'cambiado'>;
const VACIO: Omit<Edita, 'modulo'> = { nombre: '', descripcion: '', importante: '', herramienta: '', lugar: '', color: 'azul', fotoOpcional: false, bloques: [] };
const Casilla = ({ t, v, pon }: { t: string; v: boolean; pon: (v: boolean) => void }) => <label><input type="checkbox" checked={v} onChange={(e) => pon(e.target.checked)} />{t}</label>;
/** Un texto de varias líneas que guarda una lista: se escribe con libertad y se ordena al salir. */
const Lista = ({ t, v, pon, ej }: { t: string; v: string[]; pon: (v: string[]) => void; ej: string }) => { const [x, ponX] = useState(v.join('\n')); return <Campo t={`${t} (${lineas(x).length})`}>{(id) => <textarea id={id} className="alta" value={x} placeholder={ej} onChange={(e) => { ponX(e.target.value); pon(lineas(e.target.value)); }} />}</Campo>; };
function Limite({ t, v, pon, u }: { t: string; v: number | undefined; pon: (v: number | undefined) => void; u?: string | undefined }) {
  const [x, ponX] = useState(v === undefined ? '' : numero(v)), n = leeNumero(x), mal = x.trim() !== '' && n === null;
  return <Campo t={t}>{(id) => <span className={u ? 'unid' : 'solo'}><input id={id} inputMode="decimal" value={x} placeholder="Sin límite" autoComplete="off" aria-invalid={mal} onChange={(e) => { ponX(e.target.value); const k = leeNumero(e.target.value); if (!e.target.value.trim()) pon(undefined); else if (k !== null) pon(k); }} />{u && <b>{u}</b>}</span>}</Campo>;
}
function EditaTabla({ b, pon }: { b: Bloque; pon: (c: Partial<Bloque>) => void }) {
  const [antes] = useState(b.filas ?? []), [x, ponX] = useState(() => escribeFilas(antes)), C = b.columnas ?? [], cual = (Object.keys(COLUMNAS) as (keyof typeof COLUMNAS)[]).find((k) => JSON.stringify(COLUMNAS[k].columnas) === JSON.stringify(C));
  return (
    <>{b.modelo ? <p className="nota-e">Se imprime como {MODELO[b.modelo]}. En cada fila se anota: {C.map((c) => c.texto.toLowerCase()).join(', ')}.</p> : <div className="campo-f"><span className="rot">Qué se anota en cada fila</span><Seg nombre="Qué se anota" v={cual ?? ''} pon={(k) => k && pon({ columnas: COLUMNAS[k].columnas })} ops={Object.entries(COLUMNAS).map(([k, v]) => [k as keyof typeof COLUMNAS, v.nombre] as const)} /></div>}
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
      {b.clase === 'sino' && <div className="campo-f"><span className="rot">Respuesta que avisa de un problema</span><Seg nombre="Respuesta que avisa" v={b.malo ?? '-'} pon={(v) => pon(v === '-' ? sin(b, 'malo') : { ...b, malo: v as 'si' | 'no' })} ops={[['-', 'Ninguna'], ['si', 'Sí'], ['no', 'No']]} /></div>}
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
          <button type="button" className="cierra" disabled={!i} aria-label={`Subir ${b.texto}`} onClick={() => mueve(i, i - 1)}><Ic n="arriba" /></button><button type="button" className="cierra" disabled={i === l.length - 1} aria-label={`Bajar ${b.texto}`} onClick={() => mueve(i, i + 1)}><Ic n="abajo" /></button></div>
        {ab === b.id && <EditaBloque b={b} tipo={tipo} modulo={modulo} pon={(x) => pon(l.map((y) => (y.id === x.id ? x : y)))} quita={() => { const antes = l; pon(l.filter((y) => y.id !== b.id)); di('Quitado de la ficha', 'ok', { nombre: 'Deshacer', haz: () => pon(antes) }); }} />}
      </li>))}</ol>}
      <div className="dos"><Campo t="Añadir">{(id) => <select id={id} value={cl} onChange={(e) => ponCl(e.target.value as Clase)}>{CLASES.map((k) => <option key={k} value={k}>{CLASE[k]}</option>)}</select>}</Campo><button type="button" className="b2 abajo" onClick={mas}><Ic n="mas" />Añadir</button></div></>
  );
}
/** Editor de una ficha: lo que mira, mide y fotografía el técnico. */
export function HojaTipo({ t, mods, series, cierra }: { t: Tipo | null; mods: Modulo[]; series: number; cierra: () => void }) {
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
    <Hoja c="ancha" t={t ? t.nombre : 'Nueva ficha'} sub={t ? `Versión ${t.version}. ${series ? `Se usa en ${series} ${series === 1 ? 'serie' : 'series'}` : 'Sin series'}` : 'La ficha que rellenará el técnico'} cierra={cierra} pie={<button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar ficha</button>}>
      {mal && <p className="nota i c p-rojo alto" role="alert"><Ic n="alerta" />{mal}</p>}
      {t && !t.activo && <p className="nota i c p-ambar"><Ic n="pausa" />Retirado: no se puede usar en trabajos nuevos</p>}
      <Apt i="doc" t="Qué es">
        {!t && mods.length > 1 && <Seg nombre="Módulo" v={d.modulo} pon={(modulo) => pon({ modulo })} ops={mods.map((m) => [m, MODULO[m].nombre] as const)} />}
        {T('nombre', 'Nombre', 120)}{T('descripcion', 'Qué hacer', 4000, true)}{T('importante', 'Importante', 2000, true)}{T('herramienta', 'Herramienta', 160)}
        <div className="campo-f"><span className="rot">Se puede hacer durante</span><Seg nombre="Duración" v={d.dura ?? 'dia'} pon={(v) => (v === 'dia' ? ponD(sin(d, 'dura')) : pon({ dura: v }))} ops={[['dia', 'Su día'], ['semana', 'La semana'], ['mes', 'El mes']]} /></div>
        <div className="campo-f"><span className="rot">Color en el calendario</span><div className="elige tres" role="group" aria-label="Color">{(Object.keys(COLORES) as ColorTipo[]).map((k) => <button type="button" key={k} aria-pressed={d.color === k} onClick={() => pon({ color: k })}><Marca c={k} />{COLORES[k]}</button>)}</div></div>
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

export function Fichas() {
  const { mods, T, S, listo, mal } = useMantenimientos(), [ed, ponEd] = useState<Tipo | 'nuevo' | null>(null), [ret, ponRet] = useState(false), [q, ponQ] = useState('');
  const nR = T.filter((t) => !t.activo).length, todas = T.filter((t) => t.activo !== ret), V = todas.filter((t) => llano(`${t.nombre} ${t.lugar}`).includes(llano(q.trim())));
  usaCrear([{ i: 'doc', t: 'Nueva ficha', s: 'Lo que rellena el técnico', haz: () => ponEd('nuevo') }]);
  return (
    <>{mal ? <Fallida /> : !listo ? <HuecoPc /> : <><Busca v={q} pon={ponQ} que="Buscar ficha…" />
      <div className="lista">{V.map((t) => { const n = S.filter((x) => x.tipo === t.id).length, m = t.bloques.reduce((a, b) => a + (b.clase === 'tabla' ? (b.filas?.length ?? 0) : responde(b) ? 1 : 0), 0); return <button type="button" className="per" key={t.id} onClick={() => ponEd(t)}><Tile n="doc" c="p" /><span className="una"><b className="una">{t.nombre}</b><small className="una">{[`${m} ${m === 1 ? 'dato' : 'datos'}`, n ? `${n} ${n === 1 ? 'serie' : 'series'}` : 'Sin series', `versión ${t.version}`].join(' · ')}</small></span><Marca c={t.color} /><span className="mods" /><Ic n="der" /></button>; })}</div>
      {!V.length && (q ? <NoCoincide quita={() => ponQ('')} /> : ret ? <p className="nada">Ninguna retirada</p> : <Vacio i="doc" t="Todavía no hay fichas" b="Crear la primera" haz={() => ponEd('nuevo')}>Una ficha dice qué tiene que mirar, medir y fotografiar el técnico.</Vacio>)}
      {(nR > 0 || ret) && <button type="button" className="b2 mas-l" onClick={() => ponRet(!ret)}>{ret ? 'Ver las que se usan' : `Ver las retiradas (${nR})`}</button>}</>}
      {ed && <HojaTipo t={ed === 'nuevo' ? null : ed} mods={mods} series={ed === 'nuevo' ? 0 : S.filter((x) => x.tipo === ed.id).length} cierra={() => ponEd(null)} />}</>
  );
}
