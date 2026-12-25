// Resumen: qué toca hoy, qué pide que alguien haga algo y cómo va la semana. Solo del aeropuerto elegido.
import { useState } from 'react';
import { diaSemana, enLargo, lunesDe, nombreMes, sumaDias } from '../../comun/fechas.ts';
import { puede } from '../../comun/permisos.ts';
import { cuentaDe, hojaDe, SECCION } from '../../comun/plan.ts';
import { DIAS } from '../../comun/series.ts';
import { copiaVieja, gasto, nivelUso, USO } from '../../comun/tipos.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { ficha, trabajos, useEstado } from '../nucleo.ts';
import { Fallida, Franja, HuecoPc } from '../piezas.tsx';
import { ve } from '../ruta.ts';
import { usePrevistos } from '../vivo.ts';
import { alDia } from './planificacion/Planificacion.tsx';
import { useCopias } from './config/Copias.tsx';
import { useUso } from './config/Uso.tsx';
import { Avance, Cuadro, ICONO_S } from './planificacion/Dia.tsx';
import { atencion, HojaRazon, lleva, listaDe, RAZON, useSinEmitir, usePiden, type Razon } from './comun.tsx';
import { useFestivos } from './mantenimientos/Repetir.tsx';

const Linea = ({ i, t, n, c, haz }: { i: Icono; t: string; n: number | string; c: string; haz: () => void }) => (
  <button className={`fila lin b-${c}`} onClick={haz}><Tile n={i} c="p" /><span><strong>{t}</strong></span><b className={c}>{n}</b><Ic n="der" /></button>
);
/** Lo que hay que mirar de la propia app: una copia que no se ha hecho o alguien que pide acceso. */
function DeLaApp() {
  const s = useEstado(), si = s.yo!.aeropuertos.find((a) => puede(s.fichas[a] ?? null, 'personas')), c = useCopias(!!si), n = usePiden(!!si), u = useUso(!!si);
  if (!si) return null;
  const alto = (u?.medidas ?? []).filter((m) => nivelUso(m)).sort((a, b) => gasto(b)! - gasto(a)!)[0];
  const mal = c !== undefined && (copiaVieja(c, Date.now()) || c!.mal > c!.en);
  return <>{mal && <Franja i="alerta" k="rojo" t={c?.en ? 'La copia de seguridad no se está haciendo' : 'Todavía no hay copia de seguridad'} haz={() => ve('copias')} />}{alto && <Franja i="alerta" k={nivelUso(alto)} t={`${USO[alto.id].nombre}: ${gasto(alto)} % del tope gratuito`} haz={() => ve('uso')} />}{n > 0 && <Franja i="correo" k="ambar" t={n === 1 ? 'Una persona pide acceso' : `${n} personas piden acceso`} haz={() => ve('personas')} />}</>;
}
/** Solo el aeropuerto elegido: qué toca hoy, qué pide que alguien haga algo y cómo va la semana. */
export function Resumen() {
  const s = useEstado(), ap = s.ap, m = ficha(s), mods = m?.modulos ?? [], T = trabajos(s), lunes = lunesDe(s.hoy);
  const meses = useSinEmitir(), sem = usePrevistos(mods, lunes, sumaDias(lunes, 6), true), fest = useFestivos()?.dias ?? {}, [abre1, ponAbre] = useState<Razon | null>(null);
  const h = hojaDe(T, s.hoy, s.hoy, mods), S = h.secciones.filter((x) => x.l.length), { R, sobre, toca } = atencion(s);
  const nada = !R.length && !sobre && !toca && !meses?.length;
  const carga = s.carga === 'cargando';
  return (
    <><div className="zona-l"><DeLaApp />{s.carga === 'error' && !T.length ? <Fallida /> : carga ? <HuecoPc /> : <>
            <button className="caja cabeza-d" onClick={() => alDia(ap, s.hoy)}><h2>{enLargo(s.hoy)}{fest[s.hoy] && <small>{fest[s.hoy]}</small>}</h2><Avance n={h.hechos} de={h.total} /><Ic n="der" /></button>
      <div className="cuadros">
        <Cuadro i="plan" t="Para hoy">{S.map(({ k, l, hechos, total }) => <button key={k} className={`fila lin b-${hechos === total ? 'verde' : 'ambar'}`} onClick={() => alDia(ap, s.hoy)}><Tile n={total && hechos === total ? 'ok' : ICONO_S[k]} c="p" /><span><strong>{SECCION[k]}</strong></span><b>{cuentaDe(k, { l, hechos, total })}</b><Ic n="der" /></button>)}{!S.length && <p className="nada">Hoy no hay nada previsto</p>}</Cuadro>
        <Cuadro i="alerta" t="Pendiente de ti">{R.map(({ k, l }) => <Linea key={k} i={RAZON[k].i} t={RAZON[k].t} n={l.length} c={RAZON[k].c} haz={listaDe(k) ?? (() => ponAbre(k))} />)}
          {sobre > 0 && <Linea i="regla" t="Zonas sobre el límite" n={sobre} c="rojo" haz={() => lleva('revisiones', { celdas: ['limite'] })} />}{toca > 0 && <Linea i="verde" t="Zonas que tocan ya" n={toca} c="ambar" haz={() => lleva('revisiones', { celdas: ['toca'] })} />}
          {!!meses?.length && <Linea i="sello" t={meses.length > 1 ? 'Meses sin certificar' : `Certificación de ${nombreMes(meses[0]!).split(' ')[0]!.toLowerCase()}`} n={meses.length > 1 ? meses.length : 'Sin emitir'} c="ambar" haz={() => lleva('certificacion', { celdas: [meses[0]!] })} />}
          {nada && <p className="nada">Todo al día</p>}</Cuadro>
        <Cuadro i="grafico" t="Esta semana" ancho><div className="dias-i">{Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i)).map((d) => { const x = sem.d && hojaDe(sem.d, d, s.hoy, mods), falta = !!x && d < s.hoy && x.hechos < x.total; return <button key={d} className={`${d === s.hoy ? 'hoy' : ''} ${fest[d] || diaSemana(d) > 5 ? 'libre' : ''}`} aria-label={`${enLargo(d)}: ${x ? `${x.hechos} de ${x.total} hechos` : 'sin cargar'}`} onClick={() => alDia(ap, d)}><span>{DIAS[diaSemana(d) - 1]!.slice(0, 3)}</span><b>{Number(d.slice(8))}</b><small className={falta ? 'mal' : ''}>{!x ? '' : !x.total ? 'Libre' : d > s.hoy ? x.total : `${x.hechos} de ${x.total}`}</small><i className="via"><i className={falta ? 'mal' : ''} style={{ width: `${x?.total ? (x.hechos / x.total) * 100 : 0}%` }} /></i></button>; })}</div></Cuadro>
      </div></>}</div>
      {abre1 && <HojaRazon k={abre1} cierra={() => ponAbre(null)} />}</>
  );
}
