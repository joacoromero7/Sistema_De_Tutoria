<script setup>
import { computed, inject } from 'vue'
import SistemaLayout from './SistemaLayout.vue'

const navigateView = inject('navigateView', () => {})
const currentRole = inject('currentRole', 'Profesor/a')
const currentUser = inject('currentUser', null)
const greetingName = computed(() => {
  const metadata = currentUser?.value?.user_metadata ?? {}
  return metadata.first_name || currentUser?.value?.email?.split('@')[0] || 'bienvenido/a'
})
</script>

<template>
  <SistemaLayout breadcrumb="Inicio">
    <section class="panel">
      <h1>Hola, {{ greetingName }}</h1>
      <p class="muted">Los horarios se consultan desde la base compartida de Supabase.</p>
      <div class="grid grid-3">
        <article class="card">
          <div class="card-head"></div>
          <div class="card-body"><h3>Horarios de tutoría</h3><p>Consultá por materia y curso, o filtrá por día.</p><button class="btn primary" @click="navigateView('horarios')">Ver horarios</button></div>
        </article>
        <article class="card">
          <div class="card-head red"></div>
          <div class="card-body"><h3>{{ currentRole === 'Estudiante' ? 'Mis tutorías' : 'Cursos' }}</h3><p>{{ currentRole === 'Estudiante' ? 'Revisá tus tutorías citadas.' : 'Consultá los espacios curriculares.' }}</p><button class="btn soft" @click="navigateView(currentRole === 'Estudiante' ? 'mis-tutorias' : 'cursos')">{{ currentRole === 'Estudiante' ? 'Ver mis tutorías' : 'Ver cursos' }}</button></div>
        </article>
        <article class="card">
          <div class="card-body"><h3>Cuenta</h3><p>Actualizá tus datos y preferencias de acceso.</p><button class="btn" @click="navigateView('perfil')">Ver perfil</button></div>
        </article>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>.panel h1{margin-bottom:8px}.grid{margin-top:24px}</style>
