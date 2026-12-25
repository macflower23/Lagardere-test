// Actuaciones › Desbroce: las zonas y los tramos que tocan hoy y los que se quedaron sin hacer.
import { enDia, seccionDe } from '../../../comun/plan.ts';
import { puedo, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { vaTarde } from '../../piezas.tsx';
import { crea } from '../marco/Crear.tsx';
import type { PasoF } from './Flujo.tsx';
import { Listado } from './Listado.tsx';

const FLUJO: readonly PasoF[] = [
  ['Zona', 'El plano dice qué zonas tocan antes.', 'ambar'], ['Día', 'La oficina las pone un día y dice quién va.', 'ambar'], ['Siega', 'El técnico pinta en el plano lo que lleva hecho.', 'azul'], ['Hecho', 'Con foto y con lo segado, la zona vuelve a estar al día.', 'verde'], ['Parte', 'Sale en el parte y en el informe del mes.', 'verde'],
];
export function Desbroce() {
  const s = useEstado(), tarde = (t: Vista) => vaTarde(t, s.hoy), en = (e: string[]) => (t: Vista) => t.abierto && e.includes(t.estado), suya = (e: string[]) => (t: Vista) => en(e)(t) && !tarde(t);
  const l = trabajos(s).filter((t) => ['desbroce', 'vallado'].includes(seccionDe(t)) && enDia(t, s.hoy, s.hoy) !== null), espera = ['previsto', 'material'];
  return (
    <Listado clave="desbroce" nombre="Trabajos" uno="zona o tramo" ninguna="Ninguno" l={l} m={2} peso={(t) => (t.rechazados || tarde(t) ? 0 : !t.abierto ? 3 : t.estado === 'curso' ? 1 : 2)}
      tipos={[{ k: 'desbroce', t: 'Desbroce', si: (t) => seccionDe(t) === 'desbroce' }, { k: 'vallado', t: 'Vallado', si: (t) => seccionDe(t) === 'vallado' }]}
      estados={[{ k: 'tarde', t: 'Atrasados', c: 'rojo', si: tarde }, { k: 'pendiente', t: 'Por hacer', c: 'ambar', si: suya(espera) }, { k: 'curso', t: 'En curso', c: 'azul', si: suya(['curso']) }, { k: 'hoy', t: 'Hechos', c: 'verde', si: (t) => !t.abierto }]}
      grupos={[{ k: 'pendiente', t: 'Por hacer', c: 'ambar', estado: 'previsto', si: en(espera) }, { k: 'curso', t: 'En curso', c: 'azul', estado: 'curso', si: en(['curso']) }, { k: 'hoy', t: 'Hechos hoy', c: 'verde', estado: 'completado', si: (t) => !t.abierto }]}
      flujo={{ s: 'Desbroce · de la zona al parte', l: FLUJO }} vacio={{ i: 'verde', t: 'Hoy no hay zonas puestas', s: 'Se ponen desde Planificación o desde el Plano.', ...(puedo('planificar', s) && { b: 'Poner zonas', haz: () => crea('desbroce') }) }} />
  );
}
