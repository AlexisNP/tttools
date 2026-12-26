<script lang="ts" setup>
import type { ContentTarget } from "@@/models/Moderation"

const { setReviewRequested } = useCalendar()
const { activeCalendar, isReadOnly } = storeToRefs(useCalendar())

const notices = computed(() => {
  const calendar = activeCalendar.value
  if (!calendar || isReadOnly.value) return []

  const { moderation, worldModeration } = calendar
  const isNotListed =
    calendar.isPublic && calendar.listOnExplore && moderation?.reviewStatus === "rejected"
  return [
    ...(calendar.worldId && worldModeration?.hiddenAt
      ? [
          {
            target: "world" as ContentTarget,
            targetId: calendar.worldId,
            moderation: worldModeration
          }
        ]
      : []),
    ...(moderation && (moderation.hiddenAt || isNotListed)
      ? [{ target: "calendar" as ContentTarget, targetId: calendar.id, moderation }]
      : [])
  ]
})
</script>

<template>
  <div v-if="notices.length" class="grid max-w-3xl gap-3">
    <ModerationNotice
      v-for="notice in notices"
      :key="notice.target"
      v-bind="notice"
      @requested="(at) => setReviewRequested(notice.target, notice.targetId, at)"
    />
  </div>
</template>
