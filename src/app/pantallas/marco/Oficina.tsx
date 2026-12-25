// El marco de la oficina: barra lateral, cabecera, pastilla del móvil y «+». Las pantallas solo ponen lo de dentro.
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { PERFIL } from '../../../comun/permisos.ts';
import { ENTORNO } from '../../firebase.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { ficha, puedo, trabajos, useEstado } from '../../nucleo.ts';
import { Aeropuertos, Atrasada, Ava, Hueco, iniciales, Logo, Pes, recuerda, sitRed, usePes } from '../../piezas.tsx';
import { useRuta, ve } from '../../ruta.ts';
import { useAlgoViejo } from '../../vivo.ts';
import { Actuaciones } from '../actuaciones/Actuaciones.tsx';
import { usePiden } from '../comun.tsx';
import { Configuracion } from '../config/Configuracion.tsx';
import { Facturas } from '../dinero/Facturas.tsx';
import { Analisis } from '../informes/Analisis.tsx';
import { Informes } from '../informes/Informes.tsx';
import { Mantenimientos } from '../mantenimientos/Mantenimientos.tsx';
import { Buscador } from '../paneles/Buscador.tsx';
import { MisTareas, useTareas } from '../paneles/MisTareas.tsx';
import { Notificaciones } from '../paneles/Notificaciones.tsx';
import { Planificacion } from '../planificacion/Planificacion.tsx';
import { Plano } from '../plano/Plano.tsx';
import { Resumen } from '../Resumen.tsx';
import { BotonCrear, Creando } from './Crear.tsx';
import { configuracion, estructura, sitioDe, soloConsulta, type Zona } from './estructura.ts';
import { Mas } from './Mas.tsx';
import { usaSalida } from './Salida.tsx';

/** Una pantalla por zona. `k` es la pestaña abierta. */
const PANTALLA: Record<string, (k: string) => ReactNode> = {
  resumen: () => <Resumen />, planificacion: () => <Planificacion />, actuaciones: (k) => <Actuaciones k={k} />, plano: () => <Plano />, mantenimientos: () => <Mantenimientos />,
  facturas: (k) => <Facturas k={k} />, analisis: () => <Analisis />, informes: (k) => <Informes k={k} />,
};
/** Las pestañas de una zona. Cambiar de pestaña cambia la dirección; lo elegido en cada una se recuerda con `useRecuerdo`. */
export function Pestanas({ zona, k, children }: { zona: string; k: string; children: ReactNode }) {
  const s = useEstado(), id = usePes(), z = estructura(s).find((x) => x.k === zona);
  if (!z || z.subs.length < 2) return <>{children}</>;
  return <><Pes id={id} nombre={z.t} v={k} pon={ve} ops={z.subs.map((x) => [x.k, x.t, x.i] as const)} />{z.subs.map((x) => <div key={x.k} className="hoja-p" role="tabpanel" id={`${id}-${x.k}`} aria-labelledby={`${id}-t-${x.k}`} hidden={x.k !== k}>{x.k === k && children}</div>)}</>;
}
export const Prueba = () => ENTORNO !== 'produccion' && <b className="et max test">TEST</b>;
const sitios = new Map<string, number>();
let deAntes = '';

export function Oficina() {
  const s = useEstado(), r = useRuta(), x = sitioDe(s, r[0] ?? ''), m = ficha(s), { boton, dialogo } = usaSalida('sale'), piden = usePiden(puedo('personas', s)), consulta = soloConsulta(s), viejo = useAlgoViejo();
  const [panel, ponPanel] = useState<'' | 'tareas' | 'avisos' | 'busca' | 'mas'>(''), T = useTareas(), { c: color, i: icono, t: texto } = sitRed(s), quieto = color === 'verde', sitio = `${s.ap}|${x?.k}`;
  // Las direcciones de antes y las que aquí no existen pasan a la suya, sin perder la ficha abierta.
  useEffect(() => {
    if (!x || (r[0] === x.k && !x.calendario) || r[0] === 'configuracion') return;
    if (x.calendario) recuerda(`vista-${x.k}`, 'calendario');
    ve(x.k, r[1] ?? '');
  }, [r[0], x?.k, x?.calendario]);
  useEffect(() => { if (x && !x.conf) deAntes = x.k; }, [x?.k]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !consulta && !document.querySelector('dialog[open],.camara,.plena')) { e.preventDefault(); ponPanel('busca'); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [consulta]);
  // Al volver a una pantalla, la lista sigue por donde iba.
  useLayoutEffect(() => {
    scrollTo(0, sitios.get(sitio) ?? 0);
    const f = () => sitios.set(sitio, scrollY);
    addEventListener('scroll', f, { passive: true });
    return () => removeEventListener('scroll', f);
  }, [sitio]);
  if (!x) return <div className="app"><main className="lienzo"><Hueco altos={[64, 192, 194]} /></main></div>;
  const Z = estructura(s), act = x.zona?.k, G = configuracion(s), titulo = x.conf ? G.flatMap((g) => g.l).find((y) => y.k === x.k)!.t : x.zona!.t, ir = (z: Zona) => ve(z.subs[0]!.k), enMas = Z.filter((z) => z.en === 'mas'), pastilla = Z.filter((z) => z.en !== 'mas');
  const Boton = ({ i, t, on, haz, n, der }: { i: Icono; t: string; on?: boolean; haz: () => void; n?: number; der?: boolean }) => <button type="button" aria-current={on ? 'page' : undefined} onClick={haz}><span className="caj"><Ic n={i} /></span><span>{t}</span>{!!n && <em aria-label={n === 1 ? '1 persona pide acceso' : `${n} personas piden acceso`}>{n}</em>}{der && <span className="fl"><Ic n="der" /></span>}</button>;
  return (
    <><div className="app">
      <aside className="barra" aria-label="Menú">
        {x.conf ? <div className="marca"><button type="button" className="volver" aria-label="Volver" onClick={() => ve(deAntes || Z[0]!.subs[0]!.k)}><Ic n="izq" /></button><b>Configuración</b></div> : <div className="marca"><Logo /><Prueba /></div>}
        <Aeropuertos />
        {x.conf ? <nav className="nav" aria-label="Configuración">{G.map((g) => <div key={g.t} role="group" aria-label={g.t}><p className="rotulo">{g.t}</p>{g.l.map((y) => <Boton key={y.k} i={y.i} t={y.t} on={y.k === x.k} haz={() => ve(y.k)} {...(y.k === 'personas' && { n: piden })} />)}</div>)}</nav>
          : <><p className="rotulo">Operación</p><nav className="nav" aria-label="Principal">{Z.map((z) => <Boton key={z.k} i={z.i} t={z.t} on={z.k === act} haz={() => ir(z)} />)}{consulta ? <Boton i="izq" t="Volver" haz={() => ve('hoy')} /> : <Boton i="ajustes" t="Configuración" haz={() => ve('cuenta')} n={piden} der />}</nav>
            <div className="pie"><button type="button" className="cuenta" disabled={consulta} onClick={() => ve('cuenta')}><Ava n={m?.nombre ?? ''} c="yo" /><span className="una"><b className="una">{m?.nombre}</b><small>{m && PERFIL[m.perfil].nombre}</small></span></button>{boton}</div></>}
      </aside>
      <div className="lado">
        <header className="cab">
          {!consulta && <button type="button" className="lupa solo-o" onClick={() => ponPanel('busca')}><Ic n="buscar" />Buscar…<kbd>{/Mac|iP/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd></button>}<Logo c="solo-m" /><Aeropuertos c="solo-m" /><span className="hueco" />
          {consulta ? <button type="button" className="bdeg q solo-m" aria-label="Volver" onClick={() => ve('hoy')}><Ic n="izq" /></button> : <>
            <button type="button" className="redo solo-m" aria-label="Buscar" onClick={() => ponPanel('busca')}><Ic n="buscar" /></button>
            <button type="button" className="bdeg t3" aria-label={`Mis tareas, ${T.n || 'nada pendiente'}`} onClick={() => ponPanel('tareas')}><Ic n="tarea" /><span className="solo-o">Mis tareas</span>{T.n > 0 && <span className={`globo${T.urge ? ' r' : ''}`}>{T.n > 99 ? '99+' : T.n}</span>}</button></>}
          <button type="button" className="bdeg" aria-label={`Notificaciones, ${s.avisos.length || 'ninguna'} sin ver`} onClick={() => ponPanel('avisos')}><Ic n="campana" /><span className="solo-o">Notificaciones</span>{s.avisos.length > 0 && <span className="globo">{s.avisos.length > 9 ? '9+' : s.avisos.length}</span>}</button>
          <button type="button" className={quieto ? 'bdeg q t7' : `bdeg mal ${color === 'rojo' ? '' : 'suave'}`} aria-label={`Envíos: ${texto.toLowerCase()}`} disabled={consulta} onClick={() => ve('envios')}><Ic n={icono} />{!quieto && <span className="solo-o">{texto}</span>}</button>
          {!consulta && <button type="button" className="ava yo solo-m t7" aria-label="Tu cuenta" onClick={() => ve('cuenta')}>{iniciales(m?.nombre ?? '')}</button>}
        </header>
        <main className="lienzo" key={s.ap}><Prueba /><h1 className="sr">{titulo}</h1>{(viejo || ((!s.enLinea || s.carga === 'error') && trabajos(s).length > 0)) && <Atrasada />}{x.conf ? <Configuracion k={x.k} lista={r[0] === 'configuracion'} /> : PANTALLA[act!]!(x.k)}</main>
      </div></div>
      <div className="pie-m"><nav className="past" aria-label="Menú">{(consulta ? Z : pastilla).map((z) => <button type="button" key={z.k} aria-current={z.k === act ? 'page' : undefined} onClick={() => ir(z)}><Ic n={z.i} />{z.t}</button>)}
        {consulta ? <button type="button" onClick={() => ve('hoy')}><Ic n="izq" />Volver</button> : <button type="button" aria-current={x.conf || enMas.some((z) => z.k === act) ? 'page' : undefined} aria-haspopup="dialog" onClick={() => ponPanel('mas')}><Ic n="menu" />Más{piden > 0 && <em aria-label="Alguien pide acceso">{piden}</em>}</button>}</nav><BotonCrear en={x.k} conf={x.conf} /></div>
      {panel === 'tareas' && <MisTareas cierra={() => ponPanel('')} />}{panel === 'avisos' && <Notificaciones cierra={() => ponPanel('')} />}{panel === 'busca' && <Buscador cierra={() => ponPanel('')} />}
      {panel === 'mas' && <Mas l={enMas} n={T.n} piden={piden} cierra={() => ponPanel('')} tareas={() => ponPanel('tareas')} />}
      <Creando />{dialogo}</>
  );
}
