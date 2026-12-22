<script setup lang="ts">
useModerationLive()
</script>

<template>
  <div class="h-full grid md:grid-cols-[auto_1fr] bg-background transition-colors">
    <Sidebar />

    <main class="wrapper max-h-screen transition-all overflow-y-auto">
      <div class="grid min-h-full grid-rows-[1fr_auto]">
        <slot />
        <PublicFooter />
      </div>
    </main>
  </div>
</template>
