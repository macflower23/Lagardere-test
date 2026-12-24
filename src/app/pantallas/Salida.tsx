import { useState } from 'react';
import { Ic } from '../iconos.tsx';
import { sal, useEstado } from '../nucleo.ts';
import { Pregunta } from '../piezas.tsx';

/** Salir. Si queda algo por enviar lo dice, y no borra nada. */
export function usaSalida(c = 'b2') {
  const n = useEstado().envios.length, [abierto, pon] = useState(false);
  return {
    boton: <button className={c} onClick={() => (n ? pon(true) : void sal())}><Ic n="salir" />Cerrar sesión</button>,
    dialogo: abierto && <Pregunta t="Quedan envíos pendientes" texto={`Hay ${n} sin enviar. No se borran: se quedan en este móvil y saldrán cuando vuelvas a entrar.`} b="Salir" haz={() => void sal()} cierra={() => pon(false)} />,
  };
}
