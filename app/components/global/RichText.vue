<script lang="ts" setup>
/** Renders a description written with the editor. The only place that should use v-html */
const props = defineProps<{
  html?: string | null
}>()

const safeHtml = computed(() => sanitizeRichText(props.html))
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- sanitized by sanitizeRichText -->
  <div v-html="safeHtml" />
</template>
