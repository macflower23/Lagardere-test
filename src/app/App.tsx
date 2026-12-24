import { Component, useEffect, useState, type ReactNode } from 'react';
import { puedo, sal, useEstado } from './nucleo.ts';
import { Avisito, Logo, Vacio } from './piezas.tsx';
import { Entrar, SinAcceso } from './pantallas/Entrar.tsx';
import { Ficha } from './pantallas/Ficha.tsx';
import { FichaZona } from './pantallas/Zonas.tsx';
import { Oficina } from './pantallas/Oficina.tsx';
import { Segundo } from './pantallas/Segundo.tsx';
import { Tecnico } from './pantallas/Tecnico.tsx';
import { CAMPO, CONSULTA, useRuta, ve } from './ruta.ts';

export class Red extends Component<{ children: ReactNode }, { mal: boolean }> {
  override state = { mal: false };
  static getDerivedStateFromError() { return { mal: true }; }
  override render() { return this.state.mal ? <main className="acceso"><Vacio i="alerta" t="Algo ha fallado" b="Volver a abrir" haz={() => location.reload()}>Lo que tenías guardado sigue en este móvil. Vuelve a abrir la app.</Vacio></main> : this.props.children; }
}
export function App() {
  const s = useEstado(), r = useRuta(), oficina = s.fase === 'dentro' && (puedo('planificar', s) || s.fichas[s.ap]?.perfil !== 'tecnico');
  const [lento, ponLento] = useState(false);
  useEffect(() => { if (s.fase !== 'arranque') return ponLento(false); const t = setTimeout(() => ponLento(true), 12_000); return () => clearTimeout(t); }, [s.fase]);
  // La primera pantalla depende del perfil. Un enlace directo a un trabajo se respeta.
  useEffect(() => { if (s.fase === 'dentro' && (!r[0] || r[0] === 'invitacion')) ve(oficina ? 'inicio' : 'hoy'); }, [s.fase, r[0]]);
  // La invitación manda aunque haya otra sesión: primero se sale de ella.
  if (s.fase === 'dentro' && r[0] === 'invitacion' && r[1]) return null;
  let c: ReactNode;
  if (s.fase === 'arranque') c = <main className="acceso">{lento ? <Vacio i="sinred" t="No se ha podido abrir" b="Volver a intentar" haz={() => location.reload()}>La primera vez hace falta conexión.</Vacio> : <Logo />}</main>;
  else if (s.fase === 'fuera') c = <Entrar />;
  else if (s.fase === 'sinacceso') c = <SinAcceso sal={() => void sal()} />;
  else {
    const camara = sessionStorage.getItem('camara') === r[1];
    if (r[1]) sessionStorage.removeItem('camara');
    const enOficina = !CAMPO.includes(r[0] ?? '') && (oficina || CONSULTA.includes(r[0] ?? ''));
    c = <><div className="esc">{enOficina ? <Oficina /> : <Tecnico />}{r[1] && <div className={enOficina ? 'capa pc' : 'capa movil'}>{r[1].startsWith('z:') ? <FichaZona key={r[1]} id={r[1].slice(2)} /> : <Ficha key={r[1]} id={r[1]} camara={camara} />}</div>}</div></>;
  }
  return <>{c}{s.segundo && <Segundo />}<Avisito /></>;
}
