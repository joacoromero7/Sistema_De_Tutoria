<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const currentUser = inject('currentUser', null)
const currentRoleKey = inject('currentRoleKey', '')
const tutorias = ref([])
const asignaciones = ref([])
const estudiantes = ref([])
const cargando = ref(true)
const cargandoAsignaciones = ref(false)
const guardando = ref(false)
const error = ref('')
const mensaje = ref('')
const busqueda = ref('')
const nuevaTutoria = ref({
  materiaId: '',
  cursoId: '',
  estudianteId: '',
  fecha: '',
  horaInicio: '',
  horaFin: '',
})

const materias = computed(() => {
  const unicas = new Map()
  for (const asignacion of asignaciones.value) {
    if (asignacion.materia) unicas.set(asignacion.materia.id, asignacion.materia)
  }
  return [...unicas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
})

const cursosDisponibles = computed(() => {
  const unicos = new Map()
  for (const asignacion of asignaciones.value) {
    if (asignacion.materia_id === nuevaTutoria.value.materiaId && asignacion.curso) {
      unicos.set(asignacion.curso.id, asignacion.curso)
    }
  }
  return [...unicos.values()].sort((a, b) => `${a.anio} ${a.nombre}`.localeCompare(`${b.anio} ${b.nombre}`, 'es'))
})

const cursoSeleccionado = computed(() => cursosDisponibles.value.find((curso) => curso.id === nuevaTutoria.value.cursoId))
const tutoriasFiltradas = computed(() => {
  const termino = busqueda.value.trim().toLocaleLowerCase('es-AR')
  if (!termino) return tutorias.value
  return tutorias.value.filter((tutoria) => [
    tutoria.materia_info?.nombre,
    tutoria.curso_info?.nombre,
    tutoria.curso_info?.anio,
    tutoria.estudiante ? `${tutoria.estudiante.nombre} ${tutoria.estudiante.apellido}` : '',
    tutoria.docente ? `${tutoria.docente.first_name} ${tutoria.docente.last_name}` : '',
  ].some((valor) => String(valor ?? '').toLocaleLowerCase('es-AR').includes(termino)))
})

function fechaLocalHoy() {
  const hoy = new Date()
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`
}

function fechaLegible(fecha) {
  if (!fecha) return '—'
  return new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function docenteNombre(docente) {
  return [docente?.first_name, docente?.last_name].filter(Boolean).join(' ') || 'Docente'
}

function mensajeError(cause, alternativo) {
  if (['42P01', '42703', 'PGRST204', 'PGRST205'].includes(cause?.code)) {
    return 'Falta actualizar la base de datos. Ejecutá el contenido de supabase/schema.sql en el editor SQL de Supabase.'
  }
  if (cause?.code === '42501' || cause?.code === 'PGRST301') {
    return 'Supabase rechazó el acceso. Revisá el rol asignado y las políticas RLS de supabase/schema.sql.'
  }
  return cause?.message || alternativo
}

async function cargarTutorias() {
  cargando.value = true
  error.value = ''
  try {
    const { data, error: consultaError } = await supabase
      .from('tutorias')
      .select('id, fecha, hora_inicio, hora_fin, materia_info:materias(nombre), curso_info:cursos(nombre, anio), estudiante:estudiantes(nombre, apellido), docente:profiles!tutorias_docente_id_fkey(first_name, last_name)')
      .not('materia_id', 'is', null)
      .order('fecha', { ascending: true })
    if (consultaError) throw consultaError
    tutorias.value = data ?? []
  } catch (cause) {
    error.value = mensajeError(cause, 'No se pudieron cargar las tutorías.')
  } finally {
    cargando.value = false
  }
}

async function cargarAsignaciones() {
  if (currentRoleKey.value !== 'teacher') return
  cargandoAsignaciones.value = true
  error.value = ''
  try {
    const { data, error: consultaError } = await supabase
      .from('asignaciones_docentes')
      .select('materia_id, curso_id, materia:materias!inner(id, nombre, activo), curso:cursos!inner(id, nombre, anio, activo)')
      .eq('docente_id', currentUser.value.id)
      .eq('materia.activo', true)
      .eq('curso.activo', true)
    if (consultaError) throw consultaError
    asignaciones.value = data ?? []
  } catch (cause) {
    error.value = mensajeError(cause, 'No se pudieron cargar tus materias y cursos asignados.')
  } finally {
    cargandoAsignaciones.value = false
  }
}

function cambiarMateria() {
  nuevaTutoria.value.cursoId = ''
  nuevaTutoria.value.estudianteId = ''
  estudiantes.value = []
}

async function cargarEstudiantes() {
  nuevaTutoria.value.estudianteId = ''
  estudiantes.value = []
  if (!nuevaTutoria.value.cursoId) return

  error.value = ''
  const { data, error: consultaError } = await supabase
    .from('estudiantes')
    .select('id, nombre, apellido')
    .eq('curso_id', nuevaTutoria.value.cursoId)
    .eq('activo', true)
    .order('apellido')
  if (consultaError) {
    error.value = mensajeError(consultaError, 'No se pudieron cargar los estudiantes del curso.')
    return
  }
  estudiantes.value = data ?? []
}

async function guardarTutoria() {
  mensaje.value = ''
  error.value = ''
  if (currentRoleKey.value !== 'teacher') {
    error.value = 'Solo los docentes pueden crear tutorías.'
    return
  }

  const asignacion = asignaciones.value.find((item) =>
    item.materia_id === nuevaTutoria.value.materiaId && item.curso_id === nuevaTutoria.value.cursoId)
  const materia = asignacion?.materia
  const curso = asignacion?.curso
  const estudiante = estudiantes.value.find((item) => item.id === nuevaTutoria.value.estudianteId)
  if (!materia || !curso || !estudiante) {
    error.value = 'Elegí una materia, un curso asignado y un estudiante del padrón.'
    return
  }
  if (!nuevaTutoria.value.fecha || nuevaTutoria.value.fecha < fechaLocalHoy()) {
    error.value = 'Elegí una fecha de hoy o posterior.'
    return
  }
  if (!nuevaTutoria.value.horaInicio || !nuevaTutoria.value.horaFin || nuevaTutoria.value.horaFin <= nuevaTutoria.value.horaInicio) {
    error.value = 'La hora de finalización debe ser posterior a la de inicio.'
    return
  }

  guardando.value = true
  try {
    const dia = new Date(`${nuevaTutoria.value.fecha}T12:00:00`)
      .toLocaleDateString('es-AR', { weekday: 'long' })
    const { error: insercionError } = await supabase.from('tutorias').insert({
      materia: materia.nombre,
      curso: curso.nombre,
      dia,
      horario: `${nuevaTutoria.value.horaInicio} a ${nuevaTutoria.value.horaFin}`,
      materia_id: materia.id,
      curso_id: curso.id,
      estudiante_id: estudiante.id,
      docente_id: currentUser.value.id,
      fecha: nuevaTutoria.value.fecha,
      hora_inicio: nuevaTutoria.value.horaInicio,
      hora_fin: nuevaTutoria.value.horaFin,
    })
    if (insercionError) throw insercionError
    mensaje.value = 'Tutoría creada. Su asistencia quedó pendiente para Coordinación.'
    nuevaTutoria.value = { materiaId: '', cursoId: '', estudianteId: '', fecha: '', horaInicio: '', horaFin: '' }
    estudiantes.value = []
    await cargarTutorias()
  } catch (cause) {
    error.value = mensajeError(cause, 'No se pudo crear la tutoría.')
  } finally {
    guardando.value = false
  }
}

onMounted(() => {
  void cargarTutorias()
  void cargarAsignaciones()
})
</script>

<template>
  <SistemaLayout breadcrumb="Sistema > Tutorías">
    <section class="panel">
      <div class="page-heading">
        <div>
          <span class="eyebrow">Agenda institucional</span>
          <h1>Tutorías</h1>
          <p class="muted">Las opciones disponibles dependen del rol y de las asignaciones cargadas en Supabase.</p>
        </div>
        <button class="btn" type="button" :disabled="cargando" @click="cargarTutorias">Actualizar</button>
      </div>

      <form v-if="currentRoleKey === 'teacher'" class="form add-form" @submit.prevent="guardarTutoria">
        <h2>Agregar tutoría</h2>
        <p v-if="cargandoAsignaciones" class="muted" role="status">Cargando tus asignaciones…</p>
        <p v-else-if="!asignaciones.length" class="notice warning">
          Todavía no tenés materias y cursos asignados. Pedile a Administración que cargue tus asignaciones.
        </p>
        <template v-else>
          <div class="form-row">
            <label>Materia
              <select v-model="nuevaTutoria.materiaId" required @change="cambiarMateria">
                <option disabled value="">Seleccioná una materia</option>
                <option v-for="materia in materias" :key="materia.id" :value="materia.id">{{ materia.nombre }}</option>
              </select>
            </label>
            <label>Curso
              <select v-model="nuevaTutoria.cursoId" required :disabled="!nuevaTutoria.materiaId" @change="cargarEstudiantes">
                <option disabled value="">Seleccioná un curso</option>
                <option v-for="curso in cursosDisponibles" :key="curso.id" :value="curso.id">{{ curso.nombre }}</option>
              </select>
            </label>
          </div>
          <p v-if="cursoSeleccionado" class="course-year">Año del curso: <strong>{{ cursoSeleccionado.anio }}</strong></p>
          <div class="form-row">
            <label>Estudiante
              <select v-model="nuevaTutoria.estudianteId" required :disabled="!nuevaTutoria.cursoId">
                <option disabled value="">Seleccioná un estudiante</option>
                <option v-for="estudiante in estudiantes" :key="estudiante.id" :value="estudiante.id">
                  {{ estudiante.apellido }}, {{ estudiante.nombre }}
                </option>
              </select>
            </label>
            <label>Fecha
              <input v-model="nuevaTutoria.fecha" type="date" :min="fechaLocalHoy()" required />
            </label>
          </div>
          <p v-if="nuevaTutoria.cursoId && !estudiantes.length" class="muted">No hay estudiantes activos cargados para este curso.</p>
          <div class="form-row">
            <label>Hora de inicio<input v-model="nuevaTutoria.horaInicio" type="time" required /></label>
            <label>Hora de finalización<input v-model="nuevaTutoria.horaFin" type="time" required /></label>
          </div>
          <div class="actions"><button class="btn primary" :disabled="guardando || !estudiantes.length">{{ guardando ? 'Guardando…' : 'Crear tutoría' }}</button></div>
        </template>
      </form>

      <p v-else-if="currentRoleKey !== 'teacher'" class="notice">
        Vista de consulta. Solo los docentes crean tutorías; las asistencias se gestionan desde su apartado.
      </p>
      <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>

      <label class="search-label">Buscar por materia, curso, estudiante o docente
        <input v-model="busqueda" type="search" placeholder="Escribí para filtrar" />
      </label>
      <p v-if="cargando" class="muted" role="status">Cargando tutorías…</p>
      <p v-else-if="!tutorias.length" class="empty-state">Todavía no hay tutorías registradas.</p>
      <p v-else-if="!tutoriasFiltradas.length" class="empty-state">No hay tutorías que coincidan con la búsqueda.</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead><tr><th>Fecha y horario</th><th>Materia</th><th>Curso y año</th><th>Estudiante</th><th>Docente</th></tr></thead>
          <tbody>
            <tr v-for="tutoria in tutoriasFiltradas" :key="tutoria.id">
              <td>{{ fechaLegible(tutoria.fecha) }}<br /><span class="muted">{{ tutoria.hora_inicio?.slice(0, 5) }}–{{ tutoria.hora_fin?.slice(0, 5) }}</span></td>
              <td>{{ tutoria.materia_info?.nombre || '—' }}</td>
              <td>{{ tutoria.curso_info?.nombre || '—' }}<br /><span class="muted">{{ tutoria.curso_info?.anio || '' }}</span></td>
              <td>{{ tutoria.estudiante ? `${tutoria.estudiante.apellido}, ${tutoria.estudiante.nombre}` : '—' }}</td>
              <td>{{ docenteNombre(tutoria.docente) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.page-heading h1{margin:7px 0}.add-form{max-width:820px;margin:28px 0;padding:20px;border:1px solid #e1e8f3;border-radius:14px;background:#fbfcff}.add-form h2{margin:0}.course-year{margin:-4px 0 0;color:#526579}.search-label{max-width:520px;margin:24px 0 12px}.table-wrap{overflow-x:auto}.empty-state{padding:18px;border-radius:12px;background:#f5f7fa;color:#65717a}.btn:disabled{opacity:.6;cursor:wait}@media(max-width:620px){.page-heading{flex-direction:column}}
</style>
