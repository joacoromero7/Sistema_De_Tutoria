<script setup>
import { provide, ref, shallowRef } from 'vue'
import { supabase } from '../utils/supabase'
import CalificarTutoria from './components/CalificarTutoria.vue'
import CambiarContrasena from './components/CambiarContrasena.vue'
import CerrarSesion from './components/CerrarSesion.vue'
import AgregarCurso from './components/AgregarCurso.vue'
import Cursos from './components/Cursos.vue'
import DetalleCurso from './components/DetalleCurso.vue'
import DetalleTutoria from './components/DetalleTutoria.vue'
import EditarPerfil from './components/EditarPerfil.vue'
import Home from './components/Home.vue'
import InicioSesion from './components/InicioSesion.vue'
import MisTutorias from './components/MisTutorias.vue'
import Notificaciones from './components/Notificaciones.vue'
import Perfil from './components/Perfil.vue'
import RecuperarContrasena from './components/RecuperarContrasena.vue'
import Registrarse from './components/Registrarse.vue'
import ReservarTutoria from './components/ReservarTutoria.vue'

const views = {
  inicio: Home,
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

const activeView = shallowRef(Home)
const activeViewKey = ref('inicio')
const currentRole = ref('Profesor/a')
const studentViews = new Set(['inicio', 'mis-tutorias', 'detalle-tutoria', 'notificaciones', 'perfil', 'inicio-sesion', 'cerrar-sesion'])

provide('navigateView', (viewKey) => {
  if (!views[viewKey]) return
  if (currentRole.value === 'Estudiante' && !studentViews.has(viewKey)) return
  activeViewKey.value = viewKey
  activeView.value = views[viewKey]
  window.scrollTo({ top: 0, behavior: 'smooth' })
})
provide('currentViewKey', activeViewKey)
provide('currentRole', currentRole)
provide('setRole', (role) => { currentRole.value = role })
provide('supabase', supabase)
</script>

<template>
  <component :is="activeView" :key="activeViewKey" />
</template>




