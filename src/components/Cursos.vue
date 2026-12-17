<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const selectCourse = inject('selectCourse', () => {})
const cursos = ref([])
const cargando = ref(true)
const error = ref('')
const busqueda = ref('')

const cursosFiltrados = computed(() => {
  const termino = busqueda.value.trim().toLocaleLowerCase('es-AR')
  return cursos.value.filter((curso) => !termino || curso.nombre.toLocaleLowerCase('es-AR').includes(termino))
})

async function cargarCursos() {
  cargando.value = true
  error.value = ''
  try {
    const { data, error: consultaError } = await supabase.from('cursos')
      .select('id, nombre')
      .eq('es_nivel_fijo', true)
      .eq('activo', true)
      .order('anio')
    if (consultaError) throw consultaError
    cursos.value = data ?? []
  } catch (cause) {
    error.value = ['42P01', '42703', 'PGRST204', 'PGRST205'].includes(cause?.code)
      ? 'Falta actualizar Supabase. Ejecutá el esquema actualizado de supabase/schema.sql.'
      : cause?.message || 'No se pudieron cargar los niveles.'
  } finally {
    cargando.value = false
  }
}

function abrirCurso(curso) {
  selectCourse(curso.id)
  navigateView('detalle-curso')
}

onMounted(() => { void cargarCursos() })
</script>

<template>
  <SistemaLayout breadcrumb="Sistema > Cursos">
    <section class="panel">
      <div class="page-heading">
        <div><span class="eyebrow">Catálogo institucional</span><h1>Cursos</h1></div>
        <button class="btn" type="button" :disabled="cargando" @click="cargarCursos">Actualizar</button>
      </div>

      <label class="search">Buscar curso<input v-model="busqueda" type="search" placeholder="1ro, 2do…" /></label>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="cargando" class="muted" role="status">Cargando cursos…</p>
      <p v-else-if="!cursos.length" class="empty-state">No se cargaron los niveles fijos. Actualizá Supabase con supabase/schema.sql.</p>
      <p v-else-if="!cursosFiltrados.length" class="empty-state">No hay cursos que coincidan con la búsqueda.</p>
      <div v-else class="grid grid-3">
        <article v-for="curso in cursosFiltrados" :key="curso.id" class="card course-card">
          <div class="card-head"></div>
          <div class="card-body">
            <h2>{{ curso.nombre }}</h2>
            <button class="btn primary" type="button" @click="abrirCurso(curso)">Ver curso</button>
          </div>
        </article>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}.page-heading h1{margin:7px 0}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.search{max-width:480px;margin:20px 0}.course-card h2{margin:8px 0 14px;font-size:1.15rem}.empty-state{padding:18px;border-radius:12px;background:#f5f7fa;color:#65717a}@media(max-width:600px){.page-heading{flex-direction:column}}
</style>
