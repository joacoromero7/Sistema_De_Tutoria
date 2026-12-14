<script setup>
import { computed, inject } from 'vue'
import SistemaLayout from './SistemaLayout.vue'

const navigateView = inject('navigateView', () => {})
const currentRole = inject('currentRole', '')
const currentUser = inject('currentUser', null)
const currentProfile = inject('currentProfile', null)
const fullName = computed(() => [currentProfile.value?.first_name, currentProfile.value?.last_name].filter(Boolean).join(' ') || 'Sin nombre cargado')
</script>

<template>
  <SistemaLayout breadcrumb="Mi perfil">
    <section class="panel">
      <h1>Mi perfil</h1>
      <div class="grid grid-2">
        <div>
          <p><b>Nombre:</b> {{ fullName }}</p>
          <p><b>Correo electrónico:</b> {{ currentUser?.email || 'No disponible' }}</p>
          <p><b>Rol:</b> {{ currentRole }}</p>
        </div>
        <div class="notice">
          <b>Cuenta activa</b>
          <p>Tu acceso y las opciones disponibles dependen del rol asignado por administración.</p>
        </div>
      </div>
      <div class="actions">
        <button class="btn primary" type="button" @click="navigateView('cambiar-contrasena')">Cambiar contraseña</button>
      </div>
    </section>
  </SistemaLayout>
</template>
