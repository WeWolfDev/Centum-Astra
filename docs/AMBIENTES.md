# Ambientes de Supabase

Guía para crear y mantener los ambientes de Centum Astra (issue #38). Cada ambiente tiene su propia base de datos, Auth y Storage; nunca comparten datos.

| Ambiente | Base de datos | Sitio | Build |
|---|---|---|---|
| Local | Supabase CLI y Docker | `localhost` | `npm run dev` |
| Staging | `centum-astra-staging`, organización Wewolf, `us-east-1` | Vistas previas de los PR en Netlify | `npm run build:staging` |
| Producción | `centum-astra-prod`, en la organización del cliente | https://centumastra.com, en Cloudflare | `npm run build` |

El proyecto de desarrollo `Centum-Astra` se borró en diciembre de 2026. Para programar se usa Supabase local (`supabase/README.md`) o, si hace falta, staging en `.env.local`. Nunca producción.

Producción todavía no se abre a alumnos: lo pendiente está en #92.

El plan Free admite dos proyectos activos por persona, contando todas las organizaciones donde es Owner o Administrator. En una organización Pro se paga el cómputo de cada proyecto. Confirma precios y cuotas vigentes antes de contratar: el presupuesto aprobado es de 2,500 MXN al mes.

## Crear un ambiente

1. Crea el proyecto en el panel de Supabase y guarda la contraseña de la base en el gestor de secretos del equipo.
2. Enlaza el repositorio y publica el esquema, la configuración y la función.
   Esto es solo para crear el ambiente; los cambios de esquema posteriores se
   aplican con el flujo de GitHub descrito en `docs/MIGRACIONES.md`:

   ```bash
   supabase link --project-ref <ref-del-proyecto>
   supabase db push
   supabase config push
   supabase functions deploy admin-users
   ```

3. En **Authentication > URL Configuration**, usa la URL pública del ambiente como Site URL.
4. Configura un proveedor SMTP propio en **Authentication > SMTP**. Sin él, Supabase solo envía a miembros del equipo, con un límite de 2 correos por hora, y los proyectos Free nuevos no pueden personalizar plantillas. Las invitaciones y la recuperación dependen de las plantillas con código de `supabase/templates/`.
5. Crea el primer administrador con los pasos de `supabase/README.md`.
6. Configura en el sitio del ambiente `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con los valores públicos de ese proyecto. Ver **Sitios**.

## Sitios

### Producción, en Cloudflare

El Worker `centum-astra` publica `dist` en cada cambio de `main`. `wrangler.jsonc` define la carpeta y las rutas internas. Lo demás vive en el panel, en **Workers & Pages > centum-astra > Settings**:

| Ajuste | Valor |
|---|---|
| Production branch | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Build variables and secrets | `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` de producción |
| Enable Preview Builds | Desactivado |
| Domains & Routes | `centumastra.com` y `www.centumastra.com` |

- Las variables van en **Build variables and secrets**: Vite las lee al compilar, y las variables generales del Worker no llegan a la página.
- Las vistas previas quedan apagadas porque compilarían con las claves de producción.
- En el dominio, **SSL/TLS > Edge Certificates > Always Use HTTPS** está activo.

### Vistas previas, en Netlify

Cada PR publica una vista previa; `netlify.toml` define sus rutas internas. Los contextos **Deploy Previews** y **Branch deploys** usan las variables de staging, nunca las de producción. Sin esas variables, la vista previa abre en modo demo.

## Reglas de credenciales

- En variables `VITE_*` solo van la URL y la clave pública. Todo lo que lleva ese prefijo llega al navegador.
- La clave secreta o `service_role` existe únicamente dentro de Supabase: las Edge Functions la reciben automáticamente.
- El CI ejecuta `scripts/verificar-bundle.mjs` y falla si encuentra una clave privada en `dist`.
- Nunca ejecutes `supabase db reset` con un proyecto remoto enlazado.

## Exclusivo de Producción

- **Una sesión por usuario:** el cliente pidió impedir sesiones simultáneas. Supabase solo lo ofrece en plan Pro o superior, en **Authentication > Sessions**. Mientras no se active, una cuenta puede usarse en varios dispositivos.
- **Respaldos:** programa el respaldo propio de la base y de Storage y confirma la retención del plan contratado, según `docs/RESPALDOS_Y_RECUPERACION.md` (#40).
