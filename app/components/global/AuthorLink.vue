<script lang="ts" setup>
import { textLink } from "@/lib/interactive"

defineProps<{ id: string; name?: string | null }>()
</script>

<template>
  <NuxtLink :to="`/users/${id}`" :class="[textLink, 'wrap-anywhere']" data-testid="author-link">
    {{ name || $t("profile.unnamed") }}
  </NuxtLink>
</template>
