<script lang="ts" setup>
import { PhLink } from "@phosphor-icons/vue"
import type { SidebarTab } from "@/stores/CalendarStore"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const route = useRoute()
const { t } = useI18n()
const { toast } = useToast()
const { getShareUrl, getFormattedDateTitle } = useCalendar()
const { activeCalendar, isReadOnly, sidebarDate, sidebarTab, hasCharacterAges } =
  storeToRefs(useCalendar())

/**
 * The page's calendar, once loaded: not the last calendar viewed while the page's own is still
 * loading, or when it is not found
 */
const calendar = computed(() => {
  const key = route.meta.calendarSidebar
  const loaded = activeCalendar.value
  if (!key || !loaded || loaded.datesOnly) return null
  return String(loaded[key]) === String(route.params.id) ? loaded : null
})

const tabs = computed<SidebarTab[]>(() =>
  hasCharacterAges.value ? ["date", "math", "ages"] : ["date", "math"]
)
const activeTab = computed<SidebarTab>({
  get: () => (tabs.value.includes(sidebarTab.value) ? sidebarTab.value : "date"),
  set: (tab) => {
    sidebarTab.value = tab
  }
})

/** Copies the link to the public page, opened on the sidebar's date */
async function copyUrl() {
  const date = sidebarDate.value
  const url = getShareUrl(date)
  // Async, so that a missing clipboard (an insecure page) rejects rather than throws
  const { error } = await tryCatch(
    (async () => {
      if (!url) throw new Error("No link to the calendar")
      await navigator.clipboard.writeText(url)
    })()
  )

  toast(
    error
      ? {
          title: t("entity.calendar.sidebar.copyError"),
          variant: "destructive",
          duration: ToastLifetime.MEDIUM
        }
      : {
          title: t("entity.calendar.sidebar.copied", { date: getFormattedDateTitle(date, true) }),
          duration: ToastLifetime.SHORT
        }
  )
}
</script>

<template>
  <section
    v-if="calendar"
    class="grid gap-4 content-start"
    :aria-label="t('entity.calendar.sidebar.label')"
    data-testid="calendar-sidebar"
  >
    <header class="grid gap-1 text-center">
      <h2 class="text-2xl font-bold wrap-anywhere" data-testid="calendar-sidebar-name">
        {{ calendar.name }}
      </h2>
      <i18n-t
        v-if="isReadOnly && calendar.gmId"
        keypath="profile.by"
        tag="p"
        scope="global"
        class="text-sm text-muted-foreground"
        data-testid="calendar-sidebar-author"
      >
        <template #author>
          <AuthorLink :id="calendar.gmId" :name="calendar.authorName" />
        </template>
      </i18n-t>
    </header>

    <div class="grid gap-1.5 justify-items-start">
      <UiButton
        variant="outline"
        size="xs"
        class="gap-1.5"
        data-testid="calendar-sidebar-copy-url"
        @click="copyUrl"
      >
        <PhLink size="16" aria-hidden="true" />
        {{ t("entity.calendar.sidebar.copyUrl") }}
      </UiButton>
      <!-- Only its GM sees a calendar guests cannot open: the link is theirs alone for now -->
      <p
        v-if="!calendar.isPublic"
        class="text-xs text-muted-foreground"
        data-testid="calendar-sidebar-draft-hint"
      >
        {{
          t(
            calendar.moderation?.hiddenAt || calendar.worldModeration?.hiddenAt
              ? "moderationNotice.linkHint"
              : "entity.calendar.sidebar.draftHint"
          )
        }}
      </p>
      <CalendarManageEventsCTA v-if="!isReadOnly" />
    </div>

    <UiTabs v-model="activeTab">
      <UiTabsList
        class="grid w-full h-auto gap-1"
        :class="hasCharacterAges ? 'grid-cols-[1fr_auto_1fr]' : 'grid-cols-2'"
      >
        <UiTabsTrigger
          v-for="tab in tabs"
          :key="tab"
          :value="tab"
          class="h-full whitespace-normal px-1.5 leading-tight"
          :data-testid="`calendar-sidebar-tab-${tab}`"
        >
          {{ t(`entity.calendar.sidebar.tabs.${tab}`) }}
        </UiTabsTrigger>
      </UiTabsList>

      <UiTabsContent value="date" class="mt-4">
        <CalendarSidebarDateTab />
      </UiTabsContent>
      <UiTabsContent value="math" class="mt-4">
        <CalendarSidebarMathTab />
      </UiTabsContent>
      <UiTabsContent v-if="hasCharacterAges" value="ages" class="mt-4">
        <CalendarSidebarAgesTab />
      </UiTabsContent>
    </UiTabs>
  </section>
</template>
