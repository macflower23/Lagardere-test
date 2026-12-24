// Valores del emulador. No sirven para nada fuera de este ordenador.
Object.assign(process.env, {
  ENTORNO: 'local', PROYECTO: 'demo-saidres', CLAVE_SERVIDOR: 'solo-para-el-emulador-local-0123456789',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099', GCLOUD_PROJECT: 'demo-saidres',
});
