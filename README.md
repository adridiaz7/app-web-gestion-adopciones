# Lagun · Adopción responsable

Aplicación web que conecta **protectoras de animales** y **personas que quieren adoptar** en España, y digitaliza el proceso de adopción de principio a fin: buscar, visitar, hablar con la protectora, solicitar la adopción y entregar la mascota.

![Portada de Lagun](docs/capturas/portada.png)

## Qué hace

Lagun tiene tres tipos de cuenta, cada una con su propia aplicación:

- **Adoptante.** Explora las mascotas en un buscador con filtros o en el modo **Descubrir**, tarjeta a tarjeta, según sus preferencias. Guarda favoritas, pide visitas en los turnos de la protectora, habla con ella por chat y, después de la visita, solicita la adopción.
- **Protectora.** Da de alta sus mascotas con fotos, publica turnos de visita, responde solicitudes, **compara candidatos** con los datos de cada hogar, registra la entrega y consulta su histórico de adopciones. Puede bloquear a un adoptante si hace falta.
- **Administración.** Valida a las protectoras (sus mascotas no se ven hasta entonces), gestiona cuentas, catálogos e incidencias, y consulta el registro de actividad.

El recorrido completo es: **descubrir → visita → chat → solicitud → elección del candidato → entrega**, con plazos, recordatorios y notificaciones en cada paso.

| Descubrir | Ficha de la mascota |
|---|---|
| ![Modo Descubrir](docs/capturas/descubrir.png) | ![Ficha de Pistacho](docs/capturas/ficha.png) |

| Bandeja de la protectora | Comparar candidatos |
|---|---|
| ![Bandeja de solicitudes](docs/capturas/protectora-bandeja.png) | ![Candidatos para Pistacho](docs/capturas/candidatos.png) |

| Histórico de adopciones | Administración |
|---|---|
| ![Histórico de adopciones](docs/capturas/historial.png) | ![Validación de protectoras](docs/capturas/admin.png) |

Toda la aplicación se adapta al móvil, con una barra de pestañas inferior:

<p>
  <img src="docs/capturas/movil-descubrir.png" alt="Descubrir en el móvil" width="260">
  <img src="docs/capturas/movil-ficha.png" alt="Ficha en el móvil" width="260">
</p>

## Cuentas de demo

Después de `npm run db:reset`, la base de datos tiene protectoras, mascotas con fotos e historial (visitas, chats, solicitudes, adopciones). Todas las cuentas comparten la misma contraseña: **`Lagun-demo-2026`**. En la cabecera de [`db/seed.sql`](db/seed.sql) está la lista completa de cuentas y lo que encuentra cada una.

| Rol | Cuenta | Qué enseña |
|---|---|---|
| Adoptante | `adoptante@lagun.test` | Una visita hecha con la que ya puede pedir la adopción, otra confirmada, una pendiente, favoritos, chats y mascotas por descubrir. |
| Protectora | `cansolo@lagun.test` | Una solicitud de adopción por decidir, turnos, chats e histórico de adopciones. |
| Administración | `admin@lagun.test` | Una protectora por validar, una incidencia abierta y el registro de actividad. |

## Stack y arquitectura

| Parte | Tecnología |
|---|---|
| Servidor | Node 24, Express 5 y TypeScript (Node ejecuta los `.ts` directamente). |
| Base de datos | PostgreSQL 18 con SQL escrito a mano y parametrizado (`pg`), **sin ORM**. |
| Frontend | TypeScript compilado con `tsc`, **sin framework ni bundler**: SPA con router propio sobre la History API. |
| Validación | Zod en el servidor. |
| Sesiones | Filas en la tabla `Session` y cookie `httpOnly`, sin JWT. Contraseñas con Argon2. |
| Tests | Vitest y Supertest contra una base de datos PostgreSQL real. |

```
Navegador (SPA)  ──►  Express (un solo origen)
                        ├── /api/*   routes → controllers → services → models → PostgreSQL
                        │            (formato)   (reglas y      (SQL)
                        │                         transacciones)
                        ├── /uploads  fotos
                        └── /*        index.html de la SPA
                      jobs (setInterval) → los mismos services
```

- **Controladores:** solo validan el formato de la entrada y traducen el resultado a HTTP.
- **Servicios:** contienen todas las reglas de negocio, cada una citada por su identificador (`RN-xx`), y abren las transacciones.
- **Modelos:** solo SQL.
- **Trabajos programados** (caducidad de visitas, recordatorios, cierre de plazos): llaman a los mismos servicios y son idempotentes.
- **Chat y notificaciones:** funcionan por sondeo periódico, sin WebSockets.
- **Plazos y límites** (48 h de antelación, cupos, días de descarte…): son configurables, no están escritos en el código.

¿Por qué sin framework? Por control y simplicidad: el proyecto tenía que ser pequeño, comprensible de punta a punta y sin dependencias que no hicieran falta.

## Cómo se ha construido

Lo que más me interesa enseñar de este proyecto es el proceso:

- **Reglas antes que código.** Más de 200 reglas de negocio (`RN-xx`) y 56 casos de uso (`CU-xx`) documentados antes de programar. Sus identificadores no cambian nunca, y aparecen en el código y en los nombres de los tests, de modo que cada regla se puede seguir desde el documento hasta su comprobación.
- **TDD estricto.** Primero el test en rojo, después el código. Hay 974 tests, de integración contra una base de datos real y unitarios.
- **Tests bloqueados.** Al terminar una funcionalidad, sus tests se bloquean con un hash ([`scripts/test-lock.ts`](scripts/test-lock.ts)). Unos hooks de Claude Code impiden modificarlos sin la aprobación explícita del responsable, y `npm test` comprueba antes de ejecutarse que ninguno ha cambiado. El comportamiento nuevo lleva tests nuevos.
- **Integridad en la propia base de datos.** Muchas reglas se garantizan con `CHECK`, índices únicos parciales y claves foráneas compuestas (por ejemplo, la mascota y el turno de una visita tienen que ser de la misma protectora). Los estados son `text` + `CHECK` y nunca se borran filas con historial.
- **Auditoría.** Las acciones relevantes se registran en la misma transacción que la acción, sin triggers.
- **Desarrollo con agentes.** Un agente *desarrollador* implementa cada tarea con TDD y un agente *revisor* la revisa contra las reglas, la arquitectura y las convenciones antes de darla por buena. Durante una fase del proyecto trabajaron solos, programados, en una rama propia, con una revisión diaria guardada en [`docs/revisiones/`](docs/revisiones/).
- **Accesibilidad y diseño.** Sistema de diseño propio con tokens CSS, contraste AA y navegación con teclado (también en el modo Descubrir).

## Cómo arrancarlo en local

Requisitos: **Node 24** o superior y **PostgreSQL** (pensado para la versión 18).

```sh
npm install
cp .env.example .env        # ajusta DATABASE_URL; la contraseña de PostgreSQL va en pgpass, no en la URL
npm run db:reset            # crea las tablas y carga los datos de demo (BORRA la base de datos)
npm run build               # compila el servidor y el frontend
npm start                   # http://localhost:3000
```

Mientras desarrollas: `npm run dev` arranca el servidor con recarga y `npm run dev:client` compila el frontend al guardar.

| Comando | Qué hace |
|---|---|
| `npm test` | Ejecuta todos los tests, contra una base de datos `lagun_test` que se recrea en cada ejecución. |
| `npx vitest run <archivo> -t "RN-87"` | Ejecuta un solo test. |
| `npm run lint` · `npm run typecheck` | ESLint y comprobación de tipos del servidor y del cliente. |

## Despliegue

La demo pública se despliega gratis con **Render** (la app) y **Neon** (PostgreSQL). Crea los dos servicios en la región **Frankfurt**.

**Web Service de Render**

| Campo | Valor |
|---|---|
| Build command | `npm ci --include=dev && npm run build && npm run seed:photos` |
| Start command | `npm start` |
| Health check path | `/api/health` |

`seed:photos` copia las fotos de la demo a `uploads/seed` durante el build: el disco de Render es efímero, pero lo que deja el build está ahí en cada arranque (las fotos subidas después se pierden al reiniciar).

Variables de entorno (en el panel de Render; no hay archivo `.env`):

| Variable | Valor |
|---|---|
| `DATABASE_URL` | La cadena de conexión de Neon, con `?sslmode=require`. |
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1`. Render pone un proxy delante; sin esto todos los visitantes compartirían IP. Por sí sola no basta: detrás de Render hay además Cloudflare y la cadena de proxies de `X-Forwarded-For` cambia de una petición a otra (ver `CLIENT_IP_HEADER`). |
| `CLIENT_IP_HEADER` | `cf-connecting-ip`. Cloudflare pone en esta cabecera la IP real del visitante; el límite de intentos de login (RN-179) la usa como clave, así que cada visitante tiene su propio contador. Si no se define, la cabecera se ignora. |
| `APP_URL` | La URL pública del servicio (por ejemplo `https://lagun.onrender.com`). |
| `PORT` | Lo pone Render. |

El resto de parámetros (`.env.example`) tienen valor por defecto.

**Reinicio nocturno de la demo.** El workflow `.github/workflows/demo-reset.yml` ejecuta cada noche (03:00 UTC) `db/schema.sql` y `db/seed.sql` contra Neon, para devolver la demo a su estado inicial. También se lanza a mano desde la pestaña Actions (`workflow_dispatch`). Necesita el secreto del repositorio `DATABASE_URL` (la misma cadena de Neon). GitHub desactiva las tareas programadas tras 60 días sin actividad en el repositorio; si pasa, se reactivan desde la pestaña Actions.

## Documentación

| Documento | Contenido |
|---|---|
| [Reglas de negocio](docs/reglas-de-negocio.md) | Todas las reglas `RN-xx`. |
| [Casos de uso](docs/casos-de-uso.md) | Los casos de uso `CU-xx` de cada rol. |
| [Modelo entidad-relación](docs/modelo-entidad-relacion.md) | Diseño de la base de datos y consultas clave. |
| [Especificaciones técnicas](docs/especificaciones-tecnicas.md) | Stack, arquitectura, decisiones y glosario español ↔ inglés. |
| [Plan de desarrollo](docs/plan-de-desarrollo.md) | Las tareas, su estado y las decisiones tomadas por el camino. |
| [Sistema de diseño](docs/ux-ui/design-system.md) · [DESIGN.md](DESIGN.md) | Tokens, componentes y criterios visuales. |
| [Esquema SQL](db/schema.sql) | Las tablas, con sus restricciones comentadas. |

La documentación y la interfaz están en español; el código (tablas, identificadores, rutas de la API) está en inglés.

## Créditos

Las fotos de las mascotas y los logos de las protectoras de la demo tienen su origen indicado en [`db/seed-photos/CREDITOS.md`](db/seed-photos/CREDITOS.md). Las protectoras, las personas y los datos de la demo son ficticios.

Proyecto desarrollado por Adrián Díaz Ruiz (https://github.com/adridiaz7).
