<script setup lang="ts">
import type { BanReason } from "@@/models/Moderation"

defineProps<{ reasons: BanReason[] }>()
</script>

<template>
  <ul class="flex flex-wrap gap-1.5">
    <li v-for="reason in reasons" :key="reason" class="flex">
      <UiBadge variant="destructive">{{ $t(`report.reasons.${reason}`) }}</UiBadge>
    </li>
  </ul>
</template>
