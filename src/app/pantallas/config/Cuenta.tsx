// Configuración › Cuenta: quién eres y qué ves. Desde aquí se cierra la sesión.
import { MODULO, PERFIL } from '../../../comun/permisos.ts';
import { auth } from '../../firebase.ts';
import { ficha, puedo, useEstado } from '../../nucleo.ts';
import { Ava, Datos, Nota } from '../../piezas.tsx';
import { usaSalida } from '../marco/Salida.tsx';

/** «Vigo e Ibiza», «Incidencias y Preventivos». */
export const junta = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${/^h?i/i.test(l.at(-1)!) ? 'e' : 'y'} ${l.at(-1)}`);
export function Cuenta({ sinSalir }: { /** El técnico lo lleva abajo del todo */ sinSalir?: boolean }) {
  const s = useEstado(), m = ficha(s), { boton, dialogo } = usaSalida(), aps = Object.keys(s.fichas).filter((k) => s.fichas[k]?.activo !== false).sort((a, b) => b.localeCompare(a)).map((k) => s.aeropuertos[k]?.nombre ?? k);
  return (
    <div className="cuen"><div className="per yo"><Ava n={m?.nombre ?? ''} c="yo" /><span className="una"><b className="una">{m?.nombre}</b><small className="una">{s.yo?.acceso === 'pin' ? 'Entra con PIN' : auth.currentUser?.email}</small></span></div>
      <Datos l={[['Perfil', m && PERFIL[m.perfil].nombre], [aps.length === 1 ? 'Aeropuerto' : 'Aeropuertos', junta(aps)], ['Módulos', junta((m?.modulos ?? []).map((x) => MODULO[x].nombre)) || 'Ninguno']]} />
      <Nota i="info">{puedo('personas', s) ? <>El nombre y el perfil los cambia otra persona con permiso, en <b>Personas</b>.</> : <>El nombre y el perfil los cambia <b>quien da los permisos</b>.</>}</Nota>{!sinSalir && <div className="fin">{boton}</div>}{dialogo}</div>
  );
}
