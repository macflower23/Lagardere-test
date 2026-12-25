import { useState } from 'react';
import { Ic } from '../../iconos.tsx';
import { sal, useEstado } from '../../nucleo.ts';
import { Pregunta } from '../../piezas.tsx';

/** Salir. Si queda algo por enviar lo dice, y no borra nada. */
export function usaSalida(c = 'b2') {
  const n = useEstado().envios.length, [abierto, pon] = useState(false), pide = () => (n ? pon(true) : void sal());
  return {
    pide, boton: <button type="button" className={c} onClick={pide}><Ic n="salir" />Cerrar sesión</button>,
    dialogo: abierto && <Pregunta t="¿Cerrar sesión?" texto={`${n === 1 ? 'Queda 1 cosa' : `Quedan ${n} cosas`} sin enviar. No se borran: saldrán cuando vuelvas a entrar.`} b="Cerrar sesión" haz={() => void sal()} cierra={() => pon(false)} />,
  };
}
