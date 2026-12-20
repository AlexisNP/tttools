<template>
  <div class="wrapper max-h-screen h-full transition-all overflow-y-auto">
    <div class="grain grid min-h-full grid-rows-[auto_1fr_auto]">
      <Navbar />

      <main>
        <slot />
      </main>

      <PublicFooter />
    </div>
  </div>
</template>
