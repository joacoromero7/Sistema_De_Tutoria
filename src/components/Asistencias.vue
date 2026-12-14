<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const currentRoleKey = inject('currentRoleKey', '')
const registros = ref([])
const cargando = ref(true)
const guardandoId = ref(null)
const error = ref('')
const mensaje = ref('')
const busqueda = ref('')
const filtroEstado = ref('')
const isCoordination = computed(() => ['preceptor', 'coordinator', 'director', 'admin'].includes(currentRoleKey.value))

const registrosFiltrados = computed(() => {
  const termino = busqueda.value.trim().toLocaleLowerCase('es-AR')
  return registros.value.filter((registro) => {
    const estudiante = registro.tutoria?.estudiante
    const curso = registro.tutoria?.curso_info
    const materia = registro.tutoria?.materia_info
    const texto = [
      estudiante?.nombre,
      estudiante?.apellido,
      curso?.nombre,
      curso?.anio,
      materia?.nombre,
    ].some((valor) => String(valor ?? '').toLocaleLowerCase('es-AR').includes(termino))
    return (!termino || texto) && (!filtroEstado.value || registro.estado === filtroEstado.value)
  }).sort((a, b) => {
    const fechaA = a.tutoria?.fecha || ''
    const fechaB = b.tutoria?.fecha || ''
    return fechaB.localeCompare(fechaA)
  })
})

const faltasPorEstudiante = computed(() => {
  const porEstudiante = new Map()
  for (const registro of registros.value) {
    if (registro.estado !== 'absent') continue
    const estudiante = registro.tutoria?.estudiante
    if (!estudiante) continue
    const actual = porEstudiante.get(estudiante.id) || {
      id: estudiante.id,
      nombre: `${estudiante.apellido}, ${estudiante.nombre}`,
      faltas: 0,
    }
    actual.faltas += 1
    porEstudiante.set(estudiante.id, actual)
  }
  return [...porEstudiante.values()].sort((a, b) => b.faltas - a.faltas || a.nombre.localeCompare(b.nombre, 'es'))
})

const totalFaltas = computed(() => registros.value.filter((registro) => registro.estado === 'absent').length)

function estadoLabel(estado) {
  return {
    pending: 'Pendiente',
    present: 'Presente',
    absent: 'Ausente',
    excused: 'Justificada',
  }[estado] || estado
}

function fechaLegible(fecha) {
  if (!fecha) return '—'
  return new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function mensajeError(cause, alternativo) {
  if (['42P01', '42703', 'PGRST204', 'PGRST205'].includes(cause?.code)) {
    return 'Falta actualizar la base de datos. Ejecutá el contenido de supabase/schema.sql en el editor SQL de Supabase.'
  }
  if (cause?.code === '42501' || cause?.code === 'PGRST301') {
    return 'Supabase rechazó el acceso. Solo Coordinación y Administración pueden registrar asistencias.'
  }
  return cause?.message || alternativo
}

async function cargarAsistencias() {
  cargando.value = true
  error.value = ''
  try {
    const { data, error: consultaError } = await supabase
      .from('asistencias')
      .select('tutoria_id, estado, updated_at, tutoria:tutorias!inner(id, fecha, hora_inicio, hora_fin, materia_info:materias(nombre), curso_info:cursos(nombre, anio), estudiante:estudiantes(id, nombre, apellido), docente:profiles!tutorias_docente_id_fkey(first_name, last_name))')
      .order('updated_at', { ascending: false })
    if (consultaError) throw consultaError
    registros.value = (data ?? []).map((registro) => ({
      ...registro,
      tutoria: Array.isArray(registro.tutoria) ? registro.tutoria[0] : registro.tutoria,
    }))
  } catch (cause) {
    error.value = mensajeError(cause, 'No se pudieron cargar las asistencias.')
  } finally {
    cargando.value = false
  }
}

async function actualizarEstado(registro, estado) {
  if (!isCoordination.value) {
    error.value = 'Solo Coordinación puede registrar o modificar asistencias.'
    return
  }
  error.value = ''
  mensaje.value = ''
  guardandoId.value = registro.tutoria_id
  try {
    const { data, error: actualizacionError } = await supabase
      .from('asistencias')
      .update({ estado })
      .eq('tutoria_id', registro.tutoria_id)
      .select('tutoria_id')
      .maybeSingle()
    if (actualizacionError) throw actualizacionError
    if (!data) throw new Error('No se actualizó la asistencia. Verificá que tu rol tenga permisos de Coordinación.')
    registro.estado = estado
    mensaje.value = 'Asistencia actualizada.'
  } catch (cause) {
    error.value = mensajeError(cause, 'No se pudo actualizar la asistencia.')
  } finally {
    guardandoId.value = null
  }
}

onMounted(() => { void cargarAsistencias() })
</script>

<template>
  <SistemaLayout breadcrumb="Sistema > Asistencias">
    <section class="panel">
      <div class="page-heading">
        <div>
          <span class="eyebrow">Seguimiento institucional</span>
          <h1>Asistencias y faltas</h1>
          <p class="muted">Cada tutoría genera un registro pendiente. Las faltas cuentan solo cuando el estado es “Ausente”.</p>
        </div>
        <button class="btn" type="button" :disabled="cargando" @click="cargarAsistencias">Actualizar</button>
      </div>

      <div class="summary">
        <article class="summary-card"><span>Faltas registradas</span><strong>{{ totalFaltas }}</strong></article>
        <article class="summary-card"><span>Estudiantes con faltas</span><strong>{{ faltasPorEstudiante.length }}</strong></article>
      </div>

      <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>

      <section class="absence-summary" aria-labelledby="absence-heading">
        <h2 id="absence-heading">Faltas por estudiante</h2>
        <p v-if="!cargando && !faltasPorEstudiante.length" class="muted">Todavía no hay faltas registradas.</p>
        <ul v-else class="absence-list">
          <li v-for="estudiante in faltasPorEstudiante" :key="estudiante.id">
            <span>{{ estudiante.nombre }}</span><strong>{{ estudiante.faltas }}</strong>
          </li>
        </ul>
      </section>

      <div class="filters">
        <label>Buscar estudiante, curso o materia
          <input v-model="busqueda" type="search" placeholder="Escribí para filtrar" />
        </label>
        <label>Estado
          <select v-model="filtroEstado">
            <option value="">Todos</option>
            <option value="pending">Pendiente</option>
            <option value="present">Presente</option>
            <option value="absent">Ausente</option>
            <option value="excused">Justificada</option>
          </select>
        </label>
      </div>

      <p v-if="cargando" class="muted" role="status">Cargando asistencias…</p>
      <p v-else-if="!registros.length" class="empty-state">Todavía no hay tutorías con asistencia para consultar.</p>
      <p v-else-if="!registrosFiltrados.length" class="empty-state">No hay asistencias que coincidan con los filtros.</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead><tr><th>Fecha</th><th>Estudiante</th><th>Curso</th><th>Materia</th><th>Docente</th><th>Asistencia</th></tr></thead>
          <tbody>
            <tr v-for="registro in registrosFiltrados" :key="registro.tutoria_id">
              <td>{{ fechaLegible(registro.tutoria?.fecha) }}</td>
              <td>{{ registro.tutoria?.estudiante ? `${registro.tutoria.estudiante.apellido}, ${registro.tutoria.estudiante.nombre}` : '—' }}</td>
              <td>{{ registro.tutoria?.curso_info?.anio }} · {{ registro.tutoria?.curso_info?.nombre }}</td>
              <td>{{ registro.tutoria?.materia_info?.nombre || '—' }}</td>
              <td>{{ [registro.tutoria?.docente?.first_name, registro.tutoria?.docente?.last_name].filter(Boolean).join(' ') || '—' }}</td>
              <td>
                <select
                  v-if="isCoordination"
                  :value="registro.estado"
                  :disabled="guardandoId === registro.tutoria_id"
                  :aria-label="`Asistencia de ${registro.tutoria?.estudiante?.nombre || 'estudiante'}`"
                  @change="actualizarEstado(registro, $event.target.value)"
                >
                  <option value="pending">Pendiente</option>
                  <option value="present">Presente</option>
                  <option value="absent">Ausente</option>
                  <option value="excused">Justificada</option>
                </select>
                <span v-else class="status">{{ estadoLabel(registro.estado) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.page-heading h1{margin:7px 0}.summary{display:flex;gap:14px;flex-wrap:wrap;margin:22px 0}.summary-card{display:grid;gap:8px;min-width:190px;padding:16px 20px;border:1px solid #e1e8f3;border-radius:14px;background:#fbfcff;color:#637386}.summary-card strong{font-size:1.6rem;color:#25364a}.absence-summary{max-width:620px;margin:20px 0;padding:16px;border:1px solid #e1e8f3;border-radius:14px}.absence-summary h2{margin:0 0 12px;font-size:1.05rem}.absence-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}.absence-list li{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #edf0f4}.filters{display:grid;grid-template-columns:2fr 1fr;gap:16px;max-width:760px;margin:22px 0 12px}.table-wrap{overflow-x:auto}.empty-state{padding:18px;border-radius:12px;background:#f5f7fa;color:#65717a}.btn:disabled{opacity:.6;cursor:wait}@media(max-width:620px){.page-heading{flex-direction:column}.filters{grid-template-columns:1fr}}
</style>
