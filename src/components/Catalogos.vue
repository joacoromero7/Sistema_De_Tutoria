<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const materias = ref([])
const cursos = ref([])
const estudiantes = ref([])
const asignaciones = ref([])
const perfiles = ref([])
const horariosDisponibles = ref([])
const avisosEmail = ref([])
const cargando = ref(true)
const guardando = ref('')
const error = ref('')
const mensaje = ref('')
const errorAsignacion = ref('')
const mensajeAsignacion = ref('')
const cambiosRol = ref({})
const nuevoHorarioDisponible = ref({ horaInicio: '07:30', horaFin: '08:00' })

const docentes = computed(() => perfiles.value.filter((perfil) => perfil.role === 'teacher'))
const cursosFijos = computed(() => cursos.value.filter((curso) => curso.es_nivel_fijo && curso.activo))
const materiasAsignables = computed(() => materias.value.filter((materia) =>
  materia.activo && (!materia.curso_id || materia.curso_id === nuevaAsignacion.value.curso_id),
))
const rolesEditables = [
  { value: 'teacher', label: 'Profesor/a' },
  { value: 'preceptor', label: 'Preceptor/a' },
  { value: 'coordinator', label: 'Coordinador/a' },
  { value: 'director', label: 'Director/a' },
  { value: 'admin', label: 'Administración' },
]

const nuevaMateria = ref('')
const nuevaMateriaCurso = ref('')
const nuevoEstudiante = ref({ nombre: '', apellido: '', email: '', curso_id: '' })
const nuevaAsignacion = ref({ docente_id: '', materia_id: '', curso_id: '' })

function horarioLegible(horario) {
  return `${horario.hora_inicio.slice(0, 5)}–${horario.hora_fin.slice(0, 5)}`
}

function nombrePerfil(perfil) {
  return [perfil.first_name, perfil.last_name].filter(Boolean).join(' ') || 'Sin nombre'
}

function etiquetaRol(rol) {
  return {
    teacher: 'Profesor/a',
    preceptor: 'Preceptor/a',
    coordinator: 'Coordinador/a',
    director: 'Director/a',
    admin: 'Administración',
  }[rol] || rol
}

function etiquetaCurso(curso) {
  if (curso.es_nivel_fijo) return curso.nombre
  return `${curso.anio} · ${curso.nombre}`
}

function cursoMateria(materia) {
  const curso = cursos.value.find((item) => item.id === materia.curso_id)
  return curso ? etiquetaCurso(curso) : 'Sin curso asignado'
}

function mensajeError(cause) {
  if (['42P01', '42703', 'PGRST204', 'PGRST205'].includes(cause?.code)) {
    return 'Falta actualizar la base de datos. Ejecutá supabase/schema.sql en el editor SQL de Supabase.'
  }
  if (cause?.code === '42501' || cause?.code === 'PGRST301') {
    return 'No tenés permisos para administrar catálogos. El rol debe ser asignado por una persona administradora.'
  }
  if (cause?.code === '23505') return 'Ese docente ya tiene asignada esta materia para el curso elegido.'
  if (cause?.code === '23503') return 'La base aún impide eliminar materias vinculadas. Ejecutá el esquema actualizado de Supabase para conservar las tutorías y quitar las asignaciones.'
  if (cause?.code === 'P0002') return 'No se encontró el profesor o su cuenta de acceso.'
  return cause?.message || 'No se pudo completar la operación.'
}

async function cargarCatalogos() {
  cargando.value = true
  error.value = ''
  try {
    const resultados = await Promise.all([
      supabase.from('materias').select('id, nombre, curso_id, activo').order('nombre'),
      supabase.from('cursos').select('id, nombre, anio, activo, es_nivel_fijo').order('anio').order('nombre'),
      supabase.from('estudiantes').select('id, nombre, apellido, email, curso_id, activo').order('apellido').order('nombre'),
      supabase.from('asignaciones_docentes')
        .select('id, docente_id, materia_id, curso_id, docente:profiles!asignaciones_docentes_docente_id_fkey(id, first_name, last_name), materia:materias!asignaciones_docentes_materia_id_fkey(nombre), curso:cursos!asignaciones_docentes_curso_id_fkey(nombre, anio, es_nivel_fijo)')
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, first_name, last_name, role').order('last_name').order('first_name'),
      supabase.from('horarios_disponibles')
        .select('id, hora_inicio, hora_fin, activo')
        .is('fecha', null)
        .order('hora_inicio'),
      supabase.from('avisos_email_pendientes')
        .select('id, email, asunto, estado, tutoria_id, created_at, updated_at, intentos, error, sent_at')
        .order('created_at', { ascending: false }),
    ])
    const fallo = resultados.find((resultado) => resultado.error)
    if (fallo?.error) throw fallo.error
    ;[materias.value, cursos.value, estudiantes.value, asignaciones.value, perfiles.value, horariosDisponibles.value, avisosEmail.value] =
      resultados.map((resultado) => resultado.data ?? [])
  } catch (cause) {
    error.value = mensajeError(cause)
  } finally {
    cargando.value = false
  }
}

async function ejecutar(identificador, operacion, confirmacion, mensajeDuplicado = '') {
  if (guardando.value) return
  guardando.value = identificador
  error.value = ''
  mensaje.value = ''
  try {
    const { error: operacionError } = await operacion()
    if (operacionError) throw operacionError
    mensaje.value = confirmacion
    await cargarCatalogos()
  } catch (cause) {
    error.value = cause?.code === '23505' && mensajeDuplicado ? mensajeDuplicado : mensajeError(cause)
  } finally {
    guardando.value = ''
  }
}

function estadoAviso(estado) {
  return {
    pending: 'Pendiente',
    sending: 'Enviando',
    sent: 'Enviado',
    failed: 'Fallido',
  }[estado] || estado
}

function puedeReintentarAviso(aviso) {
  return aviso.estado === 'pending' || aviso.estado === 'failed' || aviso.estado === 'sending'
}

async function reintentarAvisos(tutoriaId) {
  if (guardando.value) return
  guardando.value = `correo-${tutoriaId}`
  error.value = ''
  mensaje.value = ''
  try {
    const { data: resultado, error: envioError } = await supabase.functions.invoke('send-tutoria-emails', {
      body: { tutoria_id: tutoriaId },
    })
    if (envioError) throw envioError

    await cargarCatalogos()
    const enviados = Number(resultado?.sent || 0)
    const fallidos = Number(resultado?.failed || 0)
    const enProceso = Number(resultado?.in_progress || 0)
    mensaje.value = `Tutoría #${tutoriaId}: se enviaron ${enviados} aviso(s).`
    if (fallidos) error.value = `${fallidos} aviso(s) fallaron. Revisá el error de cada uno e intentá nuevamente.`
    else if (!enviados && enProceso) mensaje.value = `Los avisos de la tutoría #${tutoriaId} todavía están enviándose.`
    else if (!enviados) error.value = 'No había avisos listos para enviar en esta tutoría.'
  } catch (cause) {
    error.value = `No se pudo reintentar el envío: ${mensajeError(cause)}`
  } finally {
    guardando.value = ''
  }
}

async function crearHorarioDisponible() {
  const { horaInicio, horaFin } = nuevoHorarioDisponible.value
  if (!horaInicio || !horaFin || horaInicio >= horaFin) {
    error.value = 'La hora de finalización debe ser posterior a la de inicio.'
    return
  }
  if (horariosDisponibles.value.some((horario) =>
    horario.hora_inicio.slice(0, 5) === horaInicio && horario.hora_fin.slice(0, 5) === horaFin,
  )) {
    error.value = 'Ese horario ya está configurado.'
    return
  }
  await ejecutar(
    'horario',
    () => supabase.from('horarios_disponibles').insert({
      fecha: null,
      hora_inicio: horaInicio,
      hora_fin: horaFin,
      activo: true,
    }),
    'Horario disponible agregado.',
    'Ese horario ya está configurado.',
  )
  if (!error.value) nuevoHorarioDisponible.value = { horaInicio: '07:30', horaFin: '08:00' }
}

function cambiarEstadoHorario(horario) {
  const activo = !horario.activo
  void ejecutar(
    `horario-${horario.id}`,
    () => supabase.from('horarios_disponibles').update({ activo }).eq('id', horario.id),
    activo ? 'Fecha habilitada.' : 'Fecha deshabilitada.',
  )
}

async function eliminarHorario(horario) {
  if (!window.confirm(`¿Eliminar el horario ${horarioLegible(horario)}?`)) return
  await ejecutar(
    `horario-${horario.id}`,
    () => supabase.from('horarios_disponibles').delete().eq('id', horario.id),
    'Disponibilidad eliminada.',
  )
}

function crearMateria() {
  const nombre = nuevaMateria.value.trim()
  if (!nombre || !nuevaMateriaCurso.value) {
    error.value = 'Ingresá el nombre de la materia y seleccioná un curso.'
    return
  }
  void ejecutar('materia', () => supabase.from('materias').insert({ nombre, curso_id: nuevaMateriaCurso.value }), 'Materia agregada.')
    .then(() => {
      if (!error.value) {
        nuevaMateria.value = ''
        nuevaMateriaCurso.value = ''
      }
    })
}

function guardarMateria(materia) {
  const nombre = materia.nombre.trim()
  if (!nombre) {
    error.value = 'El nombre de la materia no puede quedar vacío.'
    return
  }
  void ejecutar(`materia-${materia.id}`, () => supabase.from('materias').update({ nombre }).eq('id', materia.id), 'Materia actualizada.')
}

function cambiarEstadoMateria(materia) {
  void ejecutar(`materia-${materia.id}`, () => supabase.from('materias').update({ activo: !materia.activo }).eq('id', materia.id), 'Estado de materia actualizado.')
}

async function eliminarMateria(materia) {
  if (!window.confirm(`¿Eliminar la materia "${materia.nombre}"? Se quitarán sus asignaciones docentes, pero las tutorías ya registradas conservarán el nombre de la materia.`)) return
  await ejecutar(`materia-${materia.id}`, () => supabase.from('materias').delete().eq('id', materia.id), 'Materia eliminada.')
}

function crearEstudiante() {
  const estudiante = {
    nombre: nuevoEstudiante.value.nombre.trim(),
    apellido: nuevoEstudiante.value.apellido.trim(),
    email: nuevoEstudiante.value.email.trim(),
    curso_id: nuevoEstudiante.value.curso_id,
  }
  if (!estudiante.nombre || !estudiante.apellido || !correoValido(estudiante.email) || !estudiante.curso_id) {
    error.value = 'Ingresá un correo electrónico válido y completá nombre, apellido y curso.'
    return
  }
  void ejecutar('estudiante', () => supabase.from('estudiantes').insert(estudiante), 'Estudiante agregado al padrón.')
    .then(() => { if (!error.value) nuevoEstudiante.value = { nombre: '', apellido: '', email: '', curso_id: '' } })
}

function guardarEstudiante(estudiante) {
  const cambios = {
    nombre: estudiante.nombre.trim(),
    apellido: estudiante.apellido.trim(),
    email: estudiante.email.trim(),
    curso_id: estudiante.curso_id,
  }
  if (!cambios.nombre || !cambios.apellido || !correoValido(cambios.email) || !cambios.curso_id) {
    error.value = 'Completá nombre, apellido, curso y un correo electrónico válido.'
    return
  }
  void ejecutar(`estudiante-${estudiante.id}`, () => supabase.from('estudiantes').update(cambios).eq('id', estudiante.id), 'Estudiante actualizado.')
}

function correoValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function cambiarEstadoEstudiante(estudiante) {
  void ejecutar(`estudiante-${estudiante.id}`, () => supabase.from('estudiantes').update({ activo: !estudiante.activo }).eq('id', estudiante.id), 'Estado del estudiante actualizado.')
}

async function crearAsignacion() {
  if (guardando.value) return
  errorAsignacion.value = ''
  mensajeAsignacion.value = ''
  const { docente_id, materia_id, curso_id } = nuevaAsignacion.value
  if (!docente_id || !materia_id || !curso_id) {
    errorAsignacion.value = 'Seleccioná docente, curso y materia.'
    return
  }
  const materia = materias.value.find((item) => item.id === materia_id)
  if (!materia || (materia.curso_id && materia.curso_id !== curso_id)) {
    errorAsignacion.value = 'La materia seleccionada no corresponde al curso elegido.'
    return
  }
  await ejecutar(
    'asignacion',
    () => supabase.from('asignaciones_docentes')
      .insert({ docente_id, materia_id, curso_id })
      .select('id')
      .single(),
    'Asignación docente agregada.',
  )
  if (error.value) {
    errorAsignacion.value = error.value
    return
  }
  mensajeAsignacion.value = 'Asignación docente agregada.'
  nuevaAsignacion.value = { docente_id: '', materia_id: '', curso_id: '' }
}

async function eliminarAsignacion(asignacion) {
  if (!window.confirm('¿Quitar esta asignación docente?')) return
  await ejecutar(`asignacion-${asignacion.id}`, async () => {
    const { data, error: deleteError } = await supabase
      .from('asignaciones_docentes')
      .delete()
      .eq('id', asignacion.id)
      .select('id')
      .maybeSingle()
    if (!deleteError && !data) return { error: new Error('No se encontró la asignación o no se pudo quitar.') }
    return { error: deleteError }
  }, 'Asignación docente quitada.')
}

function cambiarRol(profileId, role) {
  cambiosRol.value = { ...cambiosRol.value, [profileId]: role }
}

async function guardarRol(perfil) {
  const role = cambiosRol.value[perfil.id]
  if (!role || role === perfil.role) return
  await ejecutar(`rol-${perfil.id}`, () => supabase.from('profiles').update({ role }).eq('id', perfil.id), 'Rol actualizado.')
  if (!error.value) {
    const next = { ...cambiosRol.value }
    delete next[perfil.id]
    cambiosRol.value = next
  }
}

async function eliminarProfesor(perfil) {
  const nombre = nombrePerfil(perfil)
  const confirmacion = `¿Eliminar la cuenta de ${nombre}? Se borrarán sus asignaciones, tutorías, asistencias y evaluaciones relacionadas. Esta acción no se puede deshacer.`
  if (!window.confirm(confirmacion)) return

  await ejecutar(
    `profesor-${perfil.id}`,
    () => supabase.rpc('delete_teacher_account', { p_teacher_id: perfil.id }),
    `Se eliminó la cuenta de ${nombre} y sus datos relacionados.`,
  )
}

onMounted(() => { void cargarCatalogos() })
</script>

<template>
  <SistemaLayout breadcrumb="Administración > Catálogos">
    <section class="panel">
      <span class="eyebrow">Acceso administrativo</span>
      <h1>Catálogos y roles</h1>
      <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="cargando" class="muted" role="status">Cargando catálogos…</p>

      <section class="catalog-section">
        <h2>Materias</h2>
        <form class="inline-form subject-form" @submit.prevent="crearMateria">
          <label>Nueva materia<input v-model="nuevaMateria" maxlength="120" required /></label>
          <label>Curso
            <select v-model="nuevaMateriaCurso" required>
              <option disabled value="">Seleccioná un curso</option>
              <option v-for="curso in cursosFijos" :key="curso.id" :value="curso.id">{{ etiquetaCurso(curso) }}</option>
            </select>
          </label>
          <button class="btn primary" :disabled="Boolean(guardando) || !cursosFijos.length">Agregar</button>
        </form>
        <p v-if="!cargando && !cursosFijos.length" class="empty-state">No hay niveles fijos cargados para asociar materias.</p>
        <p v-if="!cargando && !materias.length" class="empty-state">No hay materias cargadas.</p>
        <div v-for="materia in materias" :key="materia.id" class="edit-row subject-row">
          <input v-model="materia.nombre" :aria-label="`Nombre de ${materia.nombre}`" />
          <span>{{ cursoMateria(materia) }}</span>
          <span class="status" :class="{ inactive: !materia.activo }">{{ materia.activo ? 'Activa' : 'Inactiva' }}</span>
          <button class="btn" :disabled="Boolean(guardando)" @click="guardarMateria(materia)">Guardar</button>
          <button class="btn soft" :disabled="Boolean(guardando)" @click="cambiarEstadoMateria(materia)">{{ materia.activo ? 'Desactivar' : 'Activar' }}</button>
          <button class="btn danger" :disabled="Boolean(guardando)" @click="eliminarMateria(materia)">Eliminar</button>
        </div>
      </section>

      <section class="catalog-section">
        <h2>Horarios disponibles</h2>
        <p class="muted">Estos horarios estarán disponibles para que los profesores creen tutorías en cualquier día hábil futuro.</p>
        <form class="inline-form schedule-form" @submit.prevent="crearHorarioDisponible">
          <label>Desde
            <input v-model="nuevoHorarioDisponible.horaInicio" type="time" step="60" required />
          </label>
          <label>Hasta
            <input v-model="nuevoHorarioDisponible.horaFin" type="time" step="60" required />
          </label>
          <button class="btn primary" :disabled="Boolean(guardando)">Agregar horario</button>
        </form>
        <p v-if="!cargando && !horariosDisponibles.length" class="empty-state">No hay horarios disponibles. Agregá un horario para que los profesores puedan crear tutorías.</p>
        <div v-for="horario in horariosDisponibles" :key="horario.id" class="edit-row schedule-row">
          <strong>{{ horarioLegible(horario) }}</strong>
          <span class="status" :class="{ inactive: !horario.activo }">{{ horario.activo ? 'Disponible' : 'Deshabilitada' }}</span>
          <button class="btn soft" :disabled="Boolean(guardando)" @click="cambiarEstadoHorario(horario)">
            {{ horario.activo ? 'Desactivar' : 'Activar' }}
          </button>
          <button class="btn danger" :disabled="Boolean(guardando)" @click="eliminarHorario(horario)">Eliminar</button>
        </div>
      </section>

      <section class="catalog-section">
        <h2>Padrón de estudiantes</h2>
        <form class="inline-form student-form" @submit.prevent="crearEstudiante">
          <label>Nombre<input v-model="nuevoEstudiante.nombre" maxlength="100" required /></label>
          <label>Apellido<input v-model="nuevoEstudiante.apellido" maxlength="100" required /></label>
          <label>Correo electrónico<input v-model="nuevoEstudiante.email" type="email" maxlength="254" required /></label>
          <label>Curso
            <select v-model="nuevoEstudiante.curso_id" required :disabled="!cursosFijos.length">
              <option disabled value="">{{ cursosFijos.length ? 'Seleccioná un curso' : 'No hay niveles cargados' }}</option>
              <option v-for="curso in cursosFijos" :key="curso.id" :value="curso.id">{{ etiquetaCurso(curso) }}</option>
            </select>
          </label>
          <button class="btn primary" :disabled="Boolean(guardando) || !cursosFijos.length">Agregar estudiante</button>
        </form>
        <div v-if="!cargando && !cursosFijos.length" class="notice warning course-warning" role="status">
          No están cargados los niveles fijos 1ro–6to. Ejecutá el esquema actualizado de Supabase.
          <button class="btn" type="button" @click="navigateView('cursos')">Revisar cursos</button>
        </div>
        <p v-if="!cargando && !estudiantes.length" class="empty-state">No hay estudiantes cargados. El padrón no requiere cuentas de acceso.</p>
        <div v-for="estudiante in estudiantes" :key="estudiante.id" class="edit-row student-row">
          <input v-model="estudiante.nombre" aria-label="Nombre del estudiante" />
          <input v-model="estudiante.apellido" aria-label="Apellido del estudiante" />
          <input v-model="estudiante.email" type="email" aria-label="Correo electrónico del estudiante" />
          <select v-model="estudiante.curso_id" aria-label="Curso del estudiante">
            <option disabled value="">Seleccioná un nivel</option>
            <option v-for="curso in cursosFijos" :key="curso.id" :value="curso.id">{{ etiquetaCurso(curso) }}</option>
          </select>
          <span class="status" :class="{ inactive: !estudiante.activo }">{{ estudiante.activo ? 'Activo' : 'Inactivo' }}</span>
          <button class="btn" :disabled="Boolean(guardando)" @click="guardarEstudiante(estudiante)">Guardar</button>
          <button class="btn soft" :disabled="Boolean(guardando)" @click="cambiarEstadoEstudiante(estudiante)">{{ estudiante.activo ? 'Desactivar' : 'Activar' }}</button>
        </div>
      </section>

      <section class="catalog-section">
        <h2>Avisos de correo</h2>
        <p v-if="!cargando && !avisosEmail.length" class="empty-state">No hay avisos de correo.</p>
        <div v-for="aviso in avisosEmail" :key="aviso.id" class="edit-row email-row">
          <span>{{ aviso.email }}</span>
          <span>{{ aviso.asunto }}</span>
          <span>Tutoría #{{ aviso.tutoria_id }}</span>
          <span class="status" :class="{ 'pending-status': aviso.estado === 'pending' || aviso.estado === 'sending', inactive: aviso.estado === 'failed' }">
            {{ estadoAviso(aviso.estado) }} · {{ aviso.intentos }} intento(s)
            <small v-if="aviso.error">{{ aviso.error }}</small>
          </span>
          <button
            v-if="puedeReintentarAviso(aviso)"
            class="btn"
            :disabled="Boolean(guardando)"
            @click="reintentarAvisos(aviso.tutoria_id)"
          >{{ guardando === `correo-${aviso.tutoria_id}` ? 'Enviando…' : aviso.estado === 'sending' ? 'Comprobar envío' : 'Enviar / reintentar' }}</button>
        </div>
      </section>

      <section class="catalog-section">
        <h2>Asignaciones de materias y cursos a docentes</h2>
        <form class="inline-form assignment-form" @submit.prevent="crearAsignacion">
          <label>Docente
            <select v-model="nuevaAsignacion.docente_id" required>
              <option disabled value="">Seleccioná un docente</option>
              <option v-for="docente in docentes" :key="docente.id" :value="docente.id">{{ nombrePerfil(docente) }}</option>
            </select>
          </label>
          <label>Curso
            <select v-model="nuevaAsignacion.curso_id" required @change="nuevaAsignacion.materia_id = ''">
              <option disabled value="">Seleccioná un curso</option>
              <option v-for="curso in cursosFijos" :key="curso.id" :value="curso.id">{{ etiquetaCurso(curso) }}</option>
            </select>
          </label>
          <label>Materia
            <select v-model="nuevaAsignacion.materia_id" required :disabled="!nuevaAsignacion.curso_id">
              <option disabled value="">Seleccioná una materia</option>
              <option v-for="materia in materiasAsignables" :key="materia.id" :value="materia.id">{{ materia.nombre }}</option>
            </select>
          </label>
          <button
            class="btn primary"
            type="button"
            :disabled="Boolean(guardando) || !docentes.length || !materias.length || !cursosFijos.length"
            @click="crearAsignacion"
          >{{ guardando === 'asignacion' ? 'Asignando…' : 'Asignar' }}</button>
        </form>
        <p v-if="guardando === 'asignacion'" class="muted" role="status">Guardando la asignación…</p>
        <p v-if="errorAsignacion" class="notice warning" role="alert">{{ errorAsignacion }}</p>
        <p v-if="mensajeAsignacion" class="notice" role="status">{{ mensajeAsignacion }}</p>
        <p v-if="!cargando && !docentes.length" class="empty-state">No hay docentes registrados para asignar.</p>
        <p v-if="!cargando && !asignaciones.length" class="empty-state">Todavía no hay asignaciones.</p>
        <div v-for="asignacion in asignaciones" :key="asignacion.id" class="edit-row">
          <span>{{ nombrePerfil(asignacion.docente || {}) }}</span>
          <span>{{ asignacion.materia?.nombre || 'Materia' }}</span>
          <span>{{ asignacion.curso ? etiquetaCurso(asignacion.curso) : 'Curso' }}</span>
          <button class="btn danger" :disabled="Boolean(guardando)" @click="eliminarAsignacion(asignacion)">Quitar</button>
        </div>
      </section>

      <section class="catalog-section">
        <h2>Asignación de roles</h2>
        <p v-if="!cargando && !perfiles.length" class="empty-state">No hay perfiles. Los perfiles docentes se crean al registrarse.</p>
        <div v-for="perfil in perfiles" :key="perfil.id" class="edit-row role-row" :class="{ 'teacher-role-row': perfil.role === 'teacher' }">
          <span>{{ nombrePerfil(perfil) }}</span>
          <span class="muted">{{ etiquetaRol(perfil.role) }}</span>
          <select :value="cambiosRol[perfil.id] || perfil.role" @change="cambiarRol(perfil.id, $event.target.value)">
            <option v-for="rol in rolesEditables" :key="rol.value" :value="rol.value">{{ rol.label }}</option>
          </select>
          <button class="btn" :disabled="Boolean(guardando) || !cambiosRol[perfil.id] || cambiosRol[perfil.id] === perfil.role" @click="guardarRol(perfil)">Guardar rol</button>
          <button v-if="perfil.role === 'teacher'" class="btn danger" :disabled="Boolean(guardando)" @click="eliminarProfesor(perfil)">Eliminar profesor</button>
        </div>
      </section>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.catalog-section{margin-top:30px;padding-top:22px;border-top:1px solid #e1e5e8}.catalog-section h2{margin:0 0 14px;font-size:1.15rem}.inline-form{display:grid;grid-template-columns:minmax(180px,1fr) auto;align-items:end;gap:12px;max-width:760px;margin:14px 0}.two-fields{grid-template-columns:1fr 1fr auto}.student-form{grid-template-columns:repeat(4,minmax(130px,1fr)) auto}.assignment-form{grid-template-columns:repeat(3,minmax(150px,1fr)) auto}.schedule-form{grid-template-columns:repeat(2,minmax(150px,1fr)) auto}.edit-row{display:grid;grid-template-columns:minmax(140px,1fr) auto auto auto;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #edf0f4}.student-row{grid-template-columns:repeat(3,minmax(120px,1fr)) minmax(160px,1fr) auto auto auto}.schedule-row{grid-template-columns:minmax(140px,1fr) auto auto auto}.email-row{grid-template-columns:minmax(180px,1fr) minmax(140px,1fr) auto auto}.role-row{grid-template-columns:minmax(160px,1fr) auto minmax(170px,220px) auto}.empty-state{padding:12px;border-radius:10px;background:#f5f7fa;color:#65717a}.course-warning{display:flex;align-items:center;justify-content:space-between;gap:12px}.inactive{background:#f1f2f4;color:#727b84}.pending-status{background:#fff0d4;color:#74551d}.btn:disabled{opacity:.6;cursor:wait}@media(max-width:850px){.student-form,.assignment-form,.student-row,.schedule-row,.email-row{grid-template-columns:1fr 1fr}.edit-row{grid-template-columns:1fr auto}.two-fields,.schedule-form{grid-template-columns:1fr 1fr}.inline-form{grid-template-columns:1fr}.role-row{grid-template-columns:1fr 1fr}}@media(max-width:540px){.student-form,.assignment-form,.student-row,.two-fields,.schedule-form,.schedule-row,.email-row,.role-row{grid-template-columns:1fr}.edit-row{grid-template-columns:1fr}.course-warning{align-items:flex-start;flex-direction:column}}
.subject-form{grid-template-columns:repeat(2,minmax(150px,1fr)) auto;max-width:900px}.subject-row{grid-template-columns:minmax(140px,1fr) minmax(130px,auto) auto auto auto auto}@media(max-width:850px){.subject-form,.subject-row{grid-template-columns:1fr 1fr}}@media(max-width:540px){.subject-form,.subject-row{grid-template-columns:1fr}}
.teacher-role-row{grid-template-columns:minmax(160px,1fr) auto minmax(170px,220px) auto auto}@media(max-width:850px){.teacher-role-row{grid-template-columns:1fr 1fr}}@media(max-width:540px){.teacher-role-row{grid-template-columns:1fr}}
</style>
