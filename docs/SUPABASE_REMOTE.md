# Supabase remoto — actualización 3.1 pendiente

El proyecto DayFlow `jhqfagwfwscddtmucqpd` ya fue configurado y probado en 2.5 por el usuario. **No repetir la instalación inicial.** La misma migración base se registró como `20261214082929` en local y `20261214093528` en remoto. No usar un envío indiscriminado de migraciones ni modificar el historial para igualar identificadores.

## Único cambio previsto para DayFlow

1. Antes del cambio, confirmar proyecto, copia recuperable y versión de partida. No sustituir el archivo de entorno. La compatibilidad con los registros de producción aún no está verificada.
2. Quien gestione el remoto debe aplicar únicamente [20261214111500_phase31_tasks.sql](../supabase/migrations/20261214111500_phase31_tasks.sql) mediante una migración registrada. Esta fase local no aplica SQL ni realiza pruebas contra el remoto. No usar clientes 2.5 para editar tareas nuevas: exigen categoría, fecha y estimación.
3. La migración actualiza la validación del cuerpo de cada registro, incorpora un validador privado de subtareas y añade un índice parcial de límites. No reescribe filas, ni cambia propietarios, políticas, permisos sobre tablas, recibos o la RPC. Como se sustituye una función de un CHECK existente, verificar aparte que todas las filas anteriores, incluidas las eliminadas, siguen siendo válidas:

```sql
select count(*) as incompatibles
from public.df_tasks
where dayflow_private.valid_body('tasks', body) is not true;
```

4. Antes de cerrar 3.1, confirmar cero incompatibilidades y revisar que persisten la lectura de datos antiguos, las tareas mínimas y completas, la reprogramación, la recuperación en otra sesión y el aislamiento por cuenta. Registrar el identificador real asignado en remoto y el resultado. No borrar la cola local ante errores.

## Referencia para instalaciones nuevas y vacías exclusivamente

> [!IMPORTANT]
> No expongas nunca claves `secret` o `service_role` en el frontend, en `.env` del cliente ni en el repositorio. En el cliente solo se utilizan la URL del proyecto y la clave publicable (`VITE_SUPABASE_PUBLISHABLE_KEY` con prefijo `sb_publishable_`).

### 1. Crear el proyecto en Supabase

1. Accede al panel web de Supabase (`https://supabase.com/dashboard`) y crea un proyecto nuevo (elige una región cercana, por ejemplo Europa).
2. Guarda en un lugar seguro la contraseña de la base de datos que configures durante la creación.

### 2. Desactivar registro público y configurar URLs

1. En el menú lateral del proyecto, entra en **Authentication → Sign In / Providers** (o **Authentication → Settings** según la vista del panel).
2. Desactiva **Allow new users to sign up** para impedir el registro público (equivalente a `enable_signup = false` en `supabase/config.jsonc`).
3. En **Authentication → URL Configuration**:
   - Establece **Site URL** con la URL HTTPS donde publiques DayFlow (o `http://localhost:5173` para pruebas locales contra el proyecto).
   - Añade en **Redirect URLs** las direcciones exactas permitidas para recuperación de contraseña, por ejemplo:
     - `https://tu-dominio.ejemplo`
     - `http://localhost:5173`
     - `http://localhost:4173`

### 3. Crear el esquema en una base vacía

Solo en una base sin instalar, aplicar las migraciones versionadas de [supabase/migrations](../supabase/migrations) por orden cronológico. No corresponde al proyecto DayFlow actual.

### Qué debes verificar tras ejecutar la migración

- En **Database → Tables**: existen en `public` las tablas `df_profiles`, `df_preferences`, `df_tasks`, `df_events`, `df_sessions`, `df_workouts` y `df_routines`, todas con **RLS enabled**.
- En **Database → Schemas / Functions**: existe el esquema privado `dayflow_private` (con `receipts`, `valid_body`, `apply_change`) y la función expuesta `public.df_apply_change`, además de la vista `public.df_progress`.
- En **Storage → Buckets**: existe el bucket privado `dayflow-private` (`Public: false`, límite `10 MB`, MIME `image/jpeg`, `image/png`, `image/webp`) con sus cuatro políticas de `storage.objects` restringidas por `${auth.uid()}`.

### 4. Crear tu cuenta personal

Como el registro público está desactivado, las cuentas se crean manualmente desde el panel:

1. Ve a **Authentication → Users**.
2. Pulsa **Add user → Create new user**.
3. Introduce tu correo electrónico y una contraseña robusta (recomendado >= 12 caracteres).
4. Marca **Auto Confirm User** si deseas iniciar sesión de inmediato sin depender de correo de confirmación.
5. Pulsa **Create user**.

### 5. Configurar variables de entorno del frontend

1. En **Project Settings → API Keys** (o **Settings → Data API / API Keys**):
   - Copia el **Project URL** (`https://TU_PROYECTO.supabase.co`).
   - Copia la **Publishable key** (`sb_publishable_...`). **No copies** la clave `secret` ni `service_role`.
2. En la raíz del proyecto local (o en las variables de entorno de tu plataforma de despliegue HTTPS), crea un archivo `.env` a partir de `.env.example`:

```env
VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_TU_CLAVE
```

3. Recompila la aplicación con `npm run build` si vas a desplegarla (Vite inserta las variables `VITE_*` en tiempo de compilación).

### 6. Primer uso y migración de datos locales

1. Abre DayFlow por **HTTPS** (o `http://localhost:5173` / `http://localhost:4173`; `crypto.subtle` y `navigator.locks` requieren contexto seguro).
2. Antes de iniciar sesión, si ya tenías datos locales importantes en `dayflow.local.v1`, expórtalos con **Exportar copia verificada** en **Más → Ajustes → Datos y sincronización**.
3. Inicia sesión con tu cuenta personal creada en el paso 4.
4. Si deseas traer los datos locales anteriores de ese navegador a tu cuenta, usa **Revisar datos locales anteriores** o **Importar copia**, revisa el resumen y confirma explícitamente.
5. Verifica en **Datos y sincronización** que el estado pasa a **Sin cambios pendientes** y **Cuenta sincronizada** en la cabecera.
