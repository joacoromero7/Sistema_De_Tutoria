<script setup>
import { computed, onMounted, onUnmounted, provide, ref, shallowRef } from 'vue'
import Asistencias from './components/Asistencias.vue'
import CambiarContrasena from './components/CambiarContrasena.vue'
import Catalogos from './components/Catalogos.vue'
import CerrarSesion from './components/CerrarSesion.vue'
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
  cursos: Cursos,
  'detalle-curso': DetalleCurso,
  tutorias: HorarioTutorias,
  'mis-tutorias': MisTutorias,
  'detalle-tutoria': DetalleTutoria,
  'reservar-tutoria': ReservarTutoria,
  asistencias: Asistencias,
  catalogos: Catalogos,
  notificaciones: Notificaciones,
  perfil: Perfil,
  'editar-perfil': EditarPerfil,
  'cambiar-contrasena': CambiarContrasena,
  'cerrar-sesion': CerrarSesion,
  'inicio-sesion': InicioSesion,
  registrarse: Registrarse,
  'recuperar-contrasena': RecuperarContrasena,
}

const roleLabels = {
  teacher: 'Profesor/a',
  preceptor: 'Preceptor/a',
  coordinator: 'Coordinador/a',
  director: 'Director/a',
  admin: 'Administración',
}
const allStaffRoles = Object.keys(roleLabels)
const accessByView = {
  inicio: allStaffRoles,
  cursos: allStaffRoles,
  'detalle-curso': allStaffRoles,
  tutorias: ['admin'],
  'mis-tutorias': ['teacher'],
  'detalle-tutoria': allStaffRoles,
  'reservar-tutoria': ['teacher'],
  asistencias: ['teacher', 'preceptor', 'coordinator', 'director', 'admin'],
  catalogos: ['admin'],
  notificaciones: allStaffRoles,
  perfil: allStaffRoles,
  'editar-perfil': allStaffRoles,
  'cambiar-contrasena': allStaffRoles,
  'cerrar-sesion': allStaffRoles,
}
const publicViews = new Set(['inicio-sesion', 'registrarse', 'recuperar-contrasena'])
const activeView = shallowRef(InicioSesion)
const activeViewKey = ref('inicio-sesion')
const currentRoleKey = ref('')
const currentRole = computed(() => roleLabels[currentRoleKey.value] || '')
const currentUser = ref(null)
const currentProfile = ref(null)
const selectedCourseId = ref('')
const selectedTutoriaId = ref(null)
const selectedTutoriaStudentId = ref(null)
const selectedTutoriaReturnView = ref('')
const authLoading = ref(Boolean(supabase))
const profileError = ref('')
let authSubscription
let profileRequest = 0

function showView(viewKey) {
  activeViewKey.value = viewKey
  activeView.value = views[viewKey]
}

function navigateView(viewKey) {
  if (!views[viewKey]) return
  if (!currentUser.value) {
    showView(publicViews.has(viewKey) ? viewKey : 'inicio-sesion')
    return
  }
  if (publicViews.has(viewKey)) {
    showView('inicio')
    return
  }
  if (profileError.value || !accessByView[viewKey]?.includes(currentRoleKey.value)) {
    showView('inicio')
    return
  }
  showView(viewKey)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function loadProfile(session, event = 'SIGNED_IN') {
  const request = ++profileRequest
  currentUser.value = session?.user ?? null
  profileError.value = ''

  if (!session) {
    currentProfile.value = null
    currentRoleKey.value = ''
    authLoading.value = false
    if (!publicViews.has(activeViewKey.value)) showView('inicio-sesion')
    return
  }

  authLoading.value = true
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, first_name, last_name, role')
      .eq('id', session.user.id)
      .maybeSingle()
    if (request !== profileRequest) return
    if (error) throw error
    if (!data || !roleLabels[data.role]) {
      throw new Error('Tu cuenta no tiene un rol habilitado. Pedile a una persona administradora que revise tu perfil.')
    }

    currentProfile.value = data
    currentRoleKey.value = data.role
    authLoading.value = false
    if (event === 'PASSWORD_RECOVERY') {
      showView('cambiar-contrasena')
    } else if (publicViews.has(activeViewKey.value) || !accessByView[activeViewKey.value]?.includes(data.role)) {
      showView('inicio')
    }
  } catch (cause) {
    if (request !== profileRequest) return
    currentProfile.value = null
    currentRoleKey.value = ''
    profileError.value = cause?.message || 'No se pudo verificar tu perfil en Supabase.'
    authLoading.value = false
  }
}

async function signOutFromError() {
  try {
    const { error } = await supabase.auth.signOut()
    if (error) profileError.value = `No se pudo cerrar la sesión: ${error.message}`
  } catch (cause) {
    profileError.value = `No se pudo cerrar la sesión: ${cause?.message || 'Error de red.'}`
  }
}

function volverAlLogin() {
  profileError.value = ''
  showView('inicio-sesion')
}

provide('navigateView', navigateView)
provide('currentViewKey', activeViewKey)
provide('currentRole', currentRole)
provide('currentRoleKey', currentRoleKey)
provide('currentUser', currentUser)
provide('currentProfile', currentProfile)
provide('selectedCourseId', selectedCourseId)
provide('selectCourse', (id) => { selectedCourseId.value = id })
provide('selectedTutoriaId', selectedTutoriaId)
provide('selectedTutoriaStudentId', selectedTutoriaStudentId)
provide('selectedTutoriaReturnView', selectedTutoriaReturnView)
provide('selectTutoria', (id, studentId = null) => {
  selectedTutoriaId.value = id
  selectedTutoriaStudentId.value = studentId
  selectedTutoriaReturnView.value = activeViewKey.value
})

onMounted(async () => {
  if (!supabase) {
    authLoading.value = false
    return
  }

  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    window.setTimeout(() => { void loadProfile(session, event) }, 0)
  })
  authSubscription = data.subscription

  try {
    const { data: sessionData, error } = await supabase.auth.getSession()
    if (error) throw error
    await loadProfile(sessionData.session, 'INITIAL_SESSION')
  } catch (cause) {
    profileError.value = cause?.message || 'No se pudo consultar la sesión en Supabase.'
    authLoading.value = false
  }
})

onUnmounted(() => authSubscription?.unsubscribe())
</script>

<template>
  <main v-if="authLoading" class="session-loading" role="status">Comprobando sesión y permisos…</main>
  <section v-else-if="profileError" class="session-error" role="alert">
    <h1>No se pudo verificar el acceso</h1>
    <p>{{ profileError }}</p>
    <button v-if="currentUser" class="btn" type="button" @click="signOutFromError">Cerrar sesión</button>
    <button v-else class="btn" type="button" @click="volverAlLogin">Volver a iniciar sesión</button>
  </section>
  <component v-else :is="activeView" :key="activeViewKey" />
</template>

<style>
.session-loading,.session-error{min-height:100vh;display:grid;place-content:center;justify-items:center;gap:12px;padding:24px;text-align:center;color:#526579;font:600 1rem system-ui,sans-serif}
.session-error p{max-width:620px}
</style>
