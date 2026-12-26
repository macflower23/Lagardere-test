import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Trabajo } from '../../src/comun/tipos.ts';

// La base de datos, a mano: cada lectura queda apuntada y contesta cuando lo dice la prueba.
type Oye = { ruta: string; da: (x: unknown) => void; falla: (e: unknown) => void; viva: boolean };
const oyen: Oye[] = [];
let entra: (u: { uid: string } | null) => Promise<void>;
vi.mock('firebase/auth', () => ({ onAuthStateChanged: (_: unknown, f: typeof entra) => { entra = f; }, signInWithCustomToken: vi.fn(), signInWithEmailAndPassword: vi.fn(), sendPasswordResetEmail: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  collection: (_: unknown, r: string) => ({ ruta: r }),
  doc: (a: { ruta?: string }, r: string) => ({ ruta: a.ruta ? `${a.ruta}/${r}` : r }),
  where: (...x: unknown[]) => x.join(' '), orderBy: () => '', limit: () => '',
  query: (c: { ruta: string }, ...f: string[]) => ({ ruta: [c.ruta, ...f].join('|') }),
  onSnapshot: (q: { ruta: string }, ...r: unknown[]) => { const [da, falla] = r.filter((x) => typeof x === 'function') as [Oye['da'], Oye['falla']], o = { ruta: q.ruta, da, falla, viva: true }; oyen.push(o); return () => { o.viva = false; }; },
  disableNetwork: () => Promise.resolve(), enableNetwork: () => Promise.resolve(),
}));
vi.mock('../../src/app/firebase.ts', () => ({ auth: {}, db: {}, confirmaCorreo: vi.fn(), olvida: vi.fn() }));

const T = (id: string, x: Partial<Trabajo> = {}) => ({ id, modulo: 'vegetacion', titulo: id, estado: 'previsto', abierto: true, previsto: '2026-12-26', tecnicos: {}, version: 1, ...x }) as unknown as Trabajo;
const uno = (d: unknown, fromCache = false) => ({ id: '', exists: () => !!d, data: () => d, metadata: { fromCache } });
const lista = (l: { id: string }[]) => ({ docs: l.map((x) => ({ id: x.id, data: () => x })), size: l.length, empty: !l.length, metadata: { fromCache: false } });
const de = (r: string) => oyen.filter((x) => x.viva && x.ruta === r).at(-1);
const abiertos = () => oyen.filter((x) => x.viva && x.ruta.includes('|abierto')).at(-1)!, cerrados = () => oyen.filter((x) => x.viva && x.ruta.includes('|cerrado')).at(-1)!;
let N: typeof import('../../src/app/nucleo.ts'), veAvisos: typeof import('../../src/app/pantallas/paneles/Notificaciones.tsx').avisosDe;
beforeAll(async () => {
  const nada = () => {}, clase = { matches: false, addEventListener: nada };
  vi.stubGlobal('matchMedia', () => clase);
  vi.stubGlobal('addEventListener', nada);
  vi.stubGlobal('document', { documentElement: { dataset: {} }, querySelector: () => null, addEventListener: nada, visibilityState: 'visible', createElement: () => ({ getContext: () => null }) });
  vi.stubGlobal('location', { hash: '', origin: '' });
  vi.stubGlobal('history', { state: null, replaceState: nada, pushState: nada });
  vi.stubGlobal('MutationObserver', class { observe = nada; disconnect = nada; });
  N = await import('../../src/app/nucleo.ts');
  veAvisos = (await import('../../src/app/pantallas/paneles/Notificaciones.tsx')).avisosDe;
  await entra({ uid: 'ana' });
  de('personas/ana')!.da(uno({ nombre: 'Ana', acceso: 'pin', activa: true, aeropuertos: ['IBZ', 'VGO'] }));
  for (const a of ['IBZ', 'VGO']) de(`aeropuertos/${a}/miembros/ana`)!.da(uno({ nombre: 'Ana', perfil: 'jefe', activo: true, modulos: ['vegetacion'], permisos: ['trabajar', 'planificar'] }));
  abiertos().da(lista([T('cerca')])); cerrados().da(lista([]));
});
afterAll(() => vi.unstubAllGlobals());

describe('lo que se lee aparte de las listas', () => {
  it('un trabajo de otra fecha sigue a mano aunque llegue otra lista antes que su lectura', () => {
    expect(N.lee().carga).toBe('lista');
    N.conoce(T('lejos', { previsto: '2027-05-18' }));
    expect(N.trabajo('lejos')).toBeDefined();
    abiertos().da(lista([T('cerca', { version: 2 })])); // cambia cualquier otra cosa
    expect(N.trabajo('lejos')).toBeDefined();
    expect(N.trabajo('cerca')?.version).toBe(2);
    const suya = de('aeropuertos/IBZ/trabajos/lejos')!;
    suya.da(uno(T('lejos', { previsto: '2027-05-21', version: 3 })));
    expect(N.trabajo('lejos')?.previsto).toBe('2027-05-21');
    // Se vuelve a dar a conocer con una copia vieja: vale la última del servidor
    N.conoce(T('lejos', { previsto: '2027-05-18' }));
    expect(N.trabajo('lejos')?.version).toBe(3);
    expect(oyen.filter((x) => x.ruta === 'aeropuertos/IBZ/trabajos/lejos')).toHaveLength(1);
  });
  it('si el servidor dice que ya no existe, se quita', () => {
    N.conoce(T('borrado'));
    de('aeropuertos/IBZ/trabajos/borrado')!.da(uno(undefined));
    expect(N.trabajo('borrado')).toBeUndefined();
    expect(N.lee().faltan).toContain('borrado');
  });
});

describe('«Te asignan» lo que ya no es de uno', () => {
  const av = (trabajo: string, ap = 'IBZ', tipo = 'asignado') => ({ id: `a-${trabajo}`, ap, trabajo, tipo, modulo: 'vegetacion', texto: '', titulo: '', por: '', en: '' });
  const da = (l: { id: string }[]) => oyen.filter((x) => x.viva && x.ruta.startsWith('personas/ana/avisos')).at(-1)!.da(lista(l));
  const salen = () => veAvisos(N.lee()).map((a) => a.trabajo), pedidos = () => oyen.filter((x) => /trabajos\/av-/.test(x.ruta));
  it('de lo que no está cargado se pregunta una vez, y de lo demás no', () => {
    abiertos().da(lista([T('cerca'), T('av-cerca')]));
    da([av('av-cerca'), av('av-1'), av('av-2'), av('av-otro', 'VGO'), av('av-m', 'IBZ', 'mencion')]);
    da([av('av-cerca'), av('av-1'), av('av-2'), av('av-otro', 'VGO'), av('av-m', 'IBZ', 'mencion')]);
    abiertos().da(lista([T('cerca'), T('av-cerca')]));
    expect(pedidos().map((x) => x.ruta).sort()).toEqual(['aeropuertos/IBZ/trabajos/av-1', 'aeropuertos/IBZ/trabajos/av-2', 'aeropuertos/VGO/trabajos/av-otro']);
    // Mientras no se sepa, sale. «av-cerca» está cargado y no es suyo
    expect(salen()).toEqual(['av-1', 'av-2', 'av-otro', 'av-m']);
    de('aeropuertos/IBZ/trabajos/av-1')!.da(uno(T('av-1')));
    de('aeropuertos/IBZ/trabajos/av-2')!.da(uno(T('av-2', { tecnicos: { ana: 'Ana' } })));
    de('aeropuertos/VGO/trabajos/av-otro')!.da(uno(T('av-otro')));
    expect(salen()).toEqual(['av-2', 'av-m']);
    // Lo traído para mirar no se mezcla con los trabajos de la pantalla
    expect(N.trabajo('av-2')).toBeUndefined();
  });
  it('sigue los cambios, y deja de mirar lo que ya se ha visto', () => {
    de('aeropuertos/IBZ/trabajos/av-1')!.da(uno(T('av-1', { tecnicos: { ana: 'Ana' } })));
    de('aeropuertos/IBZ/trabajos/av-2')!.da(uno(T('av-2')));
    expect(salen()).toEqual(['av-1', 'av-m']);
    da([av('av-1')]);
    expect(pedidos().filter((x) => x.viva).map((x) => x.ruta)).toEqual(['aeropuertos/IBZ/trabajos/av-1']);
  });
});
