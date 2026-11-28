# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Dos audiencias principales con el mismo peso de diseño (confirmado por el responsable, 27/11/2026):

- **Adoptante:** persona mayor de edad en España que busca una mascota. Explora la galería o el modo descubrir, guarda favoritos, pide visitas, solicita la adopción y habla con la protectora por chat.
- **Protectora:** una cuenta compartida por todo su personal (propietario y voluntarios, RN-09). Da de alta y gestiona sus mascotas, publica turnos de visita, atiende solicitudes y candidatos, chatea con adoptantes y puede bloquearlos.

Audiencias secundarias:
- **Administrador:** valida protectoras, suspende usuarios, gestiona catálogos e incidencias y consulta la actividad. Es una herramienta interna.
- **Visitante sin registrar:** solo ve la galería; al pulsar una tarjeta se le invita a registrarse (RN-187).

## Product Purpose

Lagun conecta protectoras y adoptantes y digitaliza el proceso de adopción de principio a fin (RN-01). Incluye registro y perfiles, cuestionario de preferencias, búsqueda (galería y modo descubrir), favoritos, visitas, adopción, chat, notificaciones, bloqueos, incidencias y administración (RN-02).

Es un proyecto de clase con demo el 3/12/2026 y formará parte del portfolio del responsable. El éxito inmediato es una demo fluida de los flujos completos de adoptante y protectora.

**Audiencia de la demo** (confirmado, 27/11/2026): se presenta en las instalaciones de una empresa, ante el profesor, compañeros de clase y algún miembro de la empresa. No es un proceso de selección, pero hay público profesional, así que la app debe verse acabada y creíble de principio a fin. Después, la verá quien consulte el portfolio.

**Uso diario de la protectora** (confirmado, 27/11/2026): sus tareas recurrentes son:
- crear y editar fichas de mascotas;
- aprobar o rechazar solicitudes de visita y de adopción;
- responder por chat las dudas de los adoptantes que han pedido una visita (el chat se abre con esa primera solicitud, y la protectora no puede iniciarlo; RN-134);
- publicar turnos de visita a medida que tiene disponibilidad.

Su pantalla de trabajo es una bandeja de pendientes: lo que importa es ver rápido qué espera respuesta.

## Positioning

Lagun es **el único lugar donde ocurre todo el proceso de adopción previo a que la mascota llegue a casa** (confirmado por el responsable, 27/11/2026): buscar y comparar mascotas, pedir visitas, solicitar la adopción y hablar directamente con la protectora por chat. Su razón de ser es facilitar y centralizar ese proceso, que hoy está repartido entre webs, formularios, llamadas y mensajes sueltos.

El proceso **termina con la entrega**: la protectora la registra con un clic, la adopción pasa a `COMPLETADA` y la mascota a `ADOPTADA` (RN-126, RN-206). El contrato y las tasas se gestionan fuera de la app, y lo que pasa con la mascota ya en casa también queda fuera.

"Comparar mascotas" significa, para el adoptante, guardar favoritos y abrir sus fichas. No hay una vista de comparación lado a lado, ni hace falta. La comparación explícita es la de la protectora entre los candidatos de una mascota (CU-28).

## Operating Context

- Aplicación web **pensada para escritorio** (RN-185), pero **adaptable a tablet y móvil** desde 375 px, con las mismas funciones (RN-213, decidido el 27/11/2026; tarea T-56, después del pulido visual). La demo se presenta en escritorio.
- Solo España y solo castellano (RN-184). Horario de referencia: Madrid.
- Las fichas de mascotas solo se ven con sesión iniciada; no hay enlaces públicos (RN-188).
- Chat y notificaciones por polling, sin tiempo real.

## Capabilities and Constraints

- Reglas de negocio en `docs/reglas-de-negocio.md` (RN-xx) y casos de uso en `docs/casos-de-uso.md` (CU-xx). Los IDs están congelados.
- Frontend en TypeScript vanilla compilado con `tsc`, **sin bundler** ni framework, y sin paquetes npm en el navegador. Estilos en `src/client/styles/` (`tokens.css`, `base.css`).
- El pulido visual (T-47) es **solo front**: sin cambios en reglas ni en la API.
- Los tests bloqueados (`tests/locked-tests.json`) no se tocan sin aprobación explícita del responsable.
- Fuera del MVP: donativos, apadrinamiento, voluntariado (RN-03) y lo listado en `docs/reglas-de-negocio.md` §17. El envío real de emails queda para el final.
- Glosario castellano ↔ inglés: `docs/especificaciones-tecnicas.md` §8.

## Brand Commitments

- Nombre: **Lagun** ("amigo" en euskera).
- Voz: **cercana, con tuteo**, cálida y sencilla, sin infantilizar (confirmado, 27/11/2026). Toda la interfaz en castellano.
- Sistema de diseño vinculante: `docs/ux-ui/design-system.md` (tokens, contrastes WCAG calculados, componentes y reglas de uso). Sus principios mandan sobre cualquier propuesta visual.
- Maquetas en `docs/ux-ui/` (acceso, app del adoptante y landing). Son orientativas, salvo las pantallas que T-47 manda seguir fielmente.

## Evidence on Hand

- Fotos de ejemplo de mascotas (Pexels, con créditos) y logos de protectoras generados con IA en `db/seed-photos/`; créditos en `db/seed-photos/CREDITOS.md`.
- Datos de demostración en `db/seed.sql`: 4 protectoras, 12 mascotas, visitas, notificaciones y auditoría.
- No hay testimonios, cifras de uso, clientes ni prensa reales. No se deben inventar.

## Product Principles

1. **Adoptante y protectora pesan lo mismo:** las pantallas de gestión de la protectora reciben el mismo cuidado que las del adoptante.
2. **El proceso se entiende de un vistazo:** cada visita y cada adopción muestra en qué estado está y qué toca hacer después.
3. **Alcance mínimo:** la opción más simple que funcione; nada fuera del MVP sin que lo pida el responsable.
4. **Accesible por defecto:** el color nunca va solo y el contraste cumple AA.

## Accessibility & Inclusion

WCAG 2.2 nivel AA. Los contrastes están calculados en `docs/ux-ui/design-system.md` §5. Texto siempre negro sobre los colores de la marca. El color siempre va acompañado de un icono o de un texto, para que funcione también con daltonismo.
