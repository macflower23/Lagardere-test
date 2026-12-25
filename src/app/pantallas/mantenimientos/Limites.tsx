// Configuración › Límites: el mínimo y el máximo de cada medida, todos juntos.
import { useRef, useState } from 'react';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import type { Bloque, Tipo } from '../../../comun/fichas.ts';
import { Ic } from '../../iconos.tsx';
import { di, ficha, useEstado } from '../../nucleo.ts';
import { aCampo, Acceso, Fallida, Hueco, Nota, useRecuerdo, Vacio } from '../../piezas.tsx';
import { pideD } from '../../vivo.ts';
import { Reglas } from '../plano/Reglas.tsx';
import { cuenta, sin, useMantenimientos } from './datos.ts';

/** Lo escrito y sin guardar, tal cual se escribió. Se queda aunque se vaya a otra pantalla. */
type Tocado = Record<string, { min: string; max: string }>;
const lee = (x: string) => (x.trim() ? leeNumero(x) : undefined), escribe = (v: number | undefined) => (v === undefined ? '' : numero(v));
function Tabla({ T }: { T: Tipo[] }) {
  const [e, ponE] = useRecuerdo<Tocado>('limites', {}), [va, ponVa] = useState(false), [mal, ponMal] = useState(false), caja = useRef<HTMLDivElement>(null), ult = useRef<HTMLElement>(null), alCampo = () => aCampo(ult.current ?? caja.current?.querySelector<HTMLElement>('.toca-l input'));
  const L = T.filter((t) => t.activo).flatMap((t) => t.bloques.filter((b) => b.clase === 'numero').map((b) => ({ t, b, k: `${t.id}|${b.id}` }))), n = L.filter((x) => e[x.k]).length;
  const de = (b: Bloque, k: string) => e[k] ?? { min: escribe(b.min), max: escribe(b.max) };
  const pon = (b: Bloque, k: string, que: 'min' | 'max', v: string) => { ponMal(false); const x = { ...de(b, k), [que]: v }; ponE(lee(x.min) === b.min && lee(x.max) === b.max ? sin(e, k) : { ...e, [k]: x }); };
  const fallo = (b: Bloque, k: string) => { const x = de(b, k), a = lee(x.min), z = lee(x.max); return a === null || z === null ? 'Escribe un número' : a !== undefined && z !== undefined && a > z ? 'El mínimo es mayor que el máximo' : ''; };
  const guarda = async () => {
    if (va) return;
    if (L.some((x) => fallo(x.b, x.k))) { ponMal(true); const x = caja.current?.querySelector<HTMLElement>('[aria-invalid=true]'); x?.scrollIntoView({ block: 'center' }); return x?.focus({ preventScroll: true }); }
    ponVa(true);
    let hechos = 0, quedan = { ...e };
    for (const t of T) {
      const suyos = L.filter((x) => x.t.id === t.id && e[x.k]);
      if (!suyos.length) continue;
      const bloques = t.bloques.map((b) => { const x = e[`${t.id}|${b.id}`]; if (!x) return b; const { min: _, max: _m, ...r } = b, a = lee(x.min), z = lee(x.max); return { ...r, ...(typeof a === 'number' && { min: a }), ...(typeof z === 'number' && { max: z }) }; });
      const r = await pideD('tipo/guardar', { id: t.id, version: t.version, tipo: { ...t, bloques } });
      if (!r.d) { ponE(quedan); ponVa(false); return di(`${t.nombre}: ${r.mal}`, 'alerta'); }
      for (const x of suyos) quedan = sin(quedan, x.k);
      hechos++;
    }
    alCampo(); ponE({}); ponVa(false); di(`Límites guardados en ${cuenta(hechos, 'ficha')}`);
  };
  if (!L.length) return <Vacio i="calor" t="Ninguna medida">Cuando una ficha pida un número, aquí se le ponen los límites.</Vacio>;
  return (
    <><div className="caja mt-lim" ref={caja} onInput={(ev) => { ult.current = ev.target as HTMLElement; }} role="table" aria-label="Límites de cada medida"><div className="cab-l" role="row"><span role="columnheader">Medida</span><span role="columnheader">Ficha</span><span role="columnheader">Mínimo</span><span role="columnheader">Máximo</span></div>
      {L.map(({ t, b, k }) => { const x = de(b, k), f = fallo(b, k), u = b.unidad ?? ''; return (
        <div className={`fil-l${e[k] ? ' toca-l' : ''}`} role="row" key={k}><span role="cell"><b className="dosl">{b.texto}</b>{f && <small className="falla" role="alert">{f}</small>}</span><span className="de-l" role="cell"><span className="dosl">{t.nombre}</span></span>
          {(['min', 'max'] as const).map((q) => <span role="cell" key={q}><i aria-hidden="true">{q === 'min' ? 'Mínimo' : 'Máximo'}</i><span className="unid"><input inputMode="decimal" autoComplete="off" disabled={va} aria-label={`${q === 'min' ? 'Mínimo' : 'Máximo'} de ${b.texto}, ${t.nombre}${u && `, en ${u}`}`} placeholder="Sin límite" value={x[q]} aria-invalid={lee(x[q]) === null || (!!f && f.startsWith('El'))} onChange={(ev) => pon(b, k, q, ev.target.value)} />{u && <b>{u}</b>}</span></span>)}</div>); })}</div>
      {n > 0 && <div className="caja guarda-c" role="group" aria-label="Cambios sin guardar">{mal ? <p className="t-rojo" role="alert"><Ic n="alerta" /><span>Hay algo mal escrito</span></p> : <p role="status"><Ic n="lapiz" /><span>{cuenta(n, 'cambio sin guardar', 'cambios sin guardar')}</span></p>}<button type="button" className="b2" aria-disabled={va || undefined} onClick={() => { if (va) return; alCampo(); ponMal(false); ponE({}); di('Cambios descartados', 'volver'); }}>Descartar</button><button type="button" className="b1" aria-busy={va} onClick={() => void guarda()}>{va ? 'Guardando' : 'Guardar'}</button></div>}</>
  );
}
/** En Ibiza, además, las reglas de desbroce. */
export function Limites() {
  const s = useEstado(), { T, listo, mal } = useMantenimientos(), [reglas, pon] = useState(false);
  return (
    <><Nota i="info">Se aplican a los trabajos que nadie ha empezado. Lo ya medido conserva el límite que tenía.</Nota>
      {ficha(s)?.modulos.includes('vegetacion') && <Acceso i="verde" t="Reglas de desbroce" s="Plazos y alturas máximas" haz={() => pon(true)} />}
      {mal ? <Fallida t="No se han podido cargar los límites">Comprueba la conexión. No significa que no haya ninguno.</Fallida> : !listo ? <Hueco altos={[48, ...Array(7).fill(64)]} /> : <Tabla T={T} />}
      {reglas && <Reglas cierra={() => pon(false)} />}</>
  );
}
