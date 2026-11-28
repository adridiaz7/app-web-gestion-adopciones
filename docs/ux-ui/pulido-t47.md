# Indicaciones para el pulido visual (T-47)

> Hallazgos de las críticas de diseño (`/impeccable critique`) que el responsable ha aprobado para el pulido. El 28/11/2026 el responsable decidió apuntar **todo** lo detectado en cada flujo. Las críticas completas están en `.impeccable/critique/`.
>
> Marco común: `DESIGN.md` y `docs/ux-ui/design-system.md`. En todo el pulido prima la usabilidad y la legibilidad, con la estética acogedora de la brújula "La mesa de entrevistas".
>
> Las decisiones ya tomadas que también entran en el pulido son:
> - la tipografía Atkinson Hyperlegible Next + Fraunces (`design-system.md` §6);
> - las desviaciones anotadas al final de `DESIGN.md`.
>
> El responsive va aparte, en T-56.

## Cómo aplicar este documento

### Orden de trabajo
1. **Tareas funcionales primero** (con el agente `desarrollador` y TDD):
   - **T-57:** datos de la demo.
   - **T-58:** bandeja de la protectora.
   - **T-59:** datos del admin. Va después si el tiempo aprieta.

   El pulido se apoya en sus datos.
2. **T-47, el pulido**, con impeccable, en el orden de las fases de abajo.
3. **T-56, responsive**, sobre el diseño ya pulido.

### Fases del pulido y comando de impeccable
Se lanzan en la sesión interactiva con `/impeccable <comando> <objetivo>`. El objetivo puede ser un archivo o una ruta, y conviene citar la sección de este documento. Por ejemplo:

`/impeccable layout src/client/views/shelter-inbox.ts según docs/ux-ui/pulido-t47.md, flujo 6`

| Fase | Qué | Comando |
|---|---|---|
| 1. Cimientos | Tipografía (Atkinson + Fraunces, `index.html` y `tokens.css`) | `typeset` |
| | G1 pestañas, G2 tarjetas, G7 `[hidden]`, G8 logo, chips en Cielo, campos nativos con estilo, botones sin ancho completo, un solo naranja | `polish` sobre `base.css` |
| 2. Piezas compartidas | Mapa único de insignias y contrastes AA | `colorize` y luego `audit` |
| | Componente de estado del proceso (flujos 3 y 4) | `clarify` y `layout` |
| | Diálogos propios en lugar de `confirm`/`prompt`, con estilo peligro | `harden` |
| | Estados vacíos con SVG (G4) e iconos SVG | `onboard` y `delight` |
| | Forma de los avisos (G5): decidirla viendo variantes | `generate 3 alternativas para .notice` o `live` |
| 3. Pantalla a pantalla | Por flujo, en orden de importancia para la demo: acceso (1) → explorar (2) → ficha (3) → seguimiento (4) → bandeja (6) → gestión (7) → cuenta (5) → admin (8) | Lo indicado en cada problema: `layout`, `clarify`, `distill`, `harden`, `onboard`, `bolder` (solo la entrada pública) |
| 4. Cierre | Repaso final por flujo | `polish <ruta>`, luego `critique <ruta>` para comparar la nota y `audit` |
| 5. T-56 | Responsive | `adapt` |

### Precauciones
- **Tests bloqueados:** después de cada fase, `npm test`. Si un cambio rompe un test bloqueado, se para y se pide aprobación; nunca se edita el test.
  - **Conflicto conocido:** `tests/unit/client-notification-link.test.ts` exige que una notificación de visita lleve a `/visitas`. Los "enlaces concretos" del flujo 4 (`/visitas?visita=id`) necesitan **aprobación del responsable** o una solución que no cambie `notificationHref`.
  - **Sin conflicto:** "adoptarla". `tests/integration/adoption-eligibility.test.ts` usa una mascota hembra (Luna), así que la concordancia por sexo mantiene ese texto.
- **Solo front:** si un punto de este documento pide datos que la API no da, va a T-57, T-58 o T-59, no se improvisa en el pulido.
- **Hook de impeccable:** revisa cada edición de la interfaz. Sus avisos son orientativos: `cream-palette` y Fraunces en `overused-font` son falsos positivos conocidos.
- **Fuente de verdad del sistema:** `DESIGN.md` y `docs/ux-ui/design-system.md`. Si cambia un token o un componente (por ejemplo, la forma de los avisos), se actualizan los dos.

## Generales (afectan a varias pantallas)

- **G1. Pestañas.** `.tabs` y `.tabs__tab` están definidos dos veces en `base.css` (≈556 y ≈1076), y la mezcla deja píldoras sin relleno con el texto cortado. Hay que dejar una sola definición: la del subrayado naranja de T-47(1).
- **G2. Tarjetas.** `.card` debe usar el radio de 14 px y la sombra de reposo (o ninguna), con la sombra elevada solo en hover para las tarjetas que se pulsan. Debe tener **relleno interior** por defecto, o una variante que lo tenga. Ahora el contenido toca los bordes.
- **G3. Mascotas sin foto.** Hay que sustituir el emoji 🐾 (`gallery.ts`, `favorites.ts`, `discover.ts` y `pet-profile.ts:38`, que en la ficha lo pinta a 64 px) por un dibujo **SVG propio** en Arcilla sobre Avena, con el texto "Sin foto todavía" en Small Corteza.
- **G4. Estados vacíos con SVG.** Los estados vacíos llevan una ilustración SVG propia, sencilla y con los colores del sistema, más un texto cálido en tuteo y un siguiente paso claro (botón). No deben ser un aviso de sistema suelto. Esto lo aprobó el responsable el 28/11/2026.
- **G5. Avisos (`notice`).** El detector marca la franja izquierda de 4 px con esquinas redondeadas como patrón de plantilla. Hay que **proponer otra forma** que mantenga el icono, el título y el texto y los colores semánticos (por ejemplo, fondo suave con borde completo). Se decide con el responsable antes de aplicarla, y si cambia, se actualiza `design-system.md` §8.
- **G7. Atributo `hidden` (fallo).** `base.css` no tiene ninguna regla `[hidden]`, así que un elemento con su propio `display` (`.button`, `.form`…) se sigue viendo aunque el código lo oculte con `.hidden = true`. Hay 7 usos en el cliente. Hay que añadir `[hidden] { display: none !important; }`. Hoy, en `/perfil`, la confirmación de "Eliminar mi cuenta" se ve siempre.
- **G8. Logo de la marca.** `auth-layout.ts:10` usa el emoji 🐾 como logo, y sale en todas las pantallas. Hay que sustituirlo por un SVG propio (ver G3).
- **G6. Sección activa en la barra lateral.** Hoy se marca solo si la ruta coincide exactamente (`app-layout.ts:233`). Debe marcarse por **prefijo**: `/descubrir`, `/mascotas` y `/protectoras…` marcan "Explorar".

## Flujo 2 · Explorar (crítica del 27/11/2026, aprobada entera el 28/11/2026)

### Galería (`/mascotas`)
- Guardar los filtros en la URL (`history.replaceState` + query string), para que no se pierdan al volver de una ficha.
- Botón "Quitar filtros" visible cuando haya alguno activo.
- Validar que la edad mínima no supere la máxima, o unir las dos en un solo control.
- Integrar el contador "N mascotas" con los filtros o con el título; ahora queda suelto.
- Igualar el ancho del desplegable "Raza" con los demás.
- Cambiar el subtítulo, que repite lo que dicen los filtros, por un texto más cálido.

### Modo descubrir (`/descubrir`)
- **Pila de tarjetas, como en la maqueta `01-explorar-modo-descubrir`:** detrás de la tarjeta actual se intuyen otras (desplazadas o giradas un poco y más pequeñas), para que el adoptante entienda que hay más para deslizar. Lo pidió expresamente el responsable.
- **Estado vacío (G4):** ilustración SVG, un texto del tipo "Ya has conocido a todas las mascotas compatibles", un botón principal a `/favoritos` y uno secundario a `/mascotas`.
- **Foco visible** en el área que recibe las flechas: quitar `outline: none` de `.discover`. La pista debe decir cómo activar el teclado.
- **Al arrastrar,** indicar hacia qué lado va la decisión (tinte o etiqueta) y, al soltar, animar la salida hacia ese lado (T-47(3)).
- **Datos de la demo:** con el seed actual, a Ane no le queda ninguna mascota compatible por valorar (`remaining: 0`), así que la demo enseñaría el estado vacío. Hay que ajustar `db/seed.sql` para que le queden 3 o 4. Es un cambio de datos, no de front, y se hace junto con el pulido o como tarea aparte, según diga el responsable.

### Protectoras (`/protectoras`)
- Dar a los logos un tratamiento común (marco Avena de tamaño fijo). Las iniciales, cuando no hay logo, con el mismo marco.
- "N mascotas disponibles" es el dato más útil: convertirlo en un enlace a la ficha o en una insignia.

### Ficha de protectora (`/protectoras/:id`)
- Relleno de 20–24 px en la cabecera y en las tarjetas "Sobre la protectora" y "Contacto" (G2). Ahora el avatar y los textos tocan el borde y la fila "Horario" queda cortada.
- "Abrir una incidencia sobre esta protectora" pasa a ser un enlace discreto en Corteza al pie de la ficha, no un botón a todo el ancho.
- Añadir un icono de escudo a la insignia "Validada" (maqueta 06), con una ayuda que explique qué significa.
- Añadir el corazón de favorito a las tarjetas de mascota, como en la galería (`shelters.ts:168`).
- Quitar la línea "Provincia · Protectora" de las tarjetas, que sobra dentro de la propia ficha.
- Poner el número de "Mascotas disponibles (N)" más pequeño y en Corteza, como en la maqueta.

## Flujo 3 · Ficha y solicitudes (crítica del 27/11/2026, aprobada entera el 28/11/2026)

### Ficha de mascota (`/mascotas/:id`)
- **Estado del adoptante con esa mascota (el punto más importante).** Hoy la ficha no sabe en qué punto está el adoptante. Hay que añadir un bloque de estado en la columna lateral, encima de las acciones, con los datos de la API de visitas que ya existe. Por ejemplo: "Tu visita: lunes 30 de noviembre, 10:00–11:00 · Confirmada · Ver en Mis visitas".
  - Con una visita `PENDIENTE` o `CONFIRMADA`, no se ofrece "Solicitar visita".
  - Con una visita `REALIZADA` y la adopción disponible, "Solicitar adopción" pasa a ser la **acción principal** (naranja), con la fecha límite para pedirla (RN-116).
  - Se añade el bloque de cupo "Tus visitas en esta protectora" de la maqueta 04 (RN-90).
- La insignia "Disponible" está fija en el código (`pet-profile.ts:144`). Debe reflejar el estado real de la mascota.
- Un solo naranja: el favorito activo (`base.css` ≈1394) pasa a botón secundario con el corazón relleno, sin fondo albaricoque.
- Las acciones van en una columna de ancho uniforme (hoy el botón deshabilitado ocupa todo el ancho y los demás no), con iconos SVG (calendario, documento).
- El nombre de la protectora es un enlace a su ficha, con la insignia "Validada".
- Añadir el aviso "El chat se abre con tu primera solicitud" (maqueta 04).
- Añadir una línea fija sobre el coste: "El contrato y la posible tasa de adopción se acuerdan con la protectora" (RN-206). Es **solo texto**: no hay ningún campo de tasa (decisión del responsable, 28/11/2026).
- La descripción va a 16 px (Body large). "Con niños" y "otros animales" van juntos dentro de la misma tarjeta.
- La foto principal tiene un texto alternativo que indica qué foto es. Cuando no hay foto, el marcador (G3) se anuncia como "Sin foto".
- Si falla la consulta de elegibilidad (`pet-profile.ts:192`), no se deja el botón de adopción habilitado como si nada.

### Diálogo "Solicitar visita" (`visit-request.ts`)
- El aviso da cifras en lugar de "antelación mínima" y "un plazo": al menos 48 h (RN-87) y 24 h para que la protectora responda (RN-94). Los valores salen de la configuración, no se escriben fijos.
- Añadir "La visita es en la protectora: {dirección}" y "Visitar a {nombre} es el primer paso para poder adoptarle".
- Tras enviar, botones "Ir al chat" y "Ver mis visitas", y actualizar la ficha (el bloque de estado). El mensaje de éxito va como una lista corta, no como un solo párrafo.
- Foco inicial en la primera franja o en un botón ✕ para cerrar (hoy cae en el diálogo entero). Añadir `aria-labelledby` con el título y una miniatura de la mascota.
- Las fechas solo llevan mayúscula en la primera letra: hoy `text-transform: capitalize` (`base.css:954`) produce "30 De Noviembre".
- Dejar 16–24 px de separación antes de "Elige día y franja". Radios con `accent-color` del sistema (hoy salen en el azul del navegador).
- `text-wrap: pretty` en los párrafos, para evitar palabras solas en la última línea (aplica a toda la app).

### Solicitud de adopción (`/mascotas/:id/adoptar`, `adoption-request.ts`)
- Cabecera con la miniatura de la mascota, la protectora y "Visitaste a {nombre} el …".
- Los datos del hogar se muestran como un resumen con un botón "Revisar o cambiar" que despliega los campos. Siguen siendo obligatorios y editables (RN-117, RN-207).
- Subgrupos: "Tu casa", "Quién vive contigo" y "Tu experiencia".
- Añadir un bloque "Qué pasa después": la protectora revisa a los candidatos, si te elige {nombre} queda reservado para ti, acordáis la entrega por chat, y el contrato y la tasa se gestionan con la protectora (RN-124, RN-126, RN-206). Indicar que los datos solo los ve la protectora.
- El botón de enviar va con su ancho natural, acompañado de un enlace "Cancelar".
- **Concordancia de género** con el sexo de la mascota: "¿Cuántas horas al día pasaría Pistacho sola?" (línea 78) y "adoptarla" en el texto del servidor (`adoption-requests.ts:138`, que es solo texto).
- Tuteo en todo el texto: "¿Tienes jardín o terraza?" en lugar de "¿Tiene…?". Completar la pregunta "La vivienda es" ("¿La vivienda es tuya o de alquiler?"). "Si las hay, cuéntanos cuáles" solo aparece si se ha marcado "Sí".
- El subtítulo "{nombre} · {protectora}" se ve demasiado pequeño (13 px).
- Tras enviar, enlace "Ver mi solicitud".

## Flujo 4 · Seguimiento del adoptante (crítica del 28/11/2026, aprobada entera)

### Componente de estado del proceso (común a ficha, visitas, inicio y favoritos)
- **Un único componente** para "dónde estás con esta mascota": visita pendiente, confirmada o realizada; adopción disponible hasta una fecha; solicitud enviada; reservada. Es el mismo que el bloque de estado de la ficha del flujo 3, con la misma insignia, las mismas frases y los mismos plazos. Hay una versión completa (ficha e inicio) y otra mini (fila de visitas y tarjeta de favoritos).
- Con la visita `REALIZADA` y la adopción disponible: "Puedes pedir su adopción hasta el {fecha}" (RN-116) y el botón **principal** "Solicitar adopción". Esto aparece en la fila del historial de `/visitas` (`visits.ts:308-353`), o se lleva a "Próximas" o a una sección "Te toca a ti".

### Inicio (`/inicio`, `home.ts`)
- Quitar el aviso "Has iniciado sesión · Estás dentro con…" (`home.ts:22`) y el sobretítulo "Inicio", que repite el título.
- Poner un resumen del proceso, con 3 o 4 bloques como mucho:
  - "Te toca a ti": por ejemplo, la adopción disponible.
  - "Próximas visitas": con mascota, día, hora y protectora.
  - "Esperando a la protectora": las solicitudes pendientes, con "responde antes de…".
  - Notificaciones y mensajes sin leer.
- Si no hay nada: estado vacío con SVG (G4) y "Explorar mascotas".

### Insignias de estado (toda la app)
- **Un único mapa estado → familia de color**, compartido por visitas, adopciones, la bandeja de la protectora e inicio, según la tabla de `DESIGN.md`:
  - Confirmada y Aprobada: Cielo.
  - Realizada y Completada: Éxito.
  - Rechazada y No asistida: Error.
  - Caducada: Advertencia.
  - Cancelada, Anulada y No seleccionada: apagadas.
  - Pendiente: neutra.
  - Reservada y Adoptada: Albaricoque.
- Hoy "Confirmada" y "Realizada" comparten el velo albaricoque (`base.css:924`), el resto sale sin color y las de adopción no tienen modificador (`visits.ts:68`).

### Contraste AA
- Los contadores de la campana (`base.css` ≈1535) y del chat (≈1675) llevan texto blanco sobre `--color-accent-border` (≈3,5:1). Cambiarlo por texto Tinta sobre Cielo con borde, o por número blanco sobre el rojo de error (≈5,9:1).
- La hora y el "Leído" de los mensajes propios son Corteza sobre Albaricoque (3,5:1, `base.css:1731` y `:1758`). Deben ir en Tinta.
- Valorar las burbujas propias en velo albaricoque con borde, en lugar del naranja sólido, para que no compitan con "Enviar" (regla de un solo naranja). Quitar el borde de las burbujas ajenas.

### Visitas (`/visitas`, `visits.ts`)
- Relleno en las tarjetas de cupo y en las filas de visita (G2): hoy el texto y la foto tocan el borde.
- "Próxima plaza libre el …" solo debe aparecer con el cupo lleno (`visits.ts:92`). Hoy confunde aunque queden plazas.
- El cupo, menos prominente que las visitas: más compacto, o debajo.
- "Mis adopciones" como pestaña o sección propia con un título de verdad (maqueta 10). Hoy aparece debajo, en las dos pestañas, con un h2 de clase `overline` (`visits.ts:406`).
- En cada fila:
  - Botón "Chat" (maqueta 08).
  - Dirección de la protectora en las confirmadas (RN-193).
  - "Puedes cancelar hasta el {fecha y hora}".
  - En las pendientes, "La protectora tiene 24 h para responder".
- "Ya no se puede cancelar ni reprogramar" debe ofrecer una alternativa: "Si no puedes ir, escribe a la protectora", con enlace al chat.
- Sustituir `window.confirm` y `window.prompt` (`visits.ts:374`, `:385`) por diálogos propios con el estilo del sistema. El motivo al cancelar una adopción no puede quedar vacío.

### Favoritos (`/favoritos`)
- Añadir una acción positiva por tarjeta ("Ver ficha" o "Solicitar visita"). Hoy la única es "Quitar de favoritos", que destruye y no se puede deshacer: ofrecer "Deshacer".
- Versión mini del estado del proceso en la tarjeta (por ejemplo, "Visita el lun 30" o "Ya puedes adoptarle").
- Mostrar un contador de favoritas y plegar las "Descartadas" (`<details>`).
- Estado vacío con SVG (G4).

### Notificaciones (`/notificaciones` y campana)
- Un icono SVG por tipo: calendario, documento, reloj, corazón… (maqueta 12).
- Enlaces concretos: las de visita, a la visita (`/visitas?visita=id`, resaltada); las de adopción, a la adopción. Hoy las de adopción no llevan a ninguna parte (`notification-link.ts`).
- Un solo formato de fecha ("Ayer, 00:22"), no relativo y absoluto a la vez. El subtítulo, menos técnico.
- El punto de "sin leer" debe anunciarse: texto oculto "Sin leer" en vez de un `span` con `aria-label`.
- La campana se cierra con Esc y al pulsar fuera (`notification-bell.ts:115-123`).

### Mensajes (`/mensajes`, `messages.ts`)
- Una franja de contexto bajo la cabecera del hilo, con la visita o adopción abierta en esa protectora (maqueta 11): "Visita a Diana · Confirmada · lun 30 nov, 10:00 · Ver en Mis visitas".
- Logo de la protectora en lugar de sus iniciales. "Tú:" delante de la vista previa cuando el último mensaje es tuyo.
- Estados vacíos (G4):
  - "Elige una conversación".
  - La conversación sin mensajes, con una sugerencia ("Pregunta lo que quieras sobre {mascota} antes de la visita del…").
- El campo de texto con el estilo de los campos del sistema. "Foto" como icono de clip con etiqueta accesible.
- `aria-live` para que los mensajes nuevos se anuncien.
- La conversación activa no se marca con la franja lateral `inset 3px` (mismo patrón que G5).

### Barra lateral
- Iconos SVG (ya en T-47(5)), contadores de pendientes y sin leer, y secciones de Adopciones y Notificaciones.
- G6 también afecta a `/visitas?pestana=…`.

### Datos de la demo del flujo 4 (van en T-57, no en el pulido)
- El orden del chat de Can Solo está invertido, a Ane no le quedan mascotas en descubrir, Protectora Txiki no tiene fotos y las horas son raras.
- Antes de la demo, ejecutar `npm run db:reset` para recuperar la visita pendiente con casi 24 h de margen. La del seed se confirmó durante la revisión del responsable.

## Flujo 5 · Cuenta del adoptante (crítica del 28/11/2026, aprobada entera)

### Perfil (`/perfil`, `profile.ts`)
- **Confirmación de borrado** (G7): la confirmación de "Eliminar mi cuenta" se ve siempre. Además, debe hacerse en un diálogo propio (igual que los `confirm()` del flujo 4).
- **Pestañas como en la maqueta 13**: Datos personales · Mi hogar · Preferencias · Cuenta. Cada pestaña lleva un solo botón principal y desaparece el desplazamiento de unos 2.400 px. Si no da tiempo, como mínimo, solo "Guardar cambios" es principal y los botones de credenciales pasan a secundarios. Ningún botón va a todo el ancho (`submitButton` con `button--block`, `form.ts`).
- **Para qué y quién ve los datos del hogar** (RN-29, RN-207): "Solo los verá la protectora a la que pidas una adopción. Los usaremos para rellenar tu solicitud." Debe haber un indicador del estado del hogar: "Hogar completo ✓" o "Te faltan N datos para poder solicitar una adopción".
- **Subgrupos** "Tu casa", "Quién vive contigo" y "Tu experiencia", los mismos que en el formulario de adopción. Los mismos arreglos de texto del flujo 3 se aplican también aquí (`profile.ts:66-71`): "¿Tienes…?", "¿La vivienda es tuya o de alquiler?" y "Si las hay…" solo con "Sí".
- **Campos obligatorios** marcados de forma visible antes de enviar.
- **Aviso de "guardado"** junto al botón (o que haga scroll hasta él), con `aria-live`. Hoy aparece arriba, fuera de la vista (`profile.ts:35`).
- **Estilo de etiquetas**: un único estilo para las etiquetas y las leyendas de radio (`.radio-group legend` no tiene estilo y sale a 14 px Tinta frente a 12 px Corteza). Más separación entre los radios.
- **Campos numéricos** ("personas", "horas") con un ancho acorde a su contenido (≈120 px).
- **Contraseña**: la pista "Al menos 12 caracteres" (en lugar de "Entre 12 y 256 caracteres") y un botón para mostrar u ocultar.
- **Separación entre tarjetas** acorde a la escala (hoy son 16 px). El email no se repite en tres sitios si no hace falta.
- **Aviso de borrado** con un ancho de línea de 65–75 caracteres (hoy son ~111).

### Preferencias (`/perfil/preferencias`, `preferences.ts`)
- **Razas** agrupadas por especie ("Gatos", "Perros"), con "Mestizo / Desconocida" el primero de cada grupo, y plegadas por defecto bajo "Elegir razas concretas (opcional)". Hoy se muestran 38 chips mezclados y "Mestizo" aparece dos veces.
- **Espaciado de los títulos**: el título de cada pregunta debe quedar más cerca de sus chips que del separador superior (`base.css` ≈1201). La frase "Todas las preguntas son opcionales…" no debe ir pegada a "Especie".
- **Edad**: "Cualquiera" en lugar de "Sin límite", y validar que la mínima no supere la máxima (igual que en la galería).
- **"Convivencia con niños"** con el mismo control que las demás preguntas (chips), no como una casilla suelta.
- **Tras guardar**, ofrecer "Ver mascotas en Descubrir".
- **Preferencias como pestaña del perfil** (decisión del responsable, 28/11/2026): pasan a ser la pestaña "Preferencias" de `/perfil` y **se quita su entrada de la barra lateral**. Descubrir sigue enlazando directamente a esa pestaña. Así desaparece el choque entre el sobretítulo "Mi perfil" y el enlace activo "Preferencias".

### Chips seleccionados (toda la app; decisión del responsable, 28/11/2026)
- Los chips seleccionados de filtros y preferencias pasan a **Velo cielo** (`--color-accent-soft`) con borde Cielo profundo, manteniendo la seminegrita y el `✓`. Es lo que ya dice `design-system.md` (§2, §3); hoy el código los pinta en Albaricoque (`base.css` ≈1236).
- El foco de los chips, con el anillo global.
- El naranja queda solo para la acción principal.

### Nueva incidencia (`/incidencias/nueva`, `incidents.ts`)
- **Cabecera con el contexto**: "Sobre: {protectora} · Visita a {mascota}, {fecha}" cuando venga `visita`.
- **Motivo preseleccionado** según el origen (por ejemplo, "Reclamar la ausencia" → `WRONG_ATTENDANCE`). Los motivos se muestran como radios, cada uno con una frase de ayuda, incluido "Otro".
- **Enlace "Cancelar"** que vuelve atrás. Sin `usuario`, ofrecer un camino de vuelta, no solo un error.
- **`textarea`** con `required`, `aria-describedby` hacia su error y el límite visible (5.000).
- **Mismo estilo** en las etiquetas "Motivo" y "Explica qué ha pasado".
- **Botón** con su ancho natural.
- **Línea de "qué pasa después"**: quién la revisa y que te avisaremos cuando se resuelva.
- **Errores de los radios** (`choice-fields.ts:23`) con su `id` y `aria-describedby`, en toda la app.

## Flujo 6 · Bandeja de la protectora (crítica del 28/11/2026, aprobada entera)

> **Ojo:** el punto más grave de este flujo **no es de front**. La bandeja no muestra las solicitudes de adopción `PENDIENTE` (incumple CU-22), porque `GET /api/shelter/adoptions` solo devuelve `APPROVED` y `COMPLETED` (`models/adoptions.ts:309`). Eso va en la tarea funcional **T-58**. Lo que sigue es la parte visual, que se apoya en ese dato.

### Bandeja (`/protectora/solicitudes`, `shelter-inbox.ts`)
- **Secciones:**
  - "Visitas por responder".
  - "Adopciones por decidir": agrupadas por mascota, con foto, "N candidatos", la solicitud más antigua y el botón "Comparar candidatos".
  - "Ausencias por marcar": visitas confirmadas ya terminadas, dentro del plazo de RN-105.
  - "Próximas visitas".
  - "Adopciones pendientes de entrega".
- **Resumen arriba:** "Tienes N visitas por responder · N adopciones por decidir · N ausencias por marcar".
- **Fila de solicitud:**
  - Empieza con la miniatura de la mascota y una frase: "Iker Goikoetxea quiere conocer a Pistacho · sáb 30 nov, 10:00–11:00".
  - El plazo va como **insignia relativa** ("Quedan 5 h"), en Advertencia cuando faltan menos de 6 h y siempre con texto. La hora absoluta va debajo o en el `title`.
  - "Confirmar visita" va como botón secundario con ✓ y nombra su objeto. No hay un botón naranja en cada fila.
  - Accesos directos al perfil y al chat.
- **Aviso al confirmar o rechazar** desde la bandeja, igual que en Turnos y con `aria-live`. El foco no se pierde al repintar.
- **Visitas que caducan:** no deben desaparecer en silencio. Basta con avisar, por ejemplo con un historial breve o una notificación.
- **Filas de adopción:** llevan su insignia (mapa único) y solo la fecha en "Entregada el …". La rejilla no se descuadra cuando hay 3 hijos en 4 columnas.
- **Subtítulo:** "Aquí tienes lo que espera tu respuesta, lo más urgente primero." Se quitan el sobretítulo "PROTECTORA" y "Las horas son de Madrid".
- **Estados vacíos:** cálidos (G4), no tres avisos azules iguales.
- **Contadores** en "Solicitudes" y "Mensajes" de la barra lateral, también para la protectora.
- **Inicio de la protectora = la bandeja** (decisión del responsable, 28/11/2026). Va en T-58.

### Candidatos (`/protectora/mascotas/:id/candidatos`, `shelter-candidates.ts`)
- **Tabla comparativa**, con un candidato por columna (2–3) y filas fijas:
  - Visita: fecha y "Asistió ✓".
  - Ausencias con la protectora.
  - Vivienda, jardín, personas, niños, otras mascotas, experiencia, horas solo, gastos y "Por qué quiere adoptar".
  - Debajo, "Ver perfil y notas · Abrir chat".
  - Se reutiliza `householdList`.
- **Cabecera:** miniatura y estado de la mascota, "Solicitudes recibidas: N" y "Visitaron y aún pueden pedirla: {nombre} (hasta el {fecha})", según RN-116.
- **Notas internas** del candidato visibles en la tabla, aunque sea resumidas.
- **Acciones al pie de cada columna:** "Elegir a {nombre}" es la acción final, sin un naranja repetido en cada columna, y "Rechazar" queda menos destacado.
- **Textos:**
  - "Visitó a {mascota}" en lugar de "Visitó a la mascota".
  - "Lo que nos cuenta" en lugar de "Respuestas".
  - Sin el formato "Pregunta: Sí" en negrita.
  - Email y teléfono como `mailto:` y `tel:`.
  - "Horas sola al día" (`:26`) concuerda con el sexo de la mascota.
  - El nombre del candidato lleva el estilo de título.
- **Barra lateral:** en candidatos se marca "Mis mascotas" (G6).

### Decisiones de alto riesgo (diálogos propios, contenido concreto)
- **Aprobar** (`shelter-candidates.ts:39`): "Vas a elegir a {adoptante} para {mascota}. Pasará a Reservada. {otros} quedarán como no seleccionados y se anulará(n) N visita(s). Avisaremos a todos." (RN-124).
- **Rechazar una adopción** (`:45`): motivo **obligatorio** (RN-123), en un `textarea` con frases rápidas. Hoy `prompt` acepta un motivo vacío.
- **Registrar entrega, cancelar y devolución** (`shelter-inbox.ts:61-74`): diálogos propios. Cancelar exige motivo. Registrar la entrega puede tener un pequeño momento cálido ("{mascota} ya está en casa").
- **Bloquear** (`adopter-block.ts:59`): "Bloquear a {nombre}…" con el estilo **peligro** de `DESIGN.md`, no `submitButton` naranja a todo el ancho. El formulario se despliega solo bajo demanda (`<details>` o diálogo). La duración del primer bloqueo sale de la configuración ("unos días" → la cifra). Las etiquetas "Motivo" y "Detalle" llevan el mismo estilo.

### Perfil del adoptante (`/protectora/adoptantes/:id`, `shelter-adopter.ts`, `adopter-notes.ts`)
- **Dos columnas:**
  - A la izquierda, el estado con esta protectora: la solicitud de adopción pendiente con "Comparar candidatos", las visitas con insignia y las ausencias. Debajo, las **notas internas**, con las existentes **encima** del campo nuevo.
  - A la derecha, el hogar y el contacto, con "Abrir chat".
- **"Si algo va mal"** al pie, discreto: "Bloquear…" y "Abrir una incidencia" como botones pequeños o enlaces.
- **"Volver"** como enlace arriba, que vuelve al origen real. Hoy "Volver a solicitudes" está fijo y es un botón a todo el ancho.
- **Nota:** etiqueta visible ("Añade una nota para el equipo") y botón con su ancho natural.
- **Localidad:** "Getxo (Bizkaia)" en lugar de la provincia suelta.
- **Ausencias:** "0 visitas no asistidas" solo se muestra si hay alguna, y entonces en Error con icono.
- **Insignia del historial:** no se estira (hoy ~210 px, `:29`). La fila del historial lleva foto.
- **Espaciado vertical** regular entre tarjetas.

### Mensajes como protectora (`messages.ts`)
- **Cabecera:** el nombre del adoptante enlaza a su perfil.
- **Franja de contexto** específica: "Solicitud de adopción de Pistacho · Pendiente · Comparar candidatos" o "Visita pendiente · responde antes de…" con Confirmar y Rechazar.
- **Campo de texto** (`:90`) con el estilo de campo del sistema. Hoy tiene el borde `inset` del navegador y radio 0.
- **Nombre en las burbujas:** en un chat entre dos personas, no se repite encima de cada burbuja ajena.
- **Subtítulo:** "Los adoptantes te escriben tras pedir una visita." en lugar de "Una conversación por adoptante."

## Flujo 7 · Gestión de la protectora (crítica del 28/11/2026, aprobada entera)

> Hay dos puntos que **no son de front**:
> - la foto principal y el número de solicitudes de adopción por mascota en `GET /api/shelter/pets`;
> - el estado de validación de la protectora en la sesión, para el aviso de RN-22.
>
> Los dos van en **T-58** (decisión del responsable, 28/11/2026). Lo demás es front.

### Mis mascotas (`/protectora/mascotas`, `shelter-pets.ts`)
- **Fila de cada mascota:** miniatura de 64 px (o el marcador de G3), nombre y edad, la insignia de estado y, si las hay, "N solicitudes de adopción · Comparar". Las acciones rápidas van en la propia fila.
- **Sin fotos:** aviso "Sin fotos: añade al menos una", en Advertencia y con texto.
- **Orden:** primero lo que pide atención, es decir, las que tienen solicitudes y las que no tienen fotos.
- **Resumen arriba** ("3 mascotas · 3 disponibles"). La columna de raza no se repite en cada fila.
- **Estado vacío:** con SVG (G4).
- **Aviso fijo de validación** (RN-22) mientras la protectora no esté validada: "Tu protectora está pendiente de validación: tus mascotas aún no son visibles para los adoptantes". Va en esta pantalla y en Turnos.

### Dar de alta y editar una mascota (`/protectora/mascotas/nueva`, `/protectora/mascotas/:id`)
- **Cabecera de la edición:**
  - foto principal, nombre de la mascota (no "Editar mascota"), insignia de estado y "lleva N días esperando hogar" (RN-49);
  - enlace "Ver cómo la ven los adoptantes" (`/mascotas/:id`);
  - "Solicitudes de adopción (N)".
- **Orden de las secciones:** cabecera, fotos, datos y, al final, una zona discreta "Retirar la ficha" con el estilo peligro. Hoy la baja va justo debajo del título (`shelter-pets.ts:267-275`). "Reactivar" no es un botón principal mientras ya haya otro naranja.
- **Fotos** (`pet-photos.ts`):
  - **Principal:** la foto principal más grande, con la marca "Principal · sale en la galería" y **el mismo recorte 4:3** que en la galería (hoy es 1:1, `base.css` ≈730). La insignia "Principal" no usa el color de "Disponible".
  - **El resto:** en miniatura, con radio de 8 px (hoy 20), "Hacer principal" y un menú o iconos para mover y eliminar. Hoy cada foto tiene 4 botones apilados de anchos distintos, y la primera muestra la insignia y además un botón "Principal" desactivado.
  - **Subida:** subida múltiple (`multiple`), "Subiendo…" con progreso, el texto "Hasta {máx} fotos (JPEG, PNG o WebP, 5 MB como máximo)" con los valores de la configuración y un contador "2 de 6". Al borrar una foto, "Deshacer".
  - **Accesibilidad:** texto alternativo útil, en lugar de "Foto 1". Al reordenar, el foco no se pierde.
- **Al crear:** explicar que las fotos se añaden después. Tras dar de alta, mostrar un aviso de éxito ("Ya está. Ahora añade sus fotos") con el foco en "Añadir fotos".
- **Guardado:** explicar que las fotos se guardan al momento y los datos con el botón. "Cambios guardados" aparece junto al botón, con `aria-live`; hoy sale arriba, fuera de la vista (`:259-261`).
- **Formulario en secciones:**
  - "Quién es": nombre, especie y raza, nacimiento, sexo y tamaño.
  - "Su historia": descripción con la pista "Cuéntales cómo es en el día a día: qué le gusta, cómo se lleva con la gente, qué necesita…" y un contador de 3.000 caracteres.
  - "Convivencia".
  - "Salud".
- **Especie y raza en dos campos:** especie con radios y raza filtrada por especie, con "Mestizo / Desconocida" la primera. Hoy es un único desplegable de 38 opciones.
- **Validación:**
  - campos obligatorios marcados, incluida la descripción;
  - la fecha de nacimiento con `max` = hoy;
  - textos de salud en neutro ("Vacunación al día", "Desparasitación", "Esterilización", "Microchip"), o que concuerden con el sexo elegido.
- **Motivo de baja:** "Ficha creada por error", en lugar de "Error".
- **Estado:** en la edición se muestra con la misma insignia que en la lista, no como texto plano "Estado: Disponible · Alta: …".
- **Ancho:** las tarjetas de estado, fotos y formulario llevan el mismo ancho. "Ver solicitudes de adopción" deja de ser un botón a todo el ancho.
- **Ficha pública vista por la protectora:** no dice "← Volver a explorar", sino "← Volver a la edición".

### Turnos (`/protectora/turnos`, `shelter-slots.ts`)
- **Campos del sistema** (clase de campo, etiqueta en Label Corteza). Hoy son los nativos: 21 px de alto, radio 0, borde `inset` y letra monoespaciada (`:31-39`, `:195-211`).
- **Un solo formulario "Publicar turnos":**
  - modo "Un día" o "Repetir varios días", con los días como chips L M X J V S D;
  - un único botón principal con su ancho natural;
  - vista previa "Se crearán N turnos".
  - Hoy son dos formularios, con los recurrentes plegados y dos barras naranjas a todo el ancho.
- **"Plazas":** con la ayuda "cuántas visitas puedes atender a la vez (cada una es un adoptante con una mascota)".
- **Agenda:**
  - empieza en "Próximos", agrupada por semana ("Esta semana", "La que viene"), con el día como título;
  - el historial va plegado en "Turnos pasados".
  - Hoy empieza por el pasado, en orden ascendente, con el día como sobretítulo.
  - Valorar un botón "Repetir esta semana".
- **Turnos pasados:** en lugar de "0 de 2 plazas ocupadas · 2 libres", mostrar "N visitas realizadas". La lógica es correcta (RN-82), pero el texto confunde. Los botones desactivados explican por qué: "Ya pasó: se guarda como historial".
- **Turnos a menos de 48 h:** en vez de "N libres", "Ya no admite solicitudes nuevas" (RN-87).
- **Ausencias:** "Puedes marcarla hasta el {fecha y hora}" (RN-105), en Advertencia cuando queden menos de 6 h. El plazo sale de la configuración.
- **Visitas de cada turno:**
  - Llevan insignia (mapa único), no texto plano.
  - Tienen una sangría coherente con "Sin visitas." (`:141`).
  - "Confirmar" no es naranja en cada visita.
- **Avisos y foco:** el aviso "sus visitas se anularán" solo aparece si el turno tiene visitas (`:155`). Al pulsar "Modificar", el foco pasa al formulario, y los errores salen junto a la tarjeta editada, no arriba.
- **Botones desactivados** legibles (contraste suficiente) en toda la app.
- **Textos:** se quitan "Protectora" y "Las horas son de Madrid" (`:293`, `:295`).

## Flujo 8 · Admin (crítica del 28/11/2026, aprobada entera)

> Algunos puntos necesitan **datos nuevos de la API**, que van en la tarea **T-59**:
> - nombres del actor y del elemento en la auditoría;
> - recuentos de lo que se anula o se ve afectado en los diálogos;
> - nombres, roles y datos de la visita o adopción en las incidencias;
> - historial de suspensiones.
>
> Lo demás es front. El orden de la auditoría y los datos de la demo (una protectora pendiente y una incidencia abierta) van en T-57.

### Inicio del admin
- **Inicio como bandeja**, igual que el de la protectora: "N protectoras por validar · N incidencias abiertas · N adopciones aprobadas sin entregar desde hace más de X días (RN-128)". Se usan las API que ya existen (`listShelters("PENDING")`, `listIncidents("OPEN")`, `getStats`). Hoy es "Hola de nuevo" con el aviso de sesión (`home.ts:20-22`).
- **Barra lateral:** contadores de pendientes y abiertas. Ordenar las secciones según la frecuencia de uso.

### Protectoras (`/admin/protectoras`, `admin-shelters.ts`)
- **Pestañas** con contador ("Pendientes (0) · Validadas (4) · Rechazadas (0)"). Arreglar la mezcla de estilos según G1.
- **Tarjetas:**
  - Insignia de estado con fecha: "Validada el …" (`validatedAt` ya viene en `AdminShelter`), o "Rechazada el … · Motivo".
  - Enlace "Ver ficha pública".
  - No reutilizar `.shelter-card` del explorador con efecto al pasar el ratón, porque no se pueden pulsar (`base.css` ≈1116, definida dos veces).
- **Validar:**
  - Botón secundario con ✓, que abre un **diálogo**: "Vas a validar a {protectora} (CIF …). Sus N mascotas serán visibles para los adoptantes. Puedes revocarlo después." El naranja va dentro del diálogo.
  - Tras validar o revocar, aviso de éxito con `aria-live` y "Ver en Validadas".
  - Los avisos de error no se acumulan (`admin-shelters.ts:54`).
- **Revocar y rechazar:**
  - Estilo peligro, con "Cancelar".
  - El motivo dice si es de rechazo o de revocación.
  - Abrir el formulario no descuadra la fila.
  - El botón de envío lleva su ancho natural.
- **Estado vacío** de "Pendientes" (G4).

### Cuentas (`/admin/cuentas`, `admin-users.ts`)
- **Filtros** por tipo de cuenta y por suspendidas. Buscador con el estilo de campo y etiqueta visible. Paginación o "Cargar más".
- **Estado de la cuenta:** como insignia del mapa único ("Suspendida" en Error), no "Estado: Activa" en texto plano. Mostrar el historial de suspensiones (RN-156).
- **Suspender:**
  - Estilo peligro, que despliega el formulario o un **diálogo**: "{nombre} no podrá iniciar sesión. Se anularán sus N visitas y N solicitudes de adopción y avisaremos a las protectoras" (RN-158). Para una protectora: "mantiene sus solicitudes" (RN-157).
  - "Cancelar".
  - El desplegable de motivo con **un solo** marcador: hoy aparecen "Elige una opción" y "Elige un motivo" (`admin-users.ts:183`).
  - Ids únicos aunque haya varios formularios abiertos (`field-reason`).
- **Reactivar:** botón secundario (no naranja en cada tarjeta) con confirmación.
- **Subtítulo:** menciona también RN-157.

### Incidencias (`/admin/incidencias`, `incidents.ts`)
- **Cabecera y pestañas:**
  - La misma cabecera que las demás pantallas del admin: sobretítulo "Administración" y subtítulo.
  - Pestañas con la clase del sistema. Hoy usan `class: "tab"`, que no existe en el CSS (`:183`), y la activa no se ve.
  - Contadores en las pestañas ("Abiertas (2)").
- **Cabecera de cada incidencia:** "{nombre} ({rol}) → {nombre} ({rol})" y "Visita a {mascota}, {fecha} · {estado}". Hoy aparecen el email y "visita n.º 5".
- **Enlaces de cada parte:** a su cuenta y a su actividad, más "Suspender a…" desde la propia incidencia. Mostrar el historial de incidencias y bloqueos de cada parte (RN-152, RN-203).
- **Cierre:**
  - Un botón "Cerrar incidencia…" despliega Resolver o Descartar (radios) y el texto, con la ayuda "{denunciante} recibirá este texto" (RN-169), más lo que pasa con la otra parte (RN-170). Hoy el formulario está siempre abierto y hay un "Resolver" naranja en cada una.
  - En una incidencia `WRONG_ATTENDANCE`, ordenar las 4 acciones por prioridad. "Corregir la asistencia" pide confirmación.
- **Incidencias cerradas:** resolución con su fecha (`resolvedAt`) y la descripción con un ancho de línea limitado.
- **Estado vacío** cálido (G4) en lugar de `p.muted`.

### Catálogos (`/admin/catalogos`, `admin-catalogues.ts`)
- **Formularios** "Nueva especie", "Añadir raza" y renombrar **en una fila**. Hoy salen centrados con el botón debajo, porque `.catalogue-form` hereda `flex-direction: column` de `.form` (`base.css` ≈1923).
- **Editar:**
  - Icono de lápiz con `aria-label="Editar {raza}"`, o un botón de texto en Corteza. Hoy hay unos 40 botones "Editar" con el mismo peso.
  - Edición en línea con Guardar, Cancelar y Esc.
  - Etiqueta visible, no el texto de ejemplo.
- **Renombrar** pide confirmación: "'{actual}' pasará a llamarse '{nuevo}' en las N fichas que la usan".
- **Especie como título** (h2) con contador ("Gato · 14 razas"), para que no se salte de h1 a h3. "Añadir raza" al principio de cada lista.
- **"Mestizo / Desconocida"** no se puede renombrar, porque es un valor especial.
- Aviso al crear una especie o una raza.

### Actividad (`/admin/actividad`, `admin-activity.ts`)
- **Frases legibles**, con un mapa acción → frase en el cliente: "Can Solo confirmó la visita a Diana". Hoy se ve `VISIT_CONFIRMED`, `email (SHELTER)`, `Visit #3` y el JSON de `details` (`:131-140`).
- **Cambios** como "Estado: Pendiente → Confirmada", con las etiquetas del mapa de insignias. El rol, en castellano.
- **Filas agrupadas por día.**
- **Enlaces en cada fila:** "Ver historial de este elemento" y "Ver todo lo de esta cuenta", que rellenan los filtros y sustituyen a los campos de "Nº del elemento" y "Nº de la cuenta".
- **Cifras** en tres grupos titulados (Adopciones · Visitas · Moderación), sin huecos en la rejilla `.facts`. "—" se explica como "Aún no hay datos".
- **Filtros:** campos con estilo, "Quitar filtros" y subtítulo de la página.
- **Tabla:** con `<caption>`. Si se corta en 200 filas, debe decirlo ("Mostrando las 200 más recientes").

## Flujo 1 · Acceso (crítica del 28/11/2026, aprobada entera)

### Entrada pública (`/` y `/mascotas` sin sesión; `home.ts:61-63`, `gallery.ts`)
- **Cabecera que cuenta qué es Lagun** (maqueta `landing.png`), en lugar del sobretítulo "EXPLORAR":
  - un titular en Fraunces con la promesa, por ejemplo "Busca, visita y adopta, todo en un mismo sitio";
  - una franja de 3 pasos con iconos SVG: Encuentra · Pide una visita y habla con la protectora · Solicita la adopción. **Sin cifras inventadas**; como mucho, el recuento real de la galería.
- **Filtros:** para el visitante, solo Especie (chips) y Provincia visibles; el resto, bajo "Más filtros".
- **Llamadas a la acción:**
  - al final, la franja de la maqueta "Crea una cuenta para conocerlas a todas";
  - en la cabecera, "¿Eres una protectora?" → `/registro/protectora`.
- **Diálogo de RN-187:**
  - Con la foto y el nombre de la mascota: "Para conocer a {nombre}, crea tu cuenta".
  - Con relleno y dos acciones: "Crear cuenta de adoptante" (directo a `/registro/adoptante`, sin pasar por `/registro`) y el enlace "Ya tengo cuenta".
  - Fondo del velo en marrón cálido, no negro (`base.css` ≈850).
  - `aria-labelledby`.
  - Opcional: recordar la mascota para volver a ella después de entrar.
- **Tarjeta de la galería pública:** no puede ser un `<button>` con un `h2` dentro y un `aria-label` que tape la raza, la edad y la ubicación.
- **Alineación:** la cabecera pública (marca) y el contenido, alineados por la izquierda.
- **Título de la pestaña:** un `document.title` por pantalla.

### Registros (`/registro/adoptante`, `/registro/protectora`, `register.ts`)
- **Desbordamiento:** `.form__row` (`base.css:253`) con `minmax(0, 1fr)` y `width: 100%` en los campos de `.field`. Hoy Apellidos, Teléfono y Localidad se salen hasta 22 px de la tarjeta, y las columnas no miden lo mismo.
- **Validación en línea** al salir de cada campo, `aria-invalid` en los campos con error y el "✕" fuera del texto que lee el lector de pantalla.
- **Comprobaciones antes de enviar:**
  - Edad: `max` en la fecha y la pista "Tienes que ser mayor de edad" (RN-25).
  - Casilla de términos (RN-186).
  - Hoy sus errores llegan del servidor sin campo y salen arriba. Opcional, con API: que devuelvan su campo.
- **Ayudas de los campos:**
  - Teléfono con formato ("9 cifras, por ejemplo 612 345 678") y quién lo verá; lo mismo para la fecha de nacimiento.
  - `autocomplete="address-level1"` en Provincia y `off` en CIF.
- **Grupos:** "Tu cuenta / Sobre ti / Dónde vives".
- **Lo ya aprobado en el flujo 5** también aplica aquí: el texto de la contraseña, el botón para verla y los campos obligatorios marcados.
- **Pistas:** no repiten el subtítulo ("Te enviaremos…") y van al menos a 13 px (Small).
- **Protectora:**
  - Título propio: "Registra tu protectora · Una sola cuenta para todo el equipo" (maqueta 04).
  - "Email de la cuenta" explica que la usa todo el equipo (RN-09) y que no es público.
  - Una lista de lo que hace falta antes de empezar: CIF, dirección donde se harán las visitas y teléfono.
  - El aviso informativo va al final, como "qué pasa después", no antes del primer campo.

### Iniciar sesión (`login.ts`)
- **Orden del tabulador:** "¿Has olvidado tu contraseña?" no se cuela entre el email y la contraseña.
- **Subtítulo neutro:** "Entra para seguir con tu adopción", en vez de "seguir buscando a tu compañero".
- **Botones:** la flecha "→" no va como texto. El botón dice "Entrando…" mientras envía (igual en todos los formularios).
- **Verificación pendiente:** un enlace fijo "¿No te llegó el email de verificación?" → `/revisa-tu-email`.

### Tipo de cuenta (`account-type.ts`)
- Título que no se parta en dos líneas: "¿Cómo vas a usar Lagun?".
- Iconos SVG propios en lugar de ♡ y ⌂.

### Después de registrarse (`/revisa-tu-email`, `check-email.ts`)
- **Email y rol en `sessionStorage`** (`setPendingEmail(email, role)`): hoy viven solo en memoria y se pierden al recargar (`:8`).
- **Para la protectora, un 4.º paso:** "Comprobaremos tu CIF. Mientras tanto puedes crear fichas y turnos, que no serán visibles hasta la validación (RN-22). Te avisaremos."
- **Sin email pendiente:** un modo "Pide un enlace nuevo" con su propio título. Hoy dice "Último paso · Te hemos enviado…", que es falso.
- **Plazos** sacados de la configuración: "El enlace vale 24 horas" (RN-177) y "Puedes pedir otro cada 5 minutos" (RN-180).
- **Acciones:** la principal es abrir el email o reenviar; "Ir a iniciar sesión" pasa a enlace. El email aparece en una pastilla (maqueta 06).
- **Un gesto amable** con ilustración SVG (G4).

### Enlaces del correo (`password-recovery.ts`, `verify-email.ts`)
- **Restablecer contraseña:** sin `token`, mostrar "Este enlace no está completo. Ábrelo de nuevo desde el email o pide otro", en vez del formulario. Añadir "Vale 30 minutos y solo se puede usar una vez" (RN-178), también en el texto de "enviado".
- **Verificar email:**
  - Títulos según el caso: "¡Email verificado!" o "Este enlace no funciona", en lugar de "Verificación de tu email".
  - Sin token, no mostrar "Los datos enviados no son válidos".
  - Un enlace de vuelta.
- **Recuperar contraseña:** el mensaje de resultado **sustituye** al formulario (hoy se añade debajo).
- **Términos:** usar "email" en todo el texto, no "correo".

### Confianza e iconos (todo el acceso)
- **Iconos SVG propios** (llave, sobre, corazón, casa) en el círculo `auth-card__icon`, en lugar de 🔑, ✉, ♡ y ⌂ (`form.ts:127`, `password-recovery.ts:33` y `:68`, `check-email.ts:42`, `verify-email.ts:8`, `account-type.ts:129-130`). El logo va en G8.
- **Pie "Privacidad · Términos · Ayuda"** (`auth-layout.ts:59`): **se quita** (decisión del responsable, 28/11/2026). La casilla de aceptación de términos (RN-186) se queda sin enlace; no se crean páginas legales.
- **`scrollbar-gutter: stable`**, para que la tarjeta no salte 7 px entre pantallas con y sin barra de desplazamiento.
- **Avisos dentro de tarjetas** (`nested-cards`): se resuelven junto con G5.
