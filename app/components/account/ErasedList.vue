<script lang="ts" setup>
import type { AccountCounts } from "@@/models/Account"

const { counts } = defineProps<{ counts: AccountCounts }>()

const COUNTED = ["worlds", "calendars", "events", "characters", "banners", "portraits"] as const
const held = computed(() => COUNTED.filter((key) => counts[key] > 0))
</script>

<template>
  <ul class="grid list-disc gap-1.5 pl-5 text-sm" data-testid="account-erased">
    <li v-for="key in held" :key="key">{{ $t(`account.count.${key}`, counts[key]) }}</li>
    <li>{{ $t("account.delete.later.identity") }}</li>
    <li>{{ $t("account.delete.later.reports") }}</li>
  </ul>
</template>
