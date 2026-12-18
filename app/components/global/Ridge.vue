<script setup lang="ts">
/**
 * The ridge, the brand's one picture: three sea-green mountain bands. It stretches to fill its
 * box, so the box sets its proportions. The hero's foot fades into the paper below it.
 */
const { variant = "hero" } = defineProps<{ variant?: "hero" | "foot" }>()
</script>

<template>
  <svg
    v-if="variant === 'hero'"
    viewBox="0 0 1168 600"
    preserveAspectRatio="none"
    aria-hidden="true"
    focusable="false"
    class="block size-full"
  >
    <path
      d="M0 450 L120 390 L210 420 L330 340 L430 390 L520 360 L640 420 L760 350 L880 400 L1000 330 L1168 390 L1168 600 L0 600 Z"
      fill="var(--ridge-1)"
    />
    <path
      d="M0 500 L90 470 L200 510 L300 450 L420 500 L560 440 L680 510 L800 470 L930 520 L1060 450 L1168 490 L1168 600 L0 600 Z"
      fill="var(--ridge-2)"
    />
    <path
      d="M0 560 L140 520 L260 560 L380 530 L520 580 L640 540 L780 580 L920 540 L1050 570 L1168 540 L1168 600 L0 600 Z"
      fill="var(--ridge-3)"
    />
    <rect x="0" y="470" width="1168" height="130" fill="var(--background)" opacity="0.55" />
    <rect x="0" y="505" width="1168" height="95" fill="var(--background)" />
  </svg>
  <svg
    v-else
    viewBox="0 0 560 80"
    preserveAspectRatio="none"
    aria-hidden="true"
    focusable="false"
    class="block h-18 w-full"
  >
    <path
      d="M0 40 L60 22 L110 32 L170 10 L230 28 L290 18 L350 34 L420 14 L490 30 L560 20 L560 80 L0 80 Z"
      fill="var(--ridge-1)"
    />
    <path
      d="M0 55 L70 42 L140 58 L210 36 L290 56 L370 40 L450 60 L520 44 L560 52 L560 80 L0 80 Z"
      fill="var(--ridge-2)"
    />
    <path
      d="M0 70 L90 60 L180 72 L270 62 L360 74 L450 64 L560 70 L560 80 L0 80 Z"
      fill="var(--ridge-3)"
    />
  </svg>
</template>
