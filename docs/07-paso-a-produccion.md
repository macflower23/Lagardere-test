# Lo que haría falta para pasar a producción

Es una lista. Nada de esto está hecho ni empezado.

## Antes de fijar una fecha

- [ ] Dos semanas de prueba real en test, con al menos un técnico de cada aeropuerto y alguien de oficina.
- [ ] Probar en un iPhone y en un Android de los que se usan: instalar, hacer fotos, quedarse sin cobertura, cerrar la app y volver.
- [ ] Contestar lo que el informe del ensayo marca «Para mirar».
- [ ] Confirmar los límites de cloro y pH. Mientras falten, la app apunta la medida y no avisa.
- [ ] Comparar una certificación, un RGS01, un RGS02, un RGS03 y un informe mensual con los que entregáis hoy.
- [ ] Dar por buena la lista «Propongo descartar» del documento 05.

## Cuentas y permisos

- [ ] Proyecto de Firebase y sitio de Netlify de producción, distintos de los de test y a nombre de la empresa. Las fotos siguen en la cuenta de Cloudinary actual, en la carpeta `saidres` y con su propia clave.
- [ ] Una segunda persona con acceso a las tres cuentas.
- [ ] `CLAVE_SERVIDOR` guardada en dos sitios.
- [ ] Que en Ajustes, «Uso gratuito» dé porcentajes. La app avisa al 60 y al 80 % de la base y de las fotos; del sitio web avisa Netlify por correo. El espacio ocupado por la base no se mide: hoy está muy lejos del tope.
- [ ] El repositorio, privado.
- [ ] Datos personales: revisar con quien lleve la protección de datos los nombres, las fotos y dónde se guardan.

## Lo que falta construir

- [ ] Publicación automática que pase antes todas las pruebas.
- [ ] La puerta de producción de la migración: la de test no funciona allí, a propósito.
- [ ] Avisos por correo, si se quieren. Hoy solo hay avisos dentro de la app.
- [ ] Aviso del viernes de ACS, si se usaba.

## El día del cambio

1. Avisar a todos con una semana y repartir las guías.
2. Sacar copia de las tres bases de producción. **Las del ensayo son de test y terminan en agosto de 2026.**
3. Dejar las tres apps actuales en solo lectura a una hora fijada. Lo que se apunte después se perdería.
4. Migrar y comprobar que todos los totales cuadran. Si uno no cuadra, se para y se sigue con las apps actuales.
5. Copiar las fotos a la carpeta `saidres`. Las originales no se borran. Cuando ya nadie use las apps antiguas, se decide qué hacer con ellas y con las de `saidres-test`.
6. Invitar a cada persona. Los PIN y las contraseñas antiguas no valen.
7. Hacer la primera copia de seguridad y restaurarla en otro proyecto para ver que se abre.

## Marcha atrás

Las apps actuales se quedan como están, en solo lectura, dos meses. Si hay que volver, se reabren. Lo apuntado mientras tanto en la nueva se descarga desde Copias y habría que pasarlo a mano: por eso conviene decidirlo en la primera semana.

## Después

- [ ] Mirar cada semana el gasto y las copias durante el primer mes.
- [ ] Cerrar los fallos anotados en las apps actuales solo si se siguen usando.
- [ ] A los dos meses, archivar las tres apps y retirar sus claves.
