# Diseño de Saidres de Trasdeza

Cómo es la app por fuera y qué reglas sigue. Todo el estilo está en `src/app/estilo.css`, las piezas en `src/app/piezas.tsx` y `src/app/piezas/`, y las pantallas en `src/app/pantallas`. La carpeta `prototipo` es historia: no se usa.

Todas las imágenes de este documento llevan datos inventados.

## 1. La idea

Vigo e Ibiza son la misma app: la misma barra, la misma cabecera, las mismas tarjetas y las mismas fichas. Solo cambian los apartados, porque el trabajo es distinto. Siempre se ve en qué aeropuerto estás y cada uno enseña solo lo suyo.

![Actuaciones de Vigo](img/dis-oficina.jpg)

## 2. Cómo se reparte

| Vigo | Ibiza |
|---|---|
| | **Planificación**: es lo primero que abre |
| **Resumen** | **Resumen** |
| **Actuaciones**: Incidencias, Presupuestos y Preventivos | **Actuaciones**: Desbroce, Revisiones y Avisos |
| | **Plano** |
| **Mantenimientos** | **Mantenimientos** |
| **Facturas**: Certificación, Albaranes y Precios | |
| **Análisis** | **Análisis** |
| **Informes**: Histórico y Documentos | **Informes**: Partes, Histórico y Documentos |
| **Configuración** | **Configuración**, sin Contrato |

Cada persona ve solo lo que le permite su perfil. Quien planifica pero no puede ver importes entra en Facturas solo a Albaranes, sin cifras.

En ordenador hay una barra lateral. Al entrar en Configuración, la barra enseña sus apartados. En móvil y tableta, la oficina tiene una barra flotante abajo, siempre de lado a lado y con todas las secciones; en el móvil, «Plan» es Planificación y «Manten.», Mantenimientos. El botón redondo «+» crea lo que toque en cada sitio; va encima de la barra, a la derecha, y no le quita ancho. Al final de cada pantalla queda sitio para que nada acabe debajo de ninguno de los dos.

El aeropuerto se cambia con un interruptor de los dos nombres, con el elegido relleno: en el ordenador, bajo el logo; en el móvil, a su lado. Lo de la cuenta está, en el móvil, en el globo con las iniciales, arriba a la derecha: Mis tareas, Notificaciones, Configuración, Envíos y Cerrar sesión. Un punto rojo avisa de que hay algo sin ver.

El mes es un solo calendario, sin una caja por día. De cada día se ve el número y un dato: lo hecho en verde, lo que quedó sin hacer en rojo y lo que no tiene técnico en ámbar, siempre con su icono.

El técnico tiene en el móvil su barra pegada abajo: Hoy, Semana, Avisar, Buscar y Más. En Ibiza, además, Plano y Revisiones.

## 3. Las piezas

| Pieza | Para qué | Regla |
|---|---|---|
| Panel del total | Un número grande y, al lado, tipos y estados | Cada casilla filtra la lista. La cifra es la de las filas que enseña |
| Buscador y Filtros | Encontrar | Lo que hay puesto se ve y se quita de un toque. Se recuerda al cambiar de sección |
| Lista, Kanban y Calendario | Tres formas de ver lo mismo | En Kanban se cambia de estado con las flechas de la tarjeta o con el menú. En Calendario se cambia de día arrastrando |
| Tarjeta | Un trabajo | Todas miden lo mismo y llevan lo mismo en el mismo sitio |
| Ficha | Un trabajo entero | Ventana centrada; en móvil, hoja desde abajo. Pestañas Datos, Económica y Ejecución |
| Apartado | Un grupo de datos | Icono, título y raya de color |
| Aviso de abajo | Lo que acaba de pasar | Con «Deshacer» cuando se puede |

![Certificación](img/dis-cert.jpg)

## 4. Planificación

![Planificación de Ibiza](img/dis-planificacion.jpg)

- **Día**: a la izquierda, la hoja del día por apartados y siempre en el mismo orden: extraordinaria, avisos, checklist mensual, checklist diario, desbroces, tramos de vallado, actuaciones puntuales y parte de trabajos. Salen todos, también los que ese día no tienen nada. A la derecha, cuánto falta y quién lleva qué.
- **Semana**: arrastrar un trabajo a otra columna lo cambia de día.
- **Mes**: arrastrar un día sobre otro pasa todo lo que queda por hacer.
- En los dos se puede deshacer de una vez, y con el teclado se hace con Alt y las flechas. Los partes se quedan en su fecha, y lo que se repite cada día y ya está en el de llegada no se junta dos veces.
- **Seleccionar**: elige varios y ponles técnico o cámbialos de día a la vez.
- Vigo usa la misma pantalla en Actuaciones, vista Calendario.

La cuenta de cada día sale de un solo sitio, `src/comun/plan.ts`:

| Qué | Cómo cuenta |
|---|---|
| Un trabajo | En un solo día. La semana es la suma de sus días |
| Un aviso de otro día sin resolver | Se enseña aparte, con su cuenta. No es un atraso |
| Una incidencia en curso sin día | Se enseña aparte, con su cuenta |
| Un día pasado en rojo | Solo si dejó algo atrasado |

## 5. Reglas

### Color y estado

Los colores son los del logo, verdes y naranja, con el verde más suave que en el logo para que no canse. **El rojo significa que alguien tiene que actuar** y no se usa para nada más. Cada estado lleva su icono y su nombre: se entiende sin distinguir colores.

| Estado | Color |
|---|---|
| Atrasado, sobre el límite, no enviado | Rojo |
| Pendiente, toca pronto, sin importe | Ámbar |
| En curso, por enviar | Azul |
| Por aprobar | Violeta |
| Sin material | Gris |
| Completado, enviado, al día | Verde |

### Medidas

| Regla | Valor |
|---|---|
| Texto principal | 16 px o más |
| Texto más pequeño | 12 px |
| Contraste | 4,5:1 o más en textos; 3:1 en bordes de campos y gráficos. En claro y en oscuro |
| Zona táctil | 48 px o más |
| Letras | Sora en títulos y cifras; Inter en lo demás |
| Zoom y letra grande | Permitidos: nada se corta al 130 % |

### Orden

- Los elementos de la misma clase miden lo mismo y sus columnas coinciden.
- Los márgenes son iguales a los dos lados y entre bloques.
- Un título muy largo acaba en puntos tras dos renglones. En la ficha se lee entero.
- El movimiento es corto y explica algo. Con «reducir movimiento» se quita.

### Situaciones

| Situación | Qué hace la app |
|---|---|
| Cargando | Enseña los huecos con la forma de la pantalla |
| Vacía | Lo dice y ofrece el paso siguiente |
| Error | Dice que no ha podido cargar y que no significa que no haya nada. Botón para reintentar |
| Sin conexión | Lo dice, deja seguir y enseña lo que queda por enviar |
| Datos sin actualizar | Lo dice y deja actualizar |
| Sin permiso | No enseña el apartado |

### Teclado

Todo se puede hacer con el teclado: se ve dónde estás, Escape cierra lo último que se abrió y el sitio se conserva al volver. Ctrl K abre el buscador y Ctrl Z deshace lo último.

### Textos

Frases cortas, de tú, en español de España. Los botones dicen lo que hacen. Un aviso explica qué ha pasado y qué hacer. La campana se llama «Notificaciones»: «Avisos» son los trabajos que se avisan en Ibiza.

## 6. El móvil del técnico

![Hoy, ficha y semana del técnico](img/dis-movil.jpg)

- Las mismas tarjetas y la misma ficha que la oficina, más grandes y con la cámara a mano.
- Cerrar un trabajo con foto: cuatro toques o menos, con o sin cobertura.
- Lo que no se ha enviado se ve siempre y sale solo al volver la señal.
- Claro para el sol y oscuro para la noche.

## 7. Marca

El logo es el JPG actual, sin redibujar. En oscuro va sobre un recuadro blanco, porque no tiene transparencia. El icono de la app es la «a» del logo con su punto, en geométrico: letra naranja y punto verde sobre blanco. El logo de dentro no cambia. Debajo se lee «Saidres».
