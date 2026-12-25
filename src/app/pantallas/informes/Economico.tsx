// Análisis económico: las mismas cuentas que la certificación, de un mes o de lo emitido en el año.
import { where } from 'firebase/firestore';
import { useMemo, type ReactNode } from 'react';
import { calcula, mesMas, type Certificacion, type Contrato, type Cuenta, type Precios } from '../../../comun/certificacion.ts';
import { eur } from '../../../comun/dinero.ts';
import type { Importe } from '../../../comun/importes.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { useEstado } from '../../nucleo.ts';
import { Hueco, Nadie, Nota, Pil, Seg, useRecuerdo, Vacio } from '../../piezas.tsx';
import { useDoc, useLista } from '../../vivo.ts';
import { enMes } from './historial.ts';

export const Sec = ({ t, children, b }: { t: string; children: ReactNode; /** A la derecha del título */ b?: ReactNode }) => <section className="caja sec" aria-label={t}><h2 className={b ? 'an-cab' : ''}>{t}{b}</h2>{children}</section>;

type T = Cuenta['totales'];
const mas = (n: number) => (n === 0 ? 'Igual' : `${n < 0 ? '−' : '+'} ${eur(Math.abs(n))}`), LINEAS = [['fijo', 'Fijo', 'azul', 'g2'], ['material', 'Material', 'nar', 'g1'], ['obras', 'Obras menores', 'verde', 'g3']] as const;
export function Economico({ mes }: { mes: string }) {
  const s = useEstado(), R = `aeropuertos/${s.ap}`, [v, pon] = useRecuerdo<'mes' | 'ano'>('analisis-euros', 'mes'), certs = useLista<Certificacion>(`certs-${s.ap}`, `${R}/certificaciones`), ts = useLista<Trabajo>(`cobrar-${s.ap}`, `${R}/trabajos`, where('modulo', '==', 'incidencias'), where('porCobrar', '==', true)), im = useLista<Importe>(`impv-${s.ap}`, `${R}/importes`, where('vivo', '==', true));
  const con = useDoc<Contrato>(`${R}/reservado/contrato`), pre = useDoc<{ precios: Precios }>(`${R}/reservado/precios`), mal = certs.mal || ts.mal || im.mal || con.mal || pre.mal, listo = !!certs.d && !!ts.d && !!im.d && con.d !== undefined && pre.d !== undefined;
  const cert = certs.d?.find((c) => c.id === mes) ?? null, em = cert?.emision, borr = useMemo(() => (!listo || em ? null : calcula({ mes, cert, contrato: con.d ?? null, precios: pre.d?.precios ?? {}, trabajos: ts.d ?? [], importes: Object.fromEntries((im.d ?? []).map((i) => [i.id, i])), emitidos: new Set((certs.d ?? []).filter((c) => c.estado === 'emitida').map((c) => c.id)) })), [listo, mes, certs.d, ts.d, im.d, con.d, pre.d]);
  const del = (m: string) => certs.d?.find((c) => c.id === m)?.emision?.cuenta.totales, ano = mes.slice(0, 4), E = (certs.d ?? []).filter((c) => c.emision && c.id.startsWith(ano)).map((c) => c.emision!.cuenta.totales), anual = E.reduce<T>((a, x) => ({ fijo: a.fijo + x.fijo, ajustes: a.ajustes + x.ajustes, neto: a.neto + x.neto, material: a.material + x.material, obras: a.obras + x.obras, total: a.total + x.total }), { fijo: 0, ajustes: 0, neto: 0, material: 0, obras: 0, total: 0 });
  const t = v === 'ano' ? anual : (em?.cuenta ?? borr?.cuenta)?.totales, antes = mesMas(mes, -1), ant = del(antes), faltan = borr?.problemas.filter((x) => x.que !== 'aprobacion').length ?? 0, max = Math.max(1, ...(t ? LINEAS.map(([k]) => t[k]) : []));
  const cuarta = v === 'ano' ? [String(E.length), E.length === 1 ? 'Mes emitido' : 'Meses emitidos'] : [t && ant ? mas(t.total - ant.total) : 'Sin emitir', t && ant ? `Sobre ${enMes(antes, s.hoy)}` : enMes(antes, s.hoy).replace(/^./, (x) => x.toUpperCase())];
  return (
    <Sec t="Análisis económico" b={listo && !mal && v === 'mes' ? <Pil c={em ? 'verde' : 'ambar'}>{em ? 'Emitida' : 'Borrador'}</Pil> : undefined}><Seg nombre="Periodo" v={v} pon={pon} ops={[['mes', 'Mensual'], ['ano', 'Anual']]} />
      {mal ? <Vacio mal i="sinred" t="No se ha podido calcular">Con datos a medias el total sería falso, así que no se enseña. Comprueba la conexión.</Vacio> : !listo || !t ? <Hueco altos={[76, 148]} /> : v === 'ano' && !E.length ? <Nadie>Ninguna certificación emitida en {ano}.</Nadie> : <>
        <div className="total dinero an-dinero"><div className="n"><b>{eur(t.total)}</b><span>Total sin IVA</span></div><div className="celdas an-quieta" style={{ '--c': 4, '--m': 2 } as React.CSSProperties}>{LINEAS.map(([k, n, c]) => <div className="cel" key={k}><b className={t[k] ? `t-${c}` : ''}>{eur(t[k])}</b><span>{n}</span></div>)}<div className="cel"><b>{cuarta[0]}</b><span>{cuarta[1]}</span></div></div></div>
        <div className="eco" aria-hidden="true">{LINEAS.map(([k, n, , g]) => <div key={k}><span><i style={{ background: `var(--${g})` }} />{n}</span><u><i style={{ width: `${(Math.max(0, t[k]) / max) * 100}%`, background: `var(--${g})` }} /></u><b>{eur(t[k])}</b></div>)}</div>
        {t.ajustes !== 0 && <p className="an-pie">El total incluye {eur(t.ajustes)} de penalizaciones y regularizaciones.</p>}
        {v === 'ano' ? <p className="an-pie">Suma de {E.length === 1 ? 'un mes emitido' : `${E.length} meses emitidos`} de {ano}.</p> : faltan > 0 && <Nota i="info" k="ambar">{faltan === 1 ? 'Falta un importe' : `Faltan ${faltan} importes`} por poner: el total todavía puede cambiar.</Nota>}</>}</Sec>
  );
}
