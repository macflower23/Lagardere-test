// La entrada, una para todos: correo y contraseña, solicitar acceso, recordar la contraseña y acceso de técnicos con PIN.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Ic, Tile, type Icono } from '../../iconos.tsx';
import { aceptaInvitacion, di, entraConCorreo, entraConPin, miraSolicitud, movil, pideConCorreo, pideConMovil, recuerdaClave, useEstado } from '../../nucleo.ts';
import { pide } from '../../api.ts';
import { ENTORNO } from '../../firebase.ts';
import { Ava, Campo, Hueco, Logo, Nota, Vacio } from '../../piezas.tsx';
import { abreCapa, quitaCapa, useRuta, ve, type Capa } from '../../ruta.ts';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, pila = (n: string) => n.split(' ')[0];
/** El título de lo último que se ha visto. Al cambiar de pantalla el foco va al nuevo: así se lee, y el tabulador empieza por arriba. */
let visto = '';
/** La portada: el logo arriba y debajo lo que toque. `mal` sale en el sitio de la frase: así el teclado no se mueve. La frase va en un sitio que se lee al cambiar: «Repite el PIN». */
function Marco({ i, t, sub, mal, vuelve, children }: { i?: Icono; t?: string; sub?: string; mal?: string; vuelve?: (() => void) | undefined; children: ReactNode }) {
  const yo = useRef<HTMLElement>(null);
  useEffect(() => { const h = yo.current?.querySelector('h1'), x = h?.textContent ?? ''; if (visto && x !== visto) h?.focus(); visto = x; });
  return (
    <main className="entra" ref={yo}><div>{ENTORNO !== 'produccion' && <b className="et max test">TEST</b>}
      <header><Logo /><p>Gestión de mantenimiento</p></header>
      {t ? <div className="ent-t">{i && <Tile n={i} />}<div><h1 tabIndex={-1} aria-describedby="ent-s ent-n">{t}</h1><div role="status" id="ent-s">{!mal && sub && <p className="sub">{sub}</p>}</div>{mal && <Mal t={mal} />}</div></div> : null}{children}
      {vuelve && <button type="button" className="ent-v" onClick={vuelve}><Ic n="izq" />Volver a la entrada</button>}</div></main>
  );
}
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
  return <span className="ent-o"><input id={id} type={vista ? 'text' : 'password'} autoComplete={auto} placeholder="••••••••" value={v} aria-invalid={mal} onChange={(e) => pon(e.target.value)} /><button type="button" aria-label={vista ? 'Ocultar la contraseña' : 'Ver la contraseña'} onClick={() => ponVista(!vista)}><Ic n={vista ? 'noojo' : 'ojo'} /></button></span>;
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

/* ---------- La portada y lo que se abre encima ---------- */
type Sitio = 'olvido' | 'pedir' | 'espera' | 'lista' | 'pin' | 'nombre' | 'elige' | 'repite';
/** Por dónde se va. Lo escrito, salvo el PIN y la contraseña, sigue ahí al volver a entrar. */
interface Ir { nombre: string; correo: string; ponNombre: (v: string) => void; ponCorreo: (v: string) => void; /** Abre algo encima, o vuelve a ello si ya está debajo */ va: (x: Sitio) => void; /** Solo eso encima de la portada */ solo: (x: Sitio) => void; vuelve: () => void }
/** Deja un paso en el historial mientras está puesto: «atrás» lo gasta y vuelve a lo de antes. */
function Paso({ atras }: { atras: () => void }) {
  const f = useRef(atras);
  f.current = atras;
  useLayoutEffect(() => { const c: Capa = { el: () => null, paso: true, cierra: () => { quitaCapa(c); f.current(); } }; abreCapa(c); return () => quitaCapa(c); }, []);
  return null;
}
function ConCorreo({ correo, ponCorreo, va: abre }: Ir) {
  const [clave, ponClave] = useState(''), { de, suelto, ponMal, va, haz } = useEnvio();
  const entra = (e: FormEvent) => { e.preventDefault(); if (!CORREO.test(correo.trim())) return ponMal('Escribe tu correo', 'correo'); if (!clave) return ponMal('Escribe tu contraseña', 'clave'); void haz(() => entraConCorreo(correo, clave), (t) => (t.startsWith('El correo') ? 'clave' : '')); };
  return (
    <Marco><h1 className="sr" tabIndex={-1}>Entrar</h1>
      <form noValidate onSubmit={entra}>
        <Campo t="Correo electrónico" mal={de('correo')}>{(id) => <input id={id} type="email" autoComplete="username" placeholder="correo@ejemplo.com" value={correo} aria-invalid={!!de('correo')} onChange={(e) => ponCorreo(e.target.value)} />}</Campo>
        <Campo t="Contraseña" mal={de('clave')}>{(id) => <Clave id={id} auto="current-password" v={clave} pon={ponClave} mal={!!de('clave')} />}</Campo>
        {suelto && <Mal t={suelto} />}
        <button className="b1" disabled={va} aria-busy={va}>{va ? 'Entrando' : 'Entrar'}</button>
      </form>
      <div className="ent-l"><button type="button" onClick={() => abre('olvido')}>¿Olvidaste la contraseña?</button><button type="button" onClick={() => abre('pedir')}>Solicitar acceso<Ic n="der" /></button></div>
      <button type="button" className="b2" onClick={() => abre(movil()?.pide ? 'espera' : enMovil())}><Ic n="llave" />Acceso de técnicos</button>
    </Marco>
  );
}
function Olvido({ correo, ponCorreo, vuelve }: Ir) {
  const [hecho, ponHecho] = useState(false), { de, ponMal, va, haz } = useEnvio();
  const envia = (e: FormEvent) => { e.preventDefault(); if (!CORREO.test(correo.trim())) return ponMal('Escribe tu correo', 'correo'); void haz(async () => { await recuerdaClave(correo); ponHecho(true); }); };
  return (
    <Marco i="candado" t="Contraseña olvidada" sub="Te mandamos un enlace para poner otra." vuelve={vuelve}>
      {hecho && <Nota i="correo" k="verde">Si ese correo tiene cuenta, le llega un mensaje. Mira también en el correo no deseado.</Nota>}
      <form noValidate onSubmit={envia}>
        <Campo t="Correo electrónico" mal={de('correo')}>{(id) => <input id={id} type="email" autoComplete="username" placeholder="correo@ejemplo.com" value={correo} aria-invalid={!!de('correo')} onChange={(e) => { ponHecho(false); ponCorreo(e.target.value); }} />}</Campo>
        <button className="b1" disabled={va} aria-busy={va}>{va ? 'Enviando' : 'Enviar enlace'}</button></form></Marco>
  );
}
function PedirAcceso({ nombre, ponNombre, correo, ponCorreo, vuelve }: Ir) {
  const [clave, ponClave] = useState(''), [hecho, ponHecho] = useState(false), { de, suelto, ponMal, va, haz } = useEnvio();
  if (hecho) return (
    <Marco><Vacio h1 i="ok" t="Solicitud enviada" b="Volver a la entrada" haz={vuelve}>Mira tu correo y confirma que la dirección es tuya. Cuando la oficina te dé acceso, entra con tu correo y tu contraseña. Si no la acepta, pide otra en «¿Olvidaste la contraseña?».</Vacio></Marco>
  );
  const envia = (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return ponMal('Escribe tu nombre', 'nombre');
    if (!CORREO.test(correo.trim())) return ponMal(correo.trim() ? 'El correo no es válido' : 'Escribe tu correo', 'correo');
    if (clave.length < 10) return ponMal('Tiene que tener al menos 10 caracteres', 'clave');
    void haz(async () => { await pideConCorreo(nombre.trim(), correo.trim(), clave); ponHecho(true); ponNombre(''); });
  };
  return (
    <Marco i="persona" t="Solicitar acceso" sub="Cuando la oficina lo apruebe, entrarás con estos datos." vuelve={vuelve}><form noValidate onSubmit={envia}>
      <Campo t="Nombre y apellidos" mal={de('nombre')}>{(id) => <input id={id} maxLength={60} autoComplete="name" value={nombre} aria-invalid={!!de('nombre')} onChange={(e) => ponNombre(e.target.value)} />}</Campo>
      <Campo t="Correo electrónico" mal={de('correo')}>{(id) => <input id={id} type="email" maxLength={120} autoComplete="username" placeholder="correo@ejemplo.com" value={correo} aria-invalid={!!de('correo')} onChange={(e) => ponCorreo(e.target.value)} />}</Campo>
      <Campo t="Contraseña" mal={de('clave')} ayuda="Al menos 10 caracteres">{(id) => <Clave id={id} auto="new-password" v={clave} pon={ponClave} mal={!!de('clave')} />}</Campo>
      {suelto && <Mal t={suelto} />}<button className="b1" disabled={va} aria-busy={va}>{va ? 'Enviando' : 'Enviar solicitud'}</button></form></Marco>
  );
}

/* ---------- Técnicos: el móvil, una vez aprobado, y su PIN ---------- */
/** Con qué se empieza en este móvil: con una sola persona, directo a su PIN. */
const enMovil = (): Sitio => { const n = movil()?.personas.length ?? 0; return n > 1 ? 'lista' : n ? 'pin' : 'nombre'; };
/** Elegir PIN: dos veces el mismo. */
function dosVeces(uno: { current: string }, empieza: (n: number, p?: string) => void, paso: number, ponMal: (t: string) => void, fin: (p: string) => void) {
  return (p: string) => {
    if (paso === 1) { ponMal(''); return empieza(2, p); }
    const igual = p === uno.current;
    empieza(1);
    if (!igual) return ponMal('No coinciden. Empieza otra vez');
    fin(p);
  };
}
/** `de`: quien ha olvidado su PIN. */
function PedirMovil({ de, en, nombre, ponNombre, va: abre, solo, vuelve }: Ir & { de: string; en: Sitio }) {
  const quien = de || nombre.trim(), [pin, ponPin] = useState(''), uno = useRef(''), { mal, de: falla, ponMal, va, haz } = useEnvio();
  useEffect(() => ponPin(''), [en]);
  if (en === 'nombre') return (
    <Marco i="llave" t="Acceso de técnicos" sub="Pide acceso desde este móvil. La oficina lo aprueba." vuelve={vuelve}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (!nombre.trim()) return ponMal('Escribe tu nombre', 'nombre'); ponMal(''); abre('elige'); }}>
        <Campo t="Nombre y apellidos" mal={falla('nombre')}>{(id) => <input id={id} maxLength={60} autoComplete="name" value={nombre} aria-invalid={!!falla('nombre')} onChange={(e) => ponNombre(e.target.value)} />}</Campo>
        <button className="b1">Elegir mi PIN</button></form></Marco>
  );
  return (
    <Marco i="llave" t={`Hola, ${pila(quien)}`} sub={va ? 'Enviando…' : en === 'repite' ? 'Repite el PIN' : `Elige ${de ? 'un PIN nuevo' : 'tu PIN'} de 6 cifras`} mal={mal} vuelve={vuelve}>
      <Teclado v={pin} pon={ponPin} va={va} fin={(p) => { ponPin(''); dosVeces(uno, (n, x = '') => { uno.current = x; abre(n === 2 ? 'repite' : 'elige'); }, en === 'repite' ? 2 : 1, ponMal, (x) => void haz(async () => { await pideConMovil(quien, x); ponNombre(''); solo('espera'); }))(p); }} /></Marco>
  );
}
/** Pregunta sola cada poco mientras se mira, y no más de un cuarto de hora: después, con el botón. */
function Espera({ vuelve, otros, otra, dada }: { vuelve: () => void; otros: (() => void) | undefined; otra: () => void; dada: (uid: string) => void }) {
  const p = movil()?.pide, [no, ponNo] = useState(false), { mal, va, haz } = useEnvio(), veces = useRef(0);
  const mira = async () => { const r = await miraSolicitud(); if (r.estado === 'dada') { di('Ya tienes acceso. Entra con tu PIN'); dada(r.uid); } else if (r.estado === 'no') ponNo(true); };
  useEffect(() => {
    if (no) return;
    const pasa = () => { if (document.visibilityState === 'visible' && veces.current++ < 60) void mira().catch(() => {}); };
    pasa();
    const t = setInterval(pasa, 15_000);
    document.addEventListener('visibilitychange', pasa);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', pasa); };
  }, [no]);
  if (no || !p) return <Marco vuelve={vuelve}><Vacio h1 i="candado" t="No se ha aprobado" b="Pedirlo otra vez" haz={otra}>La oficina no ha dado acceso a este móvil. Habla con ella antes de volver a pedirlo.</Vacio></Marco>;
  return (
    <Marco i="hora" t="Esperando a la oficina" sub={`${p.nombre}, tu solicitud está enviada.`} vuelve={vuelve}>
      <div className="ent-n" id="ent-n"><span>Tu número</span><b>{p.codigo}</b><p>Díselo a la oficina: verán el mismo junto a tu nombre.</p></div>
      {mal && <Mal t={mal} />}
      <button type="button" className="b1" disabled={va} aria-busy={va} onClick={() => void haz(mira)}>{va ? 'Comprobando' : 'Comprobar ahora'}</button>
      {otros && <button type="button" className="b2" onClick={otros}>Entrar con otra persona</button>}</Marco>
  );
}
function Tecnico({ en, ...ir }: Ir & { en: Sitio }) {
  const { va: abre, solo, vuelve } = ir, l = movil()?.personas ?? [], [uid, ponUid] = useState(''), [olvido, ponOlvido] = useState(''), yo = l.find((p) => p.uid === uid) ?? (l.length === 1 ? l[0] : undefined);
  if (en === 'espera') return <Espera vuelve={vuelve} otros={l.length ? () => abre(enMovil()) : undefined} otra={() => { ponOlvido(''); solo('nombre'); }} dada={(u) => { ponUid(u); solo('pin'); }} />;
  if (en === 'pin' && yo) return <Pin key={yo.uid} yo={yo} vuelve={vuelve} olvida={() => { ponOlvido(yo.nombre); abre('elige'); }} otro={() => abre('lista')} />;
  if (l.length && (en === 'lista' || en === 'pin')) return (
    <Marco i="llave" t="Acceso de técnicos" sub="¿Quién eres?" vuelve={vuelve}><div className="filas">{l.map((p) => <button type="button" key={p.uid} className="ent-p" onClick={() => { ponUid(p.uid); abre('pin'); }}><Ava n={p.nombre} /><span className="una"><b className="una">{p.nombre}</b>{p.donde && l.some((x) => x !== p && x.nombre === p.nombre) && <small className="una">{p.donde}</small>}</span><Ic n="der" /></button>)}</div>
      {movil()?.pide ? <button type="button" className="b2" onClick={() => abre('espera')}><Ic n="hora" />Ver mi solicitud</button> : <button type="button" className="b2" onClick={() => { ponOlvido(''); abre('nombre'); }}><Ic n="mas" />No estoy en la lista</button>}</Marco>
  );
  return <PedirMovil {...ir} de={olvido} en={en === 'elige' || en === 'repite' ? en : 'nombre'} />;
}
function Pin({ yo, vuelve, olvida, otro }: { yo: { uid: string; nombre: string }; vuelve: () => void; olvida: () => void; otro: () => void }) {
  const [pin, ponPin] = useState(''), { mal, va, haz } = useEnvio();
  return (
    <Marco i="llave" t={`Hola, ${pila(yo.nombre)}`} sub={va ? 'Entrando…' : 'Escribe tu PIN'} mal={mal} vuelve={vuelve}>
      <Teclado v={pin} pon={ponPin} va={va} fin={(p) => haz(async () => { try { await entraConPin(yo.uid, p); } finally { ponPin(''); } })} />
      <div className="ent-l"><button type="button" onClick={olvida}>¿Olvidaste el PIN?</button><button type="button" onClick={otro}>No soy yo<Ic n="der" /></button></div>
    </Marco>
  );
}
/** Solo el primer jefe de proyecto, al montar la app: todavía no hay nadie que apruebe su solicitud. */
function Invitacion({ codigo }: { codigo: string }) {
  const [i, ponI] = useState<{ nombre: string; acceso: string; correo?: string } | null>(null), [pin, ponPin] = useState(''), uno = useRef(''), [paso, ponPaso] = useState(1), [clave, ponClave] = useState(''), { mal, de, suelto, ponMal, va, haz } = useEnvio();
  useEffect(() => { void haz(async () => ponI(await pide('invitacion/ver', { codigo }))); }, [codigo]);
  const fin = () => ve(''), empieza = (n: number, p = '') => { uno.current = p; ponPaso(n); };
  if (!i) return mal ? <Marco><Vacio h1 mal i="alerta" t="No se puede abrir la invitación" b="Ir a la entrada" haz={fin}>{mal}</Vacio></Marco> : <Marco t="Abriendo la invitación"><Hueco altos={[52, 52, 56]} /></Marco>;
  if (i.acceso === 'pin') return (
    <Marco t={`Hola, ${pila(i.nombre)}`} sub={va ? 'Entrando…' : paso === 2 ? 'Repite el PIN' : 'Elige un PIN de 6 cifras'} mal={mal}>
      <Teclado v={pin} pon={ponPin} va={va} fin={(p) => { ponPin(''); dosVeces(uno, empieza, paso, ponMal, (x) => void haz(async () => { await aceptaInvitacion(codigo, { pin: x }); fin(); }))(p); }} /></Marco>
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
  const r = useRuta(), [pasos, pon] = useState<Sitio[]>([]), [nombre, ponNombre] = useState(''), [correo, ponCorreo] = useState(''), en = pasos.at(-1);
  if (r[0] === 'invitacion' && r[1]) return <Invitacion codigo={r[1]} />;
  // Si al contestar el servidor ya se ha vuelto a la portada, no se abre nada encima.
  const ir: Ir = { nombre, ponNombre, correo, ponCorreo, va: (x) => pon((p) => (p.includes(x) ? p.slice(0, p.indexOf(x) + 1) : [...p, x])), solo: (x) => pon((p) => (p.length ? [x] : p)), vuelve: () => pon([]) };
  return <>{pasos.map((_, i) => <Paso key={i} atras={() => pon(pasos.slice(0, i))} />)}{!en ? <ConCorreo {...ir} /> : en === 'olvido' ? <Olvido {...ir} /> : en === 'pedir' ? <PedirAcceso {...ir} /> : <Tecnico {...ir} en={en} />}</>;
}
/** Dentro, pero sin permisos: o la solicitud sigue sin aprobar, o le han quitado el acceso. En cuanto se lo den, entra solo. */
export const SinAcceso = ({ sal }: { sal: () => void }) => {
  const s = useEstado();
  return <Marco>{s.yo ? <Vacio h1 i="candado" t="No tienes acceso" b="Salir" haz={sal}>Tu cuenta no está activa en ningún aeropuerto. Pídeselo a quien administra los permisos.</Vacio>
    : <Vacio h1 i="hora" t="Tu acceso está pendiente" b="Salir" haz={sal}>La oficina todavía no te lo ha dado. En cuanto lo apruebe, esta pantalla se abre sola.</Vacio>}</Marco>;
};
