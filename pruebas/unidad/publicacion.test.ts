import { describe, expect, it } from 'vitest';
import { leeConfigWeb, repasaPublicacion } from '../../src/comun/configWeb.ts';

const DE_LA_CONSOLA = `// For Firebase JS SDK v7.20.0 and later, measurementId is optional
// https://firebase.google.com/docs/web/setup
const firebaseConfig = {
  apiKey: "AIza-ejemplo_1",
  authDomain: "saidres-test-0.firebaseapp.com",
  projectId: "saidres-test-0",
  storageBucket: "saidres-test-0.firebasestorage.app",
  messagingSenderId: "123",
  appId: "1:123:web:abc"
};`;
const BIEN = { ENTORNO: 'test', VITE_ENTORNO: 'test', PROYECTO: 'saidres-test-0', VITE_FIREBASE: DE_LA_CONSOLA, CREDENCIAL_FIREBASE: JSON.stringify({ project_id: 'saidres-test-0', client_email: 'a@b.test', private_key: 'x' }), CLAVE_SERVIDOR: 'a'.repeat(40), FOTOS_NUBE: 'n', FOTOS_CLAVE: '1', FOTOS_SECRETO: 's', CLAVE_CARGA: 'b'.repeat(40) };

describe('antes de publicar', () => {
  it('lee la configuración tal como la enseña Firebase, en una línea o en JSON', () => {
    const c = leeConfigWeb(DE_LA_CONSOLA);
    expect(c).toMatchObject({ apiKey: 'AIza-ejemplo_1', projectId: 'saidres-test-0', appId: '1:123:web:abc' });
    expect(leeConfigWeb(DE_LA_CONSOLA.replace(/\n/g, ' '))).toEqual(c);
    expect(leeConfigWeb(JSON.stringify(c))).toEqual(c);
  });
  it('con todo puesto no se queja, tampoco al quitar la clave de carga', () => {
    expect(repasaPublicacion(BIEN)).toEqual([]);
    expect(repasaPublicacion({ ...BIEN, CLAVE_CARGA: undefined })).toEqual([]);
  });
  it('dice qué falta o qué es de otro proyecto', () => {
    expect(repasaPublicacion({ ...BIEN, VITE_ENTORNO: undefined })[0]).toMatch(/^VITE_ENTORNO/);
    expect(repasaPublicacion({ ...BIEN, PROYECTO: 'otro-test' })).toHaveLength(2);
    expect(repasaPublicacion({ ...BIEN, PROYECTO: 'saidres' }).join()).toMatch(/lleva «test»/);
    expect(repasaPublicacion({ ...BIEN, CREDENCIAL_FIREBASE: '{"a":' })[0]).toMatch(/entero/);
    expect(repasaPublicacion({ ...BIEN, CLAVE_CARGA: BIEN.CLAVE_SERVIDOR })[0]).toMatch(/distinta/);
  });
  it('nunca repite el valor de una clave', () => {
    expect(repasaPublicacion({ ...BIEN, CLAVE_SERVIDOR: 'corta-secreta', CREDENCIAL_FIREBASE: 'algo-secreto' }).join()).not.toMatch(/secret[ao]/);
  });
});
