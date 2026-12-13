<script setup>
import { inject, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { supabase, supabaseConfigurationError } from '../lib/supabase'

const navigateView = inject('navigateView', () => {})
const email = ref('')
const message = ref('')
const error = ref('')
const loading = ref(false)

async function sendRecovery() {
  message.value = ''
  error.value = ''
  if (!supabase) { error.value = supabaseConfigurationError; return }
  loading.value = true
  try {
    const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.value.trim(), {
      redirectTo: window.location.origin,
    })
    if (recoveryError) throw recoveryError
    message.value = 'Si el correo está registrado, recibirá un enlace para restablecer la contraseña.'
  } catch (cause) {
    error.value = cause.message || 'No se pudo enviar el enlace.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <SistemaLayout :show-sidebar="false">
    <section class="panel auth">
      <h1>Recuperar contraseña</h1>
      <p class="muted">Te enviaremos un enlace para recuperar el acceso.</p>
      <form class="form" @submit.prevent="sendRecovery">
        <label>Correo electrónico<input v-model="email" type="email" autocomplete="email" placeholder="nombre@escuela.edu.ar" required /></label>
        <button class="btn primary" :disabled="loading">{{ loading ? 'Enviando…' : 'Enviar enlace' }}</button>
      </form>
      <p v-if="message" class="notice" role="status">{{ message }}</p>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
      <button type="button" class="btn soft" @click="navigateView('inicio-sesion')">Volver a iniciar sesión</button>
    </section>
  </SistemaLayout>
</template>

<style scoped>.auth{max-width:540px;margin:7vh auto}.auth>.btn{margin-top:18px}</style>
