// Configuración: qué sección se ve. El menú de la izquierda lo pone el marco; en el móvil es una lista a toda pantalla.
import type { ReactNode } from 'react';
import { puedo, useEstado } from '../../nucleo.ts';
import { Ic } from '../../iconos.tsx';
import { Opt, Subt } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { usePiden } from '../comun.tsx';
import { Contrato } from '../dinero/Contrato.tsx';
import { configuracion } from '../marco/estructura.ts';
import { Festivos } from '../mantenimientos/Festivos.tsx';
import { Fichas } from '../mantenimientos/Fichas.tsx';
import { Limites } from '../mantenimientos/Limites.tsx';
import { Series } from '../mantenimientos/Series.tsx';
import { Aspecto } from './Aspecto.tsx';
import { CopiasDeSeguridad } from './Copias.tsx';
import { Cuenta } from './Cuenta.tsx';
import { Envios } from './Envios.tsx';
import { PreferenciasAvisos } from './MisAvisos.tsx';
import { Personas } from './Personas.tsx';
import { UsoGratuito } from './Uso.tsx';

const SECCION: Record<string, () => ReactNode> = {
  cuenta: () => <Cuenta />, envios: () => <Envios />, 'mis-avisos': () => <PreferenciasAvisos />, aspecto: () => <Aspecto />, fichas: () => <Fichas />, series: () => <Series />, limites: () => <Limites />, festivos: () => <Festivos />,
  contrato: () => <Contrato />, personas: () => <Personas />, copias: () => <CopiasDeSeguridad />, uso: () => <UsoGratuito />,
};
/** `lista`: se ha entrado en Configuración sin elegir sección. En el ordenador, eso es Cuenta. */
export function Configuracion({ k, lista }: { k: string; lista: boolean }) {
  const s = useEstado(), G = configuracion(s), piden = usePiden(puedo('personas', s)), t = G.flatMap((g) => g.l).find((x) => x.k === k)?.t;
  return (
    <>{lista && <div className="solo-m conf-l"><div className="volm"><b>Configuración</b></div>{G.map((g) => <div key={g.t} role="group" aria-label={g.t}><Subt t={g.t} />{g.l.map((x) => <Opt key={x.k} i={x.i} t={x.t} haz={() => ve(x.k)}>{x.k === 'personas' && piden ? <span className="cuantos">{piden}</span> : undefined}</Opt>)}</div>)}</div>}
      <div className={lista ? 'solo-o conf' : 'conf'}>{!lista && <div className="volm solo-m"><button type="button" className="volver" aria-label="Volver a Configuración" onClick={() => ve('configuracion')}><Ic n="izq" /></button><b>{t}</b></div>}{SECCION[k]?.()}</div></>
  );
}
