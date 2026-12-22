<script setup lang="ts">
import type { ModerationHistoryLine, Person } from "@@/models/Moderation"

const { decision, name } = defineProps<{
  decision: (ModerationHistoryLine & { actor: Person | null }) | null
  name: string | undefined
}>()

const { t } = useI18n()
const user = useSupabaseUser()
const { actionSentence } = useModerationText()

const lastSeen = decision?.id ?? 0
const shown = computed(() =>
  decision && decision.id > lastSeen && decision.actor?.id !== user.value?.sub ? decision : null
)
</script>

<template>
  <div role="status">
    <WarningNote v-if="shown" class="mt-4" data-testid="other-decision">
      <p>{{ actionSentence(shown, name) }}</p>
      <p>{{ t("admin.detail.otherDecision") }}</p>
    </WarningNote>
  </div>
</template>
