// Dibujar una zona, un tramo o una señal: primero, qué es.
import { useRef, useState } from 'react';
import { CLASE_Z, type ClaseZ } from '../../../comun/vegetacion.ts';
import { Elegir } from '../../piezas.tsx';
import { EditaZona } from './Zonas.tsx';

export function Dibujar({ cierra }: { cierra: () => void }) {
  const [c, pon] = useState<ClaseZ | null>(null), hecho = useRef(false);
  if (c) return <EditaZona clase={c} cierra={cierra} />;
  return <Elegir t="¿Qué quieres dibujar?" ops={(Object.keys(CLASE_Z) as ClaseZ[]).map((k) => [k === 'area' ? 'Una zona de desbroce' : k === 'vallado' ? 'Un tramo de vallado' : 'Una señal o cartel', () => { hecho.current = true; pon(k); }])} cierra={() => { if (!hecho.current) cierra(); }} />;
}
