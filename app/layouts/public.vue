<template>
  <div class="wrapper max-h-screen h-full transition-all overflow-y-auto">
    <!-- The grain sits on this inner block: on the scrolling wrapper it would cover only the first screen. -->
    <div class="grain grid min-h-full grid-rows-[auto_1fr_auto]">
      <Navbar />

      <main>
        <slot />
      </main>

      <PublicFooter />
    </div>
  </div>
</template>
