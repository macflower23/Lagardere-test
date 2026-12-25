// Actuaciones: una pestaña por lista. En Vigo, Incidencias, Presupuestos y Preventivos; en Ibiza, Desbroce, Revisiones y Avisos.
import type { ReactNode } from 'react';
import { Pestanas } from '../marco/Oficina.tsx';
import { Avisos } from './Avisos.tsx';
import { Desbroce } from './Desbroce.tsx';
import { Incidencias } from './Incidencias.tsx';
import { Presupuestos } from './Presupuestos.tsx';
import { Preventivos } from './Preventivos.tsx';
import { Revisiones } from './Revisiones.tsx';

const LISTAS: Record<string, () => ReactNode> = { incidencias: () => <Incidencias />, presupuestos: () => <Presupuestos />, preventivos: () => <Preventivos />, desbroce: () => <Desbroce />, revisiones: () => <Revisiones />, avisos: () => <Avisos /> };
export const Actuaciones = ({ k }: { k: string }) => <Pestanas zona="actuaciones" k={k}>{LISTAS[k]!()}</Pestanas>;
