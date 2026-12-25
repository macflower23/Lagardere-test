// Técnico › Semana: siete días con lo hecho y lo previsto. Esta semana y la siguiente van en el móvil; las demás se piden.
import { useState } from 'react';
import { diaSemana, enLargo, lunesDe, sumaDias } from '../../../comun/fechas.ts';
import { enDia } from '../../../comun/plan.ts';
import { ficha, useEstado } from '../../nucleo.ts';
import { Fallida, Fecha, HuecoMovil, Nadie, Vacio } from '../../piezas.tsx';
import { usePrevistos } from '../../vivo.ts';
import { Apartados } from './Tarjeta.tsx';
import { esMio, useMios } from './mios.ts';

export function Semana() {
  const s = useEstado(), uid = s.yo!.uid, cerca = useMios(), act = lunesDe(s.hoy), [lunes, ponLunes] = useState(act), [dia, ponDia] = useState(''), fin = sumaDias(lunes, 6);
  const lejos = lunes < act || lunes > sumaDias(act, 7), v = usePrevistos(ficha(s)?.modulos ?? [], lejos ? lunes : null, fin, true), mios = lejos ? (v.d ?? []).filter((t) => esMio(t, uid)) : cerca;
  const dias = Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i)), d = dias.includes(dia) ? dia : dias.includes(s.hoy) ? s.hoy : dias[0]!;
  const de = (x: string) => mios.filter((t) => enDia(t, x, s.hoy) === 'toca'), L = de(d);
  return (
    <><h1 className="sr">Semana</h1><Fecha p="s" v={lunes === act ? s.hoy : lunes} hoy={s.hoy} pon={(x) => ponLunes(lunesDe(x))} />
      <div className="dias" role="group" aria-label="Día">{dias.map((x) => { const l = de(x), h = l.filter((t) => !t.abierto).length; return <button type="button" key={x} aria-pressed={x === d} aria-label={`${enLargo(x)}, ${h} hechos de ${l.length}`} className={x === s.hoy ? 'hoy' : ''} onClick={() => ponDia(x)}><span>{'LMXJVSD'[diaSemana(x) - 1]}</span><b>{Number(x.slice(8))}</b><i>{l.length ? (x <= s.hoy ? `${h}/${l.length}` : l.length) : ''}</i></button>; })}</div>
      {lejos && v.mal ? <Vacio i="sinred" t="Esta semana no está en el móvil">Hace falta cobertura para verla. Esta y la siguiente sí van contigo.</Vacio> : (lejos ? !v.d : s.carga === 'cargando') ? <HuecoMovil /> : !lejos && s.carga === 'error' && !mios.length ? <Fallida /> : <><h2 className="tit">{enLargo(d)}</h2>{L.length ? <Apartados l={L} d={d} {...(d <= s.hoy && !lejos && { foto: true })} /> : <Nadie>Nada previsto este día</Nadie>}</>}</>
  );
}
