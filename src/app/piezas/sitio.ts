// Una ventana con pestañas comparte un solo cuerpo que se desplaza: cada pestaña guarda por dónde iba.
import { useLayoutEffect, useRef } from 'react';

/** `id`: el de sus pestañas (`usePes`). `v`: la abierta. `de`: lo que enseña la ventana; si cambia, todas vuelven a empezar arriba. */
export function useSitioDePes(id: string, v: string, de = '') {
  const l = useRef<{ de: string; en: Record<string, number> }>({ de, en: {} });
  useLayoutEffect(() => {
    const c = document.getElementById(`${id}-${v}`)?.closest('.cuerpo');
    if (l.current.de !== de) l.current = { de, en: {} };
    if (!c) return;
    const { en } = l.current, f = () => { en[v] = c.scrollTop; };
    c.scrollTop = en[v] ?? 0;
    c.addEventListener('scroll', f, { passive: true });
    return () => c.removeEventListener('scroll', f);
  }, [id, v, de]);
}
