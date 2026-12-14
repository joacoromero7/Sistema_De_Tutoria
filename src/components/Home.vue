<script setup>
import { computed, inject } from 'vue'
import SistemaLayout from './SistemaLayout.vue'

const navigateView = inject('navigateView', () => {})
const currentRole = inject('currentRole', '')
const currentRoleKey = inject('currentRoleKey', '')
const currentProfile = inject('currentProfile', null)

const greetingName = computed(() => {
  const firstName = currentProfile?.value?.first_name
  return firstName || 'bienvenido/a'
})

const actions = computed(() => {
  if (currentRoleKey.value === 'admin') {
    return [
      { title: 'Administración', description: 'Gestioná materias, cursos, estudiantes, asignaciones y roles.', label: 'Abrir administración', route: 'catalogos' },
      { title: 'Asistencias y faltas', description: 'Consultá las tutorías y registrá el resultado de asistencia.', label: 'Ver asistencias', route: 'asistencias' },
      { title: 'Tutorías', description: 'Consultá las tutorías registradas.', label: 'Ver tutorías', route: 'tutorias' },
    ]
  }
  if (['preceptor', 'coordinator', 'director'].includes(currentRoleKey.value)) {
    return [
      { title: 'Tutorías', description: 'Consultá las tutorías de la institución.', label: 'Ver tutorías', route: 'tutorias' },
      { title: 'Asistencias y faltas', description: 'Registrá asistencias y consultá el total de faltas por estudiante.', label: 'Ver asistencias', route: 'asistencias' },
    ]
  }
  return [
    { title: 'Crear y consultar tutorías', description: 'Elegí una materia, un curso y un estudiante de tus asignaciones.', label: 'Gestionar tutorías', route: 'tutorias' },
  ]
})
</script>

<template>
  <SistemaLayout breadcrumb="Inicio">
    <section class="panel">
      <span class="eyebrow">{{ currentRole }}</span>
      <h1>Hola, {{ greetingName }}</h1>
      <p class="muted">Accedé a las herramientas correspondientes a tu rol.</p>
      <div class="grid grid-3">
        <article v-for="(action, index) in actions" :key="action.route" class="card">
          <div class="card-head" :class="{ red: index === 1 }"></div>
          <div class="card-body">
            <h2>{{ action.title }}</h2>
            <p>{{ action.description }}</p>
            <button class="btn primary" type="button" @click="navigateView(action.route)">{{ action.label }}</button>
          </div>
        </article>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.panel h1{margin:7px 0}.grid{margin-top:24px}.card h2{font-size:1.05rem}
</style>
