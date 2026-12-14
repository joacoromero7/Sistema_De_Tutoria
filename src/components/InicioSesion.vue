<script setup>
import { inject, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { supabase, supabaseConfigurationError } from '../lib/supabase'

const navigateView = inject('navigateView', () => {})
const email = ref('')
const password = ref('')
const message = ref('')
const loading = ref(false)

async function login() {
  message.value = ''
  if (!supabase) {
    message.value = supabaseConfigurationError
    return
  }

  loading.value = true
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: email.value.trim(), password: password.value })
    if (error) throw error
    navigateView('inicio')
  } catch (cause) {
    message.value = cause.message || 'No se pudo iniciar sesión.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <SistemaLayout :show-sidebar="false">
    <section class="panel auth">
      <h1>Iniciar sesión</h1>
      <p class="muted">Ingresá con tu cuenta de Supabase.</p>
      <p v-if="!supabase" class="notice warning" role="alert">{{ supabaseConfigurationError }}</p>
      <form class="form" @submit.prevent="login">
        <label>Correo electrónico<input v-model="email" type="email" autocomplete="email" placeholder="nombre@escuela.edu.ar" required /></label>
        <label>Contraseña<input v-model="password" type="password" autocomplete="current-password" placeholder="••••••••" required /></label>
        <button class="btn primary" :disabled="loading">{{ loading ? 'Ingresando…' : 'Ingresar' }}</button>
        <button type="button" class="link-button" @click="navigateView('recuperar-contrasena')">¿Olvidaste tu contraseña?</button>
        <p v-if="message" class="notice warning" role="alert">{{ message }}</p>
      </form>
      <p class="signup-link">¿Todavía no tenés cuenta? <button class="link-button" type="button" @click="navigateView('registrarse')">Registrate</button></p>
    </section>
  </SistemaLayout>
</template>

<style scoped>.auth{max-width:520px;margin:7vh auto}.link-button{border:0;background:none;padding:0;text-align:left;color:#5279a7;cursor:pointer}.signup-link{margin-top:20px;color:#6a757d}</style>
