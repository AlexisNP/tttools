<script setup lang="ts">
import type { ModerationHistoryLine } from "@@/models/Moderation"

defineProps<{ entry: Pick<ModerationHistoryLine, "action" | "note"> }>()
</script>

<template>
  <p
    v-if="entry.note && entry.action === 'remove_name'"
    class="max-w-prose border-l-2 border-border pl-3 text-sm wrap-anywhere"
    data-testid="removed-name"
  >
    {{ $t("admin.account.nameWas", { name: entry.note }) }}
  </p>
  <RichText
    v-else-if="entry.note"
    class="content max-w-prose border-l-2 border-border pl-3 text-sm"
    :html="entry.note"
  />
</template>
