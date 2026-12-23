# Respaldos, recuperación y respuesta a incidentes

Procedimientos de operación de Centum Astra (issue #40). Las decisiones salen de
`docs/RESPUESTAS_Y_PREGUNTAS_PENDIENTES_CLIENTE.md`, secciones 1.9 y 1.10. Se usan
solo las capacidades de Supabase, Cloudflare y los scripts del repo hasta que el
equipo elija otras herramientas.

## Decisiones

| Tema | Decisión | Fuente |
| --- | --- | --- |
| Frecuencia del respaldo propio | Cada 3 días, de la base y de los archivos por separado | 1.9 |
| Retención | Máximo 3 semanas: 7 respaldos de cada tipo | 1.9 |
| Pérdida máxima de datos (RPO) | 3 días con el respaldo propio; 1 día si se contrata Pro, que suma su respaldo diario | 1.9, P-15 |
| Tiempo máximo fuera de servicio (RTO) | Minutos durante clases, exámenes o simuladores; unas horas fuera de ese horario | 1.9 |
| Quién atiende las fallas | Los desarrolladores | 1.9 |
| Quién recibe las alertas | El administrador; también atiende las dudas de alumnos y maestros | 1.10 |
| Quién autoriza una restauración | El administrador | 1.10 |
| Accesos técnicos | Los 3 clientes son propietarios; líderes de acceso: los 3 clientes y un integrante del equipo | 1.10 |

**Pendiente: el plan de Supabase de Producción.** El cliente aún no lo elige.
Según la [guía de respaldos de Supabase](https://supabase.com/docs/guides/platform/backups):

| Plan | Respaldo automático | Qué cambia aquí |
| --- | --- | --- |
| Free | No tiene. Supabase recomienda `db dump` y copias fuera del proyecto | Solo existe el respaldo propio: RPO de 3 días |
| Pro | Diario, últimos 7 días | Restauración desde el panel en minutos; el respaldo propio cubre de la semana 2 a la 3 |
| Pro + PITR | Cada 2 minutos (complemento de pago; sustituye al diario) | No se necesita con los objetivos actuales |

Ningún respaldo de Supabase incluye los archivos de Storage: solo sus metadatos.
Por eso los archivos siempre dependen del respaldo propio. La recomendación sigue
siendo Pro, como en `docs/AMBIENTES.md`.

## Responsables

| Rol | Quién | Hace |
| --- | --- | --- |
| Administrador | Cliente | Recibe las alertas y los reportes de alumnos y maestros, autoriza restauraciones y avisa a los usuarios |
| Responsable técnico de guardia | Integrante del equipo con acceso a Producción (el líder de acceso técnico) | Diagnostica, contiene, restaura y cierra el incidente |
| Apoyo | Resto del equipo | Corrige el código y revisa el respaldo semanal |
| Líderes de acceso | 3 clientes y el líder técnico | Dan y retiran accesos; llevan la lista de quién tiene qué |

Durante semanas de simuladores debe haber una persona de guardia nombrada y
localizable por el administrador.

## Respaldo propio

Dos scripts con procedimientos separados, porque las copias de PostgreSQL no
contienen los archivos de Storage:

| Qué | Script | Contenido de cada respaldo |
| --- | --- | --- |
| PostgreSQL | `scripts/respaldo-db.mjs` (`npm run respaldo:db`) | `db-<fecha>/`: roles, esquema, datos (incluye `auth` y las filas de `storage.objects`), historial de migraciones y `manifiesto.json` con sha256 |
| Storage | `scripts/respaldo-storage.mjs` (`npm run respaldo:storage`) | `storage-<fecha>/`: un subdirectorio por bucket (`materiales`, `reactivos`, `terminos`, `modulos`) y `manifiesto.json` con sha256 |

Ambos conservan los últimos `RESPALDO_RETENER` respaldos completos (por omisión
7). El manifiesto se escribe al final: una carpeta sin él es un respaldo que
falló, no cuenta para la retención y se borra a mano después de revisar el log.

### Dónde corre

En un equipo o servidor de confianza del cliente o del líder técnico, nunca en
GitHub Actions: los respaldos incluyen datos de menores y términos firmados por
sus tutores.

- Disco cifrado (FileVault, BitLocker o LUKS) y carpeta solo para el usuario que
  corre el respaldo.
- Una segunda copia en otro lugar (otro disco o almacenamiento de otro
  proveedor), también cifrada.
- Requiere Node, la CLI de Supabase, Docker (para `db dump`) y, para restaurar, `psql`.

`.respaldo.env` (permisos `600`, ignorado por Git) exporta:

```bash
export SUPABASE_URL=https://<proyecto>.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=<clave secreta>
# Cadena del Session pooler (Connect en el panel), con la contraseña codificada para URL.
export SUPABASE_DB_URL='postgresql://postgres.<ref>:<contraseña>@<host-del-pooler>:5432/postgres'
```

Cron cada 3 días a las 03:00 (`crontab -e`). `*/3` reinicia la cuenta al empezar
el mes, así que algunos intervalos son de 1 o 2 días; está dentro de lo pedido.

```cron
0 3 */3 * * cd /opt/centum-astra && . ./.respaldo.env && npm run respaldo:db -- /respaldos/centum-astra >> /var/log/centum-respaldo.log 2>&1; npm run respaldo:storage -- /respaldos/centum-astra >> /var/log/centum-respaldo.log 2>&1
```

Cada lunes, el responsable técnico revisa el log y que haya un `db-` y un
`storage-` nuevos con su `manifiesto.json`. Si falta alguno, se trata como
incidente leve.

## Restaurar

Solo con la autorización del administrador, que queda escrita en el canal del
incidente. Antes de restaurar, se respaldan la base y los archivos tal como
están, aunque estén dañados.

### Elegir el método

| Situación | Método |
| --- | --- |
| Pro, el error tiene menos de 7 días y basta con la base | **Database > Backups** en el panel, sobre el mismo proyecto. Supabase deja el proyecto inaccesible mientras restaura. Los archivos no cambian |
| Se perdieron o dañaron archivos | Storage con el respaldo propio (paso 3) |
| Free, error de más de 7 días o proyecto perdido | Proyecto nuevo con los respaldos propios (pasos 1 a 5) |

La restauración propia siempre va a un **proyecto vacío**: `respaldo-db.mjs`
restaura esquema y datos en una sola transacción y falla sin cambiar nada si el
destino ya tiene las tablas.

### Pasos con los respaldos propios

1. Crear el proyecto vacío y configurarlo con `docs/AMBIENTES.md` (pasos 1, 3 y 4),
   sin `db push`: las migraciones llegan con el respaldo.
2. Base:
   ```bash
   SUPABASE_DB_URL='<cadena del proyecto nuevo>' node scripts/respaldo-db.mjs restaurar /respaldos/centum-astra/db-<fecha>
   ```
   Se verifica el sha256 de cada archivo antes de empezar. El error
   `permission denied for parameter log_min_messages` de los roles es esperado:
   ese permiso lo administra Supabase en el proyecto nuevo.
3. Archivos (después de la base, para que existan las filas que dan permiso a
   cada archivo):
   ```bash
   node scripts/respaldo-storage.mjs restaurar /respaldos/centum-astra/storage-<fecha>
   ```
   Detalles en `docs/STORAGE.md`, sección *Recuperar*.
4. Publicar lo que no está en la base: `supabase config push` y
   `supabase functions deploy admin-users`.
5. Si cambió el proyecto, poner su `VITE_SUPABASE_URL` y su
   `VITE_SUPABASE_ANON_KEY` en Cloudflare, en **Workers & Pages > centum-astra >
   Settings > Build variables and secrets**, y volver a compilar y desplegar:
   Vite las lee al compilar. No usar **Rollback** después: las versiones
   anteriores apuntan al proyecto viejo. Las sesiones abiertas se pierden; las
   contraseñas se conservan.
6. Comprobar con una cuenta de cada rol: entrar, abrir un material, iniciar un quiz.
7. Avisar a los usuarios qué periodo se perdió (desde la fecha del respaldo).

## Simulacro

`scripts/simulacro-respaldos.sh` reproduce una pérdida total en un stack de
Supabase aislado (proyecto `centum-simulacro`, puertos 553xx). No toca el
Supabase local de desarrollo ni ningún proyecto remoto:

1. Crea el origen con las migraciones y el seed, 2 usuarios y un archivo por bucket.
2. Respalda la base y Storage con los scripts del repo.
3. Destruye el stack con sus volúmenes y lo levanta vacío.
4. Restaura la base y después los archivos.
5. Compara conteos de filas, sha256 de archivos, historial de migraciones y
   esquema con permisos. Después comprueba que restaurar sobre una base con
   esquema falle sin cambiar nada.

```bash
scripts/simulacro-respaldos.sh [carpeta-de-trabajo]
```

Se repite antes del lanzamiento (#41), después de cambios a los scripts y cada
inicio de curso.

### Bitácora

| Fecha | Dónde | Resultado |
| --- | --- | --- |
| 2026-11-21 | Local | Storage: 3 buckets, borrado de un archivo, restauración 5 de 5 (#28) |
| 2026-12-22 | Local, stack aislado | Pérdida total: 29 tablas con los mismos conteos, 5 de 5 archivos con el mismo sha256, 25 de 25 migraciones en el historial, esquema y permisos idénticos; restaurar sobre una base con esquema falló sin cambios |

Los simulacros previos encontraron tres fallas, ya corregidas en
`respaldo-db.mjs`: el proyecto nuevo abría tablas y funciones a `anon` y
`authenticated` por sus permisos por omisión; el historial de migraciones no se
respaldaba; y tablas internas de Storage que el proyecto no usa impedían
restaurar.

## Monitoreo

Con lo que ya ofrecen las plataformas. Las alertas llegan al correo del
administrador y al del responsable técnico.

| Qué vigilar | Dónde | Alerta |
| --- | --- | --- |
| Caídas de Supabase | [status.supabase.com](https://status.supabase.com) | Suscribirse por correo |
| Errores de Auth, base, Storage y funciones | Panel de Supabase: **Logs** y **Reports** | Revisión diaria en semanas de simuladores y semanal el resto |
| Cuotas (base, Storage, egreso) | **Organization > Usage** | Correos de uso de Supabase al acercarse al límite |
| Despliegues de producción | Cloudflare: **Workers & Pages > centum-astra > Deployments > View build history** | Revisión después de cada merge a `main` |
| Respaldo propio | Log del cron | Revisión de cada lunes |

**Pendiente:** un chequeo externo de disponibilidad del sitio (por ejemplo, cada
5 minutos) requiere elegir una herramienta. Mientras tanto, el administrador
reporta lo que le informen alumnos y maestros.

## Respuesta a incidentes

### Severidad

| Nivel | Cuándo | Respuesta |
| --- | --- | --- |
| Crítico | Nadie entra, se pierden datos, hay datos expuestos, o falla una evaluación en curso | Inmediata: el de guardia empieza en minutos |
| Alto | Falla una función para un rol (subir material, ver resultados) | El mismo día |
| Leve | Falla un respaldo, un aviso o algo con alternativa | Siguiente día hábil |

Cualquier falla durante un simulador o un examen es crítica.

### Pasos

1. **Detectar y registrar.** Quien lo nota avisa al administrador o al
   responsable técnico. Se abre un issue `area:infra` (o un canal del incidente,
   si es crítico) con hora, síntoma y usuarios afectados. Sin datos personales en
   GitHub.
2. **Contener.** Limitar el daño antes de investigar (ver la tabla siguiente).
3. **Diagnosticar.** Revisar status.supabase.com, los Logs de Supabase y el
   último despliegue en Cloudflare (**Workers & Pages > centum-astra >
   Deployments**). Netlify solo tiene las vistas previas de los PR.
4. **Recuperar.** Rollback, corrección o restauración, esta última con la
   autorización del administrador.
5. **Comunicar.** El administrador avisa a alumnos y maestros qué pasó, qué
   deben hacer y, si se perdieron datos, de qué periodo.
6. **Cerrar.** En el issue: causa, hora de inicio y fin, datos perdidos y qué
   cambio evita que se repita.

### Casos

| Caso | Contener | Recuperar |
| --- | --- | --- |
| Deploy rompió el sitio | Cloudflare: **Workers & Pages > centum-astra > Deployments**, menú de tres puntos de la última versión buena, **Rollback** ([guía](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)). No mergear nada más a `main` hasta corregir: cada cambio vuelve a desplegar | Corregir o revertir en una rama; al mergear a `main`, Cloudflare despliega de nuevo |
| Autenticación (nadie entra, no llegan correos) | Revisar status.supabase.com y Logs de Auth; confirmar SMTP y Site URL | Corregir la configuración con `supabase config push`; si el proveedor SMTP falló, cambiarlo en **Authentication > SMTP** |
| Permisos (alguien ve o edita lo que no debe) | Desactivar la cuenta involucrada; si es una política RLS, aplicar una migración que la cierre | Migración con prueba en `supabase/tests/`; revisar `audit_logs` para saber qué se vio o cambió |
| Carga de archivos | Revisar Logs de Storage y la cuota | Archivos borrados o dañados: restaurar Storage. Huérfanos: consulta en `docs/STORAGE.md` |
| Evaluación en curso | No modificar la evaluación: con intentos queda fija | El servidor cierra el intento al vencer el tiempo con las respuestas ya guardadas, aunque el alumno se haya desconectado. Los intentos son ilimitados: el alumno puede presentarlo de nuevo, y el administrador avisa al grupo |
| Migración fallida | No aplicar más migraciones hasta entender el error | Migración correctiva; si dañó datos, restaurar (sección *Restaurar*) |
| Pérdida o daño de datos | Detener la causa; respaldar el estado actual | Restaurar con la autorización del administrador |
| Clave o contraseña expuesta | Rotar la clave en Supabase (**Settings > API Keys** o contraseña de la base) y en `.respaldo.env` | Revisar Logs por accesos indebidos; si hubo, tratarlo como datos expuestos |
| Datos expuestos | Cerrar el acceso (clave, política o cuenta) | El administrador decide a quién avisar; documentar qué datos y de quién |

### Accesos

- Cada persona usa su propia cuenta con verificación en dos pasos y recibe solo
  el acceso que necesita.
- Cuando alguien deja el proyecto, un líder de acceso le retira todo en máximo
  24 horas y se rotan las claves que conocía: `service_role`, contraseña de la
  base y la de `.respaldo.env`.
