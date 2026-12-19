<script setup lang="ts">
/**
 * A 375px wide frame for components that lay themselves out on their own width (container
 * queries). The type scale switches on the viewport, so the frame sets the phone sizes itself:
 * they copy the `width < 48rem` block of `app/assets/_typography.css`.
 */
const phoneType = {
  "--text-section": "1.375rem",
  "--text-title": "2.125rem",
  "--text-display": "2.5rem"
}
</script>

<template>
  <div class="w-full max-w-[375px]" :style="phoneType" data-testid="kit-phone-frame">
    <slot />
  </div>
</template>
