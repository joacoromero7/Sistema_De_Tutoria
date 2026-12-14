<script setup>
import { computed, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const materias = ref([])
const cursos = ref([])
const estudiantes = ref([])
const asignaciones = ref([])
const perfiles = ref([])
const cargando = ref(true)
const guardando = ref('')
const error = ref('')
const mensaje = ref('')
const cambiosRol = ref({})

const docentes = computed(() => perfiles.value.filter((perfil) => perfil.role === 'teacher'))
const rolesEditables = [
  { value: 'teacher', label: 'Profesor/a' },
  { value: 'preceptor', label: 'Preceptor/a' },
  { value: 'coordinator', label: 'Coordinador/a' },
  { value: 'director', label: 'Director/a' },
]

const nuevaMateria = ref('')
const nuevoCurso = ref({ nombre: '', anio: '' })
const nuevoEstudiante = ref({ nombre: '', apellido: '', curso_id: '' })
const nuevaAsignacion = ref({ docente_id: '', materia_id: '', curso_id: '' })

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
  return `${curso.anio} · ${curso.nombre}`
}

function mensajeError(cause) {
  if (['42P01', '42703', 'PGRST204', 'PGRST205'].includes(cause?.code)) {
    return 'Falta actualizar la base de datos. Ejecutá supabase/schema.sql en el editor SQL de Supabase.'
  }
  if (cause?.code === '42501' || cause?.code === 'PGRST301') {
    return 'No tenés permisos para administrar catálogos. El rol debe ser asignado por una persona administradora.'
  }
  if (cause?.code === '23505') return 'Ya existe un registro con esos datos.'
  return cause?.message || 'No se pudo completar la operación.'
}

async function cargarCatalogos() {
  cargando.value = true
  error.value = ''
  try {
    const resultados = await Promise.all([
      supabase.from('materias').select('id, nombre, activo').order('nombre'),
      supabase.from('cursos').select('id, nombre, anio, activo').order('anio').order('nombre'),
      supabase.from('estudiantes').select('id, nombre, apellido, curso_id, activo').order('apellido').order('nombre'),
      supabase.from('asignaciones_docentes')
        .select('id, docente_id, materia_id, curso_id, docente:profiles!asignaciones_docentes_docente_id_fkey(id, first_name, last_name), materia:materias!asignaciones_docentes_materia_id_fkey(nombre), curso:cursos!asignaciones_docentes_curso_id_fkey(nombre, anio)')
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, first_name, last_name, role').order('last_name').order('first_name'),
    ])
    const fallo = resultados.find((resultado) => resultado.error)
    if (fallo?.error) throw fallo.error
    ;[materias.value, cursos.value, estudiantes.value, asignaciones.value, perfiles.value] = resultados.map((resultado) => resultado.data ?? [])
  } catch (cause) {
    error.value = mensajeError(cause)
  } finally {
    cargando.value = false
  }
}

async function ejecutar(identificador, operacion, confirmacion) {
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
    error.value = mensajeError(cause)
  } finally {
    guardando.value = ''
  }
}

function crearMateria() {
  const nombre = nuevaMateria.value.trim()
  if (!nombre) return
  void ejecutar('materia', () => supabase.from('materias').insert({ nombre }), 'Materia agregada.')
    .then(() => { if (!error.value) nuevaMateria.value = '' })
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

function crearCurso() {
  const curso = { nombre: nuevoCurso.value.nombre.trim(), anio: nuevoCurso.value.anio.trim() }
  if (!curso.nombre || !curso.anio) return
  void ejecutar('curso', () => supabase.from('cursos').insert(curso), 'Curso agregado.')
    .then(() => { if (!error.value) nuevoCurso.value = { nombre: '', anio: '' } })
}

function guardarCurso(curso) {
  const cambios = { nombre: curso.nombre.trim(), anio: curso.anio.trim() }
  if (!cambios.nombre || !cambios.anio) {
    error.value = 'El curso y su año no pueden quedar vacíos.'
    return
  }
  void ejecutar(`curso-${curso.id}`, () => supabase.from('cursos').update(cambios).eq('id', curso.id), 'Curso actualizado.')
}

function cambiarEstadoCurso(curso) {
  void ejecutar(`curso-${curso.id}`, () => supabase.from('cursos').update({ activo: !curso.activo }).eq('id', curso.id), 'Estado de curso actualizado.')
}

function crearEstudiante() {
  const estudiante = {
    nombre: nuevoEstudiante.value.nombre.trim(),
    apellido: nuevoEstudiante.value.apellido.trim(),
    curso_id: nuevoEstudiante.value.curso_id,
  }
  if (!estudiante.nombre || !estudiante.apellido || !estudiante.curso_id) return
  void ejecutar('estudiante', () => supabase.from('estudiantes').insert(estudiante), 'Estudiante agregado al padrón.')
    .then(() => { if (!error.value) nuevoEstudiante.value = { nombre: '', apellido: '', curso_id: '' } })
}

function guardarEstudiante(estudiante) {
  const cambios = {
    nombre: estudiante.nombre.trim(),
    apellido: estudiante.apellido.trim(),
    curso_id: estudiante.curso_id,
  }
  if (!cambios.nombre || !cambios.apellido || !cambios.curso_id) {
    error.value = 'Completá nombre, apellido y curso del estudiante.'
    return
  }
  void ejecutar(`estudiante-${estudiante.id}`, () => supabase.from('estudiantes').update(cambios).eq('id', estudiante.id), 'Estudiante actualizado.')
}

function cambiarEstadoEstudiante(estudiante) {
  void ejecutar(`estudiante-${estudiante.id}`, () => supabase.from('estudiantes').update({ activo: !estudiante.activo }).eq('id', estudiante.id), 'Estado del estudiante actualizado.')
}

function crearAsignacion() {
  const { docente_id, materia_id, curso_id } = nuevaAsignacion.value
  if (!docente_id || !materia_id || !curso_id) return
  void ejecutar('asignacion', () => supabase.from('asignaciones_docentes').insert({ docente_id, materia_id, curso_id }), 'Asignación docente agregada.')
    .then(() => { if (!error.value) nuevaAsignacion.value = { docente_id: '', materia_id: '', curso_id: '' } })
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

onMounted(() => { void cargarCatalogos() })
</script>

<template>
  <SistemaLayout breadcrumb="Administración > Catálogos">
    <section class="panel">
      <span class="eyebrow">Acceso administrativo</span>
      <h1>Catálogos y roles</h1>
      <p class="muted">Los catálogos empiezan vacíos. Cargá solo información institucional real; los docentes únicamente verán sus asignaciones.</p>
      <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="cargando" class="muted" role="status">Cargando catálogos…</p>

      <section class="catalog-section">
        <h2>Materias</h2>
        <form class="inline-form" @submit.prevent="crearMateria">
          <label>Nueva materia<input v-model="nuevaMateria" maxlength="120" required /></label>
          <button class="btn primary" :disabled="Boolean(guardando)">Agregar</button>
        </form>
        <p v-if="!cargando && !materias.length" class="empty-state">No hay materias cargadas.</p>
        <div v-for="materia in materias" :key="materia.id" class="edit-row">
          <input v-model="materia.nombre" :aria-label="`Nombre de ${materia.nombre}`" />
          <span class="status" :class="{ inactive: !materia.activo }">{{ materia.activo ? 'Activa' : 'Inactiva' }}</span>
          <button class="btn" :disabled="Boolean(guardando)" @click="guardarMateria(materia)">Guardar</button>
          <button class="btn soft" :disabled="Boolean(guardando)" @click="cambiarEstadoMateria(materia)">{{ materia.activo ? 'Desactivar' : 'Activar' }}</button>
        </div>
      </section>

      <section class="catalog-section">
        <h2>Cursos y año escolar</h2>
        <form class="inline-form two-fields" @submit.prevent="crearCurso">
          <label>Nombre del curso<input v-model="nuevoCurso.nombre" maxlength="80" placeholder="Ej.: 4.º A" required /></label>
          <label>Año escolar<input v-model="nuevoCurso.anio" maxlength="40" placeholder="Ej.: 4.º año" required /></label>
          <button class="btn primary" :disabled="Boolean(guardando)">Agregar curso</button>
        </form>
        <p v-if="!cargando && !cursos.length" class="empty-state">No hay cursos cargados.</p>
        <div v-for="curso in cursos" :key="curso.id" class="edit-row">
          <input v-model="curso.nombre" aria-label="Nombre del curso" />
          <input v-model="curso.anio" aria-label="Año escolar del curso" />
          <span class="status" :class="{ inactive: !curso.activo }">{{ curso.activo ? 'Activo' : 'Inactivo' }}</span>
          <button class="btn" :disabled="Boolean(guardando)" @click="guardarCurso(curso)">Guardar</button>
          <button class="btn soft" :disabled="Boolean(guardando)" @click="cambiarEstadoCurso(curso)">{{ curso.activo ? 'Desactivar' : 'Activar' }}</button>
        </div>
      </section>

      <section class="catalog-section">
        <h2>Padrón de estudiantes</h2>
        <form class="inline-form student-form" @submit.prevent="crearEstudiante">
          <label>Nombre<input v-model="nuevoEstudiante.nombre" maxlength="100" required /></label>
          <label>Apellido<input v-model="nuevoEstudiante.apellido" maxlength="100" required /></label>
          <label>Curso
            <select v-model="nuevoEstudiante.curso_id" required>
              <option disabled value="">Seleccioná un curso</option>
              <option v-for="curso in cursos.filter((item) => item.activo)" :key="curso.id" :value="curso.id">{{ etiquetaCurso(curso) }}</option>
            </select>
          </label>
          <button class="btn primary" :disabled="Boolean(guardando) || !cursos.some((item) => item.activo)">Agregar estudiante</button>
        </form>
        <p v-if="!cargando && !estudiantes.length" class="empty-state">No hay estudiantes cargados. El padrón no requiere cuentas de acceso.</p>
        <div v-for="estudiante in estudiantes" :key="estudiante.id" class="edit-row student-row">
          <input v-model="estudiante.nombre" aria-label="Nombre del estudiante" />
          <input v-model="estudiante.apellido" aria-label="Apellido del estudiante" />
          <select v-model="estudiante.curso_id" aria-label="Curso del estudiante">
            <option v-for="curso in cursos" :key="curso.id" :value="curso.id">{{ etiquetaCurso(curso) }}</option>
          </select>
          <span class="status" :class="{ inactive: !estudiante.activo }">{{ estudiante.activo ? 'Activo' : 'Inactivo' }}</span>
          <button class="btn" :disabled="Boolean(guardando)" @click="guardarEstudiante(estudiante)">Guardar</button>
          <button class="btn soft" :disabled="Boolean(guardando)" @click="cambiarEstadoEstudiante(estudiante)">{{ estudiante.activo ? 'Desactivar' : 'Activar' }}</button>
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
          <label>Materia
            <select v-model="nuevaAsignacion.materia_id" required>
              <option disabled value="">Seleccioná una materia</option>
              <option v-for="materia in materias.filter((item) => item.activo)" :key="materia.id" :value="materia.id">{{ materia.nombre }}</option>
            </select>
          </label>
          <label>Curso
            <select v-model="nuevaAsignacion.curso_id" required>
              <option disabled value="">Seleccioná un curso</option>
              <option v-for="curso in cursos.filter((item) => item.activo)" :key="curso.id" :value="curso.id">{{ etiquetaCurso(curso) }}</option>
            </select>
          </label>
          <button class="btn primary" :disabled="Boolean(guardando) || !docentes.length || !materias.length || !cursos.length">Asignar</button>
        </form>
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
        <p class="muted">El rol de Administración inicial se habilita desde Supabase. Desde aquí se pueden asignar docentes y Coordinación.</p>
        <p v-if="!cargando && !perfiles.length" class="empty-state">No hay perfiles. Los perfiles docentes se crean al registrarse.</p>
        <div v-for="perfil in perfiles" :key="perfil.id" class="edit-row role-row">
          <span>{{ nombrePerfil(perfil) }}</span>
          <span v-if="perfil.role === 'admin'" class="status">Administración</span>
          <template v-else>
            <span class="muted">{{ etiquetaRol(perfil.role) }}</span>
            <select :value="cambiosRol[perfil.id] || perfil.role" @change="cambiarRol(perfil.id, $event.target.value)">
              <option v-for="rol in rolesEditables" :key="rol.value" :value="rol.value">{{ rol.label }}</option>
            </select>
            <button class="btn" :disabled="Boolean(guardando) || !cambiosRol[perfil.id] || cambiosRol[perfil.id] === perfil.role" @click="guardarRol(perfil)">Guardar rol</button>
          </template>
        </div>
      </section>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.catalog-section{margin-top:30px;padding-top:22px;border-top:1px solid #e1e5e8}.catalog-section h2{margin:0 0 14px;font-size:1.15rem}.inline-form{display:grid;grid-template-columns:minmax(180px,1fr) auto;align-items:end;gap:12px;max-width:760px;margin:14px 0}.two-fields{grid-template-columns:1fr 1fr auto}.student-form,.assignment-form{grid-template-columns:repeat(3,minmax(150px,1fr)) auto}.edit-row{display:grid;grid-template-columns:minmax(140px,1fr) auto auto auto;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #edf0f4}.student-row{grid-template-columns:repeat(2,minmax(120px,1fr)) minmax(160px,1fr) auto auto auto}.role-row{grid-template-columns:minmax(160px,1fr) auto minmax(170px,220px) auto}.empty-state{padding:12px;border-radius:10px;background:#f5f7fa;color:#65717a}.inactive{background:#f1f2f4;color:#727b84}.btn:disabled{opacity:.6;cursor:wait}@media(max-width:850px){.student-form,.assignment-form,.student-row{grid-template-columns:1fr 1fr}.edit-row{grid-template-columns:1fr auto}.two-fields{grid-template-columns:1fr 1fr}.inline-form{grid-template-columns:1fr}.role-row{grid-template-columns:1fr 1fr}}@media(max-width:540px){.student-form,.assignment-form,.student-row,.two-fields,.role-row{grid-template-columns:1fr}.edit-row{grid-template-columns:1fr}}
</style>
