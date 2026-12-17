<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const currentRoleKey = inject('currentRoleKey', '')
const currentUser = inject('currentUser', null)
const selectedTutoriaId = inject('selectedTutoriaId', null)
const selectedTutoriaStudentId = inject('selectedTutoriaStudentId', null)
const selectedTutoriaReturnView = inject('selectedTutoriaReturnView', ref(''))
const returnRoute = computed(() => {
  if (['asistencias', 'mis-tutorias', 'tutorias', 'notificaciones', 'detalle-curso'].includes(selectedTutoriaReturnView.value)) {
    return selectedTutoriaReturnView.value
  }
  if (currentRoleKey.value === 'teacher') return 'mis-tutorias'
  if (['preceptor', 'coordinator', 'director'].includes(currentRoleKey.value)) return 'asistencias'
  return 'tutorias'
})
const tutoria = ref(null)
const estudiantes = ref([])
const asistencias = ref([])
const cargando = ref(true)
const guardando = ref(false)
const guardandoAsistenciaId = ref('')
const error = ref('')
const mensaje = ref('')
const puedeEditarAsistencias = computed(() =>
  currentRoleKey.value === 'teacher' && tutoria.value?.docente_id === currentUser.value?.id)

async function cargarDetalle() {
  if (!selectedTutoriaId.value) {
    error.value = 'Elegí una tutoría desde una lista disponible para tu rol.'
    cargando.value = false
    return
  }
  cargando.value = true
  error.value = ''
  try {
    const [tutoriaResult, studentsResult, attendanceResult] = await Promise.all([
      supabase.from('tutorias')
        .select('id, docente_id, fecha, dia, hora_inicio, hora_fin, titulo, descripcion, materia, materia_info:materias(nombre), curso_info:cursos(nombre, anio), docente:profiles!tutorias_docente_id_fkey(first_name, last_name)')
        .eq('id', selectedTutoriaId.value)
        .maybeSingle(),
      supabase.from('tutoria_estudiantes')
        .select('estudiante_id, estudiante:estudiantes!tutoria_estudiantes_estudiante_id_fkey(id, nombre, apellido)')
        .eq('tutoria_id', selectedTutoriaId.value),
      supabase.from('asistencias')
        .select('estudiante_id, estado')
        .eq('tutoria_id', selectedTutoriaId.value),
    ])
    if (tutoriaResult.error) throw tutoriaResult.error
    if (studentsResult.error) throw studentsResult.error
    if (attendanceResult.error) throw attendanceResult.error
    tutoria.value = tutoriaResult.data
    estudiantes.value = (studentsResult.data ?? []).map((item) => {
      const estudiante = Array.isArray(item.estudiante) ? item.estudiante[0] : item.estudiante
      return {
        ...estudiante,
        asistencia: (attendanceResult.data ?? []).find((asistencia) => asistencia.estudiante_id === item.estudiante_id)?.estado || 'pending',
      }
    })
    asistencias.value = attendanceResult.data ?? []
    if (!tutoria.value) {
      error.value = 'No se encontró la tutoría o no tenés permiso para consultarla.'
      return
    }
  } catch (cause) {
    error.value = cause?.message || 'No se pudo cargar el detalle.'
  } finally {
    cargando.value = false
  }
}

async function actualizarAsistencia(estudiante, estado) {
  if (!puedeEditarAsistencias.value || guardandoAsistenciaId.value) return
  const estadoAnterior = estudiante.asistencia
  estudiante.asistencia = estado
  guardandoAsistenciaId.value = estudiante.id
  error.value = ''
  mensaje.value = ''
  try {
    const { data, error: actualizacionError } = await supabase.from('asistencias')
      .update({ estado })
      .eq('tutoria_id', selectedTutoriaId.value)
      .eq('estudiante_id', estudiante.id)
      .select('tutoria_id, estudiante_id, estado')
      .maybeSingle()
    if (actualizacionError) throw actualizacionError
    if (!data) throw new Error('No se actualizó la asistencia de este estudiante.')
    estudiante.asistencia = data.estado
    const asistencia = asistencias.value.find((item) => item.estudiante_id === estudiante.id)
    if (asistencia) asistencia.estado = data.estado
    mensaje.value = `Asistencia de ${estudiante.nombre} ${estudiante.apellido} actualizada.`
  } catch (cause) {
    estudiante.asistencia = estadoAnterior
    error.value = cause?.message || 'No se pudo actualizar la asistencia.'
  } finally {
    guardandoAsistenciaId.value = ''
  }
}

async function cancelarTutoria() {
  if (currentRoleKey.value !== 'admin' || !tutoria.value) return
  if (!window.confirm('¿Eliminar esta tutoría? La acción no se puede deshacer.')) return
  guardando.value = true
  error.value = ''
  try {
    const { error: deleteError } = await supabase.from('tutorias').delete().eq('id', tutoria.value.id)
    if (deleteError) throw deleteError
    navigateView(returnRoute.value)
  } catch (cause) {
    error.value = cause?.message || 'No se pudo eliminar la tutoría.'
  } finally {
    guardando.value = false
  }
}

function estadoAsistencia(estado) {
  return ({ pending: 'Pendiente', present: 'Presente', absent: 'Ausente', excused: 'Justificada' })[estado] || 'Sin registro'
}

function fechaLegible(fecha) {
  return fecha ? new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '—'
}

function etiquetaCurso(curso) {
  if (!curso) return '—'
  return curso.anio === curso.nombre ? curso.nombre : `${curso.anio} · ${curso.nombre}`
}

onMounted(() => { void cargarDetalle() })
</script>

<template>
  <SistemaLayout breadcrumb="Tutorías > Detalle">
    <section class="panel">
      <button class="btn back" type="button" @click="navigateView(returnRoute)">← Volver</button>
      <p v-if="cargando" class="muted" role="status">Cargando tutoría…</p>
      <div v-else-if="error && !tutoria" class="notice warning" role="alert">
        <p>{{ error }}</p>
        <button class="btn" type="button" @click="navigateView(returnRoute)">Volver</button>
      </div>
      <template v-else-if="tutoria">
        <div class="page-heading">
          <div><span class="eyebrow">Registro #{{ tutoria.id }}</span><h1>{{ tutoria.titulo || 'Detalle de tutoría' }}</h1></div>
        </div>
        <p v-if="tutoria.descripcion" class="tutoria-description">{{ tutoria.descripcion }}</p>
        <div class="grid grid-2 details">
          <div>
            <p><b>Nombre:</b> {{ tutoria.titulo || '—' }}</p>
            <p><b>Materia:</b> {{ tutoria.materia_info?.nombre || tutoria.materia || '—' }}</p>
            <p><b>Curso:</b> {{ etiquetaCurso(tutoria.curso_info) }}</p>
            <p><b>Fecha:</b> {{ fechaLegible(tutoria.fecha) }}</p>
          </div>
          <div>
            <p><b>Docente:</b> {{ [tutoria.docente?.first_name, tutoria.docente?.last_name].filter(Boolean).join(' ') || '—' }}</p>
            <p><b>Horario:</b> {{ tutoria.hora_inicio?.slice(0, 5) }}–{{ tutoria.hora_fin?.slice(0, 5) }}</p>
            <p><b>Estudiantes:</b> {{ estudiantes.length }}</p>
          </div>
        </div>

        <section class="student-details" aria-labelledby="student-heading">
          <h2 id="student-heading">Estudiantes y asistencias</h2>
          <p v-if="!estudiantes.length" class="muted">No hay estudiantes asociados a esta tutoría.</p>
          <ul v-else>
            <li v-for="estudiante in estudiantes" :key="estudiante.id" :class="{ highlighted: estudiante.id === selectedTutoriaStudentId }">
              <span>{{ estudiante.apellido }}, {{ estudiante.nombre }}</span>
              <select
                v-if="puedeEditarAsistencias"
                :value="estudiante.asistencia"
                :disabled="Boolean(guardandoAsistenciaId)"
                :aria-label="`Asistencia de ${estudiante.nombre} ${estudiante.apellido}`"
                @change="actualizarAsistencia(estudiante, $event.target.value)"
              >
                <option value="pending">Pendiente</option>
                <option value="present">Presente</option>
                <option value="absent">Ausente</option>
                <option value="excused">Justificada</option>
              </select>
              <span v-else class="status">{{ estadoAsistencia(estudiante.asistencia) }}</span>
            </li>
          </ul>
        </section>

        <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
        <p v-if="error && tutoria" class="notice warning" role="alert">{{ error }}</p>
        <div class="actions">
          <button v-if="currentRoleKey === 'admin'" class="btn danger" type="button" :disabled="guardando" @click="cancelarTutoria">Eliminar tutoría</button>
          <button v-if="['preceptor', 'coordinator', 'director', 'admin'].includes(currentRoleKey)" class="btn soft" type="button" @click="navigateView('asistencias')">Ir a asistencias</button>
        </div>
      </template>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.back{margin-bottom:20px}.page-heading{display:flex;align-items:center;justify-content:space-between;gap:14px}.page-heading h1{margin:8px 0}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.tutoria-description{max-width:760px;margin:8px 0;color:#526579;white-space:pre-wrap}.details{margin-top:22px}.student-details{max-width:760px;margin-top:24px}.student-details h2{font-size:1.05rem}.student-details ul{display:grid;gap:8px;margin:0;padding:0;list-style:none}.student-details li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 12px;border-bottom:1px solid #edf0f4}.student-details li select{width:auto;min-width:170px}.student-details li.highlighted{border-radius:10px;background:#edf4fc}
</style>
