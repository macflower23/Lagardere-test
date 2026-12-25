// Configuración › Envíos: lo que aún no ha salido de este aparato y lo que se ha rechazado.
import { useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { enTexto, NOMBRE_CAMPO, type TipoOp } from '../../../comun/operaciones.ts';
import type { Envio } from '../../cola.ts';
import { Ic } from '../../iconos.tsx';
import { descarta, ponLoMio, reintenta, trabajos, useEstado } from '../../nucleo.ts';
import { Pregunta, Vacio } from '../../piezas.tsx';

const QUE: Record<TipoOp, string> = { crear: 'Trabajo nuevo', editar: 'Cambio de datos', estado: 'Cambio de estado', completar: 'Trabajo completado', reabrir: 'Trabajo reabierto', resuelto: 'Fecha de resolución', comentar: 'Mensaje', borrarComentario: 'Mensaje borrado', foto: 'Foto', quitarFoto: 'Foto quitada', sinFoto: 'Motivo sin foto', responder: 'Respuesta de la ficha', baja: 'Baja', recuperar: 'Recuperación', parte: 'Horas y nota', gastar: 'Material usado', tabla: 'Casillas de la tabla', pintar: 'Desbroce marcado' };
export function ListaEnvios() {
  const s = useEstado(), ts = trabajos(s), [quita, ponQuita] = useState<Envio | null>(null);
  if (!s.envios.length) return <p className="nada">Todo enviado.</p>;
  const viejo = Date.now() - Math.min(...s.envios.map((x) => x.creado)) > 86_400_000;
  return (
    <>{viejo && <p className="nota i c p-rojo"><Ic n="alerta" />Hay algo sin enviar desde ayer</p>}
      {s.envios.map((x) => {
        const mal = x.estado === 'rechazado', c = x.conflictos ?? [], t = ts.find((y) => y.id === x.op.trabajo), nom = x.op.tipo === 'crear' ? x.op.datos.titulo : t?.titulo;
        return (
          <div className={`msg ${mal ? 'fallo' : ''}`} key={x.orden}><p><b>{QUE[x.op.tipo]}</b><span>{momentoCorto(x.op.momento)}</span></p>{nom && <p>{nom}</p>}
            {mal ? <><p className="mal">{x.mensaje}</p>
              {c.map((k) => <dl className="choque" key={k.campo}><dt>{NOMBRE_CAMPO[k.campo as never] ?? k.campo} de {k.por}</dt><dd>{enTexto(k.campo, k.actual) || 'Vacío'}</dd><dt>Lo tuyo</dt><dd>{enTexto(k.campo, k.mio) || 'Vacío'}</dd></dl>)}
              <div className="dos">{c.length ? <><button className="b2" onClick={() => void descarta(x)}>Dejar lo suyo</button><button className="b1" onClick={() => void ponLoMio(x)}>Poner lo mío</button></> : <><button className="b2" onClick={() => ponQuita(x)}>Descartar</button><button className="b1" onClick={() => void reintenta(x.op.trabajo)}>Reintentar</button></>}</div></>
              : <p className="espera"><Ic n="nube" />{s.enLinea ? 'Enviando' : 'Guardado en el móvil'}</p>}</div>
        );
      })}
      <button className="b2" onClick={() => void reintenta()}><Ic n="nube" />Enviar ahora</button>
      {quita && <Pregunta t="¿Descartar este envío?" texto="Se borra de este móvil y no llegará a la oficina. No se puede deshacer." b="Descartar" haz={() => void descarta(quita)} cierra={() => ponQuita(null)} />}</>
  );
}
/** La sección, con su total. */
export function Envios() {
  const s = useEstado(), n = (k: Envio['estado']) => s.envios.filter((x) => x.estado === k).length;
  return s.envios.length ? <><p className="nota i"><Ic n="nube" /><span>{n('rechazado') ? `${n('rechazado')} por mirar y ${s.envios.length - n('rechazado')} que saldrán solos` : 'Salen solos en cuanto haya conexión'}</span></p><ListaEnvios /></> : <Vacio i="nubeok" t="Todo enviado">No queda nada pendiente en este aparato.</Vacio>;
}
