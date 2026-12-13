# Sistema de Tutorías

Aplicación web desarrollada con Vue 3, Vite y Supabase. La pantalla **Horarios de tutoría** consulta la tabla `public.tutorias`, permite filtrar por materia, curso y día, y guarda nuevos horarios para que sigan disponibles al recargar.

## Configurar Supabase

1. En el panel de tu proyecto Supabase, copiá la **Project URL** y la **publishable key** (o la `anon` key de un proyecto antiguo).
2. Copiá `.env.example` como `.env.local` y completá:

   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

3. En **Supabase > SQL Editor**, ejecutá el contenido de [`supabase/schema.sql`](supabase/schema.sql). Crea `tutorias` con `id`, `materia`, `curso`, `dia` y `horario`, y activa RLS. Los usuarios autenticados pueden leer los horarios; cada uno puede insertar los propios.
4. En **Authentication > URL Configuration**, agregá `http://localhost:5173/` a las URLs de redirección para que funcionen los enlaces de recuperación de contraseña.
5. Registrá una cuenta en la app o usá una cuenta de prueba existente.

La URL y la publishable key se usan en el navegador. No pongas una `service_role` o secret key en `VITE_*` ni en el código frontend. La tabla exige una sesión y las políticas RLS determinan el acceso.

## Ejecutar

```bash
npm install
npm run dev
```

Después de cambiar `.env.local`, reiniciá el servidor de Vite. Si falta configuración, la pantalla de acceso muestra qué variables completar.

## Funciones conectadas

- Registro, inicio y cierre de sesión con Supabase Auth.
- Recuperación y cambio de contraseña.
- Consulta inicial de tutorías ordenadas por `id`, con carga, errores y lista vacía.
- Búsqueda por materia o curso y filtro por día.
- Alta de horarios en Supabase; al guardar, la lista se vuelve a consultar para confirmar el registro.

## Estructura

- `src/lib/supabase.js`: cliente único de Supabase y validación de configuración.
- `src/components/HorarioTutorias.vue`: consulta, filtros y alta de horarios.
- `supabase/schema.sql`: tabla, grants y políticas RLS.
- `src/components`: vistas y componentes reutilizables.
- `src/App.vue`: composición principal de la aplicación y sesión.
