// Mis tareas: lo que pide atención y lo de hoy. Cada fila lleva a su sitio.
import { useState } from 'react';
import { nombreMes } from '../../../comun/fechas.ts';
import { enDia } from '../../../comun/plan.ts';
import { ficha, trabajos, useEstado } from '../../nucleo.ts';
import { Cajon, cierraHoja, Opt, oficio, Subt, Vacio } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { atencion, HojaRazon, listaDe, lleva, RAZON, useSinEmitir, type Razon } from '../comun.tsx';
import { alDia } from '../planificacion/Planificacion.tsx';

/** Lo del globo: rojo si algo exige actuar; si solo queda lo de hoy, negro. */
export function useTareas() {
  const s = useEstado(), a = atencion(s), hoy = trabajos(s).filter((t) => t.abierto && enDia(t, s.hoy, s.hoy) === 'toca').length;
  // Con la mitad de los datos no se dice ninguna cifra.
  return s.carga === 'cargando' ? { n: 0, urge: false } : { n: a.n || hoy, urge: a.n > 0 };
}
export function MisTareas({ cierra }: { cierra: () => void }) {
  const s = useEstado(), { R, sobre, toca, n } = atencion(s), meses = useSinEmitir() ?? [], [ver, ponVer] = useState<Razon | null>(null), hoy = trabajos(s).filter((t) => t.abierto && enDia(t, s.hoy, s.hoy) === 'toca').sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
  const va = (f: () => void) => { cierraHoja(); f(); }, zonas = (x: number) => (x === 1 ? '1 zona' : `${x} zonas`), inc = (k: Razon, x: number) => `${x} ${k === 'aprobar' ? (x === 1 ? 'presupuesto' : 'presupuestos') : k === 'material' || k === 'nadie' ? (x === 1 ? 'incidencia' : 'incidencias') : x === 1 ? 'trabajo' : 'trabajos'}`, nada = !n && !meses.length;
  return (
    <><Cajon t="Mis tareas" cierra={cierra} {...(ficha(s)?.modulos.length && { pie: <button type="button" className="b2 ancho-t" onClick={() => va(() => alDia(s.ap, s.hoy))}>Ver el calendario de hoy</button> })}>
      {nada && !hoy.length ? <Vacio i="ok" t="Todo al día">No hay nada pendiente en {s.aeropuertos[s.ap]?.nombre ?? s.ap}.</Vacio> : <>
        {!nada && <><Subt t="Requiere atención" n={R.length + (sobre ? 1 : 0) + (toca ? 1 : 0) + (meses.length ? 1 : 0)} /><div className="filas">
          {R.map(({ k, l }) => { const f = listaDe(k); return <Opt key={k} i={RAZON[k].i} t={RAZON[k].t} s={inc(k, l.length)} k={RAZON[k].c} haz={() => (f ? va(f) : ponVer(k))} />; })}
          {sobre > 0 && <Opt i="regla" t="Zonas sobre el límite" s={zonas(sobre)} k="rojo" haz={() => va(() => lleva('revisiones', { celdas: ['limite'] }))} />}
          {toca > 0 && <Opt i="verde" t="Zonas que tocan ya" s={zonas(toca)} k="ambar" haz={() => va(() => lleva('revisiones', { celdas: ['toca'] }))} />}
          {meses.length > 0 && <Opt i="euro" t="Sin certificar" s={meses.length === 1 ? nombreMes(meses[0]!) : `${meses.length} meses. El primero, ${nombreMes(meses[0]!).toLowerCase()}`} k="ambar" haz={() => va(() => lleva('certificacion', { celdas: [meses[0]!] }))} />}</div></>}
        {hoy.length > 0 && <><Subt t="Para hoy" n={hoy.length} /><div className="filas">{hoy.slice(0, 30).map((t) => <Opt key={t.id} i={oficio(t)} t={t.titulo} s={[t.hora, t.lugar].filter(Boolean).join(' · ')} haz={() => va(() => abre(t.id))} />)}</div></>}</>}
    </Cajon>{ver && <HojaRazon k={ver} cierra={() => ponVer(null)} />}</>
  );
}
