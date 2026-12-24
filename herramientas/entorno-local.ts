// Valores del emulador. No sirven para nada fuera de este ordenador.
// Las pruebas tienen su propio emulador: así no borran los datos con los que se está mirando la app.
export const PUERTO = process.env.VITEST ? { datos: 8180, cuentas: 9199 } : { datos: 8080, cuentas: 9099 };
Object.assign(process.env, {
  ENTORNO: 'local', PROYECTO: 'demo-saidres', CLAVE_SERVIDOR: 'solo-para-el-emulador-local-0123456789',
  FIRESTORE_EMULATOR_HOST: `127.0.0.1:${PUERTO.datos}`, FIREBASE_AUTH_EMULATOR_HOST: `127.0.0.1:${PUERTO.cuentas}`, GCLOUD_PROJECT: 'demo-saidres',
  ...(process.env.VITEST && { COPIAS_LOCAL: '.local/copias-pruebas' }),
});
