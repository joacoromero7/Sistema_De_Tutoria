<script setup>
import { inject, ref } from 'vue'
import SistemaLayout from './SistemaLayout.vue'
import { supabase, supabaseConfigurationError } from '../lib/supabase'

const navigateView = inject('navigateView', () => {})
const loading = ref(false)
const error = ref('')

async function closeSession() {
  error.value = ''
  if (!supabase) { error.value = supabaseConfigurationError; return }
  loading.value = true
  try {
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) throw signOutError
    navigateView('inicio-sesion')
  } catch (cause) {
    error.value = cause?.message || 'No se pudo cerrar la sesión.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <SistemaLayout :show-sidebar="false">
    <section class="panel auth">
      <h1>Cerrar sesión</h1>
      <p class="muted">¿Querés salir del Sistema de Tutorías?</p>
      <div class="actions"><button class="btn danger" :disabled="loading" @click="closeSession">{{ loading ? 'Cerrando…' : 'Cerrar sesión' }}</button><button class="btn" @click="navigateView('inicio')">Cancelar</button></div>
      <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
    </section>
  </SistemaLayout>
</template>

<style scoped>.auth{max-width:540px;margin:7vh auto}</style>
