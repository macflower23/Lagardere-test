import { Component, useEffect, useState, type ReactNode } from 'react';
import { puedo, sal, useEstado } from './nucleo.ts';
import { Avisito, Logo, Vacio } from './piezas.tsx';
import { Entrar, SinAcceso } from './pantallas/entrada/Entrar.tsx';
import { Segundo } from './pantallas/entrada/Segundo.tsx';
import { Ficha } from './pantallas/ficha/Ficha.tsx';
import { Oficina } from './pantallas/marco/Oficina.tsx';
import { primera } from './pantallas/marco/estructura.ts';
import { FichaZona } from './pantallas/plano/Zonas.tsx';
import { Tecnico } from './pantallas/tecnico/Tecnico.tsx';
import { CAMPO, CONSULTA, useRuta, ve } from './ruta.ts';

/** Si algo falla al pintar, se dice y se puede volver a abrir. */
export class Red extends Component<{ children: ReactNode }, { mal: boolean }> {
  override state = { mal: false };
  static getDerivedStateFromError() { return { mal: true }; }
  override render() { return this.state.mal ? <main className="arranque"><Logo /><Vacio h1 mal i="alerta" t="Algo ha fallado" b="Volver a abrir" haz={() => location.reload()}>Lo que tenías guardado sigue en este móvil. Vuelve a abrir la app.</Vacio></main> : this.props.children; }
}
export function App() {
  const s = useEstado(), r = useRuta(), oficina = s.fase === 'dentro' && (puedo('planificar', s) || s.fichas[s.ap]?.perfil !== 'tecnico');
  const [lento, ponLento] = useState(false);
  useEffect(() => { if (s.fase !== 'arranque') return ponLento(false); const t = setTimeout(() => ponLento(true), 12_000); return () => clearTimeout(t); }, [s.fase]);
  // La primera pantalla depende del perfil. Un enlace directo a un trabajo se respeta.
  useEffect(() => { if (s.fase === 'dentro' && (!r[0] || r[0] === 'invitacion')) ve(oficina ? primera(s) : 'hoy'); }, [s.fase, r[0]]);
  // La invitación manda aunque haya otra sesión: primero se sale de ella.
  if (s.fase === 'dentro' && r[0] === 'invitacion' && r[1]) return null;
  let c: ReactNode;
  if (s.fase === 'arranque') c = <main className="arranque"><Logo />{lento && <Vacio h1 mal i="sinred" t="No se ha podido abrir" b="Volver a intentar" haz={() => location.reload()}>La primera vez hace falta conexión.</Vacio>}</main>;
  else if (s.fase === 'fuera') c = <Entrar />;
  else if (s.fase === 'sinacceso') c = <SinAcceso sal={() => void sal()} />;
  else {
    const id = r[1] ?? '', camara = !!id && sessionStorage.getItem('camara') === id, enOficina = oficina && !CAMPO.includes(r[0] ?? '');
    if (id) sessionStorage.removeItem('camara');
    // `z:` es una zona; `m:`, un mantenimiento, que lo abre su propia pantalla.
    c = <>{enOficina ? <Oficina /> : <Tecnico />}{id && !id.startsWith('m:') && (id.startsWith('z:') ? <FichaZona key={id} id={id.slice(2)} /> : <Ficha key="ficha" id={id} camara={camara} oficina={enOficina || CONSULTA.includes(r[0] ?? '')} />)}</>;
  }
  return <>{c}{s.segundo && <Segundo />}<Avisito /><p className="sr" id="voz" role="status" /></>;
}
