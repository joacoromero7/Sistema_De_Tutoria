<script setup>
import { inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const selectedCourseId = inject('selectedCourseId', '')
const currentRoleKey = inject('currentRoleKey', '')
const selectTutoria = inject('selectTutoria', () => {})
const curso = ref(null)
const tutorias = ref([])
const cargando = ref(true)
const error = ref('')

async function cargarDetalle() {
  if (!selectedCourseId.value) {
    error.value = 'Elegí un curso desde el apartado Cursos para ver su detalle.'
    cargando.value = false
    return
  }
  cargando.value = true
  error.value = ''
  try {
    const [cursoResult, tutoriasResult] = await Promise.all([
      supabase.from('cursos').select('id, nombre, anio, activo').eq('id', selectedCourseId.value).maybeSingle(),
      supabase.from('tutorias')
        .select('id, fecha, hora_inicio, hora_fin, titulo, descripcion, materia, materia_info:materias(nombre)')
        .eq('curso_id', selectedCourseId.value)
        .order('fecha'),
    ])
    if (cursoResult.error) throw cursoResult.error
    if (tutoriasResult.error) throw tutoriasResult.error
    curso.value = cursoResult.data
    const rows = tutoriasResult.data ?? []
    if (rows.length) {
      const { data: links, error: linksError } = await supabase.from('tutoria_estudiantes')
        .select('tutoria_id, estudiante:estudiantes!tutoria_estudiantes_estudiante_id_fkey(nombre, apellido)')
        .in('tutoria_id', rows.map((tutoria) => tutoria.id))
      if (linksError) throw linksError
      tutorias.value = rows.map((tutoria) => ({
        ...tutoria,
        estudiantes: (links ?? [])
          .filter((link) => link.tutoria_id === tutoria.id)
          .map((link) => Array.isArray(link.estudiante) ? link.estudiante[0] : link.estudiante),
      }))
    } else {
      tutorias.value = []
    }
    if (!curso.value) error.value = 'No se encontró el curso o no tenés permiso para consultarlo.'
  } catch (cause) {
    error.value = cause?.message || 'No se pudo cargar el detalle del curso.'
  } finally {
    cargando.value = false
  }
}

function verTutoria(tutoria) {
  selectTutoria(tutoria.id)
  navigateView('detalle-tutoria')
}

function fechaLegible(fecha) {
  return fecha ? new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
}

onMounted(() => { void cargarDetalle() })
</script>

<template>
  <SistemaLayout breadcrumb="Cursos > Detalle">
    <section class="panel">
      <button class="btn back" type="button" @click="navigateView('cursos')">← Volver a cursos</button>
      <p v-if="cargando" class="muted" role="status">Cargando detalle del curso…</p>
      <div v-else-if="error" class="notice warning" role="alert">
        <p>{{ error }}</p>
        <button class="btn" type="button" @click="navigateView('cursos')">Ir a cursos</button>
      </div>
      <template v-else-if="curso">
        <h1>{{ curso.nombre }}</h1>
        <div class="actions">
          <button v-if="currentRoleKey === 'admin'" class="btn" type="button" @click="navigateView('tutorias')">Ver todas las tutorías</button>
          <button v-else-if="currentRoleKey === 'teacher'" class="btn" type="button" @click="navigateView('mis-tutorias')">Ver mis tutorías</button>
          <button v-else class="btn" type="button" @click="navigateView('asistencias')">Ver asistencias</button>
        </div>
        <h2 class="section-title">Tutorías</h2>
        <p v-if="!tutorias.length" class="empty-state">Todavía no hay tutorías visibles para este curso.</p>
        <div v-else class="table-wrap">
          <table class="table">
            <thead><tr><th>Fecha</th><th>Tutoría</th><th>Estudiantes</th><th>Horario</th><th></th></tr></thead>
            <tbody><tr v-for="tutoria in tutorias" :key="tutoria.id">
              <td>{{ fechaLegible(tutoria.fecha) }}</td>
              <td><strong>{{ tutoria.titulo || tutoria.materia_info?.nombre || tutoria.materia || '—' }}</strong><br><span class="muted">{{ tutoria.materia_info?.nombre || tutoria.materia || '—' }}</span></td>
              <td>{{ tutoria.estudiantes.map((estudiante) => `${estudiante.apellido}, ${estudiante.nombre}`).join(' · ') || '—' }}</td>
              <td>{{ tutoria.hora_inicio?.slice(0, 5) }}–{{ tutoria.hora_fin?.slice(0, 5) }}</td>
              <td><button class="btn" type="button" @click="verTutoria(tutoria)">Detalle</button></td>
            </tr></tbody>
          </table>
        </div>
      </template>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.back{margin-bottom:20px}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.section-title{margin-top:28px}.table-wrap{overflow:auto}.empty-state{padding:18px;border-radius:12px;background:#f5f7fa;color:#65717a}
</style>
