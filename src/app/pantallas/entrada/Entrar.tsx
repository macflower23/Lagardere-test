// La entrada: correo en la oficina, PIN en el móvil, invitación y pedir acceso.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Ic } from '../../iconos.tsx';
import { aceptaInvitacion, di, entraConCorreo, entraConPin, movil, recuerdaClave } from '../../nucleo.ts';
import { pide } from '../../api.ts';
import { ENTORNO } from '../../firebase.ts';
import { Ava, Campo, Hueco, Logo, Vacio } from '../../piezas.tsx';
import { useRuta, ve } from '../../ruta.ts';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, pila = (n: string) => n.split(' ')[0];
/** La tarjeta. `mal` sale en el sitio de la frase: así el teclado no se mueve. */
const Marco = ({ t, sub, mal, c = '', children }: { t?: string; sub?: string; mal?: string; c?: string; children: ReactNode }) => (
  <main className={`entra ${c}`}><div>{ENTORNO !== 'produccion' && <b className="et max test">TEST</b>}<Logo />{t && <h1>{t}</h1>}{mal ? <Mal t={mal} /> : sub && <p className="sub">{sub}</p>}{children}</div></main>
);
const Mal = ({ t }: { t: string }) => <p className="falla" role="alert"><Ic n="alerta" /><span>{t}</span></p>;
/** Ejecuta un envío mostrando espera y error. `en`: el campo que no vale; sin él, el fallo es de todo. */
function useEnvio() {
  const [mal, pon] = useState({ t: '', en: '' }), [va, ponVa] = useState(false), ponMal = (t: string, en = '') => pon({ t, en });
  useEffect(() => { if (mal.t) document.querySelector<HTMLElement>('.entra [aria-invalid=true]')?.focus(); }, [mal]);
  const haz = async (f: () => Promise<unknown>, en: (t: string) => string = () => '') => {
    if (va) return;
    ponVa(true); ponMal('');
    try { await f(); } catch (e) { const t = (e as Error).message; ponMal(t, en(t)); } finally { ponVa(false); }
  };
  return { mal: mal.t, de: (k: string) => (mal.en === k ? mal.t : ''), suelto: mal.en ? '' : mal.t, ponMal, va, haz };
}
/** Contraseña con ojo para verla. */
function Clave({ id, auto, v, pon, mal }: { id: string; auto: string; v: string; pon: (v: string) => void; mal: boolean }) {
  const [vista, ponVista] = useState(false);
  return <span className="ent-o"><input id={id} type={vista ? 'text' : 'password'} autoComplete={auto} value={v} aria-invalid={mal} onChange={(e) => pon(e.target.value)} /><button type="button" aria-label={vista ? 'Ocultar la contraseña' : 'Ver la contraseña'} onClick={() => ponVista(!vista)}><Ic n={vista ? 'noojo' : 'ojo'} /></button></span>;
}

export function Teclado({ v, pon, fin, va }: { v: string; pon: (v: string) => void; fin: (pin: string) => void; va: boolean }) {
  const mete = (c: string) => { if (va || v.length >= 6) return; const n = v + c; pon(n); if (n.length === 6) fin(n); };
  useEffect(() => {
    const t = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) mete(e.key); else if (e.key === 'Backspace') pon(v.slice(0, -1)); };
    addEventListener('keydown', t);
    return () => removeEventListener('keydown', t);
  });
  return (
    <><div className="puntos" role="status" aria-label={`${v.length} de 6 cifras`}>{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} className={i < v.length ? 'si' : ''} />)}</div>
      <div className="teclas">{['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((c) => <button type="button" key={c} onClick={() => mete(c)} disabled={va}>{c}</button>)}
        <span /><button type="button" onClick={() => mete('0')} disabled={va}>0</button><button type="button" onClick={() => pon(v.slice(0, -1))} aria-label="Borrar la última cifra"><Ic n="retro" /></button></div></>
  );
}

function ConPin({ otro }: { otro: () => void }) {
  const m = movil(), l = m?.personas ?? [], [uid, ponUid] = useState(l.length === 1 ? l[0]!.uid : ''), [pin, ponPin] = useState(''), { mal, ponMal, va, haz } = useEnvio();
  if (!l.length) return <Marco t="Este móvil todavía no está autorizado" sub="Pide a la oficina tu invitación y ábrela aquí."><button type="button" className="b2" onClick={otro}>Entrar con correo</button></Marco>;
  const yo = l.find((p) => p.uid === uid);
  if (!yo) return (
    <Marco t="¿Quién eres?"><div className="filas">{l.map((p) => <button type="button" key={p.uid} className="ent-p" onClick={() => ponUid(p.uid)}><Ava n={p.nombre} /><b className="una">{p.nombre}</b><Ic n="der" /></button>)}</div>
      <button type="button" className="enl" onClick={otro}>Entrar con correo</button></Marco>
  );
  return (
    <Marco t={`Hola, ${pila(yo.nombre)}`} sub={va ? 'Entrando…' : 'Escribe tu PIN'} mal={mal}>
      <Teclado v={pin} pon={ponPin} va={va} fin={(p) => haz(async () => { try { await entraConPin(uid, p); } finally { ponPin(''); } })} />
      <button type="button" className="enl" onClick={() => { ponPin(''); ponMal(''); if (l.length > 1) ponUid(''); else otro(); }}>{l.length > 1 ? 'No soy yo' : 'Entrar con correo'}</button>
    </Marco>
  );
}
function ConCorreo({ otro, pideAcceso }: { otro: () => void; pideAcceso: () => void }) {
  const [correo, ponCorreo] = useState(''), [clave, ponClave] = useState(''), { de, suelto, ponMal, va, haz } = useEnvio(), vale = () => CORREO.test(correo.trim()) || (ponMal('Escribe antes tu correo', 'correo'), false);
  const entra = (e: FormEvent) => { e.preventDefault(); if (!vale()) return; if (!clave) return ponMal('Escribe tu contraseña', 'clave'); void haz(() => entraConCorreo(correo, clave), (t) => (t.startsWith('El correo') ? 'clave' : '')); };
  const olvido = () => { if (vale()) void recuerdaClave(correo).then(() => di('Si el correo es de una cuenta, llegará un mensaje para cambiar la contraseña', 'correo')); };
  return (
    <Marco t="Entrar en la oficina">
      <form noValidate onSubmit={entra}>
        <Campo t="Correo" mal={de('correo')}>{(id) => <input id={id} type="email" autoComplete="username" value={correo} aria-invalid={!!de('correo')} onChange={(e) => ponCorreo(e.target.value)} />}</Campo>
        <Campo t="Contraseña" mal={de('clave')}>{(id) => <Clave id={id} auto="current-password" v={clave} pon={ponClave} mal={!!de('clave')} />}</Campo>
        {suelto && <Mal t={suelto} />}
        <button className="b1" disabled={va} aria-busy={va}>{va ? 'Entrando' : 'Entrar'}</button>
      </form>
      <button type="button" className="enl" onClick={olvido}>He olvidado la contraseña</button>
      <div className="dos"><button type="button" className="b2" onClick={otro}>Soy técnico</button><button type="button" className="b2" onClick={pideAcceso}>Pedir acceso</button></div>
    </Marco>
  );
}
function PedirAcceso({ otro }: { otro: () => void }) {
  const [nombre, ponNombre] = useState(''), [correo, ponCorreo] = useState(''), [hecho, ponHecho] = useState(false), { de, suelto, ponMal, va, haz } = useEnvio();
  if (hecho) return <Marco><Vacio i="ok" t="Solicitud enviada" b="Volver a la entrada" haz={otro}>La oficina la revisará. Cuando te den acceso recibirás una invitación.</Vacio></Marco>;
  const envia = (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return ponMal('Escribe tu nombre', 'nombre');
    if (!CORREO.test(correo.trim())) return ponMal(correo.trim() ? 'El correo no es válido' : 'Escribe tu correo', 'correo');
    void haz(async () => { await pide('solicitud', { nombre: nombre.trim(), correo: correo.trim() }); ponHecho(true); });
  };
  return (
    <Marco t="Pedir acceso" sub="La oficina lo mira y te manda una invitación."><form noValidate onSubmit={envia}>
      <Campo t="Nombre y apellidos" mal={de('nombre')}>{(id) => <input id={id} maxLength={60} autoComplete="name" value={nombre} aria-invalid={!!de('nombre')} onChange={(e) => ponNombre(e.target.value)} />}</Campo>
      <Campo t="Correo" mal={de('correo')}>{(id) => <input id={id} type="email" maxLength={120} autoComplete="email" value={correo} aria-invalid={!!de('correo')} onChange={(e) => ponCorreo(e.target.value)} />}</Campo>
      {suelto && <Mal t={suelto} />}<button className="b1" disabled={va} aria-busy={va}>{va ? 'Enviando' : 'Enviar'}</button></form><button type="button" className="enl" onClick={otro}>Volver a la entrada</button></Marco>
  );
}
function Invitacion({ codigo }: { codigo: string }) {
  const [i, ponI] = useState<{ nombre: string; acceso: string; correo?: string } | null>(null), [pin, ponPin] = useState(''), uno = useRef(''), [paso, ponPaso] = useState(1), [clave, ponClave] = useState(''), { mal, de, suelto, ponMal, va, haz } = useEnvio();
  useEffect(() => { void haz(async () => ponI(await pide('invitacion/ver', { codigo }))); }, [codigo]);
  const fin = () => ve(''), empieza = (n: number, p = '') => { uno.current = p; ponPaso(n); };
  if (!i) return mal ? <Marco><Vacio mal i="alerta" t="No se puede abrir la invitación" b="Ir a la entrada" haz={fin}>{mal}</Vacio></Marco> : <Marco t="Abriendo la invitación"><Hueco altos={[52, 52, 56]} /></Marco>;
  if (i.acceso === 'pin') return (
    <Marco t={`Hola, ${pila(i.nombre)}`} sub={va ? 'Entrando…' : paso === 2 ? 'Repite el PIN' : 'Elige un PIN de 6 cifras'} mal={mal}>
      <Teclado v={pin} pon={ponPin} va={va} fin={(p) => {
        ponPin('');
        if (paso === 1) { ponMal(''); return empieza(2, p); }
        const igual = p === uno.current;
        empieza(1);
        if (!igual) return ponMal('No coinciden. Empieza otra vez');
        void haz(async () => { await aceptaInvitacion(codigo, { pin: p }); fin(); });
      }} /></Marco>
  );
  const entra = (e: FormEvent) => { e.preventDefault(); if (clave.length < 10) return ponMal('Tiene que tener al menos 10 caracteres', 'clave'); void haz(async () => { await aceptaInvitacion(codigo, { clave }); fin(); }, (t) => (/contraseña/i.test(t) ? 'clave' : '')); };
  return (
    <Marco t={`Hola, ${pila(i.nombre)}`} sub="Elige una contraseña para entrar"><form noValidate onSubmit={entra}>
      <Campo t="Correo">{(id) => <input id={id} type="email" autoComplete="username" value={i.correo ?? ''} readOnly />}</Campo>
      <Campo t="Contraseña" mal={de('clave')} ayuda="Al menos 10 caracteres">{(id) => <Clave id={id} auto="new-password" v={clave} pon={ponClave} mal={!!de('clave')} />}</Campo>
      {suelto && <Mal t={suelto} />}<button className="b1" disabled={va} aria-busy={va}>{va ? 'Entrando' : 'Entrar'}</button></form></Marco>
  );
}
export function Entrar() {
  const r = useRuta(), [modo, pon] = useState<'pin' | 'correo' | 'pedir'>(movil() ? 'pin' : matchMedia('(min-width:900px)').matches ? 'correo' : 'pin');
  if (r[0] === 'invitacion' && r[1]) return <Invitacion codigo={r[1]} />;
  if (modo === 'pedir') return <PedirAcceso otro={() => pon('correo')} />;
  return modo === 'pin' ? <ConPin otro={() => pon('correo')} /> : <ConCorreo otro={() => pon('pin')} pideAcceso={() => pon('pedir')} />;
}
export const SinAcceso = ({ sal }: { sal: () => void }) => <Marco><Vacio i="candado" t="No tienes acceso" b="Salir" haz={sal}>Tu cuenta no está activa en ningún aeropuerto. Pídeselo a quien administra los permisos.</Vacio></Marco>;
