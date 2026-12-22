<script setup lang="ts">
import type { ModerationHistoryEntry } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"

defineProps<{ entry: Pick<ModerationHistoryEntry, "target" | "owner"> }>()
</script>

<template>
  <NuxtLink
    v-if="entry.target === 'account' && entry.owner?.id"
    :to="`/admin/accounts/${entry.owner.id}`"
    :class="textLink"
    data-testid="see-account"
  >
    {{ $t("admin.account.see") }}
  </NuxtLink>
</template>
