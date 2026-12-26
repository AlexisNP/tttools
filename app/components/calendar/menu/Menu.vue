<script lang="ts" setup>
import { PhCalendarDots, PhEye } from "@phosphor-icons/vue"
import { useCalendar } from "@/stores/CalendarStore"

const { setGuestPreview } = useCalendar()
const { openSidebar } = useUiStore()
const { activeCalendar, isReadOnly, isGuestPreview } = storeToRefs(useCalendar())

const route = useRoute()
const hasMenuButton = computed(() => route.meta.calendarSidebar === "id")
</script>

<template>
  <header class="md:mt-2 grid gap-1 md:gap-4 border-border border-b transition-colors">
    <div
      v-if="isReadOnly && activeCalendar"
      class="px-5 max-md:pb-2 md:px-8 lg:hidden"
      data-testid="calendar-caption"
    >
      <p class="font-bold wrap-anywhere">{{ activeCalendar.name }}</p>
      <i18n-t
        v-if="activeCalendar.gmId"
        keypath="profile.by"
        tag="p"
        scope="global"
        class="text-sm text-muted-foreground"
      >
        <template #author>
          <AuthorLink :id="activeCalendar.gmId" :name="activeCalendar.authorName" />
        </template>
      </i18n-t>
    </div>

    <div class="px-5 md:px-8 flex items-center justify-between gap-2">
      <menu class="flex items-center gap-1 md:gap-2">
        <!-- Below lg, the sidebar's date tools are in a sheet: they open from here -->
        <li class="lg:hidden" :class="{ 'max-md:hidden': hasMenuButton }">
          <UiButton
            variant="outline"
            size="icon"
            class="max-md:size-7"
            :aria-label="$t('entity.calendar.sidebar.open')"
            data-testid="calendar-sidebar-open"
            @click="openSidebar('lg')"
          >
            <PhCalendarDots class="size-4 md:size-5" />
          </UiButton>
        </li>
        <li v-if="!isReadOnly" class="max-md:absolute">
          <LazyCalendarDialogQuickCreateEvent />
        </li>
        <!-- Lined up with the sub-navigation, or set apart from the new event button -->
        <li :class="{ 'md:ml-2': !isReadOnly }">
          <CalendarCurrentDate />
        </li>
      </menu>

      <menu class="flex items-center gap-2">
        <li>
          <CalendarSearchCTA />
        </li>
        <!-- Below md, orphaned events and the calendar edit are in the options menu -->
        <li v-if="!isReadOnly" class="max-md:hidden empty:hidden">
          <ClientOnly>
            <CalendarOrphansCTA />
            <template #fallback />
          </ClientOnly>
        </li>
        <li v-if="!isReadOnly" class="max-md:hidden">
          <CalendarEditCTA />
        </li>
        <li>
          <CalendarOptionsCTA />
        </li>
      </menu>
    </div>

    <!-- The GM sees the calendar as visitors do: said here, with the way back -->
    <div
      v-if="isGuestPreview && !isReadOnly"
      class="mx-5 md:mx-8 flex items-center gap-2 rounded-md border border-dashed px-3 py-1.5"
      data-testid="guest-preview"
    >
      <PhEye size="18" weight="fill" class="shrink-0" aria-hidden="true" />
      <p class="grow text-sm">{{ $t("entity.calendar.guestPreview.notice") }}</p>
      <UiButton
        size="sm"
        variant="secondary"
        class="shrink-0"
        data-testid="guest-preview-stop"
        @click="setGuestPreview(false)"
      >
        {{ $t("entity.calendar.guestPreview.stop") }}
      </UiButton>
    </div>

    <div class="mx-5 md:mx-8">
      <CalendarMenuSubnav />
    </div>
  </header>
</template>
