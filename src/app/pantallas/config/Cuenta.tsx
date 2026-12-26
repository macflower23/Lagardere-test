// Configuración › Cuenta: quién eres y qué ves. Desde aquí se cambia la contraseña y se cierra la sesión.
import { useState } from 'react';
import { MODULO, PERFIL } from '../../../comun/permisos.ts';
import { auth } from '../../firebase.ts';
import { di, ficha, puedo, recuerdaClave, useEstado } from '../../nucleo.ts';
import { Ava, Datos, Nota } from '../../piezas.tsx';
import { usaSalida } from '../marco/Salida.tsx';
import { Caja, FilaC } from './Filas.tsx';

/** «Vigo e Ibiza», «Incidencias y Preventivos». */
export const junta = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${/^h?i/i.test(l.at(-1)!) ? 'e' : 'y'} ${l.at(-1)}`);
/** Solo quien entra con correo. El enlace le llega a él: la app no toca la contraseña. */
function Contrasena({ correo }: { correo: string }) {
  const s = useEstado(), [va, ponVa] = useState(false);
  const manda = async () => {
    if (va) return;
    if (!s.enLinea) return di('Sin conexión no se puede mandar el correo', 'sinred');
    ponVa(true);
    if (await recuerdaClave(correo)) di('Te llega un correo para cambiarla', 'correo'); else di('No ha salido el correo. Vuelve a probar', 'alerta');
    ponVa(false);
  };
  return <Caja nombre="Contraseña"><FilaC i="candado" t="Contraseña" s="Te enviamos un correo"><button type="button" className="b2" aria-busy={va} aria-label={va ? 'Enviando el enlace' : 'Cambiar contraseña'} onClick={() => void manda()}>{va ? 'Enviando' : 'Cambiar'}</button></FilaC></Caja>;
}
export function Cuenta({ sinSalir }: { /** El técnico lo lleva abajo del todo */ sinSalir?: boolean }) {
  const s = useEstado(), m = ficha(s), correo = s.yo?.acceso === 'pin' ? '' : (auth.currentUser?.email ?? ''), { boton, dialogo } = usaSalida(), aps = Object.keys(s.fichas).filter((k) => s.fichas[k]?.activo !== false).sort((a, b) => b.localeCompare(a)).map((k) => s.aeropuertos[k]?.nombre ?? k);
  return (
    <div className="cuen"><div className="per yo"><Ava n={m?.nombre ?? ''} c="yo" /><span className="una"><b className="una">{m?.nombre}</b><small className="una">{correo || 'Entra con PIN'}</small></span></div>
      <Datos l={[['Perfil', m && PERFIL[m.perfil].nombre], [aps.length === 1 ? 'Aeropuerto' : 'Aeropuertos', junta(aps)], ['Módulos', junta((m?.modulos ?? []).map((x) => MODULO[x].nombre)) || 'Ninguno']]} />{correo && <Contrasena correo={correo} />}
      <Nota i="info">{puedo('personas', s) ? <>El nombre y el perfil los cambia otra persona con permiso, en <b>Personas</b>.</> : <>El nombre y el perfil los cambia <b>quien da los permisos</b>.</>}</Nota>{!sinSalir && <div className="fin">{boton}</div>}{dialogo}</div>
  );
}
