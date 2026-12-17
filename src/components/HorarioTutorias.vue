<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const currentRoleKey = inject('currentRoleKey', '')
const selectTutoria = inject('selectTutoria', () => {})
const tutorias = ref([])
const cargando = ref(true)
const error = ref('')
const busqueda = ref('')

const tutoriasFiltradas = computed(() => {
  const termino = busqueda.value.trim().toLocaleLowerCase('es-AR')
  if (!termino) return tutorias.value
  return tutorias.value.filter((tutoria) => [
    tutoria.titulo,
    tutoria.descripcion,
    tutoria.materia_info?.nombre || tutoria.materia,
    tutoria.curso_info?.nombre,
    tutoria.curso_info?.anio,
    ...tutoria.estudiantes.map((estudiante) => `${estudiante.nombre} ${estudiante.apellido}`),
    tutoria.docente ? `${tutoria.docente.first_name} ${tutoria.docente.last_name}` : '',
  ].some((value) => String(value ?? '').toLocaleLowerCase('es-AR').includes(termino)))
})

async function cargarTutorias() {
  cargando.value = true
  error.value = ''
  try {
    const { data, error: queryError } = await supabase.from('tutorias')
      .select('id, fecha, hora_inicio, hora_fin, titulo, descripcion, materia, materia_info:materias(nombre), curso_info:cursos(nombre, anio), docente:profiles!tutorias_docente_id_fkey(first_name, last_name)')
      .order('fecha', { ascending: true })
    if (queryError) throw queryError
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
  <SistemaLayout breadcrumb="Sistema > Tutorías">
    <section class="panel">
      <div class="page-heading">
        <div><span class="eyebrow">Agenda institucional</span><h1>Tutorías</h1></div>
        <div class="heading-actions">
          <button v-if="currentRoleKey === 'teacher'" class="btn primary" type="button" @click="navigateView('reservar-tutoria')">＋ Crear tutoría</button>
          <button class="btn" type="button" :disabled="cargando" @click="cargarTutorias">Actualizar</button>
        </div>
      </div>
      <label class="search">Buscar por materia, curso, estudiante o docente
        <input v-model="busqueda" type="search" placeholder="Escribí para filtrar" />
      </label>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="cargando" class="muted" role="status">Cargando tutorías…</p>
      <p v-else-if="!tutorias.length" class="empty-state">Todavía no hay tutorías registradas.</p>
      <p v-else-if="!tutoriasFiltradas.length" class="empty-state">No hay tutorías que coincidan con la búsqueda.</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead><tr><th>Fecha</th><th>Horario</th><th>Tutoría</th><th>Curso y año</th><th>Estudiantes</th><th>Docente</th><th></th></tr></thead>
          <tbody><tr v-for="tutoria in tutoriasFiltradas" :key="tutoria.id">
            <td>{{ fechaLegible(tutoria.fecha) }}</td>
            <td>{{ tutoria.hora_inicio?.slice(0, 5) }}–{{ tutoria.hora_fin?.slice(0, 5) }}</td>
            <td class="tutoria-cell"><strong>{{ tutoria.titulo || tutoria.materia_info?.nombre || tutoria.materia || '—' }}</strong><span>{{ tutoria.materia_info?.nombre || tutoria.materia || '—' }}</span></td>
            <td>{{ etiquetaCurso(tutoria.curso_info) }}</td>
            <td>{{ tutoria.estudiantes.map((estudiante) => `${estudiante.apellido}, ${estudiante.nombre}`).join(' · ') || '—' }}</td>
            <td>{{ [tutoria.docente?.first_name, tutoria.docente?.last_name].filter(Boolean).join(' ') || '—' }}</td>
            <td><button class="btn" type="button" @click="verDetalle(tutoria)">Detalle</button></td>
          </tr></tbody>
        </table>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}.page-heading h1{margin:7px 0}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.heading-actions{display:flex;gap:8px;flex-wrap:wrap}.search{max-width:560px;margin:20px 0}.table-wrap{overflow:auto}.empty-state{padding:18px;border-radius:12px;background:#f5f7fa;color:#65717a}.tutoria-cell strong,.tutoria-cell span{display:block}.tutoria-cell span{font-size:.82rem;color:#65717a}@media(max-width:620px){.page-heading{flex-direction:column}}
</style>
