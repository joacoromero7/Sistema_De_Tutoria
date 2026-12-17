<script setup>
import { computed, inject } from 'vue'
import SistemaLayout from './SistemaLayout.vue'

const navigateView = inject('navigateView', () => {})
const currentRole = inject('currentRole', '')
const currentProfile = inject('currentProfile', null)
const fullName = computed(() => [currentProfile.value?.first_name, currentProfile.value?.last_name].filter(Boolean).join(' ') || 'Sin nombre cargado')
</script>

<template>
  <SistemaLayout breadcrumb="Mi perfil">
    <section class="panel">
      <h1>Mi perfil</h1>
      <div class="profile-details">
          <p><b>Nombre:</b> {{ fullName }}</p>
          <p><b>Rol:</b> {{ currentRole }}</p>
          <p v-if="currentProfile?.phone"><b>Teléfono:</b> {{ currentProfile.phone }}</p>
          <p v-if="currentProfile?.bio"><b>Sobre mí:</b> {{ currentProfile.bio }}</p>
      </div>
      <div class="actions">
        <button class="btn" type="button" @click="navigateView('editar-perfil')">Editar perfil</button>
        <button class="btn primary" type="button" @click="navigateView('cambiar-contrasena')">Cambiar contraseña</button>
      </div>
    </section>
  </SistemaLayout>
</template>

<style scoped>.profile-details{margin:18px 0}</style>
