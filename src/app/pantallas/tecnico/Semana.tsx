// Técnico › Semana: siete días con lo hecho y lo previsto; se toca uno y salen sus trabajos. Esta semana y la siguiente van en el móvil; las demás se piden.
import { flushSync } from 'react-dom';
import { enCorto, enLargo, lunesDe, sumaDias } from '../../../comun/fechas.ts';
import { quedoMal, type Hoja } from '../../../comun/plan.ts';
import { Ic } from '../../iconos.tsx';
import { ficha, sinLeer, useEstado, type Vista } from '../../nucleo.ts';
import { Fecha, Hueco, Nadie, useRecuerdo, Vacio, vaTarde } from '../../piezas.tsx';
import { usePrevistos } from '../../vivo.ts';
import { NoLeido } from '../comun.tsx';
import { Aparte, Apartados, Tarjeta } from './Tarjeta.tsx';
import { delDia, esMio, useMios } from './mios.ts';
import { Titulo, Red } from './Titulo.tsx';

/** Cómo va un día, en tres palabras. Rojo solo lo que se quedó sin hacer. `aparte`: lo que se ve sin sumar. */
function resumen(h: Hoja<Vista>, aparte: number, x: string, hoy: string) {
  const l = h.secciones.flatMap((k) => k.suyo), pend = h.faltan, tarde = l.filter((t) => vaTarde(t, hoy, false)).length;
  if (!l.length) return <small>{aparte ? `${aparte} ${aparte === 1 ? 'abierto' : 'abiertos'}` : 'Nada previsto'}</small>;
  if (quedoMal(l, x, hoy, false)) return <small className="t-rojo"><Ic n="alerta" />{tarde} sin hacer</small>;
  if (!pend) return <small className="t-verde"><Ic n="ok" />Todo hecho</small>;
  return <small>{pend} {x > hoy ? (pend === 1 ? 'previsto' : 'previstos') : pend === 1 ? 'pendiente' : 'pendientes'}</small>;
}
export function Semana() {
  const s = useEstado(), uid = s.yo!.uid, mods = ficha(s)?.modulos ?? [], cerca = useMios(), act = lunesDe(s.hoy), [puesta, ponLunes] = useRecuerdo('semana', ''), [dia, ponDia] = useRecuerdo('semana-dia', ''), lunes = puesta || act, fin = sumaDias(lunes, 6);
  const lejos = lunes < act || lunes > sumaDias(act, 7), v = usePrevistos(mods, lejos ? lunes : null, fin, true), mios = lejos ? (v.d ?? []).filter((t) => esMio(t, uid)) : cerca;
  // Al abrir un día se cierra el otro: lo que se ha tocado no se mueve del dedo.
  const toca = (x: string, b: HTMLElement) => { const y = b.getBoundingClientRect().top; flushSync(() => ponDia(x === dia ? '' : x)); scrollBy(0, b.getBoundingClientRect().top - y); };
  return (
    <><Titulo t="Semana" /><Red /><Fecha p="s" v={lunes === act ? s.hoy : lunes} hoy={s.hoy} pon={(x) => { const l = lunesDe(x); ponLunes(l === act ? '' : l); }} />
      {lejos && (v.mal || v.parte) ? <Vacio i="sinred" t={`La semana del ${enCorto(lunes).slice(0, 5)} al ${enCorto(fin).slice(0, 5)} no está en el móvil`} b="Volver a la de hoy" haz={() => ponLunes('')}>Hace falta cobertura para verla. La de hoy y la siguiente sí van contigo.</Vacio>
        : (lejos ? !v.d : s.carga === 'cargando') ? <Hueco altos={Array(7).fill(72)} />
          : !lejos && sinLeer(s) ? <NoLeido fila={(t) => <Tarjeta key={t.id} t={t} entero />} />
            : <div className="sem-t">{Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i)).map((x) => {
              const { h, grupos } = delDia(mios, x, s.hoy, mods, uid), aparte = grupos.reduce((a, g) => a + g.l.length, 0), conFoto = x <= s.hoy && !lejos && { foto: true }, ab = x === dia, [nom, num] = enLargo(x).split(' ');
              return (
                <section key={x} aria-label={enLargo(x)}><h2><button type="button" className={`dia-t${x === s.hoy ? ' hoy' : ''}`} aria-expanded={ab} onClick={(e) => toca(x, e.currentTarget)}>
                  <span className="num-d">{num}</span><span><b>{nom}{x === s.hoy && <em>Hoy</em>}</b>{resumen(h, aparte, x, s.hoy)}</span><i>{h.total > 0 && x <= s.hoy && `${h.hechos} de ${h.total}`}</i><Ic n={ab ? 'arriba' : 'abajo'} /></button></h2>
                  {ab && (h.total || aparte ? <><Apartados l={h.secciones} d={x} {...conFoto} /><Aparte l={grupos} d={x} {...conFoto} /></> : <Nadie>Nada previsto este día</Nadie>)}</section>
              );
            })}</div>}</>
  );
}
