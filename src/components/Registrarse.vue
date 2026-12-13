<script setup>
import { inject, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { supabase, supabaseConfigurationError } from '../lib/supabase'

const navigateView = inject('navigateView', () => {})
const firstName = ref('')
const lastName = ref('')
const email = ref('')
const password = ref('')
const role = ref('Profesor/a')
const message = ref('')
const loading = ref(false)
const registered = ref(false)

async function register() {
  message.value = ''
  registered.value = false
  if (!supabase) {
    message.value = supabaseConfigurationError
    return
  }

  loading.value = true
  try {
    const { data, error } = await supabase.auth.signUp({
      email: email.value.trim(),
      password: password.value,
      options: { data: { first_name: firstName.value.trim(), last_name: lastName.value.trim(), role: role.value } },
    })
    if (error) throw error
    registered.value = true
    if (data.session) navigateView('inicio')
  } catch (cause) {
    message.value = cause.message || 'No se pudo crear la cuenta.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <SistemaLayout :show-sidebar="false">
    <section class="panel auth">
      <h1>Registrarse</h1>
      <p class="muted">Creá una cuenta para gestionar tutorías.</p>
      <form class="form" @submit.prevent="register">
        <div class="form-row">
          <label>Nombre<input v-model="firstName" autocomplete="given-name" required /></label>
          <label>Apellido<input v-model="lastName" autocomplete="family-name" required /></label>
        </div>
        <label>Correo electrónico<input v-model="email" type="email" autocomplete="email" required /></label>
        <label>Contraseña<input v-model="password" type="password" autocomplete="new-password" minlength="8" required /></label>
        <label>Rol<select v-model="role"><option>Profesor/a</option><option>Preceptor/a</option><option>Coordinador/a</option><option>Secretario/a</option><option>Director/a</option><option>Estudiante</option></select></label>
        <button class="btn primary" :disabled="loading">{{ loading ? 'Creando cuenta…' : 'Crear cuenta' }}</button>
        <p v-if="message" class="notice warning" role="alert">{{ message }}</p>
        <div v-if="registered" class="notice" role="status">
          Cuenta creada. Revisá tu correo para confirmar el registro antes de iniciar sesión.
          <button type="button" class="btn soft" @click="navigateView('inicio-sesion')">Ir a iniciar sesión</button>
        </div>
      </form>
    </section>
  </SistemaLayout>
</template>

<style scoped>.auth{max-width:680px;margin:5vh auto}</style>
