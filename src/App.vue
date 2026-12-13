<script setup>
<<<<<<< HEAD
import { onMounted, onUnmounted, provide, ref, shallowRef } from 'vue'
=======
import { provide, ref, shallowRef } from 'vue'
import { supabase } from '../utils/supabase'
>>>>>>> a7f0545865a2466a43bf3a0fff60cbcde5332ca9
import CalificarTutoria from './components/CalificarTutoria.vue'
import CambiarContrasena from './components/CambiarContrasena.vue'
import CerrarSesion from './components/CerrarSesion.vue'
import AgregarCurso from './components/AgregarCurso.vue'
import Cursos from './components/Cursos.vue'
import DetalleCurso from './components/DetalleCurso.vue'
import DetalleTutoria from './components/DetalleTutoria.vue'
import EditarPerfil from './components/EditarPerfil.vue'
import Home from './components/Home.vue'
import HorarioTutorias from './components/HorarioTutorias.vue'
import InicioSesion from './components/InicioSesion.vue'
import MisTutorias from './components/MisTutorias.vue'
import Notificaciones from './components/Notificaciones.vue'
import Perfil from './components/Perfil.vue'
import RecuperarContrasena from './components/RecuperarContrasena.vue'
import Registrarse from './components/Registrarse.vue'
import ReservarTutoria from './components/ReservarTutoria.vue'
import { supabase } from './lib/supabase'

const views = {
  inicio: Home,
  horarios: HorarioTutorias,
  cursos: Cursos,
  'mis-tutorias': MisTutorias,
  'detalle-curso': DetalleCurso,
  'detalle-tutoria': DetalleTutoria,
  'reservar-tutoria': ReservarTutoria,
  'calificar-tutoria': CalificarTutoria,
  perfil: Perfil,
  'editar-perfil': EditarPerfil,
  notificaciones: Notificaciones,
  'cambiar-contrasena': CambiarContrasena,
  'agregar-curso': AgregarCurso,
  'inicio-sesion': InicioSesion,
  registrarse: Registrarse,
  'recuperar-contrasena': RecuperarContrasena,
  'cerrar-sesion': CerrarSesion,
}

const activeView = shallowRef(InicioSesion)
const activeViewKey = ref('inicio-sesion')
const currentRole = ref('Profesor/a')
const currentUser = ref(null)
const authLoading = ref(Boolean(supabase))
const publicViews = new Set(['inicio-sesion', 'registrarse', 'recuperar-contrasena'])
const studentViews = new Set(['inicio', 'horarios', 'mis-tutorias', 'detalle-tutoria', 'notificaciones', 'perfil', 'inicio-sesion', 'cerrar-sesion'])

provide('navigateView', (viewKey) => {
  if (!views[viewKey]) return
  if (!currentUser.value && !publicViews.has(viewKey)) viewKey = 'inicio-sesion'
  if (currentRole.value === 'Estudiante' && !studentViews.has(viewKey)) return
  activeViewKey.value = viewKey
  activeView.value = views[viewKey]
  window.scrollTo({ top: 0, behavior: 'smooth' })
})
provide('currentViewKey', activeViewKey)
provide('currentRole', currentRole)
<<<<<<< HEAD
provide('currentUser', currentUser)

let authSubscription
onMounted(() => {
  if (!supabase) return
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    currentUser.value = session?.user ?? null
    currentRole.value = session?.user?.user_metadata?.role || 'Profesor/a'
    authLoading.value = false

    if (!session && !publicViews.has(activeViewKey.value)) {
      activeViewKey.value = 'inicio-sesion'
      activeView.value = InicioSesion
    } else if (session && publicViews.has(activeViewKey.value)) {
      const destination = event === 'PASSWORD_RECOVERY' ? 'cambiar-contrasena' : 'inicio'
      activeViewKey.value = destination
      activeView.value = views[destination]
    }
  })
  authSubscription = data.subscription
})
onUnmounted(() => authSubscription?.unsubscribe())
=======
provide('setRole', (role) => { currentRole.value = role })
provide('supabase', supabase)
>>>>>>> a7f0545865a2466a43bf3a0fff60cbcde5332ca9
</script>

<template>
  <main v-if="authLoading" class="session-loading" role="status">Comprobando sesión…</main>
  <component v-else :is="activeView" :key="activeViewKey" />
</template>

<style>
.session-loading{min-height:100vh;display:grid;place-items:center;color:#526579;font:600 1rem system-ui,sans-serif}
</style>




