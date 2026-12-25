// Medir la altura de la hierba de una zona. Lo abren Revisiones, el plano y el técnico.
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { ALTURA, CATEGORIA, LABOR, situa, tituloLabor, type Zona } from '../../../comun/vegetacion.ts';
import { di, nuevoId, opera, useEstado } from '../../nucleo.ts';
import { Formulario } from '../../piezas.tsx';

/** Apuntar la altura media de una zona. Queda en su historial y en el RGS02. */
export function Medir({ z, cierra }: { z: Zona; cierra: () => void }) {
  const s = useEstado(), limite = situa(z, s.hoy, s.cfgVeg).limite;
  const haz = async (v: Record<string, string>) => {
    const cm = leeNumero(v.cm!), id = nuevoId();
    if (cm === null || cm < 0 || cm > 500) return 'La altura no es válida';
    if (v.dia! > s.hoy) return 'No puede ser una fecha futura';
    if (!(await opera('crear', id, { modulo: 'vegetacion', titulo: tituloLabor('altura', z), descripcion: '', lugar: CATEGORIA[z.categoria], zona: z.nombre, categoria: LABOR.altura.nombre, previsto: v.dia!, hora: '', tecnicos: {}, labor: 'altura', zonaId: z.id }))) return 'No se ha podido guardar';
    await opera('responder', id, { bloque: ALTURA, valor: cm, antes: null });
    await opera('completar', id, v.dia === s.hoy ? {} : { dia: v.dia! });
    di(`${z.codigo}: ${numero(cm)} cm`, 'ok', { nombre: 'Deshacer', haz: () => void opera('baja', id, { motivo: 'Deshacer' }) });
    return '';
  };
  return <Formulario t="Altura de la vegetación" i="regla" texto={`${z.codigo} ${z.nombre}. Límite, ${limite} cm.`} b="Guardar" cierra={cierra} campos={[{ k: 'cm', t: 'Altura media, en cm', tipo: 'numero', max: 6 }, { k: 'dia', t: 'Día', tipo: 'fecha', v: s.hoy }]} haz={haz} />;
}
