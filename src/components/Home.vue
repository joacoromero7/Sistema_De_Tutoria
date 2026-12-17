<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const currentRole = inject('currentRole', '')
const currentRoleKey = inject('currentRoleKey', '')
const currentProfile = inject('currentProfile', null)
const cargando = ref(true)
const error = ref('')
const resumen = ref({ estudiantes: null, materias: null, cursos: null, tutorias: null, notificaciones: null, noLeidas: null })

const greetingName = computed(() => currentProfile.value?.first_name || 'bienvenido/a')

const actions = computed(() => {
  const common = [
    { title: 'Cursos', label: 'Ver cursos', route: 'cursos' },
    { title: 'Asistencias y faltas', label: 'Ver asistencias', route: 'asistencias' },
  ]
  if (currentRoleKey.value === 'admin') {
    return [
      ...common,
      { title: 'Todas las tutorías', label: 'Abrir agenda', route: 'tutorias' },
      { title: 'Administración', label: 'Abrir administración', route: 'catalogos' },
    ]
  }
  if (['preceptor', 'coordinator', 'director'].includes(currentRoleKey.value)) return common
  return [
    { title: 'Cursos', label: 'Ver cursos', route: 'cursos' },
    { title: 'Mis tutorías', label: 'Ver mis tutorías', route: 'mis-tutorias' },
    { title: 'Crear tutoría', label: 'Crear tutoría', route: 'reservar-tutoria' },
    { title: 'Asistencias y faltas', label: 'Ver asistencias', route: 'asistencias' },
  ]
})

async function cargarResumen() {
  cargando.value = true
  error.value = ''
  try {
    const [estudiantes, materias, cursos, tutorias, notificaciones, noLeidas] = await Promise.all([
      supabase.from('estudiantes').select('id', { count: 'exact', head: true }).eq('activo', true),
      supabase.from('materias').select('id', { count: 'exact', head: true }).eq('activo', true),
      supabase.from('cursos').select('id', { count: 'exact', head: true }).eq('activo', true).eq('es_nivel_fijo', true),
      supabase.from('tutorias').select('id', { count: 'exact', head: true }),
      supabase.from('notificaciones').select('id', { count: 'exact', head: true }),
      supabase.from('notificaciones').select('id', { count: 'exact', head: true }).is('leida_en', null),
    ])
    const failure = [estudiantes, materias, cursos, tutorias, notificaciones, noLeidas].find((result) => result.error)
    if (failure?.error) throw failure.error
    resumen.value = {
      estudiantes: estudiantes.count ?? 0,
      materias: materias.count ?? 0,
      cursos: cursos.count ?? 0,
      tutorias: tutorias.count ?? 0,
      notificaciones: notificaciones.count ?? 0,
      noLeidas: noLeidas.count ?? 0,
    }
  } catch (cause) {
    error.value = cause?.message || 'No se pudieron cargar los datos del resumen.'
  } finally {
    cargando.value = false
  }
}

onMounted(() => { void cargarResumen() })
</script>

<template>
  <SistemaLayout breadcrumb="Inicio">
    <section class="panel home-panel">
      <span class="eyebrow">{{ currentRole }}</span>
      <h1>Hola, {{ greetingName }}</h1>

      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="cargando" class="muted" role="status">Cargando resumen…</p>
      <div class="summary-grid" aria-label="Resumen del sistema">
        <article class="summary-card"><span>Estudiantes activos</span><strong>{{ resumen.estudiantes ?? '—' }}</strong></article>
        <article class="summary-card"><span>Materias disponibles</span><strong>{{ resumen.materias ?? '—' }}</strong></article>
        <article class="summary-card"><span>Cursos activos</span><strong>{{ resumen.cursos ?? '—' }}</strong></article>
        <article class="summary-card"><span>{{ currentRoleKey === 'teacher' ? 'Mis tutorías' : 'Tutorías' }}</span><strong>{{ resumen.tutorias ?? '—' }}</strong></article>
        <article class="summary-card"><span>Notificaciones</span><strong>{{ resumen.notificaciones ?? '—' }}</strong></article>
        <article class="summary-card"><span>Sin leer</span><strong>{{ resumen.noLeidas ?? '—' }}</strong></article>
      </div>

      <div class="grid grid-3">
        <article v-for="(action, index) in actions" :key="action.route" class="card">
          <div class="card-head" :class="{ red: index === 1 }"></div>
          <div class="card-body">
            <h2>{{ action.title }}</h2>
            <button class="btn primary" type="button" @click="navigateView(action.route)">{{ action.label }}</button>
          </div>
        </article>
      </div>
      <footer class="home-footer">Sistema de Tutorías · {{ new Date().getFullYear() }}</footer>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.panel h1{margin:7px 0}.summary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:14px;margin:22px 0}.summary-card{display:grid;gap:8px;padding:16px;border:1px solid #e1e8f3;border-radius:14px;background:#fbfcff;color:#637386}.summary-card strong{font-size:1.6rem;color:#25364a}.grid{margin-top:24px}.card h2{font-size:1.05rem;margin-bottom:14px}.home-footer{margin-top:30px;padding-top:16px;border-top:1px solid #e1e5e8;color:#73808d;font-size:.86rem;text-align:center}
</style>
