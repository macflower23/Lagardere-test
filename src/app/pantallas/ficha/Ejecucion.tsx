// Pestaña Ejecución: en qué estado está, qué hay que mirar, fotos, material, horas, mensajes e historial.
import { useState } from 'react';
import type { Bloque } from '../../../comun/fichas.ts';
import { enCorto, type Dia } from '../../../comun/fechas.ts';
import { CAMPO } from '../../../comun/operaciones.ts';
import type { Estado as EstadoT } from '../../../comun/tipos.ts';
import { opera, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Formulario, Pil, porBotones } from '../../piezas.tsx';
import { ESTADOS } from '../estados.tsx';
import { EnZona } from '../plano/Zonas.tsx';
import { Conversacion } from './Conversacion.tsx';
import { Cuestionario, type Borradores } from './Cuestionario.tsx';
import { Antes, QueHacer } from './Datos.tsx';
import { Foto, Fotos } from './Fotos.tsx';
import { Historial } from './Historial.tsx';
import { Horas } from './Horas.tsx';
import { Material } from './Material.tsx';

/** Los cuatro estados en una fila y «No aplica» debajo. Quien no lo puede cambiar solo ve en cuál está. */
function Estados({ t, no, cambia }: { t: Vista; no: boolean; cambia: (e: EstadoT) => void }) {
  if (no) { const [, n, c] = ESTADOS.find(([k]) => k === t.estado)!; return <p className="solo-e"><Pil c={c}>{n}</Pil></p>; }
  const aqui = ESTADOS.findIndex(([k]) => k === t.estado);
  return <div className="estados" role="radiogroup" aria-label="Estado" onKeyDown={porBotones}>{ESTADOS.slice(0, 4).map(([k, n, c], i) => <button type="button" role="radio" key={k} aria-checked={k === t.estado} tabIndex={i === Math.max(0, aqui > 3 ? 0 : aqui) ? 0 : -1} className={k === t.estado ? `on k-${c}` : ''} onClick={() => cambia(k)}>{n}</button>)}</div>;
}
/** El día que se apunta. Si ya se hizo otro día, se dice aquí; nunca uno futuro. */
function DiaHecho({ t, dia, ponDia, puede }: { t: Vista; dia: Dia; ponDia: (d: Dia) => void; /** En uno abierto, trabajar; en uno ya completado, corregir su fecha */ puede: boolean }) {
  const s = useEstado(), [ed, ponEd] = useState(false), c = t.completado, campo = CAMPO.includes(t.modulo);
  if (!puede || !c && (!t.abierto || !!t.zonaId || !(campo ? t.hecho || t.previsto < s.hoy : t.hecho && t.hecho !== s.hoy))) return null;
  const d = c?.dia ?? dia, otro = dia === s.hoy ? t.hecho! : s.hoy;
  return (
    <p className="hecho-el">{c || t.hecho === d ? `Hecho el ${enCorto(d)}` : d === s.hoy ? 'Se apunta con la fecha de hoy' : `Se apunta el ${enCorto(d)}`} · <button type="button" className="enl" onClick={() => (c || campo ? ponEd(true) : ponDia(otro))}>{c || campo ? 'Cambiar' : otro === s.hoy ? 'Poner hoy' : `Poner el ${enCorto(otro)}`}</button>
      {ed && <Formulario t="¿Qué día se hizo?" i="plan" b="Guardar" cierra={() => ponEd(false)} campos={[{ k: 'dia', t: 'Fecha', tipo: 'fecha', v: d }]} haz={async (x) => { if (x.dia! > s.hoy) return ['dia', 'No puede ser una fecha futura']; if (!c) { ponDia(x.dia!); return ''; } return (await opera('resuelto', t.id, { dia: x.dia!, antes: c.dia })) ? '' : 'No se ha podido guardar'; }} />}</p>
  );
}
export interface PropsEjec {
  t: Vista; /** Desde la oficina: qué hacer va solo en Datos */ oficina: boolean; trab: boolean; fijo: boolean; /** Completada, y aún se puede corregir */ corrige: boolean; /** Puede volver a abrirla */ reabre: boolean;
  dia: Dia; ponDia: (d: Dia) => void; cambia: (e: EstadoT) => void; borr: Borradores; escribe: (k: string, b: Borradores[string] | null) => void;
  camara: (b: Bloque | true) => void; ver: (i: number) => void; sinFoto: () => void;
}
export function Ejecucion({ t, oficina, trab, fijo, corrige, reabre, dia, ponDia, cambia, borr, escribe, camara, ver, sinFoto }: PropsEjec) {
  const no = !trab || (!t.abierto && !reabre);
  return (
    <>{!oficina && <><QueHacer t={t} /><Antes t={t} /></>}
      {t.zonaId && <EnZona t={t} fijo={fijo && !corrige} dia={dia} ponDia={ponDia} />}
      <Apt i="ok" t="Estado">{t.estado === 'noaplica' ? <p>No aplica{t.motivo && `: ${t.motivo}`}</p> : <><Estados t={t} no={no} cambia={cambia} />
        <DiaHecho t={t} dia={dia} ponDia={ponDia} puede={t.abierto ? trab : corrige} />{t.estado === 'material' && t.motivo && <p>Falta: {t.motivo}</p>}
        {!no && t.abierto && <button type="button" className="enl no-ap" onClick={() => cambia('noaplica')}>No aplica</button>}</>}</Apt>
      {t.bloques.length > 0 && <Cuestionario t={t} fijo={fijo} corrige={corrige} borr={borr} escribe={escribe} camara={camara} foto={(x, i) => <Foto key={x.archivo} t={t.id} f={x} n={i + 1} abre={() => ver(i)} />} />}
      <Fotos t={t} fijo={fijo} trab={trab} camara={() => camara(true)} ver={ver} sin={sinFoto} />
      {t.modulo === 'incidencias' && <Material t={t} fijo={fijo && !corrige} />}
      <Horas t={t} fijo={fijo && !corrige} /><Conversacion t={t} /><Historial t={t} /></>
  );
}
