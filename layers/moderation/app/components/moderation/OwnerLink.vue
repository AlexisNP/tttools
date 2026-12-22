<script setup lang="ts">
import { personName, type Person } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"

defineProps<{ id?: string | null; person?: Person | null }>()
</script>

<template>
  <NuxtLink
    v-if="id && personName(person)"
    :to="`/admin/accounts/${id}`"
    :class="[textLink, 'wrap-anywhere']"
    data-testid="owner-link"
    >{{ personName(person) }}</NuxtLink
  >
  <span v-else>{{ personName(person) || $t("admin.detail.unknownOwner") }}</span>
</template>
