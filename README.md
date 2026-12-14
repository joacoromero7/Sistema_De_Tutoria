# Sistema de Tutorías

Aplicación para que docentes creen tutorías con opciones asignadas, y Coordinación consulte las tutorías y registre asistencias y faltas. Vue controla la navegación por rol y Supabase aplica los permisos reales mediante RLS.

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

3. En **Supabase > SQL Editor**, ejecutá `supabase/schema.sql`. El script es repetible, conserva las antiguas filas de tutorías y crea las tablas de perfiles, materias, cursos, estudiantes, asignaciones y asistencias con RLS.

4. Creá la primera cuenta desde **Crear cuenta docente** y confirmá el correo si Supabase lo requiere. Para promoverla a administración inicial, ejecutá en el SQL Editor, reemplazando el correo:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'admin@tu-institucion.edu')
     and role = 'teacher';
   ```

   El registro público siempre crea un perfil docente. Los roles de Preceptoría, Coordinación y Dirección solo los asigna Administración desde la aplicación. La primera cuenta administrativa se habilita manualmente porque no existe una forma segura de que un usuario se autoproclame administrador.

5. Iniciá sesión como administración y cargá los datos institucionales reales en **Administración**. Primero agregá materias y cursos, luego estudiantes y finalmente las asignaciones de materia/curso a cada docente. No se incluyen datos ficticios.

6. Después de completar `.env.local`, reiniciá Vite:

   ```powershell
   npm.cmd run dev
   ```

   Abrí la dirección `Local` que muestre Vite; si el puerto 5173 está ocupado, usará otro. El servidor debe permanecer activo en esa terminal.

## Recorrido y permisos

- **Docente:** crea y consulta tutorías propias. Solo puede seleccionar materias, cursos y estudiantes que estén en sus asignaciones. El año escolar aparece desde el curso seleccionado.
- **Preceptoría, Coordinación y Dirección:** consultan tutorías y asistencias; registran Presente, Ausente o Justificada. El total de faltas cuenta únicamente el estado Ausente. No pueden crear ni editar tutorías ni administrar catálogos.
- **Administración:** carga y modifica materias, cursos, estudiantes y asignaciones; también asigna los roles de docente y Coordinación. La cuenta administrativa inicial se habilita en Supabase.
- **Estudiantes:** no tienen cuenta ni rol de acceso; se mantienen en el padrón que Administración carga para que el docente los seleccione.

La interfaz oculta acciones no permitidas, y las políticas RLS de `supabase/schema.sql` vuelven a aplicar esos límites en la base de datos. Los roles no se leen desde `user_metadata`, que el usuario puede modificar.

## Desarrollo

```powershell
npm.cmd install
npm.cmd run dev
```

`.env.local` no se incluye en el repositorio. Si falta, copiá `.env.example`, completalo y reiniciá Vite.
