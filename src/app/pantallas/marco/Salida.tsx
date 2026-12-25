import { useState } from 'react';
import { Ic } from '../../iconos.tsx';
import { sal, useEstado } from '../../nucleo.ts';
import { Dialogo } from '../../piezas.tsx';

/** Salir. Siempre pregunta: un toque de más, sin cobertura, deja a alguien fuera. Si queda algo por enviar lo dice, y no borra nada. */
export function usaSalida(c = 'b2') {
  const s = useEstado(), n = s.envios.length, [abierto, pon] = useState(false), pide = () => pon(true), quedan = n > 0 && `${n === 1 ? 'Queda 1 cosa' : `Quedan ${n} cosas`} sin enviar. No se borran: saldrán cuando vuelvas a entrar.`;
  return {
    pide, boton: <button type="button" className={c} onClick={pide}><Ic n="salir" />Cerrar sesión</button>,
    dialogo: abierto && <Dialogo t="¿Cerrar sesión?" i={s.enLinea ? 'salir' : 'sinred'} texto={[!s.enLinea && 'Sin conexión no podrás volver a entrar hasta que tengas cobertura.', quedan || (s.enLinea && 'Para volver a entrar tendrás que identificarte.')].filter(Boolean).join(' ')} cierra={() => pon(false)}>{(fuera) => ({
      // Sin conexión, la salida buena es quedarse.
      pie: <><button type="button" className={s.enLinea ? 'b2' : 'b1'} onClick={fuera}>Cancelar</button><button type="button" className={s.enLinea ? 'b1' : 'b2'} onClick={() => { fuera(); void sal(); }}>Cerrar sesión</button></>,
    })}</Dialogo>,
  };
}
