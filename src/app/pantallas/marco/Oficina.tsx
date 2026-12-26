// El marco de la oficina: barra lateral, cabecera, pastilla del móvil y «+». Las pantallas solo ponen lo de dentro.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PERFIL } from '../../../comun/permisos.ts';
import { ENTORNO } from '../../firebase.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { ficha, lee, puedo, useEstado } from '../../nucleo.ts';
import { Aeropuertos, Atrasada, Ava, Hueco, iniciales, Logo, Menu as MenuG, Pes, recordado, recuerda, SitioParcial, sitRed, tope, usaTitulo, usePes } from '../../piezas.tsx';
import { CAMPO, corrige, useRuta, ve } from '../../ruta.ts';
import { useAlgoViejo } from '../../vivo.ts';
import { Actuaciones } from '../actuaciones/Actuaciones.tsx';
import { usePiden } from '../comun.tsx';
import { Configuracion } from '../config/Configuracion.tsx';
import { Facturas } from '../dinero/Facturas.tsx';
import { Analisis } from '../informes/Analisis.tsx';
import { Informes } from '../informes/Informes.tsx';
import { Mantenimientos } from '../mantenimientos/Mantenimientos.tsx';
import { Buscador } from '../paneles/Buscador.tsx';
import { MisTareas, Pendientes, tareasDe, usaPendiente } from '../paneles/MisTareas.tsx';
import { avisosDe, Notificaciones } from '../paneles/Notificaciones.tsx';
import { conTodo, Planificacion } from '../planificacion/Planificacion.tsx';
import { Plano } from '../plano/Plano.tsx';
import { Resumen } from '../Resumen.tsx';
import { BotonCrear, Creando } from './Crear.tsx';
import { apuntaEnlace, configuracion, estructura, sitioDe, type Zona } from './estructura.ts';
import { usaSalida } from './Salida.tsx';

/** Una pantalla por zona. `k` es la pestaña abierta. */
const PANTALLA: Record<string, (k: string) => ReactNode> = {
  resumen: () => <Resumen />, planificacion: () => <Planificacion />, actuaciones: (k) => <Actuaciones k={k} />, plano: () => <Plano />, mantenimientos: () => <Mantenimientos />,
  facturas: (k) => <Facturas k={k} />, analisis: () => <Analisis />, informes: (k) => <Informes k={k} />,
};
/** En la barra del móvil caben todas las zonas: los dos nombres largos, en corto. */
const CORTO: Record<string, string> = { planificacion: 'Plan', mantenimientos: 'Manten.' };
/** Las pestañas de una zona. Cambiar de pestaña cambia la dirección; lo elegido en cada una se recuerda con `useRecuerdo`. */
export function Pestanas({ zona, k, children }: { zona: string; k: string; children: ReactNode }) {
  const s = useEstado(), id = usePes(), z = estructura(s).find((x) => x.k === zona);
  if (!z || z.subs.length < 2) return <>{children}</>;
  return <><Pes id={id} nombre={z.t} v={k} pon={ve} ops={z.subs.map((x) => [x.k, x.t, x.i] as const)} />{z.subs.map((x) => <div key={x.k} className="hoja-p" role="tabpanel" id={`${id}-${x.k}`} aria-labelledby={`${id}-t-${x.k}`} hidden={x.k !== k}>{x.k === k && children}</div>)}</>;
}
/** Solo se puede enfocar mientras se salta a él: si no, cualquier clic en un hueco le daría el foco. */
const alContenido = () => { const x = document.getElementById('contenido'); if (!x) return; x.tabIndex = -1; x.focus(); x.addEventListener('blur', () => x.removeAttribute('tabindex'), { once: true }); };
export const Prueba = () => ENTORNO !== 'produccion' && <b className="et max test">TEST</b>;
const sitios = new Map<string, number>();
let deAntes = '';
/** La vista que tenía una lista antes de abrirla en Calendario por una dirección de antes o desde el Resumen. */
let prestada: { ap: string; k: string; era: unknown } | null = null;
/** Una entrada del menú. Suelta, para que siga siendo el mismo botón cuando algo cambia: así no pierde el foco ni el clic. */
const Boton = ({ i, t, on, haz, n, der }: { i: Icono; t: string; on?: boolean; haz: () => void; n?: number; der?: boolean }) => <button type="button" aria-current={on ? 'page' : undefined} onClick={haz}><span className="caj"><Ic n={i} /></span><span>{t}</span>{!!n && <em aria-label={n === 1 ? '1 persona pide acceso' : `${n} personas piden acceso`}>{n}</em>}{der && <span className="fl"><Ic n="der" /></span>}</button>;

/** El menú de la izquierda. En una ventana baja no cabe entero: mientras queden entradas debajo, su borde se apaga. */
function Menu({ nombre, en, children }: { nombre: string; /** Dónde se está */ en: string; children: ReactNode }) {
  const yo = useRef<HTMLElement>(null), [sigue, pon] = useState(false), mira = () => { const x = yo.current!; pon(x.scrollHeight - x.scrollTop - x.clientHeight > 4); };
  useLayoutEffect(() => { mira(); const o = new ResizeObserver(mira); o.observe(yo.current!); return () => o.disconnect(); }, [nombre]);
  // Se haya llegado como se haya llegado, la entrada en la que se está queda a la vista, fuera de lo que se apaga.
  useLayoutEffect(() => { yo.current!.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [nombre, en]);
  return <nav className={`nav${sigue ? ' sigue' : ''}`} aria-label={nombre} ref={yo} onScroll={mira}>{children}</nav>;
}

export function Oficina() {
  const s = useEstado(), r = useRuta(), x = sitioDe(s, r[0] ?? ''), m = ficha(s), { boton, pide, dialogo } = usaSalida('sale'), piden = usePiden(puedo('personas', s)), viejo = useAlgoViejo(), nA = avisosDe(s).length;
  const globo = useRef<HTMLButtonElement>(null), [cuenta, ponCuenta] = useState(false), [panel, ponPanel] = useState<'' | 'tareas' | 'avisos' | 'busca'>(''), P = usaPendiente(), T = tareasDe(s, P), { c: color, i: icono, t: texto } = sitRed(s), quieto = color === 'verde', sitio = `${s.ap}|${x?.k}`;
  const sub = x?.zona && x.zona.subs.length > 1 ? x.zona.subs.find((y) => y.k === x.k)?.t : '', nombre = !x ? '' : x.conf ? configuracion(s).flatMap((g) => g.l).find((y) => y.k === x.k)!.t : x.zona!.t;
  usaTitulo([nombre, sub].filter(Boolean).join(' · '));
  // Las direcciones de antes y las que aquí no existen pasan a la suya, sin perder la ficha abierta.
  useEffect(() => corrige((d) => {
    const e = lee(), y = sitioDe(e, d[0] ?? '');
    if (!y || (d[0] === y.k && !y.calendario) || d[0] === 'configuracion' || CAMPO.includes(d[0] ?? '')) return null;
    if (y.calendario) { const v = `vista-${y.k}`; prestada ??= { ap: e.ap, k: y.k, era: recordado(v) }; recuerda(v, 'calendario'); conTodo(e.ap, e.hoy); }
    apuntaEnlace(d[0] ?? '', d[1] ?? '');
    return [y.k, d[1] ?? ''];
  }), [r[0], x?.k, x?.calendario]);
  // Al salir de ahí, esa lista recupera la vista que tenía.
  useEffect(() => {
    if (!prestada || prestada.ap !== s.ap || prestada.k === x?.k) return;
    const { ap, k, era } = prestada, v = `vista-${k}`;
    prestada = null;
    if (recordado(v, ap) === 'calendario') recuerda(v, era, ap);
  }, [s.ap, x?.k]);
  useEffect(() => { if (x && !x.conf) deAntes = x.k; }, [x?.k]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open],.camara,.plena')) { e.preventDefault(); ponPanel('busca'); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  // Al volver a una pantalla, la lista sigue por donde iba.
  useLayoutEffect(() => {
    scrollTo(0, sitios.get(sitio) ?? 0);
    const f = () => sitios.set(sitio, scrollY);
    addEventListener('scroll', f, { passive: true });
    return () => removeEventListener('scroll', f);
  }, [sitio]);
  if (!x) return <div className="app"><main className="lienzo"><Hueco altos={[64, 192, 194]} /></main></div>;
  const Z = estructura(s), act = x.zona?.k, G = configuracion(s), ir = (z: Zona) => ve(z.subs[0]!.k);
  return (
    <Pendientes value={P}><div className="app"><a href="#contenido" className="salta b1" onClick={(e) => { e.preventDefault(); alContenido(); }}>Ir al contenido</a>
      <aside className="barra" aria-label="Menú">
        {x.conf ? <div className="marca"><button type="button" className="volver" aria-label="Volver" onClick={() => ve(deAntes || Z[0]!.subs[0]!.k)}><Ic n="izq" /></button><b>Configuración</b></div> : <div className="marca"><Logo /><Prueba /></div>}
        <Aeropuertos />
        {x.conf ? <Menu nombre="Configuración" en={x.k}>{G.map((g) => <div key={g.t} role="group" aria-label={g.t}><p className="rotulo">{g.t}</p>{g.l.map((y) => <Boton key={y.k} i={y.i} t={y.t} on={y.k === x.k} haz={() => ve(y.k)} {...(y.k === 'personas' && { n: piden })} />)}</div>)}</Menu>
          : <><p className="rotulo">Operación</p><Menu nombre="Principal" en={act ?? ''}>{Z.map((z) => <Boton key={z.k} i={z.i} t={z.t} on={z.k === act} haz={() => ir(z)} />)}<Boton i="ajustes" t="Configuración" haz={() => ve('cuenta')} n={piden} der /></Menu>
            <div className="pie"><button type="button" className="cuenta" onClick={() => ve('cuenta')}><Ava n={m?.nombre ?? ''} c="yo" /><span className="una"><b className="una">{m?.nombre}</b><small>{m && PERFIL[m.perfil].nombre}</small></span></button>{boton}</div></>}
      </aside>
      <div className="lado">
        <header className="cab">
          <button type="button" className="lupa solo-o" onClick={() => ponPanel('busca')}><Ic n="buscar" />Buscar…<kbd>{/Mac|iP/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd></button><Logo c="solo-m" /><Aeropuertos c="solo-m" /><span className="hueco" />
          <button type="button" className="redo solo-m" aria-label="Buscar" onClick={() => ponPanel('busca')}><Ic n="buscar" /></button>
          <button type="button" className="bdeg t3" aria-label={`Mis tareas, ${T.dice}`} onClick={() => ponPanel('tareas')}><Ic n="tarea" /><span className="solo-o">Mis tareas</span>{T.n > 0 && <span className={`globo${T.urge ? ' r' : ''}`}>{tope(T.n)}</span>}</button>
          <button type="button" className="bdeg solo-o" aria-label={`Notificaciones, ${nA || 'ninguna'} sin ver`} onClick={() => ponPanel('avisos')}><Ic n="campana" /><span className="solo-o">Notificaciones</span>{nA > 0 && <span className="globo">{tope(nA)}</span>}</button>
          <button type="button" className={quieto ? 'bdeg q t7' : `bdeg mal ${color === 'rojo' ? '' : 'suave'}`} aria-label={`Envíos: ${texto.toLowerCase()}`} onClick={() => ve('envios')}><Ic n={icono} />{!quieto && <span className="solo-o">{texto}</span>}</button>
          <button type="button" ref={globo} className="ava yo solo-m" aria-haspopup="menu" aria-expanded={cuenta} aria-label={['Tu cuenta', nA > 0 && `${nA} sin ver`, piden > 0 && `${piden} ${piden === 1 ? 'pide' : 'piden'} acceso`].filter(Boolean).join(', ')} onClick={() => ponCuenta(true)}>{iniciales(m?.nombre ?? '')}{nA + piden > 0 && <i className="punto-r" />}</button>
          {cuenta && globo.current && <MenuG globo t={m?.nombre ?? 'Tu cuenta'} junto={globo.current} cierra={() => ponCuenta(false)} l={[
            { t: 'Mis tareas', i: 'tarea', n: T.n, urge: T.urge, haz: () => ponPanel('tareas') }, { t: 'Notificaciones', i: 'campana', n: nA, haz: () => ponPanel('avisos') },
            { t: 'Configuración', i: 'ajustes', n: piden, haz: () => ve('configuracion') }, { t: 'Envíos', i: icono, s: texto, haz: () => ve('envios') }, { t: 'Cerrar sesión', i: 'salir', haz: pide }]} />}
        </header>
        <main className="lienzo" id="contenido" key={s.ap}><Prueba /><h1 className="sr">{nombre}</h1>{viejo && <Atrasada />}<SitioParcial />{x.conf ? <Configuracion k={x.k} lista={r[0] === 'configuracion'} /> : PANTALLA[act!]!(x.k)}</main>
      </div></div>
      <div className="pie-m"><nav className="past" aria-label="Menú">{Z.map((z) => <button type="button" key={z.k} aria-label={z.t} aria-current={z.k === act ? 'page' : undefined} onClick={() => ir(z)}><Ic n={z.i} /><span className="t7">{z.t}</span><span className="m7">{CORTO[z.k] ?? z.t}</span></button>)}</nav><BotonCrear en={x.k} conf={x.conf} /></div>
      {panel === 'tareas' && <MisTareas cierra={() => ponPanel('')} />}{panel === 'avisos' && <Notificaciones cierra={() => ponPanel('')} />}{panel === 'busca' && <Buscador cierra={() => ponPanel('')} />}
      <Creando />{dialogo}</Pendientes>
  );
}
