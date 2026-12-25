// Actuaciones › Preventivos: los del mes que se elige y, en el de ahora, todo lo atrasado. Lo que quedó sin hacer varias veces va en una sola tarjeta.
import { useEffect, useState, type ReactNode } from 'react';
import { enCorto, mesDe, primerDia, ultimoDia } from '../../../comun/fechas.ts';
import { responde } from '../../../comun/fichas.ts';
import { comentariosDe, estaFuera, fotosDe, visibles } from '../../../comun/operaciones.ts';
import { desdeCuando, enDia, llevaTabla, type Grupo } from '../../../comun/plan.ts';
import { conoce, puedo, trabajo, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Act, Chip, claseDe, Hueco, Meses, Nota, oficio, Quien, useRecuerdo, Vacio, vaTarde } from '../../piezas.tsx';
import { usePrevistos } from '../../vivo.ts';
import { sinCarga, tomaPedido } from '../comun.tsx';
import { crea, usaDia } from '../marco/Crear.tsx';
import { HojaGrupo } from '../planificacion/Dia.tsx';
import type { PasoF } from './Flujo.tsx';
import { Listado } from './Listado.tsx';
import { Caben, porDia } from './Tablero.tsx';

const FLUJO: readonly PasoF[] = [
  ['Plan', 'La oficina dice cada cuánto toca y quién lo hace.', 'ambar'], ['Sale solo', 'El trabajo aparece el día que toca. En festivo pasa al siguiente.', 'ambar'], ['Ejecución', 'El técnico responde la ficha, mide y hace la foto.', 'azul'],
  ['Fuera de límite', 'Si una medida se pasa, se anota por qué y avisa a la oficina.', 'rojo'], ['Hecho', 'Queda en el histórico y cuenta para el informe del mes.', 'verde'],
];
const clase = (t: Vista) => (['agua', 'calor'].includes(oficio(t)) ? 'agua' : oficio(t) === 'limpio' ? 'aseo' : 'otro');
/** Dónde y cuánto lleva: «12 de 96 elementos», «3 de 5 respuestas» o, si está sin empezar, la zona. */
function chips(t: Vista): ReactNode {
  const T = llevaTabla(t), P = T ? [] : visibles(t).filter((b) => responde(b)), n = T ? T.n : P.filter((b) => t.respuestas[b.id]).length;
  return <Caben><Chip i="lugar">{t.lugar || 'Sin lugar'}</Chip>{n > 0 ? <Chip i="regla">{n} de {T ? `${T.de} ${T.que}` : `${P.length} ${P.length === 1 ? 'respuesta' : 'respuestas'}`}</Chip> : t.zona && <Chip i="capas">{t.zona}</Chip>}</Caben>;
}
/** Lo mismo que quedó sin hacer varios días: una tarjeta con el más antiguo por delante. Abre la lista de los días que faltan. */
export function Juntos({ g }: { g: Grupo<Vista> }) {
  const [ve, pon] = useState(false), l = [...g.l].sort((a, b) => a.previsto.localeCompare(b.previsto)), t = l[0]!, gente = [...new Set(l.flatMap((x) => Object.values(x.tecnicos)))], sitios = new Set(l.map((x) => x.lugar)), suma = (f: (x: Vista) => unknown[]) => l.reduce((n, x) => n + f(x).length, 0);
  return (
    <><Act id={t.id} n={`${t.numero ?? 'Sin número'} y ${l.length - 1} más`} abre={() => pon(true)} k="rojo" t={g.t} cat={claseDe(t)} fecha={`Desde el ${enCorto(desdeCuando(l))}`} mal est={{ t: `${l.length} atrasados`, c: 'rojo' }}
      ets={<Quien>{gente.join(', ')}</Quien>} chips={<Caben><Chip i="lugar">{sitios.size === 1 ? t.lugar || 'Sin lugar' : `${sitios.size} lugares`}</Chip></Caben>} cont={[['foto', suma(fotosDe), 'fotos'], ['nota', suma(comentariosDe), 'mensajes']]} />
      {ve && <HojaGrupo g={{ ...g, l }} cierra={() => pon(false)} />}</>
  );
}

function Lista({ mes, ponMes, otra }: { mes: string; ponMes: (m: string) => void; /** Volver a pedir el mes */ otra: () => void }) {
  const s = useEstado(), ahora = mes === mesDe(s.hoy), M = usePrevistos(['preventivos'], primerDia(mes), ultimoDia(mes), true), [vista] = useRecuerdo('vista-preventivos', 'lista');
  usaDia(mes > mesDe(s.hoy) ? primerDia(mes) : s.hoy);
  const tarde = (t: Vista) => vaTarde(t, s.hoy), hecho = (t: Vista) => !t.abierto && !estaFuera(t), en = (e: string) => (t: Vista) => t.abierto && t.estado === e && !tarde(t) && !estaFuera(t), abierto = (e: string) => (t: Vista) => t.abierto && t.estado === e, tipo = (k: string) => (t: Vista) => clase(t) === k;
  const mios = trabajos(s).filter((t) => t.modulo === 'preventivos' && (mesDe(t.previsto) === mes || (ahora && (enDia(t, s.hoy, s.hoy) !== null || (t.abierto && estaFuera(t)))))), l = [...new Map([...(M.d ?? []).filter((t) => mesDe(t.previsto) === mes), ...mios].map((t) => [t.id, t])).values()], corto = !M.d && (M.mal || !s.enLinea), paso = vista !== 'calendario' && <Meses mes={mes} hoy={s.hoy} pon={ponMes} {...(ahora && { nota: 'Este mes y lo atrasado' })} />;
  if (corto && !ahora) return <>{paso}<Vacio mal i="alerta" t="No se han podido cargar" b="Reintentar" haz={otra}>Para ver otro mes hace falta conexión.</Vacio></>;
  if (!M.d && !corto && vista !== 'calendario') return <>{paso}<Hueco altos={[192, 64, 68, 58, 194, 194, 194]} /></>;
  return (
    // Lo que no está entre lo reciente se deja a mano antes de abrir su menú o de moverlo.
    <div onClickCapture={(e) => { const id = (e.target as Element).closest<HTMLElement>('[data-k]')?.dataset.k, t = id && l.find((x) => x.id === id); if (t && !trabajo(t.id)) conoce(t); }}>
      {paso}{(corto || !s.enLinea) && vista !== 'calendario' && !sinCarga(s) && <Nota i="sinred" k="ambar">No se ha podido cargar el mes entero. De lo ya hecho puede faltar algo.</Nota>}
      <Listado clave="preventivos" nombre="Preventivos" uno="preventivo" ninguna="Ninguno" l={l} m={3} calendario="preventivos" {...{ chips, junta: { si: (t: Vista) => tarde(t) && !estaFuera(t) && !t.rechazados, pinta: (g: Grupo<Vista>) => <Juntos key={g.k} g={g} /> } }}
        peso={(t) => (estaFuera(t) || t.rechazados ? 0 : tarde(t) ? 1 : !t.abierto ? 6 : t.estado === 'curso' ? 2 : t.estado === 'material' ? 4 : 3) + (t.abierto ? porDia(t.previsto) : -porDia(t.previsto))}
        tipos={[{ k: 'agua', t: 'Agua y calor', si: tipo('agua') }, { k: 'aseo', t: 'Aseos', si: tipo('aseo') }, { k: 'otro', t: 'Otros', si: tipo('otro') }]}
        estados={[{ k: 'tarde', t: 'Atrasados', c: 'rojo', si: (t) => tarde(t) && !estaFuera(t) }, { k: 'pendiente', t: 'Por hacer', c: 'ambar', si: en('previsto') }, { k: 'curso', t: 'En curso', c: 'azul', si: en('curso') }, { k: 'material', t: 'Sin material', c: 'gris', si: en('material') }, { k: 'fuera', t: 'Fuera', c: 'rojo', si: estaFuera }, { k: 'hoy', t: 'Hechos', c: 'verde', si: hecho }]}
        grupos={[{ k: 'pendiente', t: 'Por hacer', c: 'ambar', estado: 'previsto', si: abierto('previsto') }, { k: 'curso', t: 'En curso', c: 'azul', estado: 'curso', si: abierto('curso') }, { k: 'material', t: 'Sin material', c: 'gris', estado: 'material', si: abierto('material') }, { k: 'hoy', t: 'Hechos', c: 'verde', estado: 'completado', si: (t) => !t.abierto }]}
        flujo={{ s: 'Preventivo · se repite solo', l: FLUJO }} vacio={{ i: 'plan', t: 'No hay preventivos este mes', s: 'Los que se repiten salen solos el día que tocan.', ...(puedo('planificar', s) && { b: 'Crear uno', haz: () => crea('preventivo') }) }} />
    </div>
  );
}
export function Preventivos() {
  const s = useEstado(), [mes, ponMes] = useRecuerdo('mes-preventivos', mesDe(s.hoy)), [vez, ponVez] = useState(0);
  // Quien llega con un filtro puesto desde otra pantalla viene por lo de ahora.
  useEffect(() => { if (tomaPedido()) ponMes(mesDe(s.hoy)); }, []);
  return <Lista key={vez} mes={mes} ponMes={ponMes} otra={() => ponVez(vez + 1)} />;
}
