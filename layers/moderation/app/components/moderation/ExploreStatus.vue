<script lang="ts" setup>
import { PhClock, PhEyeSlash, PhShieldCheck } from "@phosphor-icons/vue"
import { formatDay } from "../../utils/moderationTime"

const { locale } = useI18n()
const { activeCalendar, isReadOnly } = storeToRefs(useCalendar())

const status = computed(() => {
  const calendar = activeCalendar.value
  if (isReadOnly.value || !calendar?.isPublic) return null
  if (!calendar.listOnExplore) return "off"
  const reviewStatus = calendar.moderation?.reviewStatus
  return reviewStatus === "pending" || reviewStatus === "approved" ? reviewStatus : null
})
const listedSince = computed(() =>
  formatDay(activeCalendar.value?.moderation?.reviewedAt, locale.value)
)
</script>

<template>
  <section
    v-if="status"
    class="grid gap-2 border-t border-border pt-4"
    aria-labelledby="options-explore-label"
    data-testid="options-explore"
  >
    <h3 id="options-explore-label" class="text-sm font-medium">
      {{ $t("moderationNotice.explore.title") }}
    </h3>
    <p class="flex items-start gap-2 text-sm">
      <PhClock v-if="status === 'pending'" size="18" class="mt-0.5 shrink-0" aria-hidden="true" />
      <PhEyeSlash
        v-else-if="status === 'off'"
        size="18"
        class="mt-0.5 shrink-0"
        aria-hidden="true"
      />
      <PhShieldCheck v-else size="18" class="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        <template v-if="status === 'pending'">
          {{ $t("moderationNotice.explore.waiting") }}
        </template>
        <template v-else-if="status === 'off'">
          {{ $t("moderationNotice.explore.notListed") }}
        </template>
        <template v-else-if="listedSince">
          {{ $t("moderationNotice.explore.listedSince", { date: listedSince }) }}
        </template>
        <template v-else>{{ $t("moderationNotice.explore.listed") }}</template>
      </span>
    </p>
  </section>
</template>
