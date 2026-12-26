// Pestaña Datos: qué es, dónde, cuándo y de quién. Desde aquí se edita y se da de baja.
import { useState, type ReactNode } from 'react';
import type { Tipo } from '../../../comun/fichas.ts';
import { enCorto, horaHecho, nombreMes } from '../../../comun/fechas.ts';
import { PASO } from '../../../comun/importes.ts';
import { aperturaDe, PEDIDO } from '../../../comun/operaciones.ts';
import { nombreRegla, turno, type Serie } from '../../../comun/series.ts';
import { Ic } from '../../iconos.tsx';
import { opera, puedo, useEstado, zona, type Vista } from '../../nucleo.ts';
import { diHecho } from '../estados.tsx';
import { Apt, Datos, Et, Est, Opt, Pil, Pregunta, situacion, tecnicosDe, vaTarde } from '../../piezas.tsx';
import { alPlano, cierra } from '../../ruta.ts';
import { useDoc } from '../../vivo.ts';
import { situaDe } from '../comun.tsx';
import { HojaRepite, HojaSerie } from '../mantenimientos/Repetir.tsx';
import { abreZona } from '../plano/Zonas.tsx';
import { FormTrabajo } from './FormTrabajo.tsx';
import { exporta } from './Pdf.tsx';

type Filas = Parameters<typeof Datos>[0]['l'];
const useDeTipo = (t: Vista) => { const s = useEstado(); return { tipo: useDoc<Tipo>(t.tipo ? `aeropuertos/${s.ap}/tipos/${t.tipo}` : null).d, serie: useDoc<Serie>(t.serie ? `aeropuertos/${s.ap}/series/${t.serie}` : null).d }; };

export const QueHacer = ({ t }: { t: Vista }) => (t.descripcion ? <Apt i="nota" t={t.labor === 'aviso' || t.labor === 'peligro' ? 'Más detalle' : 'Qué hacer'}><p className="saltos">{t.descripcion}</p></Apt> : null);
/** Lo que hay que saber antes de ir: aviso importante, herramienta, cada cuánto toca y a qué sitio le toca después. */
export function Antes({ t }: { t: Vista }) {
  const { tipo, serie } = useDeTipo(t), c = tipo?.ciclo, n = c ? turno(c, t.base ?? t.previsto) : 0, [todas, ponTodas] = useState(false), varios = !!c && c.lugares.length > 1;
  const l: Filas = [t.importante && ['Importante', t.importante], t.herramienta && ['Herramienta', t.herramienta], serie && ['Se repite', nombreRegla(serie.regla)], varios && [c.cada === 'mes' ? 'El mes que viene' : 'Después toca', c.lugares[(n + 1) % c.lugares.length]!]];
  if (!l.some(Boolean)) return null;
  return (
    <Apt i="alerta" t="Antes de empezar" c="suelto"><Datos l={l} />
      {varios && <button type="button" className="b2 ancho-t bajo" aria-expanded={todas} onClick={() => ponTodas(!todas)}><Ic n="lista" />{todas ? 'Ocultar las ubicaciones' : `Ver las ${c.lugares.length} ubicaciones`}</button>}
      {varios && todas && <ol className="panel ciclo">{c.lugares.map((x, i) => <li key={i} aria-current={i === n || undefined}><b>{i + 1}</b><span>{x}</span></li>)}</ol>}</Apt>
  );
}
/** Repetir un trabajo suelto o cambiar la serie de la que sale. */
function DeSerie({ t }: { t: Vista }) {
  const s = useEstado(), { tipo, serie } = useDeTipo(t), [ed, ponEd] = useState(false), [repite, ponRepite] = useState(false), sin = !Object.keys(t.respuestas).length && !Object.keys(t.fotos).length;
  if (!puedo('planificar', s)) return null;
  return (
    <>{serie?.activa && <button type="button" className="b2" onClick={() => ponEd(true)}><Ic n="repite" />Cambiar toda la serie</button>}
      {!t.serie && tipo?.activo && t.abierto && t.previsto >= s.hoy && sin && <button type="button" className="b2" onClick={() => ponRepite(true)}><Ic n="repite" />Repetir este trabajo</button>}
      {repite && <HojaRepite t={t} cierra={() => ponRepite(false)} />}
      {ed && serie && tipo && <HojaSerie serie={serie} tipo={tipo} cierra={() => ponEd(false)} />}</>
  );
}
export const previstoDe = (t: Vista) => (t.sinFecha ? 'Sin fecha' : t.hasta && t.hasta > t.previsto ? `${enCorto(t.previsto)} a ${enCorto(t.hasta)}` : [enCorto(t.previsto), t.hora].filter(Boolean).join(', '));
/** Lo rechazado ya lo dice la franja de la ficha, que lleva al motivo: aquí se ve cómo está de verdad el trabajo. */
export function FichaDatos({ t, cambia, alPresupuesto }: { t: Vista; /** Puede editarla y darla de baja */ cambia: boolean; /** Con importes: abre Económica */ alPresupuesto?: (() => void) | undefined }) {
  const s = useEstado(), plan = puedo('planificar', s), inc = t.modulo === 'incidencias', [edita, ponEdita] = useState(false), [baja, ponBaja] = useState(false), limpio = t.rechazados ? { ...t, rechazados: 0, porEnviar: 0 } : t, sit = situaDe(limpio), z = t.zonaId ? zona(t.zonaId, s) : undefined, c = t.completado;
  const l: [ReactNode, ReactNode][] = ([
    ['Estado', <><Est s={situacion(limpio, t.abierto ? '' : s.hoy, true)} />{vaTarde(t, s.hoy) && <Pil c="rojo" i="alerta">Atrasado</Pil>}</>],
    ['Técnico', tecnicosDe(t) || 'Sin técnico'],
    c && ['Completado', `${enCorto(c.dia)}${horaHecho(c, ', ')}`], c && ['Lo hizo', c.nombre], ['Previsto', previstoDe(t)],
    z ? ['Zona', <button type="button" className="enl" onClick={() => abreZona(z.id)}>{z.codigo} {z.nombre}</button>] : ['Lugar', t.lugar || 'Sin lugar'], !t.zonaId && t.zona && ['Zona', t.zona],
    t.punto && ['En el plano', <button type="button" className="enl" onClick={() => alPlano(t.punto!)}>Ver en el plano</button>],
    t.categoria && !t.zonaId && t.categoria !== t.titulo && [t.tipo ? 'Tipo' : 'Categoría', t.categoria],
    (t.maximo || t.menor || t.labor === 'extra') && ['Tipo', <>{t.maximo && <Et c="max">MÁXIMO</Et>}{t.menor && <Et c="obra">OBRA MENOR</Et>}{t.labor === 'extra' && <Et c="max">EXTRA</Et>}</>],
    t.correctiva !== undefined && t.labor && ['Actuación', t.correctiva ? 'Correctiva' : 'Preventiva'],
    t.aviso && ['Nº de aviso', t.aviso], inc && ['Abierta', enCorto(aperturaDe(t))], t.pedido && ['Pedido', PEDIDO[t.pedido]], plan && t.presupuesto && ['Presupuesto', alPresupuesto ? <button type="button" className="enl" onClick={alPresupuesto}>{PASO[t.presupuesto].nombre}</button> : PASO[t.presupuesto].nombre], t.certificado && ['Certificado en', nombreMes(t.certificado)],
    t.estado === 'noaplica' && ['Motivo', t.motivo], t.creado.por !== s.yo?.uid && !c && ['Lo pidió', t.creado.nombre],
  ] as ([ReactNode, ReactNode] | false | undefined | null | '')[]).filter((x) => !!x);
  return (
    <>{sit && <p className={`nota i c p-${sit.k}`}><Ic n={sit.i} /><span>{sit.t}</span></p>}
      <QueHacer t={t} /><Antes t={t} />
      <Apt i="lista" t="Datos" c="filas"><Datos l={l} /></Apt>
      {!inc && <Apt i="clip" t="Documentos" c="filas"><Opt i="doc" t="Ficha en PDF" s="Con las respuestas y las fotos" haz={() => void exporta(t)}><span className="fl"><Ic n="bajar" /></span></Opt></Apt>}
      <div className="filas fin-f"><DeSerie t={t} />{cambia && <div className="dos"><button type="button" className="b2" onClick={() => ponEdita(true)}><Ic n="lapiz" />Editar</button><button type="button" className="b2" onClick={() => ponBaja(true)}><Ic n="borrar" />Dar de baja</button></div>}</div>
      {edita && <FormTrabajo t={t} cierra={() => ponEdita(false)} />}
      {baja && <Pregunta t="¿Dar de baja el trabajo?" texto="Deja de verse en las listas. Se puede recuperar." motivo="Motivo" b="Dar de baja" haz={async (m) => { if (await opera('baja', t.id, { motivo: m })) { diHecho('Trabajo dado de baja', 'borrar', { nombre: 'Deshacer', id: t.id, haz: () => void opera('recuperar', t.id, {}) }); cierra(); } }} cierra={() => ponBaja(false)} />}</>
  );
}
