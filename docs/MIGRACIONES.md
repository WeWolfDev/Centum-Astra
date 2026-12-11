# Cambios de esquema y migraciones

Cómo llega un cambio de la base de datos desde un PR hasta producción (issue #39).
Los ambientes están descritos en `docs/AMBIENTES.md`; el trabajo local, en
`supabase/README.md`.

## Reglas

- Todo cambio de esquema, política, función o bucket va en una migración nueva
  de `supabase/migrations/`, creada con `supabase migration new nombre_del_cambio`.
- Una migración que ya está en `main` no se edita, no se borra ni se renombra:
  los ambientes donde ya corrió no lo verían. Para corregirla, se crea otra.
- La fecha del nombre debe ser posterior a la última migración de `main`. Si
  `main` avanzó mientras el PR estaba abierto, se renombra la migración del PR.
- Cada migración lleva su prueba pgTAP en `supabase/tests/database/` y el PR
  incluye su plan de rollback (`CONTRIBUTING.md`).
- Nadie aplica migraciones a staging o producción desde su computadora con
  `supabase db push`. Solo el flujo **Desplegar migraciones de Supabase**.
- Nunca se ejecuta `supabase db reset` con un proyecto remoto enlazado.

## Secuencia

1. **PR.** Migración, prueba pgTAP y plan de rollback. Si la migración puede
   fallar con datos existentes, el PR incluye la consulta para revisarlo antes.
2. **CI.** El check **Supabase / Migraciones y pruebas de la base**
   (`.github/workflows/supabase-validar.yml`):
   - revisa el orden de las migraciones contra la rama base
     (`scripts/migraciones/index.mjs`);
   - si el PR toca `supabase/`, levanta una base vacía, aplica todas las
     migraciones, corre `supabase test db` y `supabase db lint --level error`.

   Si algo falla, el PR no se puede mergear.
3. **Revisión y merge.** Al menos una aprobación, el CI en verde y la rama al
   día con `main`. Squash and merge.
4. **Staging.** En GitHub, **Actions > Desplegar migraciones de Supabase > Run
   workflow**, rama `main`, ambiente `staging`. El flujo vuelve a validar todo,
   muestra las migraciones pendientes y las aplica junto con la función
   `admin-users`. Con **Solo mostrar qué migraciones se aplicarían** marcado,
   no cambia nada.
5. **Verificación en staging.** Probar el cambio en la aplicación de staging.
   Si hay un problema, se corrige con una migración nueva y se repite desde el paso 1.
6. **Producción.** El mismo flujo con ambiente `production`. Antes de aplicar,
   GitHub pide la aprobación de un revisor del ambiente `production`. Se
   recomienda correrlo primero con **Solo mostrar…** para confirmar la lista.

El flujo solo corre desde `main`; lanzado desde otra rama, no hace nada. Una
migración fuera de orden detiene el despliegue (`supabase db push` sin
`--include-all`).

## Si una migración falla en un ambiente

El flujo se detiene en la migración que falló y queda en rojo con el error.

1. No repetir el despliegue sin entender el error. Para ver qué migraciones
   quedaron aplicadas en el ambiente: `supabase link --project-ref <ref>` y
   `supabase migration list`.
2. Si el problema son datos existentes, corregirlos con la consulta del PR o
   ajustar la migración. Si la migración ya está en `main`, el ajuste va en una
   migración nueva con fecha posterior.
3. Para deshacer una migración ya aplicada, se usa el plan de rollback de su PR
   en una migración nueva; no se borra la original.

## Configuración pendiente

La hace alguien con permiso de administrador del repositorio y de los proyectos
de Supabase. Mientras falte, el despliegue se detiene en el paso **Revisar la
configuración del ambiente**.

- [ ] **Check obligatorio:** en **Settings > Branches > main**, agregar
  `Supabase / Migraciones y pruebas de la base` a los checks requeridos.
- [ ] **Ambiente `staging`:** en **Settings > Environments**, crearlo con
  *Deployment branches* limitado a `main`, y agregar:
  - secreto `SUPABASE_ACCESS_TOKEN`: token personal de Supabase de una cuenta
    con acceso al proyecto;
  - secreto `SUPABASE_DB_PASSWORD`: contraseña de la base de `centum-astra-staging`;
  - variable `SUPABASE_PROJECT_REF`: identificador del proyecto de staging.
- [ ] **Ambiente `production`:** igual que staging, con los datos de
  `centum-astra-prod` (se crea en #92), y además *Required reviewers*.
- [ ] **Revisores de producción:** pendiente de definir. Propuesta: los 3
  clientes y el líder técnico, según la decisión de accesos del cliente.
