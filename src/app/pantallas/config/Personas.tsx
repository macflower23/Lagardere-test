import { useCallback, useEffect, useState } from 'react';
import { enCorto, diaDe } from '../../../comun/fechas.ts';
import { MODULO, PERFIL, PERFILES, PERMISO, PERMISOS, type Miembro, type Perfil } from '../../../comun/permisos.ts';
import { FalloApi } from '../../api.ts';
import { Ic, Tile } from '../../iconos.tsx';
import { di, pideSeguro, useEstado } from '../../nucleo.ts';
import { Apt, Campo, Hoja, HuecoPc, llano, Pil, Pregunta, Seg, Vacio } from '../../piezas.tsx';
import { Barra, Buscador } from '../comun.tsx';
import { Qr } from '../entrada/Qr.tsx';

interface P extends Miembro { uid: string; correo: string; acceso: 'pin' | 'correo'; segundo: boolean }
interface Solicitud { id: string; nombre: string; correo: string; en: string }
const NUEVA = (): Partial<P> & Miembro => ({ nombre: '', perfil: 'tecnico', activo: true, modulos: [], permisos: PERFIL.tecnico.permisos });

function Casillas<T extends string>({ l, v, pon }: { l: readonly (readonly [T, string])[]; v: T[]; pon: (v: T[]) => void }) {
  return <ul className="casillas">{l.map(([k, t]) => <li key={k}><label><input type="checkbox" checked={v.includes(k)} onChange={(e) => pon(e.target.checked ? [...v, k] : v.filter((x) => x !== k))} /><span>{t}</span></label></li>)}</ul>;
}
function Invitacion({ codigo, nombre, cierra }: { codigo: string; nombre: string; cierra: () => void }) {
  const url = `${location.origin}/#/invitacion/${codigo}`;
  const copia = () => navigator.clipboard.writeText(url).then(() => di('Invitación copiada', 'copiar'), () => di('No se ha podido copiar', 'alerta'));
  return (
    <Hoja t="Invitación" sub={nombre} cierra={cierra} pie={<button className="b1" onClick={() => (navigator.share ? void navigator.share({ title: 'Saidres', text: `Acceso a Saidres para ${nombre}`, url }).catch(() => {}) : void copia())}><Ic n="env" />Enviar invitación</button>}>
      <Apt i="movil" t="Que la abra en su móvil"><Qr t={url} que={`Invitación para ${nombre}`} /><p className="que">Sirve una sola vez y caduca en 7 días. Quien la abra entra con esta cuenta: dásela solo a {nombre}.</p><button className="b2" onClick={copia}><Ic n="copiar" />Copiar enlace</button></Apt></Hoja>
  );
}
function Editor({ p, cierra, fin }: { p: Partial<P> & Miembro & { solicitud?: string }; cierra: () => void; fin: (inv?: { codigo: string; nombre: string }) => void }) {
  const s = useEstado(), mods = s.aeropuertos[s.ap]?.modulos ?? [], [d, pon] = useState(p.uid ? p : { ...p, modulos: p.modulos.length ? p.modulos : [...mods] }), [mal, ponMal] = useState(''), [va, ponVa] = useState(false), [baja, ponBaja] = useState(false), yo = p.uid === s.yo?.uid;
  const haz = async (f: () => Promise<void>) => { if (va) return; ponVa(true); ponMal(''); try { await f(); } catch (e) { if ((e as FalloApi).motivo !== 'cancelado') ponMal((e as Error).message); } finally { ponVa(false); } };
  const guarda = () => haz(async () => {
    const r = await pideSeguro<{ uid: string; invitacion?: string }>('persona/guardar', { ap: s.ap, uid: p.uid, solicitud: p.solicitud, correo: d.perfil === 'tecnico' && !d.correo ? '' : d.correo, miembro: { nombre: d.nombre, perfil: d.perfil, activo: true, modulos: d.modulos, permisos: d.permisos } });
    di(p.uid ? 'Permisos guardados' : 'Persona dada de alta');
    fin(r.invitacion ? { codigo: r.invitacion, nombre: d.nombre } : undefined);
  });
  return (
    <><Hoja t={p.uid ? p.nombre : 'Nueva persona'} sub={s.aeropuertos[s.ap]?.nombre} cierra={cierra} pie={yo ? <p className="nada">Tus permisos los tiene que cambiar otra persona.</p> : <button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />{p.uid ? (p.activo ? 'Guardar permisos' : 'Volver a dar acceso') : 'Dar de alta'}</button>}>
      <Apt i="persona" t="Persona"><Campo t="Nombre y apellidos">{(id) => <input id={id} value={d.nombre} maxLength={60} disabled={yo} autoComplete="off" onChange={(e) => pon({ ...d, nombre: e.target.value })} />}</Campo>
        <Campo t={d.perfil === 'tecnico' ? 'Correo (si no usa PIN)' : 'Correo'}>{(id) => <input id={id} type="email" value={d.correo ?? ''} disabled={!!p.uid} autoComplete="off" onChange={(e) => pon({ ...d, correo: e.target.value })} />}</Campo></Apt>
      <Apt i="candado" t="Perfil"><Seg<Perfil> nombre="Perfil" c="perfil" v={d.perfil} pon={(k) => !yo && pon({ ...d, perfil: k, permisos: [...PERFIL[k].permisos] })} ops={PERFILES.map((k) => [k, k === 'jefe' ? 'Jefe' : PERFIL[k].nombre] as const)} /></Apt>
      <Apt i="lista" t="Qué ve" c="filas"><Casillas l={mods.map((m) => [m, MODULO[m].nombre] as const)} v={d.modulos} pon={(modulos) => !yo && pon({ ...d, modulos })} /></Apt>
      <Apt i="ok" t="Qué puede hacer" c="filas"><Casillas l={PERMISOS.map((k) => [k, PERMISO[k]] as const)} v={d.permisos} pon={(permisos) => !yo && pon({ ...d, permisos })} /></Apt>
      {mal && <p className="nota i c p-rojo" role="alert">{mal}</p>}
      {p.uid && !yo && p.activo && <div className="dos gestion"><button className="b2" disabled={va} onClick={() => void haz(async () => fin({ codigo: (await pideSeguro<{ invitacion: string }>('persona/invitar', { ap: s.ap, uid: p.uid })).invitacion, nombre: p.nombre }))}><Ic n="movil" />Otra invitación</button><button className="b2" onClick={() => ponBaja(true)}><Ic n="borrar" />Quitar acceso</button></div>}
    </Hoja>
      {baja && <Pregunta t={`¿Quitar el acceso a ${p.nombre}?`} texto="Deja de entrar al momento. Lo que hizo se conserva." b="Quitar" haz={() => void haz(async () => { await pideSeguro('persona/baja', { ap: s.ap, uid: p.uid }); di('Acceso quitado', 'candado'); fin(); })} cierra={() => ponBaja(false)} />}</>
  );
}
export function Personas() {
  const s = useEstado(), [l, pon] = useState<{ personas: P[]; solicitudes: Solicitud[] } | null>(null), [mal, ponMal] = useState(''), [q, ponQ] = useState(''), [ed, ponEd] = useState<(Partial<P> & Miembro & { solicitud?: string }) | null>(null), [inv, ponInv] = useState<{ codigo: string; nombre: string } | null>(null);
  const carga = useCallback(() => { ponMal(''); pideSeguro<{ personas: P[]; solicitudes: Solicitud[] }>('persona/lista', { ap: s.ap }).then(pon, (e) => ponMal((e as Error).message)); }, [s.ap]);
  useEffect(carga, [carga]);
  const V = (l?.personas ?? []).filter((p) => llano(`${p.nombre} ${p.correo} ${PERFIL[p.perfil].nombre}`).includes(llano(q))).sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <><Barra t={`Personas en ${s.aeropuertos[s.ap]?.nombre ?? s.ap}`}><Buscador v={q} pon={ponQ} que="Buscar personas" /><button className="b1" onClick={() => ponEd(NUEVA())}><Ic n="mas" />Nueva persona</button></Barra>
      <div className="zona-l">{mal ? <Vacio i="candado" t="No se puede enseñar la lista" b="Volver a intentar" haz={carga}>{mal}</Vacio> : !l ? <HuecoPc /> : <div className="gente-v">
        {l.solicitudes.map((x) => <div className="caja it b-ambar fija" key={x.id}><Tile n="correo" c="p" /><span className="l1 sola"><strong>{x.nombre}</strong></span><Pil c="ambar">Pide acceso</Pil><span className="l2 una"><span className="chip"><Ic n="correo" /><span>{x.correo}</span></span><span className="chip"><Ic n="plan" /><span>{enCorto(diaDe(x.en))}</span></span></span>
          <span className="l3 acc"><button onClick={() => pideSeguro('solicitud/descartar', { ap: s.ap, id: x.id }).then(carga, (e) => di(e.message, 'alerta'))}>Descartar</button><button onClick={() => ponEd({ ...NUEVA(), solicitud: x.id, nombre: x.nombre, correo: x.correo, perfil: 'oficina', permisos: [...PERFIL.oficina.permisos] })}>Dar acceso</button></span></div>)}
        {V.map((p) => <button key={p.uid} className={`caja it b-${p.activo ? 'verde' : 'gris'}`} onClick={() => ponEd(p)}><Tile n="persona" c="p" /><span className="l1 sola"><strong>{p.nombre}</strong></span><Pil c={p.activo ? 'verde' : 'gris'}>{p.activo ? 'Con acceso' : 'Sin acceso'}</Pil>
          <span className="l2 una"><span className="chip si"><Ic n="candado" /><span>{p.perfil === 'jefe' ? 'Jefe' : PERFIL[p.perfil].nombre}</span></span><span className="chip"><Ic n={p.acceso === 'pin' ? 'movil' : 'correo'} /><span>{p.acceso === 'pin' ? 'PIN en su móvil' : p.correo}</span></span></span><span className="l3 der">{p.modulos.length} {p.modulos.length === 1 ? 'módulo' : 'módulos'}</span></button>)}
        {!V.length && <p className="nada">Nadie coincide.</p>}</div>}</div>
      {ed && <Editor key={ed.uid ?? 'nueva'} p={ed} cierra={() => ponEd(null)} fin={(i) => { ponEd(null); if (i) ponInv(i); carga(); }} />}
      {inv && <Invitacion {...inv} cierra={() => ponInv(null)} />}</>
  );
}
