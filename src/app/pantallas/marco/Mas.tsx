// «Más» del móvil: lo que no cabe en la pastilla.
import { ficha, useEstado } from '../../nucleo.ts';
import { cierraHoja, Hoja, Opt, sitRed } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import type { Zona } from './estructura.ts';
import { usaSalida } from './Salida.tsx';

export function Mas({ l, n, piden, tareas, cierra }: { l: Zona[]; n: number; piden: number; tareas: () => void; cierra: () => void }) {
  const s = useEstado(), { i, t } = sitRed(s), { pide, dialogo } = usaSalida(), a = (k: string) => { cierraHoja(); ve(k); };
  return (
    <><Hoja t="Más" c="auto" cierra={cierra}><div className="conf-l">
      <Opt i="tarea" t="Mis tareas" haz={tareas}>{n > 0 && <span className="cuantos rojo">{n > 99 ? '99+' : n}</span>}</Opt>
      {l.map((z) => <Opt key={z.k} i={z.i} t={z.t} haz={() => a(z.subs[0]!.k)} />)}
      <Opt i="ajustes" t="Configuración" haz={() => a('configuracion')}>{piden > 0 && <span className="cuantos">{piden}</span>}</Opt>
      <Opt i={i} t="Envíos" s={t} haz={() => a('envios')} /><Opt i="salir" t="Cerrar sesión" s={ficha(s)?.nombre} haz={pide} /></div></Hoja>{dialogo}</>
  );
}
