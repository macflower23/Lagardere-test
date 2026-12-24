# Fase 3 · Construcción

Estado de cada paso. Todo funciona con datos inventados en un ordenador de pruebas: no se ha tocado ninguna base de datos, cuenta ni app existente.

## Paso 1 · Base

| Qué | Cómo queda |
|---|---|
| Entrar | Técnico con su nombre y un PIN de 6 cifras, solo en un móvil autorizado por invitación. Oficina con correo y contraseña |
| Permisos | Por persona y aeropuerto: qué ve y qué puede hacer. Los comprueba el servidor, no solo la pantalla. Quitar el acceso echa a la persona al momento |
| Operaciones delicadas | Piden el código de una app de claves, que vale para 12 horas |
| Campo | Hoy, Semana, Buscar, Avisar y Más. Foto y trabajo completado en 3 toques |
| Sin cobertura | La app se abre, deja trabajar y guarda fotos. Lo pendiente se conserva aunque se cierre y sale solo al volver la red |
| Dos personas a la vez | Nadie pisa a nadie: se enseñan los dos valores y se elige |
| Oficina | Trabajos con contadores, detalle, alta y edición; personas, permisos e invitaciones |
| Historial | Cada cambio queda con autor, fecha, valor anterior y nuevo. No se puede borrar |

### Probado

- 44 pruebas de cálculos, fechas, permisos y cola de envíos, y 25 contra el servidor local.
- 5 recorridos completos en navegador: foto, trabajo sin cobertura con la app cerrada a medias, medida fuera de límite, alta y baja de una persona, y dos cambios a la vez.
- 91 vistas medidas en claro y oscuro, de 360 a 1440 px: contraste, tamaño de letra, zona táctil, filas iguales y nada fuera de la pantalla.

### Sin probar

- Móviles reales, sol directo, guantes y lectores de pantalla.
- Guardar fotos en un servicio de internet: ahora se guardan en el ordenador de pruebas. Se conecta en la fase 4.

### A tener en cuenta

- A 360 px de ancho, los días de la semana miden 44 px de ancho en vez de 48, porque no caben siete.
