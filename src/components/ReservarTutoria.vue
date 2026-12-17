<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const currentUser = inject('currentUser', null)
const asignaciones = ref([])
const estudiantes = ref([])
const horariosDisponibles = ref([])
const estudiantesSeleccionados = ref([])
const cargando = ref(true)
const guardando = ref(false)
const error = ref('')
const mensaje = ref('')
const formulario = ref({ titulo: '', descripcion: '', materiaId: '', cursoId: '', fecha: '', horarioDisponibleId: '' })

const materias = computed(() => {
  const map = new Map()
  for (const assignment of asignaciones.value) map.set(assignment.materia.id, assignment.materia)
  return [...map.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
})
const cursos = computed(() => {
  const map = new Map()
  for (const assignment of asignaciones.value) {
    if (assignment.materia_id === formulario.value.materiaId) map.set(assignment.curso.id, assignment.curso)
  }
  return [...map.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
})
const puedeCrear = computed(() => Boolean(
  formulario.value.titulo.trim()
  && formulario.value.materiaId
  && formulario.value.cursoId
  && esDiaHabil(formulario.value.fecha)
  && formulario.value.horarioDisponibleId
  && estudiantesSeleccionados.value.length
  && !guardando.value,
))

function hoy() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function mostrarError(cause, fallback) {
  if (['42P01', '42703', 'PGRST204', 'PGRST205'].includes(cause?.code)) {
    return 'Falta actualizar la base de datos. Ejecutá supabase/schema.sql en el editor SQL de Supabase.'
  }
  return cause?.message || fallback
}

async function cargarDatos() {
  cargando.value = true
  error.value = ''
  try {
    const [assignmentsResult, schedulesResult] = await Promise.all([
      supabase.from('asignaciones_docentes')
        .select('materia_id, curso_id, materia:materias!inner(id, nombre, activo), curso:cursos!inner(id, nombre, anio, activo, es_nivel_fijo)')
        .eq('docente_id', currentUser.value.id)
        .eq('materia.activo', true)
        .eq('curso.activo', true)
        .eq('curso.es_nivel_fijo', true),
      supabase.from('horarios_disponibles')
        .select('id, hora_inicio, hora_fin')
        .eq('activo', true)
        .is('fecha', null)
        .order('hora_inicio'),
    ])
    if (assignmentsResult.error) throw assignmentsResult.error
    if (schedulesResult.error) throw schedulesResult.error
    asignaciones.value = assignmentsResult.data ?? []
    horariosDisponibles.value = schedulesResult.data ?? []
  } catch (cause) {
    error.value = mostrarError(cause, 'No se pudieron cargar tus opciones para crear tutorías.')
  } finally {
    cargando.value = false
  }
}

async function cargarEstudiantes() {
  estudiantes.value = []
  estudiantesSeleccionados.value = []
  if (!formulario.value.cursoId) return
  const { data, error: queryError } = await supabase.from('estudiantes')
    .select('id, nombre, apellido')
    .eq('curso_id', formulario.value.cursoId)
    .eq('activo', true)
    .not('email', 'is', null)
    .neq('email', '')
    .order('apellido')
    .order('nombre')
  if (queryError) {
    error.value = mostrarError(queryError, 'No se pudieron cargar los estudiantes.')
    return
  }
  estudiantes.value = data ?? []
}

function cambiarMateria() {
  formulario.value.cursoId = ''
  estudiantes.value = []
  estudiantesSeleccionados.value = []
}

function esDiaHabil(fecha) {
  if (!fecha) return false
  const dia = new Date(`${fecha}T12:00:00`).getDay()
  return dia >= 1 && dia <= 5
}

function validarFecha() {
  error.value = ''
  if (formulario.value.fecha && !esDiaHabil(formulario.value.fecha)) {
    formulario.value.fecha = ''
    error.value = 'Elegí una fecha de lunes a viernes.'
  }
}

function horarioLegible(horario) {
  return `${horario.hora_inicio.slice(0, 5)}–${horario.hora_fin.slice(0, 5)}`
}

async function crearTutoria() {
  error.value = ''
  mensaje.value = ''
  if (!puedeCrear.value) return

  guardando.value = true
  try {
    const { data: tutoriaId, error: createError } = await supabase.rpc('create_tutoria_with_students', {
      p_titulo: formulario.value.titulo,
      p_descripcion: formulario.value.descripcion,
      p_materia_id: formulario.value.materiaId,
      p_curso_id: formulario.value.cursoId,
      p_fecha: formulario.value.fecha,
      p_horario_disponible_id: formulario.value.horarioDisponibleId,
      p_estudiante_ids: estudiantesSeleccionados.value,
    })
    if (createError) throw createError
    formulario.value = { titulo: '', descripcion: '', materiaId: '', cursoId: '', fecha: '', horarioDisponibleId: '' }
    estudiantes.value = []
    estudiantesSeleccionados.value = []

    try {
      const { data: resultadoEnvio, error: envioError } = await supabase.functions.invoke('send-tutoria-emails', {
        body: { tutoria_id: tutoriaId },
      })
      if (envioError) throw envioError

      const enviados = Number(resultadoEnvio?.sent || 0)
      const fallidos = Number(resultadoEnvio?.failed || 0)
      mensaje.value = `Tutoría #${tutoriaId} creada. Se enviaron ${enviados} aviso(s) por correo.`
      if (fallidos) {
        error.value = `${fallidos} aviso(s) no se pudieron enviar; Administración puede revisar y reintentarlos.`
      } else if (!enviados) {
        error.value = 'La tutoría se creó, pero no se encontraron avisos para enviar. Revisá la configuración en Administración.'
      }
    } catch (sendCause) {
      mensaje.value = `Tutoría #${tutoriaId} creada.`
      const detalleEnvio = sendCause instanceof Error && sendCause.message ? ` ${sendCause.message}` : ''
      error.value = `No se pudo confirmar el envío de los correos. Revisá su estado en Administración.${detalleEnvio}`
    }
  } catch (cause) {
    error.value = mostrarError(cause, 'No se pudo crear la tutoría.')
  } finally {
    guardando.value = false
  }
}

onMounted(() => { void cargarDatos() })
</script>

<template>
  <SistemaLayout breadcrumb="Tutorías > Crear">
    <section class="panel reservation-panel">
      <span class="eyebrow">Nueva tutoría</span>
      <h1>Crear tutoría</h1>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
      <p v-if="cargando" class="muted" role="status">Cargando tus asignaciones y horarios…</p>
      <p v-else-if="!asignaciones.length" class="notice warning">No tenés cursos asignados. Pedile a Administración que cargue tus asignaciones.</p>
      <form v-else class="form reservation-form" @submit.prevent="crearTutoria">
        <p v-if="!horariosDisponibles.length" class="notice warning" role="status">
          Todavía no hay horarios configurados. Administración debe agregar al menos uno; las fechas hábiles aparecen automáticamente.
        </p>
        <label>Nombre de la tutoría
          <input v-model="formulario.titulo" maxlength="120" required placeholder="Ej.: Apoyo para el examen" />
        </label>
        <label>Descripción
          <textarea v-model="formulario.descripcion" maxlength="1500" rows="3" placeholder="Contá brevemente qué se trabajará en la tutoría."></textarea>
        </label>
        <div class="form-row">
          <label>Materia
            <select v-model="formulario.materiaId" required @change="cambiarMateria">
              <option disabled value="">Seleccioná una materia</option>
              <option v-for="materia in materias" :key="materia.id" :value="materia.id">{{ materia.nombre }}</option>
            </select>
          </label>
          <label>Curso
            <select v-model="formulario.cursoId" required :disabled="!formulario.materiaId" @change="cargarEstudiantes">
              <option disabled value="">Seleccioná un curso</option>
              <option v-for="curso in cursos" :key="curso.id" :value="curso.id">{{ curso.nombre }}</option>
            </select>
          </label>
        </div>

        <fieldset class="student-picker" :disabled="!formulario.cursoId">
          <legend>Estudiantes</legend>
          <p v-if="formulario.cursoId && !estudiantes.length" class="muted">No hay estudiantes activos con correo registrado para este curso.</p>
          <label v-for="estudiante in estudiantes" :key="estudiante.id" class="student-option">
            <input v-model="estudiantesSeleccionados" type="checkbox" :value="estudiante.id" />
            <span>{{ estudiante.apellido }}, {{ estudiante.nombre }}</span>
          </label>
          <span v-if="estudiantesSeleccionados.length" class="selection-count">
            {{ estudiantesSeleccionados.length }} estudiante(s) seleccionado(s)
          </span>
        </fieldset>

        <div class="form-row">
          <label>Fecha de la tutoría
            <input v-model="formulario.fecha" type="date" :min="hoy()" required @change="validarFecha" />
          </label>
          <label>Horario disponible
            <select v-model="formulario.horarioDisponibleId" required :disabled="!horariosDisponibles.length">
              <option disabled value="">Seleccioná un horario</option>
              <option v-for="horario in horariosDisponibles" :key="horario.id" :value="horario.id">
                {{ horarioLegible(horario) }}
              </option>
            </select>
          </label>
        </div>
        <p class="muted">Podés seleccionar cualquier día hábil futuro. Administración configura los horarios disponibles.</p>
        <div class="actions">
          <button class="btn primary" :disabled="!puedeCrear">{{ guardando ? 'Guardando…' : 'Crear tutoría' }}</button>
          <button class="btn" type="button" @click="navigateView('mis-tutorias')">Ver mis tutorías</button>
        </div>
      </form>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.reservation-panel{max-width:900px}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.reservation-panel h1{margin:7px 0}.student-picker{display:grid;gap:8px;margin:0;padding:14px;border:1px solid #c8d0d6;border-radius:10px}.student-picker legend{padding:0 6px;font-weight:700;color:#40505a}.student-option{display:flex;align-items:center;gap:10px;font-weight:500}.student-option input{width:auto}.selection-count{color:#526579;font-size:.9rem}.form:disabled{opacity:.65}
</style>
