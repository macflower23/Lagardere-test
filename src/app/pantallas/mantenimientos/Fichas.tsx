// Configuración › Fichas: qué tiene que mirar, medir y fotografiar el técnico en cada mantenimiento.
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { COLUMNAS, escribeFilas, leeFilas, MODELO, CLASE, CLASES, COLORES, responde, type Bloque, type Clase, type ColorTipo, type Tipo } from '../../../comun/fichas.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { ubicacion } from '../../../comun/series.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { di, nuevoId, useEstado } from '../../nucleo.ts';
import { iconoDe, Apt, Busca, Campo, capaCierra, Casilla, cierraHoja, Et, Fallida, flechas, Hoja, Hueco, llano, NoCoincide, Nota, Pregunta, Seg, Vacio } from '../../piezas.tsx';
import { pideD, subeArchivo } from '../../vivo.ts';
import { usaCrear } from '../marco/Crear.tsx';
import { cuenta, entre, sin, useMantenimientos } from './datos.ts';
import { Marca } from './Marca.tsx';
import { Fallo } from './Repetir.tsx';

const nuevoB = () => `b-${nuevoId().slice(0, 13)}`, lineas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
type Edita = Omit<Tipo, 'id' | 'activo' | 'version' | 'cambiado'>;
const VACIO: Omit<Edita, 'modulo'> = { nombre: '', descripcion: '', importante: '', herramienta: '', lugar: '', color: 'azul', fotoOpcional: false, bloques: [] };
const DIBUJO: Record<Clase, Icono> = { titulo: 'lista', subtitulo: 'lista', texto: 'nota', imagen: 'imagen', sino: 'ok', numero: 'regla', comprobar: 'ok', corto: 'lapiz', largo: 'lapiz', elige: 'lista', foto: 'foto', material: 'caja', tabla: 'grid' };
/** Sin nombre se entiende igual: lo dice su clase. */
const SIN_NOMBRE: readonly Clase[] = ['imagen', 'foto', 'material', 'tabla'];
const puedeFaltar = (b: Bloque) => responde(b) || b.clase === 'foto';

/** Una lista que se escribe a mano, una por línea: se escribe con libertad y se ordena al salir. */
function Lista({ t, v, pon, ej, mal }: { t: string; v: string[]; pon: (v: string[]) => void; ej: string; mal?: string | undefined }) {
  const [x, ponX] = useState(v.join('\n')), n = lineas(x).length;
  return <Campo t={t} mal={mal} ayuda={n ? `Una por línea. Llevas ${n}.` : 'Una por línea'}>{(id) => <textarea id={id} className="mt-alta" value={x} placeholder={ej} aria-invalid={!!mal} onChange={(e) => { ponX(e.target.value); pon(lineas(e.target.value)); }} />}</Campo>;
}
function Limite({ t, v, pon, u }: { t: string; v: number | undefined; pon: (v: number | undefined) => void; u?: string | undefined }) {
  const [x, ponX] = useState(v === undefined ? '' : numero(v)), mal = x.trim() !== '' && leeNumero(x) === null;
  return <Campo t={t} mal={mal ? 'Escribe un número' : ''}>{(id) => <span className={u ? 'unid' : 'solo'}><input id={id} inputMode="decimal" value={x} placeholder="Sin límite" autoComplete="off" aria-invalid={mal} onChange={(e) => { ponX(e.target.value); const k = leeNumero(e.target.value); if (!e.target.value.trim()) pon(undefined); else if (k !== null) pon(k); }} />{u && <b>{u}</b>}</span>}</Campo>;
}
function EditaTabla({ b, pon, mal }: { b: Bloque; pon: (c: Partial<Bloque>) => void; mal: string }) {
  const [antes] = useState(b.filas ?? []), [x, ponX] = useState(() => escribeFilas(antes)), C = b.columnas ?? [], cual = (Object.keys(COLUMNAS) as (keyof typeof COLUMNAS)[]).find((k) => JSON.stringify(COLUMNAS[k].columnas) === JSON.stringify(C)), n = b.filas?.length ?? 0;
  return (
    <>{b.modelo ? <Nota i="info">Se imprime como {MODELO[b.modelo]}. En cada fila se anota: {C.map((c) => c.texto.toLowerCase()).join(', ')}.</Nota> : <div className="campo-f"><span className="rot">Qué se anota en cada fila</span><Seg nombre="Qué se anota en cada fila" v={cual ?? ''} pon={(k) => k && pon({ columnas: COLUMNAS[k].columnas })} ops={Object.entries(COLUMNAS).map(([k, v]) => [k as keyof typeof COLUMNAS, v.nombre] as const)} /></div>}
      <Campo t="Filas *" mal={mal} ayuda={`Una por línea: nombre; aclaración; colores. Si acaba en dos puntos, abre un grupo.${n ? ` Llevas ${n}.` : ''}`}>{(id) => <textarea id={id} className="mt-alta" value={x} aria-invalid={!!mal} placeholder={'Letreros:\nL01; Punto de espera; rojo, blanco'} onChange={(e) => { ponX(e.target.value); pon({ filas: leeFilas(e.target.value, antes, nuevoB) }); }} />}</Campo></>
  );
}
function EditaBloque({ b, pon, quita, tipo, modulo, mal }: { b: Bloque; pon: (b: Bloque) => void; quita: () => void; tipo: string; modulo: Modulo; /** Qué le falta */ mal: string }) {
  const { ap } = useEstado(), [va, ponVa] = useState(false), ult = useRef(b), c = (x: Partial<Bloque>) => pon({ ...ult.current, ...x }), lim = (k: 'min' | 'max') => (v: number | undefined) => pon(v === undefined ? sin(b, k) : { ...b, [k]: v });
  ult.current = b;
  const sube = async (f: File | undefined) => { if (!f || va) return; ponVa(true); try { const r = await subeArchivo(ap, tipo, f, modulo, 3200); c({ archivo: r.archivo }); di('Imagen subida. Guarda la ficha para usarla'); } catch (e) { di(`No se ha subido ${f.name}. ${(e as Error).message}`, 'alerta'); } ponVa(false); };
  const pre = { titulo: 'Título del apartado', subtitulo: 'Subtítulo', texto: 'Texto', imagen: 'Nombre de la imagen', foto: 'Qué hay que fotografiar', material: 'Título', tabla: 'Título de la tabla' }[b.clase as string] ?? 'Pregunta', falta = mal && b.clase !== 'tabla' ? mal : '';
  return (
    <div className="form mt-ed">
      <Campo t={SIN_NOMBRE.includes(b.clase) ? pre : `${pre} *`} mal={falta}>{(id) => (b.clase === 'texto' ? <textarea id={id} value={b.texto} maxLength={2000} aria-invalid={!!falta} onChange={(e) => c({ texto: e.target.value })} /> : <input id={id} value={b.texto} maxLength={200} autoComplete="off" aria-invalid={!!falta} onChange={(e) => c({ texto: e.target.value })} />)}</Campo>
      {b.clase === 'numero' && <><Campo t="Unidad">{(id) => <input id={id} value={b.unidad ?? ''} maxLength={12} autoComplete="off" placeholder="cm, °C, bar" onChange={(e) => c({ unidad: e.target.value })} />}</Campo><div className="par"><Limite t="Mínimo" v={b.min} pon={lim('min')} u={b.unidad} /><Limite t="Máximo" v={b.max} pon={lim('max')} u={b.unidad} /></div>{b.min !== undefined && b.max !== undefined && b.min > b.max && <p className="falla" role="alert"><Ic n="alerta" />El mínimo es mayor que el máximo</p>}</>}
      {(b.clase === 'numero' || b.clase === 'corto' || b.clase === 'largo') && <Campo t="Ayuda dentro del campo">{(id) => <input id={id} value={b.ayuda ?? ''} maxLength={160} autoComplete="off" onChange={(e) => c({ ayuda: e.target.value })} />}</Campo>}
      {b.clase === 'sino' && <div className="campo-f"><span className="rot">Respuesta que avisa de un problema</span><Seg nombre="Respuesta que avisa de un problema" v={b.malo ?? '-'} pon={(v) => pon(v === '-' ? sin(b, 'malo') : { ...b, malo: v as 'si' | 'no' })} ops={[['-', 'Ninguna'], ['si', 'Sí'], ['no', 'No']]} /></div>}
      {b.clase === 'elige' && <Lista t="Opciones" v={b.opciones ?? []} pon={(opciones) => c({ opciones })} ej={'Limpio\nSucio'} />}
      {b.clase === 'material' && <><Lista t="Ubicaciones" v={b.lugares ?? []} pon={(lugares) => c({ lugares })} ej="Aseo planta 0" /><Lista t="Materiales" v={b.opciones ?? []} pon={(opciones) => c({ opciones })} ej="Pila AA" /></>}
      {b.clase === 'tabla' && <EditaTabla b={b} pon={c} mal={mal} />}
      {b.clase === 'imagen' && <><label className={`b2 mt-sube${va ? ' va' : ''}`}><Ic n={va ? 'hora' : 'imagen'} />{va ? 'Subiendo' : b.archivo ? 'Cambiar la imagen' : 'Elegir una imagen'}<input type="file" accept="image/*" disabled={va} onChange={(e) => { void sube(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <Lista t="Zonas del plano: código; nombre" v={(b.tabla ?? []).map((f) => `${f.a}; ${f.b}`)} pon={(l) => c({ tabla: l.map((x) => { const i = x.indexOf(';'); return i < 0 ? { a: '', b: x } : { a: x.slice(0, i).trim(), b: x.slice(i + 1).trim() }; }) })} ej="1; Zona norte" /></>}
      <div className="filas">{puedeFaltar(b) && <Casilla t="Obligatorio" s="Sin respuesta no se completa" on={!b.opcional} pon={(v) => c({ opcional: !v })} />}{b.clase === 'numero' && <Casilla t="Zona de riesgo" s="Avisa de que no se entra" on={!!b.riesgo} pon={(riesgo) => c({ riesgo })} />}{b.clase === 'sino' && <Casilla t="Preguntar también dónde" on={!!b.donde} pon={(donde) => c({ donde })} />}<Casilla t="Ocultar al técnico" s="Sigue en la ficha, pero no se ve" on={!!b.oculto} pon={(oculto) => c({ oculto })} /></div>
      <button type="button" className="b2" onClick={quita}><Ic n="borrar" />Quitar de la ficha</button>
    </div>
  );
}
/** Lo que se dice de cada bloque cuando está plegado. */
const dice = (b: Bloque) => [CLASE[b.clase], b.clase === 'numero' && (b.min !== undefined || b.max !== undefined || b.unidad) && entre(b), b.clase === 'tabla' && cuenta(b.filas?.length ?? 0, 'fila'), b.oculto && 'Oculto', puedeFaltar(b) && b.opcional && 'Opcional'].filter(Boolean).join(' · ');
function Bloques({ l, pon, tipo, modulo, mal, ab, ponAb }: { l: Bloque[]; pon: (l: Bloque[]) => void; tipo: string; modulo: Modulo; mal: Record<string, string>; /** El que está abierto */ ab: string; ponAb: (id: string) => void }) {
  const [cl, ponCl] = useState<Clase>('sino'), lleva = useRef(''), [sobre, ponSobre] = useState(''), caja = useRef<HTMLOListElement>(null), mete = useRef<HTMLButtonElement>(null), vivo = useRef(l);
  vivo.current = l;
  const mueve = (de: number, a: number) => { if (a < 0 || a >= l.length || de === a || de < 0) return; const x = [...l], [b] = x.splice(de, 1); x.splice(a, 0, b!); flushSync(() => pon(x)); };
  /** Con teclado se sigue sobre el mismo botón aunque el bloque haya cambiado de sitio. */
  const paso = (i: number, n: 1 | -1, e: React.MouseEvent<HTMLButtonElement>) => { const b = e.currentTarget, otro = (n < 0 ? b.nextElementSibling : b.previousElementSibling) as HTMLElement | null; mueve(i, i + n); (b.disabled ? otro : b)?.focus(); b.closest('li')?.scrollIntoView({ block: 'nearest' }); };
  const mas = () => { const b: Bloque = { id: nuevoB(), clase: cl, texto: '', ...(cl === 'tabla' && { filas: [], columnas: COLUMNAS.estado.columnas }) }; flushSync(() => { pon([...l, b]); ponAb(b.id); }); const x = caja.current?.querySelector<HTMLElement>(`[data-b="${b.id}"]`); x?.scrollIntoView({ block: 'nearest' }); x?.querySelector<HTMLElement>('.mt-ed input,.mt-ed textarea')?.focus({ preventScroll: true }); };
  return (
    <>{l.length > 0 ? <ol className="mt-blo" ref={caja}>{l.map((b, i) => { const on = ab === b.id, t = b.texto || (SIN_NOMBRE.includes(b.clase) ? CLASE[b.clase] : 'Sin nombre'); return (
      <li key={b.id} data-b={b.id} className={`${b.oculto ? 'oculto' : ''}${sobre === b.id ? ' sobre' : ''}${b.clase === 'titulo' ? ' cabeza' : ''}${on ? ' on' : ''}${mal[b.id] ? ' con-mal' : ''}`} onDragOver={(e) => { if (lleva.current) { e.preventDefault(); if (sobre !== b.id) ponSobre(b.id); } }} onDrop={(e) => { e.preventDefault(); mueve(l.findIndex((x) => x.id === lleva.current), i); ponSobre(''); lleva.current = ''; }}>
        <div className="mt-fb"><span className="mt-asa" draggable title="Arrastra para ordenar" onDragStart={(e) => { lleva.current = b.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.id); const x = e.currentTarget.closest('li'); if (x) e.dataTransfer.setDragImage(x, 20, 30); }} onDragEnd={() => { lleva.current = ''; ponSobre(''); }} aria-hidden="true"><Ic n="mover" /></span>
          <button type="button" className="mt-nom" aria-expanded={on} onClick={() => ponAb(on ? '' : b.id)}><span className="caj"><Ic n={b.oculto ? 'noojo' : DIBUJO[b.clase]} /></span><span><b className="dosl">{t}</b><small className={mal[b.id] ? 't-rojo' : ''}>{mal[b.id] || dice(b)}</small></span></button>
          <button type="button" className="punt" disabled={!i} aria-label={`Subir: ${t}`} onClick={(e) => paso(i, -1, e)}><Ic n="arriba" /></button><button type="button" className="punt" disabled={i === l.length - 1} aria-label={`Bajar: ${t}`} onClick={(e) => paso(i, 1, e)}><Ic n="abajo" /></button></div>
        {on && <EditaBloque b={b} tipo={tipo} modulo={modulo} mal={mal[b.id] ?? ''} pon={(x) => pon(vivo.current.map((y) => (y.id === x.id ? x : y)))} quita={() => { const k = (l[i + 1] ?? l[i - 1])?.id; flushSync(() => { pon(l.filter((y) => y.id !== b.id)); ponAb(''); }); (k ? caja.current?.querySelector<HTMLElement>(`[data-b="${k}"] .mt-nom`) : mete.current)?.focus({ preventScroll: true }); di('Quitado de la ficha', 'ok', { nombre: 'Deshacer', haz: () => { const x = vivo.current.filter((y) => y.id !== b.id); x.splice(i, 0, b); pon(x); } }); }} />}
      </li>); })}</ol> : <p className="nada mt-nada">Todavía no pide nada. Añade lo primero que tenga que mirar.</p>}
      <div className="mt-mas"><Campo t="Qué añades">{(id) => <select id={id} value={cl} onChange={(e) => ponCl(e.target.value as Clase)}>{CLASES.map((k) => <option key={k} value={k}>{CLASE[k]}</option>)}</select>}</Campo><button type="button" className="b2" ref={mete} onClick={mas}><Ic n="mas" />Añadir</button></div></>
  );
}
/** Editor de una ficha: lo que mira, mide y fotografía el técnico. */
export function HojaTipo({ t, mods, series, cierra }: { t: Tipo | null; mods: Modulo[]; series: number; cierra: () => void }) {
  const s = useEstado(), [id] = useState(t?.id ?? nuevoId()), [v0] = useState(t), [d0] = useState<Edita>(() => (t ? (({ id: _, activo: _a, version: _v, cambiado: _c, ...x }) => x)(t) : { ...VACIO, modulo: mods[0]! })), [d, ponD] = useState(d0), [va, ponVa] = useState(false), [quita, ponQuita] = useState(false), [ab, ponAb] = useState('');
  const [mal, ponMal] = useState<{ nombre?: string; todo?: string; b: Record<string, string> }>({ b: {} }), caja = useRef<HTMLDivElement>(null), va2 = useRef(''), pon = (c: Partial<Edita>) => { ponMal({ b: {} }); ponD((x) => ({ ...x, ...c })); }, c = d.ciclo, sucia = JSON.stringify(d) !== JSON.stringify(d0);
  // Lleva a lo que falta y deja el cursor puesto.
  useEffect(() => { if (!va2.current) return; const x = va2.current.split('|').map((q) => caja.current?.querySelector<HTMLElement>(q)).find(Boolean); va2.current = ''; x?.scrollIntoView({ block: 'center' }); x?.focus({ preventScroll: true }); }, [mal]);
  const guarda = async () => {
    if (va) return;
    const B = Object.fromEntries(d.bloques.flatMap((b) => (b.clase === 'tabla' && !b.filas?.length ? [[b.id, 'Escribe al menos una fila']] : !b.texto.trim() && !SIN_NOMBRE.includes(b.clase) ? [[b.id, 'Falta el texto']] : b.min !== undefined && b.max !== undefined && b.min > b.max ? [[b.id, 'El mínimo es mayor que el máximo']] : []))), k = Object.keys(B)[0], nombre = d.nombre.trim() ? '' : 'Escribe cómo se llama';
    if (nombre || k) { if (k) ponAb(k); va2.current = nombre ? '[data-nombre]' : `[data-b="${k}"] [aria-invalid=true]|[data-b="${k}"] .mt-ed input`; return ponMal({ b: B, ...(nombre && { nombre }) }); }
    ponVa(true);
    const { ciclo, ...x } = d, r = await pideD<{ cambiados: number }>('tipo/guardar', { id, version: v0?.version ?? 0, tipo: { ...x, ...(ciclo?.lugares.length && { ciclo: { ...ciclo, empieza: Math.max(1, Math.min(ciclo.empieza, ciclo.lugares.length)) } }) } });
    ponVa(false);
    if (!r.d) return ponMal({ b: {}, todo: r.mal });
    di(r.d.cambiados ? `Ficha guardada. ${r.d.cambiados === 1 ? '1 trabajo puesto' : `${r.d.cambiados} trabajos puestos`} al día` : 'Ficha guardada'); cierraHoja();
  };
  const activa = async (activo: boolean) => { const r = await pideD('tipo/baja', { id, version: v0!.version, activo }); if (!r.d) return ponMal({ b: {}, todo: r.mal }); di(activo ? 'Ficha recuperada' : 'Ficha retirada'); cierraHoja(); };
  const T = (k: 'nombre' | 'descripcion' | 'importante' | 'herramienta' | 'lugar', t: string, max: number, l = false, ayuda?: string) => <Campo t={t} ayuda={ayuda} mal={k === 'nombre' ? mal.nombre : ''}>{(i) => (l ? <textarea id={i} value={d[k]} maxLength={max} onChange={(e) => pon({ [k]: e.target.value })} /> : <input id={i} value={d[k]} maxLength={max} autoComplete="off" {...(k === 'nombre' && { 'data-nombre': '', 'aria-invalid': !!mal.nombre })} onChange={(e) => pon({ [k]: e.target.value })} />)}</Campo>;
  return (
    <Hoja c="ancha" t={t ? t.nombre : 'Nueva ficha'} nombre={t ? `Editar la ficha ${t.nombre}` : 'Nueva ficha'} sub={t ? [`Versión ${t.version}`, series ? `Se usa en ${cuenta(series, 'serie')}` : 'Sin series'].join(' · ') : 'Lo marcado con * hace falta'} cierra={cierra} sucia={sucia}
      pie={<><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" disabled={va || (!!t && !sucia)} onClick={() => void guarda()}>{va ? 'Guardando' : t ? 'Guardar' : 'Crear ficha'}</button></>}>
      <div className="mt-ini" ref={caja}><Fallo>{mal.todo ?? ''}</Fallo>
        {t && !t.activo && <Nota i="pausa" k="ambar">Retirada: no se puede usar en trabajos nuevos</Nota>}
        <Apt i="doc" t="Qué es" c="suelto"><div className="form">
          {!t && mods.length > 1 && <div className="campo-f"><span className="rot">Módulo</span><Seg nombre="Módulo" v={d.modulo} pon={(modulo) => pon({ modulo })} ops={mods.map((m) => [m, MODULO[m].nombre] as const)} /></div>}
          {T('nombre', 'Nombre *', 120)}{T('descripcion', 'Qué hacer', 4000, true)}{T('importante', 'Importante', 2000, true, 'El técnico lo ve lo primero, antes de empezar')}{T('herramienta', 'Herramienta', 160)}
          <div className="campo-f"><span className="rot">Se puede hacer durante</span><Seg nombre="Se puede hacer durante" v={d.dura ?? 'dia'} pon={(v) => (v === 'dia' ? ponD((x) => sin(x, 'dura')) : pon({ dura: v }))} ops={[['dia', 'Su día'], ['semana', 'La semana'], ['mes', 'El mes']]} /></div>
          <div className="campo-f"><span className="rot">Color en el calendario</span><div className="elige mt-tres" role="group" aria-label="Color en el calendario">{(Object.keys(COLORES) as ColorTipo[]).map((k) => <button type="button" key={k} aria-pressed={d.color === k} onClick={() => pon({ color: k })}><Marca c={k} />{COLORES[k]}</button>)}</div></div></div></Apt>
        <Apt i="lugar" t="Dónde" c="suelto"><div className="form">
          <Seg nombre="Lugar" v={c ? 'rota' : 'fijo'} pon={(v) => (v === 'rota' ? pon({ ciclo: d0.ciclo ?? { cada: 'laborable', desde: s.hoy, empieza: 1, lugares: [] } }) : ponD((x) => sin(x, 'ciclo')))} ops={[['fijo', 'Siempre el mismo'], ['rota', 'Va rotando']]} />
          {c ? <><div className="campo-f"><span className="rot">Cambia de ubicación</span><Seg nombre="Cambia de ubicación" v={c.cada} pon={(cada) => pon({ ciclo: { ...c, cada } })} ops={[['laborable', 'Cada día laborable'], ['mes', 'Cada mes']]} /></div>
            <Lista t="Ubicaciones" v={c.lugares} pon={(lugares) => pon({ ciclo: { ...c, lugares } })} ej={'Aseo norte\nAseo sur'} />
            <div className="par"><Campo t="Empieza el día">{(i) => <input id={i} type="date" value={c.desde} onChange={(e) => e.target.value && pon({ ciclo: { ...c, desde: e.target.value } })} />}</Campo><Campo t="Por la número">{(i) => <input id={i} inputMode="numeric" autoComplete="off" value={c.empieza || ''} onChange={(e) => pon({ ciclo: { ...c, empieza: Math.min(c.lugares.length || 1, Number(e.target.value.replace(/\D/g, '')) || 0) } })} />}</Campo></div>
            {c.lugares.length > 0 && c.empieza > 0 && <p className="mt-fijo"><Ic n="lugar" /><span>Hoy toca <b>{ubicacion(c, s.hoy)}</b>.</span></p>}</> : T('lugar', 'Lugar', 160)}</div></Apt>
        <Apt i="lista" t="Lo que pide" n={d.bloques.length || undefined} c="suelto"><Bloques l={d.bloques} pon={(bloques) => pon({ bloques })} tipo={id} modulo={d.modulo} mal={mal.b} ab={ab} ponAb={ponAb} /></Apt>
        <Apt i="foto" t="Foto" c="suelto"><Casilla t="Hace falta al menos una foto" s="Sin ella no se puede completar" on={!d.fotoOpcional} pon={(v) => pon({ fotoOpcional: !v })} /></Apt>
        {t && <button type="button" className="b2 mt-fin" onClick={() => (t.activo ? ponQuita(true) : void activa(true))}><Ic n={t.activo ? 'borrar' : 'volver'} />{t.activo ? 'Retirar la ficha' : 'Volver a usarla'}</button>}</div>
      {quita && <Pregunta t="¿Retirar la ficha?" texto="No se podrá usar en trabajos nuevos. Lo ya hecho se queda igual y se puede recuperar." b="Retirar" haz={() => activa(false)} cierra={() => ponQuita(false)} />}
    </Hoja>
  );
}

const datosDe = (t: Tipo) => t.bloques.reduce((a, b) => a + (b.clase === 'tabla' ? (b.filas?.length ?? 0) : responde(b) ? 1 : 0), 0);
export function Fichas() {
  const { mods, T, S, listo, mal } = useMantenimientos(), [ed, ponEd] = useState<Tipo | 'nuevo' | null>(null), [ret, ponRet] = useState(false), [q, ponQ] = useState('');
  const nR = T.filter((t) => !t.activo).length, V = T.filter((t) => t.activo !== ret && llano([t.nombre, t.lugar, ...(t.ciclo?.lugares ?? [])].join(' ')).includes(llano(q.trim()))), series = (t: Tipo) => S.filter((x) => x.tipo === t.id).length;
  usaCrear([{ i: 'doc', t: 'Nueva ficha', s: 'Lo que rellena el técnico', haz: () => ponEd('nuevo') }]);
  const Uno = (t: Tipo) => { const n = datosDe(t), k = series(t), donde = t.ciclo ? `Rota entre ${cuenta(t.ciclo.lugares.length, 'sitio')}` : t.lugar || 'Sin lugar'; return (
    <button type="button" className="per mt-per" key={t.id} data-k={t.id} onClick={() => ponEd(t)}><span className="gi"><Ic n={iconoDe(t.nombre)} /></span><span className="mt-t"><b className="una">{t.nombre}</b><small className="una">{n ? cuenta(n, 'dato') : t.fotoOpcional ? 'Sin datos' : 'Solo fotos'} · {donde}</small></span>
      <span className="mt-col"><Marca c={t.color} />{COLORES[t.color]}</span><span className="mods">{t.activo ? <Et c={k ? 'quien' : 'gr'}>{k ? cuenta(k, 'serie') : 'Sin series'}</Et> : <Et c="sin">Retirada</Et>}<Et c="gr">Versión {t.version}</Et></span><Ic n="der" /></button>); };
  return (
    <><Nota i="info">Lo que el técnico mira, mide y fotografía en cada mantenimiento. El color es el que lleva en el calendario.</Nota>
      {mal ? <Fallida t="No se han podido cargar las fichas" /> : !listo ? <Hueco altos={[68, ...Array(7).fill(76)]} /> : <><Busca hay={V.length} v={q} pon={ponQ} que={ret ? 'Buscar ficha retirada…' : 'Buscar ficha…'} />
        {V.length > 0 && <div className="lista" role="group" aria-label={ret ? 'Fichas retiradas' : 'Fichas'} onKeyDown={flechas}>{V.map(Uno)}</div>}
        {!V.length && (q ? <NoCoincide quita={() => ponQ('')} /> : ret ? <Vacio i="doc" t="Ninguna retirada" b="Ver las que se usan" haz={() => ponRet(false)}>Las fichas que se retiren saldrán aquí.</Vacio> : <Vacio i="doc" t="Todavía no hay fichas" b="Crear la primera" haz={() => ponEd('nuevo')}>Una ficha dice qué tiene que mirar, medir y fotografiar el técnico.</Vacio>)}
        {(nR > 0 || ret) && (V.length > 0 || !!q || !ret) && <button type="button" className="b2 mas-l" onClick={() => { ponQ(''); ponRet(!ret); }}>{ret ? 'Ver las que se usan' : `Ver las retiradas (${nR})`}</button>}</>}
      {ed && <HojaTipo t={ed === 'nuevo' ? null : ed} mods={mods} series={ed === 'nuevo' ? 0 : series(ed)} cierra={() => ponEd(null)} />}</>
  );
}
