<script setup>
import { inject, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { supabase, supabaseConfigurationError } from '../lib/supabase'

const navigateView = inject('navigateView', () => {})
const password = ref('')
const confirmation = ref('')
const message = ref('')
const error = ref('')
const loading = ref(false)

async function savePassword() {
  message.value = ''
  error.value = ''
  if (!supabase) { error.value = supabaseConfigurationError; return }
  if (password.value !== confirmation.value) { error.value = 'Las contraseñas no coinciden.'; return }
  loading.value = true
  try {
    const { error: updateError } = await supabase.auth.updateUser({ password: password.value })
    if (updateError) throw updateError
    message.value = 'Contraseña actualizada correctamente.'
    password.value = ''; confirmation.value = ''
  } catch (cause) {
    error.value = cause.message || 'No se pudo actualizar la contraseña.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <SistemaLayout :show-sidebar="false">
    <section class="panel auth">
      <h1>Cambiar contraseña</h1>
      <form class="form" @submit.prevent="savePassword">
        <label>Nueva contraseña<input v-model="password" type="password" autocomplete="new-password" minlength="8" required /></label>
        <label>Repetir contraseña<input v-model="confirmation" type="password" autocomplete="new-password" minlength="8" required /></label>
        <button class="btn primary" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar contraseña' }}</button>
      </form>
      <p v-if="message" class="notice" role="status">{{ message }} <button class="btn soft" type="button" @click="navigateView('perfil')">Volver al perfil</button></p>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
    </section>
  </SistemaLayout>
</template>

<style scoped>.auth{max-width:540px;margin:7vh auto}</style>
