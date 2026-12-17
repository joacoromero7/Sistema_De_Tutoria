# Sistema de Tutorías

Aplicación para que docentes creen tutorías con opciones asignadas en días hábiles y en los horarios definidos por Administración. Vue controla la navegación por rol y Supabase aplica los permisos reales mediante RLS.

## Configurar Supabase

1. En PowerShell, desde la carpeta del proyecto, copiá el ejemplo:

   ```powershell
   Copy-Item .env.example .env.local
   ```

2. Completá `.env.local` con la **Project URL** y la **publishable key** (o la `anon` key de un proyecto anterior):

   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   No uses una `service_role` ni una secret key en el navegador. `.env.local` es local y no se debe compartir ni subir al repositorio.

3. En **Supabase > SQL Editor**, ejecutá `supabase/schema.sql`. El script es repetible, conserva las antiguas filas de tutorías y crea/actualiza perfiles, materias, los niveles fijos 1ro–6to, estudiantes, asignaciones, horarios disponibles, tutorías con varios estudiantes, asistencias por estudiante y notificaciones con RLS.

4. Creá la primera cuenta desde **Crear cuenta docente** y confirmá el correo si Supabase lo requiere. Para promoverla a administración inicial, ejecutá en el SQL Editor, reemplazando el correo:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'admin@tu-institucion.edu')
     and role = 'teacher';
   ```

   El registro público siempre crea un perfil docente. Los roles de Preceptoría, Coordinación y Dirección solo los asigna Administración desde la aplicación. La primera cuenta administrativa se habilita manualmente porque no existe una forma segura de que un usuario se autoproclame administrador.

5. El esquema carga los cursos fijos 1ro–6to. Iniciá sesión como Administración para crear materias asociándolas a un curso, registrar estudiantes con correo electrónico y curso, y configurar asignaciones docentes. Al eliminar una materia, se quitan sus asignaciones y las tutorías existentes conservan el nombre guardado en su historial.

6. Después de completar `.env.local`, reiniciá Vite:

   ```powershell
   npm.cmd run dev
   ```

   Abrí la dirección `Local` que muestre Vite; si el puerto 5173 está ocupado, usará otro. El servidor debe permanecer activo en esa terminal.

## Recorrido y permisos

- **Docente:** crea tutorías solo para sus materias/cursos asignados, define el nombre y la descripción, selecciona uno o varios estudiantes, elige una fecha futura de lunes a viernes en el calendario y selecciona un horario definido por Administración. Consulta y puede eliminar sus tutorías; también registra la asistencia de cada estudiante desde el detalle de la tutoría.
- **Preceptoría, Coordinación y Dirección:** consultan tutorías y asistencias y calculan faltas. No crean tutorías ni modifican asistencias.
- **Cursos:** el catálogo es fijo y de solo lectura: 1ro, 2do, 3ro, 4to, 5to y 6to. No se pueden crear, editar ni eliminar cursos desde la aplicación.
- **Administración:** consulta la agenda completa de **Tutorías**, administra materias, estudiantes (con correo obligatorio), asignaciones, roles y los horarios disponibles. Puede eliminar cuentas docentes junto con sus tutorías, asistencias y evaluaciones relacionadas, y consulta las asistencias sin modificarlas. La cuenta administrativa inicial se habilita en Supabase.
- **Estudiantes:** no tienen cuenta ni rol de acceso; se mantienen en el padrón que Administración carga para que el docente los seleccione.

La interfaz oculta acciones no permitidas, y las políticas RLS de `supabase/schema.sql` vuelven a aplicar esos límites en la base de datos. Los roles no se leen desde `user_metadata`, que el usuario puede modificar. La creación se realiza mediante una función transaccional que registra la tutoría, sus estudiantes, sus asistencias y avisos de correo.

Administración configura los horarios disponibles en Catálogos; los días hábiles futuros se ofrecen automáticamente en el calendario del profesor. Al abrir una tutoría desde Asistencias, el profesor puede registrar presente, ausente, justificada o pendiente para cada estudiante. Al crear una tutoría, el sistema intenta enviar sus avisos usando Resend. Administración puede revisar estados y reintentar avisos pendientes o fallidos desde Catálogos. Las notificaciones internas se crean al modificar asignaciones, catálogos, horarios, tutorías o asistencias y muestran explícitamente si están leídas.

### Configurar el envío de correos

1. Verificá un dominio/remitente en Resend.
2. En **Supabase > Project Settings > Edge Functions > Secrets**, configurá `RESEND_API_KEY` y `EMAIL_FROM` (por ejemplo, `Tutorías <tutorias@tu-dominio-verificado.edu>`). No pongas la clave en `.env.local`, el frontend ni el repositorio.
3. Con Supabase CLI vinculado al proyecto, desplegá la función:

   ```powershell
   supabase functions deploy send-tutoria-emails
   ```

4. Ejecutá nuevamente `supabase/schema.sql` en el editor SQL si todavía no aplicaste los estados de correo (`pending`, `sending`, `sent`, `failed`).

La función valida la sesión y el permiso del docente dueño de la tutoría o de Administración. La clave de Resend y la `service_role` solo se usan en el backend. Si no están configurados los secretos o la función no está desplegada, la tutoría queda creada y su estado de correo puede revisarse en Administración.

## Desarrollo

```powershell
npm.cmd install
npm.cmd run dev
```

`.env.local` no se incluye en el repositorio. Si falta, copiá `.env.example`, completalo y reiniciá Vite.
