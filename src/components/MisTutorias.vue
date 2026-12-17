<script setup>
import { inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const currentRoleKey = inject('currentRoleKey', '')
const currentUser = inject('currentUser', null)
const selectTutoria = inject('selectTutoria', () => {})
const tutorias = ref([])
const cargando = ref(true)
const guardandoId = ref('')
const error = ref('')
const mensaje = ref('')
const filtroFecha = ref('')

async function cargarTutorias() {
  cargando.value = true
  error.value = ''
  try {
    let query = supabase
      .from('tutorias')
      .select('id, created_by, fecha, hora_inicio, hora_fin, titulo, descripcion, materia, materia_info:materias(nombre), curso_info:cursos(nombre, anio)')
      .order('fecha', { ascending: false })
    if (filtroFecha.value) query = query.eq('fecha', filtroFecha.value)
    const { data, error: consultaError } = await query
    if (consultaError) throw consultaError
    const rows = data ?? []
    if (!rows.length) {
      tutorias.value = []
      return
    }
    const { data: links, error: linksError } = await supabase.from('tutoria_estudiantes')
      .select('tutoria_id, estudiante:estudiantes!tutoria_estudiantes_estudiante_id_fkey(id, nombre, apellido)')
      .in('tutoria_id', rows.map((tutoria) => tutoria.id))
    if (linksError) throw linksError
    tutorias.value = rows.map((tutoria) => ({
      ...tutoria,
      estudiantes: (links ?? [])
        .filter((link) => link.tutoria_id === tutoria.id)
        .map((link) => Array.isArray(link.estudiante) ? link.estudiante[0] : link.estudiante),
    }))
  } catch (cause) {
    error.value = cause?.message || 'No se pudieron cargar las tutorías.'
  } finally {
    cargando.value = false
  }
}

function verDetalle(tutoria) {
  selectTutoria(tutoria.id)
  navigateView('detalle-tutoria')
}

async function eliminarTutoria(tutoria) {
  if (guardandoId.value || currentRoleKey.value !== 'teacher' || tutoria.created_by !== currentUser.value?.id) return
  if (!window.confirm(`¿Eliminar la tutoría "${tutoria.titulo || tutoria.materia}"? Se borrarán también sus asistencias. Esta acción no se puede deshacer.`)) return

  guardandoId.value = tutoria.id
  error.value = ''
  mensaje.value = ''
  try {
    const { data, error: deleteError } = await supabase.from('tutorias')
      .delete()
      .eq('id', tutoria.id)
      .select('id')
      .maybeSingle()
    if (deleteError) throw deleteError
    if (!data) throw new Error('No se encontró la tutoría o no tenés permiso para eliminarla.')
    tutorias.value = tutorias.value.filter((item) => item.id !== tutoria.id)
    mensaje.value = 'Tutoría eliminada.'
  } catch (cause) {
    error.value = cause?.message || 'No se pudo eliminar la tutoría.'
  } finally {
    guardandoId.value = ''
  }
}

function fechaLegible(fecha) {
  return fecha ? new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
}

function etiquetaCurso(curso) {
  if (!curso) return '—'
  return curso.anio === curso.nombre ? curso.nombre : `${curso.anio} · ${curso.nombre}`
}

onMounted(() => { void cargarTutorias() })
</script>

<template>
  <SistemaLayout breadcrumb="Sistema > Mis tutorías">
    <section class="panel">
      <div class="page-heading">
        <div><h1>{{ currentRoleKey === 'teacher' ? 'Mis tutorías' : 'Tutorías registradas' }}</h1></div>
        <button class="btn" type="button" :disabled="cargando" @click="cargarTutorias">Actualizar</button>
      </div>
      <label class="date-filter">Filtrar por fecha<input v-model="filtroFecha" type="date" @change="cargarTutorias" /></label>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
      <p v-if="cargando" class="muted" role="status">Cargando tutorías…</p>
      <p v-else-if="!tutorias.length" class="empty-state">No hay tutorías que mostrar para este filtro.</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead><tr><th>Fecha</th><th>Horario</th><th>Tutoría</th><th>Curso</th><th>Estudiantes</th><th></th></tr></thead>
          <tbody><tr v-for="tutoria in tutorias" :key="tutoria.id">
            <td>{{ fechaLegible(tutoria.fecha) }}</td>
            <td>{{ tutoria.hora_inicio?.slice(0, 5) }}–{{ tutoria.hora_fin?.slice(0, 5) }}</td>
            <td><strong>{{ tutoria.titulo || tutoria.materia_info?.nombre || tutoria.materia || '—' }}</strong><br><span class="muted">{{ tutoria.materia_info?.nombre || tutoria.materia || '—' }}</span></td>
            <td>{{ etiquetaCurso(tutoria.curso_info) }}</td>
            <td>{{ tutoria.estudiantes.map((estudiante) => `${estudiante.apellido}, ${estudiante.nombre}`).join(' · ') || '—' }}</td>
            <td class="row-actions">
              <button class="btn" type="button" @click="verDetalle(tutoria)">Ver detalle</button>
              <button
                v-if="currentRoleKey === 'teacher' && tutoria.created_by === currentUser?.id"
                class="btn danger"
                type="button"
                :disabled="Boolean(guardandoId)"
                @click="eliminarTutoria(tutoria)"
              >{{ guardandoId === tutoria.id ? 'Eliminando…' : 'Eliminar' }}</button>
            </td>
          </tr></tbody>
        </table>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}.page-heading h1{margin-top:0}.date-filter{max-width:320px;margin:18px 0}.table-wrap{overflow:auto}.row-actions{display:flex;gap:8px;flex-wrap:wrap}.empty-state{padding:18px;border-radius:12px;background:#f5f7fa;color:#65717a}@media(max-width:600px){.page-heading{flex-direction:column}}
</style>
