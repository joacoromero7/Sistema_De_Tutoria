<script setup>
import { inject, reactive, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { requireSupabase } from '../lib/supabase'

const supabase = requireSupabase()
const navigateView = inject('navigateView', () => {})
const currentUser = inject('currentUser', null)
const currentProfile = inject('currentProfile', null)
const guardando = ref(false)
const mensaje = ref('')
const error = ref('')
const perfil = reactive({
  first_name: currentProfile.value?.first_name || '',
  last_name: currentProfile.value?.last_name || '',
  phone: currentProfile.value?.phone || '',
  bio: currentProfile.value?.bio || '',
})

async function guardarPerfil() {
  mensaje.value = ''
  error.value = ''
  guardando.value = true
  try {
    const { data, error: updateError } = await supabase
      .from('profiles')
      .update({
        first_name: perfil.first_name.trim(),
        last_name: perfil.last_name.trim(),
        phone: perfil.phone.trim(),
        bio: perfil.bio.trim(),
      })
      .eq('id', currentUser.value.id)
      .select('id, first_name, last_name, role, phone, bio')
      .maybeSingle()
    if (updateError) throw updateError
    if (!data) throw new Error('No se guardaron los cambios. Revisá que Supabase tenga el esquema actualizado.')
    Object.assign(currentProfile.value, data)
    mensaje.value = 'Perfil actualizado.'
  } catch (cause) {
    error.value = cause?.message || 'No se pudo actualizar el perfil.'
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <SistemaLayout breadcrumb="Mi perfil > Editar">
    <section class="panel profile-editor">
      <span class="eyebrow">Datos personales</span>
      <h1>Editar perfil</h1>
      <form class="form" @submit.prevent="guardarPerfil">
        <div class="form-row">
          <label>Nombre<input v-model="perfil.first_name" maxlength="100" required /></label>
          <label>Apellido<input v-model="perfil.last_name" maxlength="100" required /></label>
        </div>
        <label>Teléfono<input v-model="perfil.phone" maxlength="40" autocomplete="tel" /></label>
        <label>Sobre mí<textarea v-model="perfil.bio" maxlength="500" placeholder="Información de perfil (opcional)" /></label>
        <div class="actions">
          <button class="btn primary" :disabled="guardando">{{ guardando ? 'Guardando…' : 'Guardar cambios' }}</button>
          <button type="button" class="btn" @click="navigateView('perfil')">Volver al perfil</button>
        </div>
      </form>
      <p v-if="mensaje" class="notice" role="status">{{ mensaje }}</p>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
    </section>
  </SistemaLayout>
</template>

<style scoped>
.profile-editor{max-width:820px}.eyebrow{color:#315fce;font-size:.78rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.profile-editor h1{margin-top:7px}
</style>
