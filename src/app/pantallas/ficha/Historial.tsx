// Todo lo que ha pasado con una actuación. Va plegado: se pide al abrirlo.
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { conHora, diaDe, enCorto } from '../../../comun/fechas.ts';
import type { Movimiento } from '../../../comun/tipos.ts';
import { db } from '../../firebase.ts';
import { Ic } from '../../iconos.tsx';
import { puedo, useEstado, type Vista } from '../../nucleo.ts';

export function Historial({ t, abierto = false }: { t: Vista; abierto?: boolean }) {
  const s = useEstado(), [ver, ponVer] = useState(abierto), [l, pon] = useState<Movimiento[] | null | 'error'>(null);
  useEffect(() => {
    if (!ver) return;
    let vive = true;
    // Quien no ve importes solo puede pedir los movimientos que no llevan ninguno.
    const q = query(collection(db, `aeropuertos/${s.ap}/historial`), where('trabajo', '==', t.id), where('modulo', '==', t.modulo), ...(puedo('importes', s) ? [] : [where('reservado', '==', false)]), orderBy('en', 'desc'));
    getDocs(q).then((d) => vive && pon(d.metadata.fromCache && d.empty ? 'error' : d.docs.map((x) => x.data() as Movimiento)), () => vive && pon('error'));
    return () => { vive = false; };
  }, [ver, t.id, t.version, s.enLinea]);
  return (
    <><button type="button" className="pleg" aria-expanded={ver} onClick={() => ponVer(!ver)}><Ic n="hora" /><span>Historial</span><Ic n={ver ? 'arriba' : 'abajo'} /></button>
      {ver && <ul className="hist">{l === 'error' ? <li>El historial necesita conexión.</li> : !l ? <li role="status">Cargando</li> : !l.length ? <li>Sin movimientos.</li> : l.map((m) => (
        <li key={m.id}>{m.cambios.map((c, i) => <p key={i}>{c.campo}{c.antes && c.despues ? <>: <s>{c.antes}</s> {c.despues}</> : c.despues || c.antes ? `: ${c.despues || c.antes}` : ''}</p>)}
          <small>{m.nombre} · {enCorto(diaDe(m.movil ?? m.en))}{conHora(m.movil ?? m.en, ', ')}</small></li>))}</ul>}</>
  );
}
