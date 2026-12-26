// Medir la altura de la hierba de una zona. Lo abren Revisiones, el plano y el técnico.
import { useState } from 'react';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { ALTURA, CATEGORIA, LABOR, situa, tituloLabor, type Zona } from '../../../comun/vegetacion.ts';
import { Ic } from '../../iconos.tsx';
import { nuevoId, opera, useEstado } from '../../nucleo.ts';
import { Campo, Dialogo } from '../../piezas.tsx';
import { aSuTarjeta } from '../../piezas/foco.ts';
import { diHecho } from '../estados.tsx';

/** Lo más alto que se admite, en cm. */
const TOPE = 500;
/** Apuntar la altura media de una zona. Queda en su historial y en el RGS02. Según se escribe, dice si pasa del límite. */
export function Medir({ z, cierra }: { z: Zona; cierra: () => void }) {
  const s = useEstado(), limite = situa(z, s.hoy, s.cfgVeg).limite, [t, pon] = useState(''), [dia, ponDia] = useState(s.hoy), [mal, ponMal] = useState<{ cm?: string; dia?: string }>({}), [va, ponVa] = useState(false);
  const cm = t.trim() ? leeNumero(t) : null, vale = cm !== null && cm >= 0 && cm <= TOPE, pasa = vale && cm > limite;
  const guarda = async (fuera: () => void) => {
    if (va) return;
    const m = !vale ? { cm: `Escribe la altura en cm, entre 0 y ${TOPE}` } : !dia ? { dia: 'Hace falta el día' } : dia > s.hoy ? { dia: 'No puede ser una fecha futura' } : null;
    if (m) { ponMal(m); return document.getElementById(m.cm ? 'med-cm' : 'med-dia')?.focus(); }
    ponVa(true);
    const id = nuevoId();
    if (!(await opera('crear', id, { modulo: 'vegetacion', titulo: tituloLabor('altura', z), descripcion: '', lugar: CATEGORIA[z.categoria], zona: z.nombre, categoria: LABOR.altura.nombre, previsto: dia, hora: '', tecnicos: {}, labor: 'altura', zonaId: z.id }))) { ponVa(false); return ponMal({ cm: 'No se ha podido guardar' }); }
    await opera('responder', id, { bloque: ALTURA, valor: cm, antes: null });
    await opera('completar', id, dia === s.hoy ? {} : { dia });
    diHecho(`${z.codigo}: ${numero(cm!)} cm`, 'ok', { nombre: 'Deshacer', id: z.id, que: `${z.codigo}, ${numero(cm!)} cm`, haz: () => void opera('baja', id, { motivo: 'Deshacer' }) });
    fuera();
    aSuTarjeta(z.id);
  };
  const dice = <span role="status" className={`med-l${vale ? (pasa ? ' t-rojo' : ' t-verde') : ''}`}>{vale ? <><Ic n={pasa ? 'alerta' : 'ok'} />{pasa ? 'Sobre el límite' : 'Dentro del límite'}: {numero(cm)} de {limite} cm</> : <><Ic n="info" />El límite es {limite} cm</>}</span>;
  return (
    <Dialogo t="Altura de la vegetación" i="regla" c="verde" texto={`${z.codigo} ${z.nombre}`} cierra={cierra} sucia={!!t || dia !== s.hoy} manda={(fuera) => void guarda(fuera)}>{(_, cancela) => ({
      cuerpo: <><Campo t="Altura media, en cm" id="med-cm" mal={mal.cm} ayuda={dice}>{(id) => <input id={id} type="text" inputMode="decimal" autoFocus autoComplete="off" maxLength={6} value={t} aria-invalid={!!mal.cm} onChange={(e) => { ponMal({}); pon(e.target.value); }} />}</Campo>
        <Campo t="Día" id="med-dia" mal={mal.dia}>{(id) => <input id={id} type="date" max={s.hoy} value={dia} aria-invalid={!!mal.dia} onChange={(e) => { ponMal({}); ponDia(e.target.value); }} />}</Campo></>,
      pie: <><button type="button" className="b2" onClick={cancela}>Cancelar</button><button className="b1" aria-busy={va}>Guardar</button></>,
    })}</Dialogo>
  );
}
