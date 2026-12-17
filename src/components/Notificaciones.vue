<script setup>
import { inject, onMounted, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const selectTutoria = inject('selectTutoria', () => {})
const notificaciones = ref([])
const cargando = ref(true)
const actualizando = ref(null)
const error = ref('')
const filtro = ref('unread')

const visibles = () => notificaciones.value.filter((notificacion) =>
  filtro.value === 'all' || (filtro.value === 'unread' && !notificacion.leida_en) || (filtro.value === 'read' && notificacion.leida_en))

async function cargarNotificaciones() {
  cargando.value = true
  error.value = ''
  try {
    const { data, error: consultaError } = await supabase
      .from('notificaciones')
      .select('id, tutoria_id, titulo, cuerpo, leida_en, created_at')
      .order('created_at', { ascending: false })
    if (consultaError) throw consultaError
    notificaciones.value = data ?? []
  } catch (cause) {
    error.value = cause?.message || 'No se pudieron cargar las notificaciones.'
  } finally {
    cargando.value = false
  }
}

async function marcarLeida(notificacion) {
  if (notificacion.leida_en) return
  actualizando.value = notificacion.id
  error.value = ''
  try {
    const leidaEn = new Date().toISOString()
    const { data, error: updateError } = await supabase
      .from('notificaciones')
      .update({ leida_en: leidaEn })
      .eq('id', notificacion.id)
      .select('id')
      .maybeSingle()
    if (updateError) throw updateError
    if (!data) throw new Error('No se pudo marcar la notificación como leída.')
    notificacion.leida_en = leidaEn
  } catch (cause) {
    error.value = cause?.message || 'No se pudo actualizar la notificación.'
  } finally {
    actualizando.value = null
  }
}

async function abrirNotificacion(notificacion) {
  await marcarLeida(notificacion)
  if (notificacion.tutoria_id) {
    selectTutoria(notificacion.tutoria_id)
    navigateView('detalle-tutoria')
  }
}

function fechaLegible(fecha) {
  return new Date(fecha).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })
}

onMounted(() => { void cargarNotificaciones() })
</script>

<template>
  <SistemaLayout breadcrumb="Mi cuenta > Notificaciones">
    <section class="panel">
      <div class="page-heading">
        <div><h1>Notificaciones</h1></div>
        <button class="btn" type="button" :disabled="cargando" @click="cargarNotificaciones">Actualizar</button>
      </div>
      <label class="filter">Mostrar
        <select v-model="filtro">
          <option value="unread">No leídas</option>
          <option value="all">Todas</option>
          <option value="read">Leídas</option>
        </select>
      </label>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <p v-if="cargando" class="muted" role="status">Cargando notificaciones…</p>
      <p v-else-if="!notificaciones.length" class="empty-state">Todavía no hay notificaciones. Se mostrarán los avisos generados por tutorías y asistencias.</p>
      <p v-else-if="!visibles().length" class="empty-state">No hay notificaciones para este filtro.</p>
      <ul v-else class="notification-list">
        <li v-for="notificacion in visibles()" :key="notificacion.id" class="notification" :class="{ unread: !notificacion.leida_en }">
          <div class="notification-copy">
            <div class="notification-title"><h2>{{ notificacion.titulo }}</h2><span class="status" :class="{ read: notificacion.leida_en }">{{ notificacion.leida_en ? 'Leída' : 'No leída' }}</span></div>
            <p>{{ notificacion.cuerpo }}</p>
            <time :datetime="notificacion.created_at">{{ fechaLegible(notificacion.created_at) }}</time>
          </div>
          <button class="btn" type="button" :disabled="actualizando === notificacion.id" @click="abrirNotificacion(notificacion)">
            {{ notificacion.tutoria_id ? 'Ver tutoría' : (notificacion.leida_en ? 'Leída' : 'Marcar leída') }}
          </button>
        </li>
      </ul>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}.page-heading h1{margin-top:0}.filter{max-width:260px;margin:18px 0}.notification-list{padding:0;list-style:none}.notification{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:18px 12px;border-bottom:1px solid #e1e5e8}.notification.unread{border-left:4px solid #315fce;background:#f8faff}.notification-title{display:flex;align-items:center;gap:10px}.notification h2{margin:0;font-size:1rem}.notification p{margin:6px 0;color:#64717a}.notification time{color:#78838b;font-size:.82rem}.status.read{background:#edf0f3;color:#66727d}.empty-state{padding:18px;border-radius:12px;background:#f5f7fa;color:#65717a}@media(max-width:600px){.page-heading,.notification{align-items:flex-start;flex-direction:column}.notification-title{align-items:flex-start;flex-direction:column}}
</style>
