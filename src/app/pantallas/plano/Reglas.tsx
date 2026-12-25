// Las reglas de desbroce. Se abren desde el plano y desde Configuración › Límites.
import { useState } from 'react';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { CATEGORIA, CATEGORIAS_Z } from '../../../comun/vegetacion.ts';
import { Ic } from '../../iconos.tsx';
import { useEstado } from '../../nucleo.ts';
import { Apt, Campo, Hoja } from '../../piezas.tsx';
import { manda } from '../../vivo.ts';

/** Los límites y plazos con que se decide cómo está una zona. */
export function Reglas({ cierra }: { cierra: () => void }) {
  const s = useEstado(), c = s.cfgVeg, [d, pon] = useState<Record<string, string>>(() => ({ caduca: String(c.caduca), aviso: String(c.aviso), freno: String(c.freno), giro: numero(c.mapa.giro), resto: String(c.limites.resto), ...Object.fromEntries(CATEGORIAS_Z.map((k) => [k, c.limites[k] === undefined ? '' : String(c.limites[k])])) })), [mal, ponMal] = useState(''), [va, ponVa] = useState(false), [version] = useState(c.version);
  const N = (k: string, t: string, u: string, vacio = false) => <Campo key={k} t={t}>{(id) => <span className="unid"><input id={id} inputMode="decimal" autoComplete="off" value={d[k]} placeholder={vacio ? d.resto : ''} onChange={(e) => { ponMal(''); pon({ ...d, [k]: e.target.value }); }} /><b>{u}</b></span>}</Campo>;
  const guarda = async () => {
    const n = (k: string) => leeNumero(d[k]!);
    ponVa(true);
    const m = await manda('reglas/guardar', { version, reglas: { caduca: n('caduca'), aviso: n('aviso'), freno: n('freno'), limites: { resto: n('resto'), ...Object.fromEntries(CATEGORIAS_Z.filter((k) => d[k]!.trim()).map((k) => [k, n(k)])) }, mapa: { ...c.mapa, giro: n('giro') } } }, 'Reglas guardadas');
    ponVa(false);
    if (m) ponMal(m); else cierra();
  };
  return (
    <Hoja t="Reglas" sub="Deciden el color de cada zona" cierra={cierra} pie={<button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar</button>}>
      {mal && <p className="nota i c p-rojo alto" role="alert"><Ic n="alerta" />{mal}</p>}
      <Apt i="hora" t="Plazos">{N('caduca', 'Lo desbrozado cuenta durante', 'días')}{N('aviso', 'Avisar antes', 'días')}{N('freno', 'Preguntar si se repite antes de', 'días')}</Apt>
      <Apt i="regla" t="Altura máxima">{N('resto', 'Todas, salvo las de abajo', 'cm')}<div className="dos rejilla">{CATEGORIAS_Z.filter((k) => k !== 'vallado').map((k) => N(k, CATEGORIA[k], 'cm', true))}</div></Apt>
      <Apt i="mapa" t="Plano">{N('giro', 'Giro para ver la pista en horizontal', 'grados')}</Apt>
    </Hoja>
  );
}
