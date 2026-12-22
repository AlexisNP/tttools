<script setup lang="ts">
const route = useRoute()
const hasFooter = computed(() => !!route.meta.publicFooter)
</script>

<template>
  <div class="h-full grid md:grid-cols-[auto_1fr] bg-background transition-colors">
    <Sidebar />

    <main class="wrapper max-h-screen transition-all overflow-y-auto">
      <div :class="hasFooter ? 'grid min-h-full grid-cols-1 grid-rows-[1fr_auto]' : 'contents'">
        <slot />
        <PublicFooter v-if="hasFooter" />
      </div>
    </main>
  </div>
</template>
