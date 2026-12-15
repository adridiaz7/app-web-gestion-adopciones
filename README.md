# Lagun · Adopción responsable

Aplicación web que conecta **protectoras de animales** y **personas que quieren adoptar** en España, y digitaliza el proceso de adopción de principio a fin: buscar, visitar, hablar con la protectora, solicitar la adopción y entregar la mascota.

![Portada de Lagun](docs/capturas/portada.png)

## Pruébalo en 1 minuto

**👉 [lagun.onrender.com](https://lagun.onrender.com)**

1. Abre el enlace. **La primera carga puede tardar hasta 1 minuto**: el servidor gratuito se duerme cuando nadie lo usa y tiene que despertarse. Después va a velocidad normal.
2. Pulsa **Iniciar sesión** y entra con una de estas cuentas. Todas tienen la misma contraseña: **`Lagun-demo-2026`**

| Quiero ver… | Entra con | Qué tiene preparado |
|---|---|---|
| La app de quien **adopta** | `adoptante@lagun.test` | Una visita hecha a Pistacho con la que ya puede pedir su adopción, otra visita confirmada, una pendiente, favoritos, chats y mascotas por descubrir. |
| La app de una **protectora** | `cansolo@lagun.test` | Una solicitud de adopción por decidir, turnos de visita, chats e histórico de adopciones. |
| La **administración** | `admin@lagun.test` | Una protectora esperando validación, una incidencia abierta y el registro de actividad. |

Para cambiar de cuenta, pulsa **Cerrar sesión** (en el menú de tu cuenta, arriba a la derecha, o al pie de la barra lateral) y entra con otra.

**Ten en cuenta:**
- **La demo es compartida y se reinicia cada noche** (a las 03:00 UTC). Puedes tocar lo que quieras: si alguien ha hecho algo antes que tú, quizá encuentres las cosas en otro estado, y al día siguiente todo vuelve al principio.
- **Usa las cuentas de arriba en vez de registrarte.** La app no envía emails de verdad (el envío está simulado: el mensaje se escribe en la consola del servidor), así que una cuenta nueva no se puede verificar.
- Los datos son ficticios. Las fotos subidas en la demo se pierden cuando el servidor se reinicia.

### Un recorrido de 5 minutos

Si no sabes por dónde empezar, este recorrido enseña el proceso completo de una adopción visto desde los tres lados.

**1. Como adoptante** (`adoptante@lagun.test`)
1. En **Explorar → Descubrir**, ve pasando mascotas tarjeta a tarjeta: guárdalas en favoritos o descártalas. También funciona con el teclado.
2. En **Visitas**, mira el estado de cada visita: hecha, confirmada y pendiente de respuesta.
3. En la visita ya hecha a **Pistacho**, pulsa **Solicitar adopción**. Rellena el formulario y envíalo.
4. En **Mensajes**, escribe a la protectora.

**2. Como protectora** (`cansolo@lagun.test`)
1. En **Inicio** tienes la bandeja: las solicitudes de adopción por decidir aparecen arriba.
2. En la solicitud de Pistacho, pulsa **Comparar candidatos**: verás los hogares de quienes la han pedido, uno al lado del otro.
3. En **Turnos**, mira cómo se publican los horarios de visita.
4. En **Mis mascotas → Adopciones**, consulta el histórico de adopciones, agrupadas por año.

**3. Como administración** (`admin@lagun.test`)
1. En **Protectoras**, valida a *Patas Unidas*: hasta que lo hagas, sus mascotas no se ven.
2. En **Incidencias**, mira la denuncia abierta de un adoptante.
3. En **Actividad**, revisa el registro de todo lo que ha pasado, incluido lo que acabas de hacer.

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

## Cómo se ha construido

Lo que más me interesa enseñar de este proyecto es el proceso:

- **Reglas antes que código.** Más de 200 reglas de negocio (`RN-xx`) y 56 casos de uso (`CU-xx`) documentados antes de programar. Sus identificadores no cambian nunca, y aparecen en el código y en los nombres de los tests, de modo que cada regla se puede seguir desde el documento hasta su comprobación. Por ejemplo, el test `RN-87: rejects a visit requested less than 48 h ahead` comprueba la regla RN-87.
- **TDD estricto.** Primero el test en rojo, después el código. Hay casi 1.000 tests, de integración contra una base de datos real y unitarios.
- **Tests bloqueados.** Al terminar una funcionalidad, sus tests se bloquean con un hash ([`scripts/test-lock.ts`](scripts/test-lock.ts)). Unos hooks de Claude Code impiden modificarlos sin la aprobación explícita del responsable, y `npm test` comprueba antes de ejecutarse que ninguno ha cambiado. El comportamiento nuevo lleva tests nuevos.
- **Integridad en la propia base de datos.** Muchas reglas se garantizan con `CHECK`, índices únicos parciales y claves foráneas compuestas (por ejemplo, la mascota y el turno de una visita tienen que ser de la misma protectora). Los estados son `text` + `CHECK` y nunca se borran filas con historial.
- **Auditoría.** Las acciones relevantes se registran en la misma transacción que la acción, sin triggers.
- **Desarrollo con agentes.** Un agente *desarrollador* implementa cada tarea con TDD y un agente *revisor* la revisa contra las reglas, la arquitectura y las convenciones antes de darla por buena. Durante una fase del proyecto trabajaron solos, programados, en una rama propia, con una revisión diaria guardada en [`docs/revisiones/`](docs/revisiones/).
- **Accesibilidad y diseño.** Sistema de diseño propio con tokens CSS, contraste AA y navegación con teclado (también en el modo Descubrir).

### Stack

| Parte | Tecnología |
|---|---|
| Servidor | Node 24, Express 5 y TypeScript (Node ejecuta los `.ts` directamente). |
| Base de datos | PostgreSQL 18 con SQL escrito a mano y parametrizado (`pg`), **sin ORM**. |
| Frontend | TypeScript compilado con `tsc`, **sin framework ni bundler**: SPA con router propio sobre la History API. |
| Validación | Zod en el servidor. |
| Sesiones | Filas en la tabla `Session` y cookie `httpOnly`, sin JWT. Contraseñas con Argon2. |
| Tests | Vitest y Supertest contra una base de datos PostgreSQL real. |

¿Por qué sin framework? Por control y simplicidad: el proyecto tenía que ser pequeño, comprensible de punta a punta y sin dependencias que no hicieran falta.

### Arquitectura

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

## Cómo arrancarlo en tu ordenador

Son unos 10 minutos. Los comandos funcionan en macOS, Linux y, en Windows, en **Git Bash**. Donde PowerShell es distinto, lo indico.

### Paso 1. Instala lo necesario

| Programa | Versión | Cómo comprobar que lo tienes |
|---|---|---|
| [Node.js](https://nodejs.org/) | 24 o superior | `node --version` → `v24.x` o más |
| [PostgreSQL](https://www.postgresql.org/download/) | 18 (recomendada) | `psql --version` → `psql (PostgreSQL) 18.x` |
| [Git](https://git-scm.com/) | cualquiera | `git --version` |

Si `psql --version` dice "comando no encontrado", PostgreSQL está instalado pero su carpeta `bin` no está en el `PATH`. En Windows suele ser `C:\Program Files\PostgreSQL\18\bin`: añádela a la variable de entorno `Path` y abre una terminal nueva.

Al instalar PostgreSQL te pide una contraseña para el usuario `postgres`. Apúntala: la necesitas en el paso 3.

### Paso 2. Descarga el proyecto

```sh
git clone https://github.com/adridiaz7/app-web-gestion-adopciones.git
cd app-web-gestion-adopciones
npm install
```

### Paso 3. Guarda la contraseña de PostgreSQL

La app no lleva la contraseña de la base de datos en su configuración: la lee de un archivo de contraseñas de PostgreSQL (`pgpass`). Créalo con esta línea, cambiando `TU_CONTRASEÑA` por la del paso 1:

```
localhost:5432:*:postgres:TU_CONTRASEÑA
```

| Sistema | Dónde va el archivo |
|---|---|
| Windows | `%APPDATA%\postgresql\pgpass.conf` (crea la carpeta `postgresql` si no existe) |
| macOS y Linux | `~/.pgpass`, y después ejecuta `chmod 600 ~/.pgpass` |

Para comprobarlo, este comando tiene que responder `1` sin pedirte contraseña:

```sh
psql -w -U postgres -h localhost -c "select 1" -t
```

### Paso 4. Crea la base de datos

```sh
createdb -w -U postgres -h localhost lagun
```

No crees la de los tests: `npm test` crea y borra la suya (`lagun_test`) en cada ejecución.

### Paso 5. Crea el archivo de configuración

```sh
cp .env.example .env
```

En PowerShell: `Copy-Item .env.example .env`.

No hace falta cambiar nada si tu PostgreSQL usa el puerto 5432 y el usuario `postgres`. Si no, ajusta `DATABASE_URL` en `.env` (sin poner la contraseña en la URL). El resto de valores (plazos, límites…) ya tienen un valor por defecto.

### Paso 6. Carga los datos de la demo

```sh
npm run db:reset
```

Crea las tablas, carga las cuentas y mascotas de la demo y copia sus fotos. **Borra todo lo que hubiera en la base de datos `lagun`**: puedes repetirlo siempre que quieras volver al estado inicial.

Algunas situaciones de la demo dependen de la fecha (por ejemplo, la visita pendiente caduca a las 24 h). Si la vas a enseñar otro día, vuelve a ejecutarlo antes.

### Paso 7. Compila y arranca

```sh
npm run build
npm start
```

Abre **http://localhost:3000** y entra con las [cuentas de la demo](#pruébalo-en-1-minuto). Para pararlo, pulsa `Ctrl + C` en la terminal.

Los emails (verificación de cuenta, recuperar contraseña…) no se envían: aparecen en esta misma terminal, con su enlace. Así puedes probar también el registro de una cuenta nueva.

### Si algo falla

| Mensaje | Causa y solución |
|---|---|
| `DATABASE_URL is not set` | Falta el archivo `.env`: vuelve al paso 5. |
| `fe_sendauth: no password supplied` o `password authentication failed` | El archivo `pgpass` no está en su sitio o tiene otra contraseña: revisa el paso 3. |
| `database "lagun" does not exist` | Falta el paso 4. |
| `psql: command not found` / `'psql' no se reconoce` | La carpeta `bin` de PostgreSQL no está en el `PATH`: mira el paso 1. |
| `EADDRINUSE … 3000` | Ya hay algo usando el puerto 3000. Ciérralo, o pon `PORT=3001` en `.env`. |
| Caracteres raros (`Ã±`) en los datos | Vuelve a ejecutar `npm run db:reset`: el script ya fuerza UTF-8. |

### Para programar

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca el servidor y lo reinicia al guardar cambios. |
| `npm run dev:client` | Recompila el frontend al guardar (en otra terminal, a la vez que el anterior). |
| `npm test` | Ejecuta todos los tests, contra la base de datos `lagun_test`, que se recrea en cada ejecución. |
| `npx vitest run <archivo> -t "RN-87"` | Ejecuta solo los tests cuyo nombre contiene `RN-87`. |
| `npm run lint` · `npm run typecheck` | ESLint y comprobación de tipos del servidor y del cliente. |

## Cómo publicar tu propia copia gratis

La demo está publicada con **Render** (la app) y **Neon** (la base de datos PostgreSQL), los dos en su plan gratuito y sin tarjeta. Así se repite.

### Paso 1. Crea la base de datos en Neon

1. Crea una cuenta en [neon.tech](https://neon.tech) y un proyecto con PostgreSQL 18 en la región **Frankfurt** (AWS `eu-central-1`).
2. Pulsa **Connect**, desactiva *Connection pooling* y copia la cadena de conexión completa (`postgresql://…?sslmode=require`). Guárdala: la usarás dos veces. Es secreta, no la subas al repositorio.

### Paso 2. Carga los datos desde GitHub

El workflow [`.github/workflows/demo-reset.yml`](.github/workflows/demo-reset.yml) ejecuta `db/schema.sql` y `db/seed.sql` contra Neon. Lo hace cada noche a las 03:00 UTC, para devolver la demo a su estado inicial, y también cuando lo lanzas a mano.

1. Haz un fork del repositorio (o súbelo a tu cuenta de GitHub).
2. En tu repositorio: **Settings → Secrets and variables → Actions → New repository secret**. Nombre: `DATABASE_URL`. Valor: la cadena de Neon.
3. En la pestaña **Actions**, abre **Reinicio de la demo** y pulsa **Run workflow**.
4. Cuando salga en verde, comprueba en Neon (**Tables**) que aparecen las tablas con datos.

GitHub desactiva las tareas programadas tras 60 días sin actividad en el repositorio. Si pasa, se reactivan desde la misma pestaña Actions.

### Paso 3. Publica la app en Render

1. Crea una cuenta en [render.com](https://render.com) y pulsa **New → Web Service**. Conecta tu GitHub y elige el repositorio.
2. Rellena:

| Campo | Valor |
|---|---|
| Language | Node |
| Branch | `master` |
| Region | Frankfurt (EU Central) |
| Build Command | `npm ci --include=dev && npm run build && npm run seed:photos` |
| Start Command | `npm start` |
| Instance Type | Free |
| Health Check Path (en *Advanced*) | `/api/health` |

3. Añade estas variables de entorno (en Render no hay archivo `.env`):

| Variable | Valor | Para qué |
|---|---|---|
| `DATABASE_URL` | La cadena de Neon | Conectar con la base de datos. |
| `NODE_ENV` | `production` | Modo producción: la cookie de sesión solo viaja por HTTPS. |
| `TRUST_PROXY` | `1` | Render pone un proxy delante de la app: sin esto, todos los visitantes parecerían venir de la misma IP. |
| `CLIENT_IP_HEADER` | `cf-connecting-ip` | Delante de Render hay además Cloudflare, y la cadena de proxies cambia de una petición a otra. Cloudflare pone en esta cabecera la IP real del visitante, y el límite de intentos de login (RN-179) la usa para que cada visitante tenga su propio contador. Si no se define, la cabecera se ignora. |
| `APP_URL` | La URL que te dé Render, p. ej. `https://lagun.onrender.com` | Los enlaces de los emails. Puedes añadirla después del primer despliegue. |

4. Pulsa **Deploy Web Service**. Tarda unos minutos; cuando ponga **Live**, la app está en marcha. Cada `git push` a `master` la vuelve a desplegar sola.

**Por qué `seed:photos` va en el build:** el disco de Render se borra en cada reinicio, pero lo que deja el build se conserva. Así las fotos de la demo están siempre disponibles. Las que suban los usuarios se pierden al reiniciar.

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
| [Datos de la demo](db/seed.sql) | En su cabecera, la lista completa de cuentas y lo que encuentra cada una. |

La documentación y la interfaz están en español; el código (tablas, identificadores, rutas de la API) está en inglés.

## Créditos

Las fotos de las mascotas y los logos de las protectoras de la demo tienen su origen indicado en [`db/seed-photos/CREDITOS.md`](db/seed-photos/CREDITOS.md). Las protectoras, las personas y los datos de la demo son ficticios.

Proyecto desarrollado por Adrián Díaz Ruiz (https://github.com/adridiaz7).
