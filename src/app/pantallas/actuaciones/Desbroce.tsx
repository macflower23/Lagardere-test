// Actuaciones › Desbroce: las zonas y los tramos puestos, los que se quedaron sin hacer y lo de los últimos siete días.
import { sumaDias } from '../../../comun/fechas.ts';
import { corto, seccionDe } from '../../../comun/plan.ts';
import { cifraZ } from '../../../comun/vegetacion.ts';
import { puedo, trabajos, useEstado, zona, type Vista } from '../../nucleo.ts';
import { Chip, vaTarde } from '../../piezas.tsx';
import { crea } from '../marco/Crear.tsx';
import type { PasoF } from './Flujo.tsx';
import { Listado } from './Listado.tsx';
import { Caben, porDia } from './Tablero.tsx';

const FLUJO: readonly PasoF[] = [
  ['Zona', 'La aplicación', 'Dice en el plano qué zonas tocan antes.', 'Toca ya', 'ambar'], ['Día', 'Oficina', 'Les pone día y dice quién va.', 'Por hacer', 'viola'], ['Siega', 'Técnico', 'Pinta en el plano lo que lleva hecho.', 'En curso', 'azul'], ['Cierre', 'Técnico', 'La zona vuelve a estar al día. Aquí se ve siete días más.', 'Hecho', 'verde'], ['Parte', 'Oficina', 'Sale en el parte y en el informe del mes.', 'Entregado', 'gris'],
];
/** La categoría de la zona y cuánto es o cuánto lleva: «45 % de 54.000 m²». */
const chips = (t: Vista) => { const z = zona(t.zonaId ?? ''), p = t.pasada, va = t.labor === 'corte'; return <Caben><Chip i={va ? 'puerta' : 'mapa'}>{t.lugar || 'Sin zona'}</Chip>{p && !va ? <Chip i="pincel">{Math.round((p.m2 / (p.total || 1)) * 100)} % de {cifraZ({ clase: 'area' }, p.total)}</Chip> : z && <Chip i={va ? 'regla' : 'pincel'}>{cifraZ(z, z.medida)}</Chip>}</Caben>; };
export function Desbroce() {
  const s = useEstado(), tarde = (t: Vista) => vaTarde(t, s.hoy), en = (e: string[]) => (t: Vista) => t.abierto && e.includes(t.estado), suya = (e: string[]) => (t: Vista) => en(e)(t) && !tarde(t), hecho = (t: Vista) => !t.abierto;
  // Aquí todo es de una zona: su código y su nombre van por delante. La clase ya está en la etiqueta de abajo.
  const l = trabajos(s).filter((t) => ['desbroce', 'vallado'].includes(seccionDe(t)) && (t.abierto || (t.cerrado ?? '') >= sumaDias(s.hoy, -7))).map((t) => ({ ...t, titulo: corto(t) })), espera = ['previsto', 'material'];
  return (
    <Listado clave="desbroce" nombre="Trabajos" uno="zona o tramo" ninguna="Ninguno" l={l} m={2} chips={chips} peso={(t) => (!t.abierto ? 4 - porDia(t.cerrado ?? s.hoy) : (t.rechazados || tarde(t) ? 0 : t.estado === 'curso' ? 1 : 2) + porDia(t.previsto))}
      tipos={[{ k: 'desbroce', t: 'Desbroce', si: (t) => seccionDe(t) === 'desbroce' }, { k: 'vallado', t: 'Vallado', si: (t) => seccionDe(t) === 'vallado' }]}
      estados={[{ k: 'tarde', t: 'Atrasados', c: 'rojo', si: tarde }, { k: 'pendiente', t: 'Por hacer', c: 'ambar', si: suya(espera) }, { k: 'curso', t: 'En curso', c: 'azul', si: suya(['curso']) }, { k: 'hoy', t: 'Hechos', c: 'verde', si: hecho }]}
      grupos={[{ k: 'pendiente', t: 'Por hacer', c: 'ambar', estado: 'previsto', si: en(espera) }, { k: 'curso', t: 'En curso', c: 'azul', estado: 'curso', si: en(['curso']) }, { k: 'hoy', t: 'Hechos', c: 'verde', estado: 'completado', si: hecho }]}
      flujo={{ s: 'Desbroce · de la zona al parte', l: FLUJO }} vacio={{ i: 'verde', t: 'No hay zonas puestas', s: 'Se ponen desde Planificación, desde el Plano o con el botón +.', ...(puedo('planificar', s) && { b: 'Poner zonas', haz: () => crea('desbroce') }) }} />
  );
}
