<script setup lang="ts">
import { PhMegaphone, PhX } from "@phosphor-icons/vue"

const RELOAD_EVERY = 5 * 60 * 1000

const { locale } = useI18n()
const { announcement, refresh } = useAnnouncement()

const closedId = useCookie<number | null>("tttools_announcement", {
  default: () => null,
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax"
})

const shown = computed(() =>
  announcement.value?.id === closedId.value ? null : announcement.value
)
const html = computed(() => (locale.value === "fr" ? shown.value?.textFr : shown.value?.textEn))

function close() {
  if (shown.value) closedId.value = shown.value.id
}

const visibility = useDocumentVisibility()

watch(visibility, (state) => {
  if (state === "visible") refresh()
})
useIntervalFn(() => {
  if (visibility.value === "visible") refresh()
}, RELOAD_EVERY)
</script>

<template>
  <div aria-live="polite" class="shrink-0" data-testid="announcement-region">
    <section
      v-if="shown"
      :aria-label="$t('ui.announcement.label')"
      class="flex items-start gap-2 bg-primary py-1.5 pr-2 pl-4 text-sm text-primary-foreground md:pr-4 md:pl-11"
      data-testid="announcement"
    >
      <div class="flex min-w-0 flex-1 gap-2 py-1 md:justify-center">
        <PhMegaphone size="18" class="mt-px shrink-0" aria-hidden="true" />
        <RichText
          :html
          class="min-w-0 wrap-anywhere [&_a]:rounded-sm [&_a]:underline [&_a]:underline-offset-4 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-current"
          data-testid="announcement-text"
        />
      </div>
      <UiButton
        variant="ghost"
        size="icon-xs"
        class="shrink-0 hover:bg-primary-hover hover:text-primary-foreground active:bg-primary-pressed"
        :aria-label="$t('ui.announcement.close')"
        data-testid="announcement-close"
        @click="close"
      >
        <PhX size="16" weight="bold" aria-hidden="true" />
      </UiButton>
    </section>
  </div>
</template>
