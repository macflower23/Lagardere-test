// Direcciones tipo #/hoy/trabajo-id. Así el botón «atrás» del móvil cierra la ficha.
import { useSyncExternalStore } from 'react';

const parte = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
let actual = parte(), dentro = 0;
const oyen = new Set<() => void>();
addEventListener('hashchange', () => { actual = parte(); for (const f of oyen) f(); });
export const useRuta = () => useSyncExternalStore((f) => { oyen.add(f); return () => oyen.delete(f); }, () => actual);
const a = (l: string[]) => `#/${l.filter(Boolean).map(encodeURIComponent).join('/')}`;
export const ve = (...l: string[]) => { dentro = 0; location.replace(a(l)); };
export const abre = (id: string) => { dentro++; location.hash = a([actual[0] || 'hoy', id]); };
export const cierra = () => { if (dentro > 0) { dentro--; history.back(); } else ve(actual[0] ?? ''); };
