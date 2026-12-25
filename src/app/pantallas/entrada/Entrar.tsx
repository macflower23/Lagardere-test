// La entrada: correo en la oficina, PIN en el móvil, invitación y pedir acceso.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Ic } from '../../iconos.tsx';
import { aceptaInvitacion, di, entraConCorreo, entraConPin, movil, recuerdaClave } from '../../nucleo.ts';
import { pide } from '../../api.ts';
import { ENTORNO } from '../../firebase.ts';
import { Campo, Logo, Vacio } from '../../piezas.tsx';
import { useRuta, ve } from '../../ruta.ts';

const Marco = ({ t, sub, children }: { t: string; sub?: string; children: ReactNode }) => (
  <main className="entra"><div><Logo />{ENTORNO !== 'produccion' && <b className="et max test">TEST</b>}<h1>{t}</h1>{sub && <p className="sub">{sub}</p>}{children}</div></main>
);
/** Ejecuta un envío mostrando espera y error. */
function useEnvio() {
  const [mal, ponMal] = useState(''), [va, ponVa] = useState(false);
  const haz = async (f: () => Promise<unknown>) => {
    if (va) return;
    ponVa(true); ponMal('');
    try { await f(); } catch (e) { ponMal((e as Error).message); } finally { ponVa(false); }
  };
  return { mal, ponMal, va, haz };
}
/** Contraseña con ojo para verla. */
function Clave({ id, auto, min, v, pon }: { id: string; auto: string; min?: number; v: string; pon: (v: string) => void }) {
  const [ve, ponVe] = useState(false);
  return <span className="ent-c"><input id={id} type={ve ? 'text' : 'password'} autoComplete={auto} minLength={min} required value={v} onChange={(e) => pon(e.target.value)} /><button type="button" aria-label={ve ? 'Ocultar la contraseña' : 'Ver la contraseña'} aria-pressed={ve} onClick={() => ponVe(!ve)}><Ic n="ojo" /></button></span>;
}
const Mal = ({ t }: { t: string }) => <p className="falla" role="alert"><Ic n="alerta" />{t}</p>;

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
  const m = movil(), l = m?.personas ?? [], [uid, ponUid] = useState(l.length === 1 ? l[0]!.uid : ''), [pin, ponPin] = useState(''), { mal, va, haz } = useEnvio();
  if (!l.length) return (
    <Marco t="Entrar"><p className="nota i"><Ic n="movil" /><span>Este móvil todavía no está autorizado. Abre aquí la invitación que te mande la oficina.</span></p>
      <button className="b2" onClick={otro}><Ic n="correo" />Entrar con correo</button></Marco>
  );
  const yo = l.find((p) => p.uid === uid);
  if (!yo) return (
    <Marco t="¿Quién eres?"><div className="nombres">{l.map((p) => <button key={p.uid} className="b2" onClick={() => ponUid(p.uid)}><Ic n="persona" />{p.nombre}</button>)}</div>
      <button className="enl" onClick={otro}>Entrar con correo</button></Marco>
  );
  return (
    <Marco t={`Hola, ${yo.nombre.split(' ')[0]}`} sub="Escribe tu PIN">
      <Teclado v={pin} pon={ponPin} va={va} fin={(p) => haz(async () => { try { await entraConPin(uid, p); } finally { ponPin(''); } })} />
      {mal && <Mal t={mal} />}
      <button className="enl" onClick={() => (l.length > 1 ? ponUid('') : otro())}>{l.length > 1 ? 'No soy yo' : 'Entrar con correo'}</button>
    </Marco>
  );
}
function ConCorreo({ otro, pideAcceso }: { otro: () => void; pideAcceso: () => void }) {
  const [correo, ponCorreo] = useState(''), [clave, ponClave] = useState(''), { mal, ponMal, va, haz } = useEnvio();
  const olvido = () => (correo.includes('@') ? void recuerdaClave(correo).then(() => di('Si el correo es de una cuenta, llegará un mensaje para cambiar la contraseña', 'correo')) : ponMal('Escribe antes tu correo'));
  return (
    <Marco t="Entrar en la oficina">
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void haz(() => entraConCorreo(correo, clave)); }}>
        <Campo t="Correo">{(id) => <input id={id} type="email" autoComplete="username" required value={correo} onChange={(e) => ponCorreo(e.target.value)} />}</Campo>
        <Campo t="Contraseña">{(id) => <Clave id={id} auto="current-password" v={clave} pon={ponClave} />}</Campo>
        {mal && <Mal t={mal} />}
        <button className="b1" disabled={va}>{va ? 'Entrando' : 'Entrar'}</button>
      </form>
      <button className="enl" onClick={olvido}>He olvidado la contraseña</button>
      <div className="dos"><button className="b2" onClick={otro}>Soy técnico</button><button className="b2" onClick={pideAcceso}>Pedir acceso</button></div>
    </Marco>
  );
}
function PedirAcceso({ otro }: { otro: () => void }) {
  const [nombre, ponNombre] = useState(''), [correo, ponCorreo] = useState(''), [hecho, ponHecho] = useState(false), { mal, va, haz } = useEnvio();
  if (hecho) return <Marco t="Solicitud enviada" sub="La oficina la revisará. Cuando te den acceso recibirás una invitación."><button className="b2" onClick={otro}>Volver</button></Marco>;
  return (
    <Marco t="Pedir acceso"><form onSubmit={(e) => { e.preventDefault(); void haz(async () => { await pide('solicitud', { nombre, correo }); ponHecho(true); }); }}>
      <Campo t="Nombre y apellidos">{(id) => <input id={id} required maxLength={60} autoComplete="name" value={nombre} onChange={(e) => ponNombre(e.target.value)} />}</Campo>
      <Campo t="Correo">{(id) => <input id={id} type="email" required maxLength={120} autoComplete="email" value={correo} onChange={(e) => ponCorreo(e.target.value)} />}</Campo>
      {mal && <Mal t={mal} />}<button className="b1" disabled={va}>Enviar</button></form><button className="enl" onClick={otro}>Volver</button></Marco>
  );
}
function Invitacion({ codigo }: { codigo: string }) {
  const [i, ponI] = useState<{ nombre: string; acceso: string; correo?: string } | null>(null), [pin, ponPin] = useState(''), [uno, ponUno] = useState(''), [clave, ponClave] = useState(''), { mal, ponMal, va, haz } = useEnvio();
  useEffect(() => { void haz(async () => ponI(await pide('invitacion/ver', { codigo }))); }, [codigo]);
  const fin = () => ve('');
  if (!i) return mal ? <Marco t="Invitación"><Mal t={mal} /><button className="b2" onClick={fin}>Ir a la entrada</button></Marco> : <Marco t="Abriendo la invitación">{null}</Marco>;
  if (i.acceso === 'pin') return (
    <Marco t={`Hola, ${i.nombre.split(' ')[0]}`} sub={uno ? 'Repite el PIN' : 'Elige un PIN de 6 cifras'}>
      <Teclado v={pin} pon={ponPin} va={va} fin={(p) => {
        ponPin('');
        if (!uno) { ponMal(''); return ponUno(p); }
        ponUno('');
        if (p !== uno) return ponMal('No coinciden. Empieza otra vez');
        void haz(async () => { await aceptaInvitacion(codigo, { pin: p }); fin(); });
      }} />{mal && <Mal t={mal} />}</Marco>
  );
  return (
    <Marco t={`Hola, ${i.nombre.split(' ')[0]}`} sub="Elige una contraseña de al menos 10 caracteres"><form onSubmit={(e) => { e.preventDefault(); void haz(async () => { await aceptaInvitacion(codigo, { clave }); fin(); }); }}>
      <input type="email" autoComplete="username" value={i.correo ?? ''} readOnly aria-label="Correo" />
      <Campo t="Contraseña">{(id) => <Clave id={id} auto="new-password" min={10} v={clave} pon={ponClave} />}</Campo>
      {mal && <Mal t={mal} />}<button className="b1" disabled={va}>Entrar</button></form></Marco>
  );
}
export function Entrar() {
  const r = useRuta(), [modo, pon] = useState<'pin' | 'correo' | 'pedir'>(movil() ? 'pin' : matchMedia('(min-width:900px)').matches ? 'correo' : 'pin');
  if (r[0] === 'invitacion' && r[1]) return <Invitacion codigo={r[1]} />;
  if (modo === 'pedir') return <PedirAcceso otro={() => pon('correo')} />;
  return modo === 'pin' ? <ConPin otro={() => pon('correo')} /> : <ConCorreo otro={() => pon('pin')} pideAcceso={() => pon('pedir')} />;
}
export const SinAcceso = ({ sal }: { sal: () => void }) => <main className="entra"><Vacio i="candado" t="No tienes acceso" b="Salir" haz={sal}>Tu cuenta no está activa en ningún aeropuerto. Pídeselo a quien administra los permisos.</Vacio></main>;
