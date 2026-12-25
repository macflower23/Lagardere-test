// Informes › Documentos: cada informe con sus fechas y su botón.
import { useState, type ReactNode } from 'react';
import { diasEntre, mesDe, primerDia, type Dia } from '../../../comun/fechas.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import { Ic } from '../../iconos.tsx';
import { di, ficha, puedo, useEstado } from '../../nucleo.ts';
import { Campo, Meses, useRecuerdo } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { lleva } from '../comun.tsx';
import { InformeAlbaranes } from '../dinero/Albaranes.tsx';
import { bajaInforme, cerradoEn, leeHistorico, QUE } from './historial.ts';
import { enHistorico } from './Historico.tsx';
import type { EnPartes } from './Partes.tsx';

const QUEHAY: Record<Modulo, string> = { incidencias: 'Las completadas entre dos fechas, con sus fotos', preventivos: 'La ficha de cada uno, con sus medidas y sus fotos', vegetacion: 'Cada trabajo entre dos fechas, con sus fotos', limpieza: 'Cada parte entre dos fechas, con sus fotos' };
const Caja = ({ t, s, children }: { t: string; s: string; children: ReactNode }) => <section className="caja sec an-sec an-doc" aria-label={t}><h2>{t}</h2><p>{s}</p>{children}</section>;
function DeModulo({ m }: { m: Modulo }) {
  const s = useEstado(), [f, pon] = useRecuerdo<{ desde: Dia; hasta: Dia }>(`doc-${m}`, { desde: primerDia(mesDe(s.hoy)), hasta: s.hoy }), [va, ponVa] = useState(false), mal = f.desde > f.hasta || diasEntre(f.desde, f.hasta) > 370;
  const baja = async () => {
    if (va) return; ponVa(true);
    const r = await leeHistorico(s.ap, [m], f.desde, f.hasta).catch(() => null);
    if (!r || r.parte) di('El informe necesita conexión', 'alerta'); else await bajaInforme(m, r.l.filter((t) => m !== 'incidencias' || (t.estado === 'completado' && cerradoEn(t, f.desde, f.hasta))), f.desde, f.hasta);
    ponVa(false);
  };
  return (
    <Caja t={QUE[m][0]} s={QUEHAY[m]}><div className="par">{([['desde', 'Desde'], ['hasta', 'Hasta']] as const).map(([k, t]) => <Campo key={k} t={t}>{(id) => <input id={id} type="date" aria-invalid={mal} value={f[k]} onChange={(e) => e.target.value && pon({ ...f, [k]: e.target.value })} />}</Campo>)}</div>
      {mal && <p className="falla" role="alert"><Ic n="alerta" />La de inicio tiene que ser anterior a la de fin, con un año como máximo</p>}
      <div className="an-bts"><button type="button" className="b2" disabled={mal} onClick={() => { enHistorico(s.ap, m, f.desde, f.hasta); ve('historico'); }}>Ver la lista</button><button type="button" className="b1" disabled={mal} aria-busy={va} onClick={() => void baja()}><Ic n="bajar" />{va ? 'Preparando' : 'Descargar'}</button></div></Caja>
  );
}
export function Documentos() {
  const s = useEstado(), M = ficha(s)?.modulos ?? [], inc = M.includes('incidencias'), dinero = inc && puedo('importes', s), act = mesDe(s.hoy), [mc, ponMc] = useRecuerdo('doc-cert', act), [pa, ponPa] = useRecuerdo<EnPartes>('partes', {}), mp = pa.mes ?? act, ponMp = (mes: string) => ponPa({ ...pa, mes }), [inf, ponInf] = useState(false), ir = (t: string, haz: () => void) => <div className="an-bts"><button type="button" className="b1" onClick={haz}><Ic n="der" />{t}</button></div>;
  return (
    <div className="an-docs">{M.map((m) => <DeModulo key={`${s.ap}${m}`} m={m} />)}
      {(dinero || (inc && puedo('planificar', s))) && <Caja t="Albaranes" s="Una página por albarán, con sus archivos"><p className="an-pie">Las fechas se eligen al abrirlo.</p>{ir('Preparar el informe', () => ponInf(true))}</Caja>}
      {dinero && <Caja t="Certificación" s="El borrador o la emitida de un mes"><Meses mes={mc} pon={ponMc} max={act} hoy={s.hoy} />{ir('Abrir la certificación', () => lleva('certificacion', { celdas: [mc] }))}</Caja>}
      {M.some((m) => m === 'vegetacion' || m === 'limpieza') && <Caja t="Partes" s="Los registros y el informe de un mes"><Meses mes={mp} pon={ponMp} max={act} hoy={s.hoy} />{ir('Ver los partes', () => ve('partes'))}</Caja>}
      {inf && <InformeAlbaranes cierra={() => ponInf(false)} />}</div>
  );
}
