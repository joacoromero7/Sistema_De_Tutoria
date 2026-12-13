<script setup>
import { computed, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const tutorias = ref([])
const cargando = ref(true)
const guardando = ref(false)
const error = ref('')
const mensaje = ref('')
const busqueda = ref('')
const diaSeleccionado = ref('')
const nuevaTutoria = ref({ materia: '', curso: '', dia: '', horario: '' })
const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

const tutoriasFiltradas = computed(() => {
  const termino = busqueda.value.trim().toLocaleLowerCase('es-AR')
  return tutorias.value.filter((tutoria) => {
    const coincideTexto = !termino || [tutoria.materia, tutoria.curso]
      .some((valor) => String(valor ?? '').toLocaleLowerCase('es-AR').includes(termino))
    const coincideDia = !diaSeleccionado.value || tutoria.dia === diaSeleccionado.value
    return coincideTexto && coincideDia
  })
})

async function cargarTutorias() {
  cargando.value = true
  error.value = ''
  try {
    const { data, error: consultaError } = await supabase
      .from('tutorias')
      .select('id, materia, curso, dia, horario')
      .order('id', { ascending: true })
    if (consultaError) throw consultaError
    tutorias.value = data ?? []
  } catch (cause) {
    error.value = mensajeError(cause, 'No se pudieron cargar los horarios.')
  } finally {
    cargando.value = false
  }
}

async function guardarTutoria() {
  mensaje.value = ''
  error.value = ''
  guardando.value = true
  try {
    const fila = Object.fromEntries(Object.entries(nuevaTutoria.value).map(([clave, valor]) => [clave, valor.trim()]))
    const { error: insercionError } = await supabase.from('tutorias').insert(fila)
    if (insercionError) throw insercionError
    nuevaTutoria.value = { materia: '', curso: '', dia: '', horario: '' }
    mensaje.value = 'Horario guardado. Ya aparece en la lista y seguirá disponible al recargar.'
    await cargarTutorias()
  } catch (cause) {
    error.value = mensajeError(cause, 'No se pudo guardar el horario.')
  } finally {
    guardando.value = false
  }
}

function mensajeError(cause, alternativo) {
  if (cause?.code === '42P01' || cause?.code === 'PGRST205') {
    return 'No existe la tabla «tutorias». Ejecutá el SQL de supabase/schema.sql en el editor SQL de tu proyecto.'
  }
  if (cause?.code === '42501' || cause?.code === 'PGRST301') {
    return 'Supabase rechazó el acceso. Revisá la sesión y las políticas RLS de supabase/schema.sql.'
  }
  return cause?.message || alternativo
}

onMounted(cargarTutorias)
</script>

<template>
  <SistemaLayout breadcrumb="Tutorías > Horarios">
    <section class="panel">
      <div class="page-heading">
        <div>
          <span class="eyebrow">Base compartida</span>
          <h1>Horarios de tutoría</h1>
          <p class="muted">Los horarios se consultan desde Supabase y se conservan al recargar.</p>
        </div>
        <button class="btn" type="button" :disabled="cargando" @click="cargarTutorias">Actualizar</button>
      </div>

      <form class="form add-form" @submit.prevent="guardarTutoria">
        <h2>Publicar un horario</h2>
        <div class="form-row">
          <label>Materia<input v-model="nuevaTutoria.materia" required maxlength="120" placeholder="Ej. Robótica" /></label>
          <label>Curso<input v-model="nuevaTutoria.curso" required maxlength="80" placeholder="Ej. 4° año" /></label>
        </div>
        <div class="form-row">
          <label>Día<select v-model="nuevaTutoria.dia" required><option disabled value="">Elegí un día</option><option v-for="dia in dias" :key="dia">{{ dia }}</option></select></label>
          <label>Horario<input v-model="nuevaTutoria.horario" required maxlength="80" placeholder="Ej. 14:00 a 15:00" /></label>
        </div>
        <div class="actions"><button class="btn primary" :disabled="guardando">{{ guardando ? 'Guardando…' : 'Guardar horario' }}</button></div>
      </form>

      <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>

      <div class="filters">
        <label class="search-label">Buscar por materia o curso<input v-model="busqueda" type="search" placeholder="Ej. Matemática o 4°" /></label>
        <label>Filtrar por día<select v-model="diaSeleccionado"><option value="">Todos los días</option><option v-for="dia in dias" :key="dia">{{ dia }}</option></select></label>
      </div>

      <p v-if="cargando" class="muted" role="status">Cargando horarios…</p>
      <p v-else-if="!tutorias.length" class="empty-state">Todavía no hay horarios. Publicá el primero con el formulario de arriba.</p>
      <p v-else-if="!tutoriasFiltradas.length" class="empty-state">No hay horarios que coincidan con esos filtros.</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead><tr><th>Materia</th><th>Curso</th><th>Día</th><th>Horario</th></tr></thead>
          <tbody><tr v-for="tutoria in tutoriasFiltradas" :key="tutoria.id"><td>{{ tutoria.materia }}</td><td>{{ tutoria.curso }}</td><td>{{ tutoria.dia }}</td><td>{{ tutoria.horario }}</td></tr></tbody>
        </table>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.page-heading h1{margin:7px 0}.add-form{max-width:780px;margin:28px 0;padding:20px;border:1px solid #e1e8f3;border-radius:14px;background:#fbfcff}.add-form h2{margin:0;font-size:1.05rem}.filters{display:grid;grid-template-columns:2fr 1fr;gap:16px;max-width:780px;margin:24px 0 12px}.table-wrap{overflow-x:auto}.empty-state{padding:18px;border-radius:12px;background:#f5f7fa;color:#65717a}.notice.warning{margin:14px 0}.btn:disabled{opacity:.6;cursor:wait}@media(max-width:620px){.page-heading{flex-direction:column}.filters{grid-template-columns:1fr}}
</style>

