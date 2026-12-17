<script setup>
import { computed, inject, ref } from 'vue'

const props = defineProps({
  title: { type: String, default: 'Sistema de Tutorías' },
  breadcrumb: { type: String, default: '' },
  user: { type: String, default: 'Nombre de usuario' },
  role: { type: String, default: 'Profesor/a' },
  showSidebar: { type: Boolean, default: true },
})

const navigateView = inject('navigateView', () => {})
const currentViewKey = inject('currentViewKey', ref('inicio'))
const currentRole = inject('currentRole', ref(props.role))
const currentRoleKey = inject('currentRoleKey', ref(''))
const currentUser = inject('currentUser', ref(null))
const currentProfile = inject('currentProfile', ref(null))
const displayName = computed(() => {
  const metadata = currentUser.value?.user_metadata ?? {}
  const profileName = [currentProfile.value?.first_name, currentProfile.value?.last_name].filter(Boolean).join(' ')
  const metadataName = [metadata.first_name, metadata.last_name].filter(Boolean).join(' ')
  return profileName || metadataName || props.user
})

const visibleNavigation = computed(() => {
  const items = [
    { key: 'inicio', label: 'Inicio', icon: '⌂' },
    { key: 'cursos', label: 'Cursos', icon: '▤' },
    { key: 'notificaciones', label: 'Notificaciones', icon: '♧' },
  ]
  if (currentRoleKey.value === 'admin') {
    items.push({ key: 'tutorias', label: 'Todas las tutorías', icon: '◷' })
  }
  if (currentRoleKey.value === 'teacher') {
    items.push({ key: 'mis-tutorias', label: 'Mis tutorías', icon: '▣' })
    items.push({ key: 'reservar-tutoria', label: 'Crear tutoría', icon: '+' })
    items.push({ key: 'asistencias', label: 'Asistencias', icon: '✓' })
  }
  if (['preceptor', 'coordinator', 'director', 'admin'].includes(currentRoleKey.value)) {
    items.push({ key: 'asistencias', label: 'Asistencias y faltas', icon: '✓' })
  }
  if (currentRoleKey.value === 'admin') {
    items.push({ key: 'catalogos', label: 'Administración', icon: '▤' })
  }
  return [
    { title: 'Sistema', items },
    { title: 'Mi cuenta', items: [
      { key: 'perfil', label: 'Mi perfil', icon: '◉' },
      { key: 'editar-perfil', label: 'Editar perfil', icon: '✎' },
      { key: 'cambiar-contrasena', label: 'Cambiar contraseña', icon: '⌑' },
    ] },
  ]
})
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <button class="brand" type="button" @click="navigateView('inicio')">{{ title }}</button>
      <div v-if="currentUser" class="account"><div class="account-copy"><span>{{ displayName }}</span><small>{{ currentRole }}</small></div><button class="avatar" type="button" aria-label="Ver perfil" @click="navigateView('perfil')"><span aria-hidden="true">{{ displayName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() }}</span></button></div>
    </header>
    <nav v-if="!showSidebar && !currentUser" class="public-nav" aria-label="Navegación de acceso"><button type="button" @click="navigateView('inicio-sesion')">Iniciar sesión</button><button class="public-primary" type="button" @click="navigateView('registrarse')">Crear cuenta docente</button></nav>
    <div class="workspace" :class="{ 'workspace-public': !showSidebar }">
      <aside v-if="showSidebar" class="sidebar" aria-label="Menú principal">
        <div v-for="section in visibleNavigation" :key="section.title" class="nav-section"><h2>{{ section.title }}</h2><button v-for="item in section.items" :key="item.key" class="nav-item" :class="{ active: currentViewKey === item.key }" type="button" :aria-current="currentViewKey === item.key ? 'page' : undefined" @click="navigateView(item.key)"><span class="nav-icon" aria-hidden="true">{{ item.icon }}</span><span>{{ item.label }}</span></button></div>
        <button class="session" type="button" @click="navigateView('cerrar-sesion')"><span aria-hidden="true">↪</span> Cerrar sesión</button>
      </aside>
      <main class="content"><div v-if="breadcrumb" class="breadcrumb">{{ breadcrumb }}</div><slot /></main>
    </div>
  </div>
</template>

<style>
:root {
  font-family: Inter, "Segoe UI", ui-sans-serif, system-ui, sans-serif;
  color: #26384b;
  background: #f4f7fa;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  --ink: #26384b;
  --muted: #718094;
  --line: #e3eaf0;
  --surface: #fff;
  --surface-soft: #f7fafc;
  --primary: #176f70;
  --primary-dark: #12595b;
  --navy: #142a40;
  --shadow: 0 18px 48px rgba(22, 42, 63, .08);
}

* { box-sizing: border-box; }
html { min-width: 320px; scroll-behavior: smooth; }
body { min-width: 320px; min-height: 100vh; margin: 0; background: #f4f7fa; }
button, input, select, textarea { font: inherit; }
button { cursor: pointer; }
button:disabled { cursor: not-allowed; }
a { color: var(--primary); }

button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
  outline: 3px solid rgba(23, 111, 112, .25);
  outline-offset: 2px;
}

.app-shell { min-height: 100vh; background: #f4f7fa; }
.topbar {
  position: sticky;
  z-index: 20;
  top: 0;
  min-height: 76px;
  padding: 13px clamp(20px, 4vw, 48px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid rgba(218, 228, 235, .9);
  background: rgba(255, 255, 255, .94);
  box-shadow: 0 4px 18px rgba(27, 47, 67, .035);
  backdrop-filter: blur(14px);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  border: 0;
  background: transparent;
  padding: 4px 0;
  color: var(--navy);
  font-size: clamp(1.2rem, 2.4vw, 1.65rem);
  font-weight: 800;
  letter-spacing: -.045em;
}
.brand::before {
  content: "";
  width: 38px;
  height: 38px;
  flex: 0 0 38px;
  border-radius: 12px;
  background:
    radial-gradient(circle at 50% 50%, rgba(255,255,255,.92) 0 3px, transparent 3.5px),
    linear-gradient(140deg, #1d8981, #43b3a1);
  box-shadow: 0 5px 12px rgba(23, 111, 112, .22);
}
.account { display: flex; align-items: center; gap: 12px; text-align: right; }
.account-copy span { display: block; color: var(--ink); font-weight: 750; }
.account-copy small { display: block; margin-top: 3px; color: var(--muted); }
.icon-btn, .avatar { border: 0; background: transparent; }
.avatar {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border: 1px solid #d6e8e7;
  border-radius: 50%;
  background: #eaf5f3;
  color: var(--primary-dark);
  font-size: .88rem;
  font-weight: 800;
  transition: transform .18s ease, box-shadow .18s ease;
}
.avatar:hover { transform: translateY(-1px); box-shadow: 0 5px 14px rgba(23, 111, 112, .15); }

.public-nav {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: center;
  gap: 10px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: rgba(255, 255, 255, .9);
}
.public-nav button {
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: #53677a;
  padding: 10px 16px;
  font-weight: 700;
  transition: background .18s ease, color .18s ease, transform .18s ease;
}
.public-nav button:hover { background: #f0f6f7; color: var(--primary-dark); }
.public-nav .public-primary { border-color: var(--primary); background: var(--primary); color: #fff; }
.public-nav .public-primary:hover { background: var(--primary-dark); color: #fff; transform: translateY(-1px); }

.workspace { display: grid; grid-template-columns: 258px minmax(0, 1fr); min-height: calc(100vh - 76px); }
.sidebar {
  position: sticky;
  top: 76px;
  height: calc(100vh - 76px);
  min-height: 440px;
  display: flex;
  flex-direction: column;
  gap: 28px;
  overflow-y: auto;
  padding: 27px 15px 18px;
  border-right: 1px solid #20384e;
  background: linear-gradient(165deg, #18334c 0%, #142a40 54%, #102438 100%);
}
.nav-section h2 {
  margin: 0 12px 10px;
  color: #9db1c4;
  font-size: .68rem;
  font-weight: 800;
  letter-spacing: .14em;
  text-transform: uppercase;
}
.nav-item {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 3px 0;
  border: 1px solid transparent;
  border-radius: 11px;
  background: transparent;
  padding: 11px 12px;
  color: #cfdae4;
  text-align: left;
  font-size: .91rem;
  font-weight: 620;
  transition: background .18s ease, color .18s ease, transform .18s ease;
}
.nav-item:hover { background: rgba(255, 255, 255, .08); color: #fff; transform: translateX(2px); }
.nav-item.active {
  border-color: rgba(115, 210, 194, .2);
  background: linear-gradient(100deg, rgba(47, 151, 139, .3), rgba(47, 151, 139, .12));
  color: #fff;
}
.nav-item.active::before {
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: -1px;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: #63c8b7;
  content: "";
}
.nav-icon {
  width: 25px;
  height: 25px;
  display: grid;
  flex: 0 0 25px;
  place-items: center;
  border-radius: 8px;
  background: rgba(255, 255, 255, .07);
  color: #b7d1dc;
  font-size: 1rem;
}
.nav-item.active .nav-icon { background: rgba(99, 200, 183, .17); color: #8de0d1; }
.session {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: auto;
  border: 1px solid rgba(246, 165, 153, .2);
  border-radius: 11px;
  background: rgba(160, 69, 63, .14);
  padding: 12px;
  color: #f3b4aa;
  text-align: left;
  font-weight: 700;
  transition: background .18s ease;
}
.session:hover { background: rgba(160, 69, 63, .25); }

.content { width: 100%; max-width: 1640px; min-width: 0; margin: 0 auto; padding: 30px clamp(20px, 4vw, 56px); }
.breadcrumb { display: inline-flex; align-items: center; gap: 8px; margin: 0 0 18px; color: #8090a0; font-size: .78rem; font-weight: 750; letter-spacing: .075em; text-transform: uppercase; }
.breadcrumb::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #49a99b; box-shadow: 0 0 0 4px #e2f2ef; }
.panel {
  border: 1px solid #e4ebf0;
  border-radius: 20px;
  background: var(--surface);
  padding: clamp(22px, 3vw, 34px);
  box-shadow: var(--shadow);
}
.panel h1, .panel h2 { margin: 0 0 18px; color: var(--navy); letter-spacing: -.035em; }
.panel h1 { font-size: clamp(1.55rem, 2.5vw, 2rem); line-height: 1.2; }
.panel h2 { font-size: 1.2rem; }
.eyebrow { color: var(--primary); font-size: .72rem; font-weight: 850; letter-spacing: .14em; text-transform: uppercase; }
.muted { color: var(--muted); }
.grid { display: grid; gap: 18px; }
.grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.card {
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 8px 22px rgba(26, 47, 68, .045);
  transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
}
.card:hover { transform: translateY(-3px); border-color: #cbdedc; box-shadow: 0 14px 30px rgba(26, 47, 68, .09); }
.card-head { height: 9px; background: linear-gradient(90deg, #176f70, #61b7a5); }
.card-head.red { background: linear-gradient(90deg, #c36d5f, #e5a181); }
.card-body { padding: 20px; }
.card h2, .card h3 { margin: 0 0 9px; color: var(--navy); }
.card p { margin: 0 0 16px; color: var(--muted); }
.actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
.btn {
  min-height: 42px;
  border: 1px solid #d4dfe6;
  border-radius: 10px;
  background: #fff;
  padding: 9px 15px;
  color: #43586b;
  font-weight: 720;
  transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease, background .16s ease;
}
.btn:hover:not(:disabled) { transform: translateY(-1px); border-color: #a8c7c3; box-shadow: 0 5px 13px rgba(29, 66, 78, .09); }
.btn.primary { border-color: var(--primary); background: var(--primary); color: #fff; box-shadow: 0 5px 12px rgba(23, 111, 112, .15); }
.btn.primary:hover:not(:disabled) { border-color: var(--primary-dark); background: var(--primary-dark); }
.btn.success { border-color: #9cc9ae; background: #eaf6ed; color: #256443; }
.btn.danger { border-color: #f0c9c4; background: #fff5f3; color: #a9473d; }
.btn.soft { border-color: #d5e7e4; background: #edf6f5; color: #286d6b; }
.btn:disabled { opacity: .58; box-shadow: none; }

label { display: grid; gap: 7px; color: #40566a; font-size: .91rem; font-weight: 700; }
input, select, textarea {
  width: 100%;
  min-height: 44px;
  border: 1px solid #d5e0e7;
  border-radius: 10px;
  background: #fbfdfe;
  padding: 10px 12px;
  color: var(--ink);
  transition: border-color .16s ease, box-shadow .16s ease, background .16s ease;
}
input:hover, select:hover, textarea:hover { border-color: #b5c8d1; }
input:focus, select:focus, textarea:focus { border-color: #54a69b; background: #fff; box-shadow: 0 0 0 3px rgba(23, 111, 112, .09); }
input[type="checkbox"], input[type="radio"] { width: auto; min-height: 0; accent-color: var(--primary); }
textarea { min-height: 100px; resize: vertical; }
.form { display: grid; gap: 17px; max-width: 760px; }
.form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.notice { border: 1px solid #cce7dc; border-radius: 12px; background: #eff9f4; padding: 13px 16px; color: #286848; line-height: 1.5; }
.warning { border-color: #f0dfb8; background: #fff8e9; color: #76571d; }
.table-wrap { width: 100%; overflow-x: auto; border: 1px solid var(--line); border-radius: 13px; }
.table { width: 100%; border-collapse: collapse; background: #fff; }
.table th, .table td { border-bottom: 1px solid #edf1f4; padding: 13px 12px; text-align: left; vertical-align: middle; }
.table th { background: #f7fafb; color: #758597; font-size: .72rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
.table tbody tr:last-child td { border-bottom: 0; }
.table tbody tr:hover { background: #f8fbfb; }
.status { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; background: #eaf5ed; padding: 5px 10px; color: #39704e; font-size: .78rem; font-weight: 750; }
.status.inactive { background: #f1f3f5; color: #6f7b86; }
.pending-status { background: #fff4dc; color: #86621e; }
.empty-state { border: 1px dashed #d6e1e7; border-radius: 12px; background: #f8fbfc; padding: 18px; color: #758597; }
.summary-card { border: 1px solid var(--line); border-radius: 15px; background: linear-gradient(145deg, #fff, #f8fbfc); padding: 17px 19px; color: var(--muted); }
.summary-card strong { color: var(--navy); font-size: 1.7rem; letter-spacing: -.04em; }
.workspace-public {
  grid-template-columns: minmax(0, 1fr);
  min-height: calc(100vh - 132px);
  background:
    radial-gradient(ellipse at 18% 20%, rgba(109, 191, 176, .13), transparent 34%),
    radial-gradient(ellipse at 88% 84%, rgba(76, 131, 167, .11), transparent 36%),
    #f4f7fa;
}
.workspace-public .content { display: flex; flex-direction: column; justify-content: center; }
.auth { width: 100%; border-color: rgba(222, 233, 239, .95); box-shadow: 0 24px 70px rgba(25, 50, 72, .12); }
.auth h1 { margin-bottom: 24px; }
.link-button { border: 0; background: none; padding: 0; color: var(--primary); font-weight: 700; cursor: pointer; }
.link-button:hover { color: var(--primary-dark); text-decoration: underline; }
.signup-link { margin-top: 20px; color: var(--muted); }
.text-link { border: 0; background: transparent; padding: 0; color: var(--primary); font-weight: 750; text-decoration: underline; text-underline-offset: 3px; }

.session-loading, .session-error {
  min-height: 100vh;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 12px;
  padding: 24px;
  color: #526579;
  font: 600 1rem Inter, "Segoe UI", system-ui, sans-serif;
  text-align: center;
}
.session-error { background: #f4f7fa; }
.session-error h1 { color: var(--navy); }
.session-error p { max-width: 620px; }

@media (max-width: 980px) {
  .workspace { grid-template-columns: 224px minmax(0, 1fr); }
  .content { padding: 24px 20px; }
  .grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 800px) {
  .workspace { grid-template-columns: minmax(0, 1fr); }
  .sidebar {
    position: static;
    height: auto;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    border-right: 0;
    border-bottom: 1px solid #20384e;
    padding: 18px;
  }
  .session { grid-column: 1 / -1; margin-top: 0; }
  .workspace-public .content { min-height: calc(100vh - 190px); }
}
@media (max-width: 600px) {
  .topbar { min-height: 66px; padding: 11px 16px; gap: 12px; }
  .brand { gap: 9px; font-size: 1.1rem; }
  .brand::before { width: 33px; height: 33px; flex-basis: 33px; border-radius: 10px; }
  .account { gap: 8px; }
  .account-copy span { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .86rem; }
  .account-copy small { font-size: .75rem; }
  .avatar { width: 36px; height: 36px; }
  .public-nav { gap: 6px; padding: 9px 12px; }
  .public-nav button { padding: 9px 11px; font-size: .86rem; }
  .sidebar { grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 14px; }
  .session { grid-column: auto; }
  .content { padding: 18px 13px; }
  .panel { border-radius: 16px; padding: 20px 16px; }
  .grid-2, .grid-3, .form-row { grid-template-columns: minmax(0, 1fr); }
  .card-body { padding: 17px; }
  .table th, .table td { padding: 11px 10px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; animation-duration: .01ms !important; }
}
</style>




