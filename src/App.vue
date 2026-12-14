<script setup>
import { computed, onMounted, onUnmounted, provide, ref, shallowRef } from 'vue'
import Asistencias from './components/Asistencias.vue'
import CambiarContrasena from './components/CambiarContrasena.vue'
import Catalogos from './components/Catalogos.vue'
import CerrarSesion from './components/CerrarSesion.vue'
import Home from './components/Home.vue'
import HorarioTutorias from './components/HorarioTutorias.vue'
import InicioSesion from './components/InicioSesion.vue'
import Perfil from './components/Perfil.vue'
import RecuperarContrasena from './components/RecuperarContrasena.vue'
import Registrarse from './components/Registrarse.vue'
import { supabase } from './lib/supabase'

const views = {
  inicio: Home,
  tutorias: HorarioTutorias,
  asistencias: Asistencias,
  catalogos: Catalogos,
  perfil: Perfil,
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
  tutorias: allStaffRoles,
  asistencias: ['preceptor', 'coordinator', 'director', 'admin'],
  catalogos: ['admin'],
  perfil: allStaffRoles,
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
