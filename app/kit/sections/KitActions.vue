<script setup lang="ts">
import {
  PhCalendarBlank,
  PhLinkBreak,
  PhListChecks,
  PhMagnifyingGlass,
  PhPlus,
  PhUsers
} from "@phosphor-icons/vue"
import {
  ChoiceToggle,
  CountBadge,
  UiBadge,
  UiButton,
  UiToggleGroup,
  UiToggleGroupItem
} from "#components"
import type { ButtonVariants } from "@/components/ui/button"
import type { BadgeVariants } from "@/components/ui/badge"
import { textLink } from "@/lib/interactive"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitThemed from "../components/KitThemed.vue"

type ButtonVariant = NonNullable<ButtonVariants["variant"]>
type ButtonSize = NonNullable<ButtonVariants["size"]>

const buttonVariants: { key: ButtonVariant; label: string }[] = [
  { key: "default", label: "default" },
  { key: "secondary", label: "secondary" },
  { key: "outline", label: "outline" },
  { key: "ghost", label: "ghost" },
  { key: "link", label: "link" },
  { key: "destructive", label: "destructive" }
]

/** Icons in controls take three sizes: 24 in lg, 20 at the default size, 16 below */
const buttonSizes: { key: ButtonSize; label: string; icon: number }[] = [
  { key: "lg", label: "lg, icon 24", icon: 24 },
  { key: "default", label: "default, icon 20", icon: 20 },
  { key: "sm", label: "sm, icon 16", icon: 16 },
  { key: "xs", label: "xs, icon 16", icon: 16 },
  { key: "icon", label: "icon, 20", icon: 20 },
  { key: "icon-sm", label: "icon-sm, 16", icon: 16 },
  { key: "icon-xs", label: "icon-xs, 16", icon: 16 }
]

const badgeVariants: NonNullable<BadgeVariants["variant"]>[] = [
  "default",
  "secondary",
  "destructive",
  "outline",
  "warning"
]

const textLinkRows = [{ key: "textLink", label: "textLink" }]

const toggleVariants = [
  { key: "default", label: "default" },
  { key: "outline", label: "outline" }
] as const

const toggleSizes = ["sm", "default", "lg"] as const

const visibility = ref<"public" | "private">("private")
const visibilities = [
  { value: "private", label: "Private" },
  { value: "public", label: "Public" }
] as const
</script>

<template>
  <KitSection
    id="actions"
    title="Actions"
    description="Buttons, badges and toggle groups (app/components/ui, styles from app/lib/interactive.ts)."
  >
    <KitMatrix :rows="buttonVariants" caption="Button variants">
      <template #default="{ row, has }">
        <UiButton :variant="row.key" :disabled="has('disabled')">Save</UiButton>
      </template>
    </KitMatrix>

    <KitMatrix :rows="textLinkRows" :states="['default', 'hover', 'focus']" caption="Text link">
      <template #default>
        <p class="text-sm">
          An event of the calendar <a href="#actions" :class="textLink">Annales de Vel</a>.
        </p>
      </template>
    </KitMatrix>

    <KitMatrix
      :rows="buttonSizes"
      :states="['default', 'outline', 'secondary', 'ghost']"
      caption="Button sizes (columns are variants)"
    >
      <template #default="{ row, state }">
        <UiButton
          :variant="state as ButtonVariant"
          :size="row.key"
          :aria-label="row.key.startsWith('icon') ? 'Add' : undefined"
        >
          <PhPlus :size="row.icon" />
          <template v-if="!row.key.startsWith('icon')">Add</template>
        </UiButton>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Badge</h3>
      <KitThemed>
        <div class="flex flex-wrap items-center gap-3">
          <KitSpecimen v-for="variant in badgeVariants" :key="variant">
            <UiBadge :variant="variant">{{ variant }}</UiBadge>
          </KitSpecimen>
          <KitSpecimen v-for="variant in badgeVariants" :key="`${variant}-icon`">
            <UiBadge :variant="variant">
              <PhCalendarBlank size="14" class="mr-1" aria-hidden="true" />
              {{ variant }}
            </UiBadge>
          </KitSpecimen>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Count badge, and the search shortcut</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        <code>CountBadge</code> on an icon button, in the warning colours, and
        <code>inline</code> after a label (a tab's count, or the events to fix on the "Manage
        events" button, read by screen readers). The search button shows its key
        (<code>search-slash</code>) in the button's own colour.
      </p>
      <KitThemed>
        <div class="flex flex-wrap items-center gap-6">
          <UiButton variant="secondary" size="icon" class="relative" aria-label="3 orphaned events">
            <PhLinkBreak size="20" weight="light" />
            <CountBadge :count="3" />
          </UiButton>
          <UiButton
            variant="secondary"
            size="icon"
            class="relative"
            aria-label="128 orphaned events"
          >
            <PhLinkBreak size="20" weight="light" />
            <CountBadge :count="128" />
          </UiButton>
          <span class="inline-flex items-center text-sm font-medium">
            Reports
            <CountBadge :count="7" inline />
          </span>
          <span class="inline-flex items-center text-sm font-medium">
            Taken down
            <CountBadge :count="128" inline />
          </span>
          <UiButton variant="outline" size="xs" class="gap-1.5">
            <PhListChecks size="16" aria-hidden="true" />
            <span class="inline-flex items-center">
              Manage events
              <CountBadge :count="2" inline />
            </span>
          </UiButton>
          <UiButton search-slash>Search</UiButton>
          <UiButton search-slash variant="outline">Search</UiButton>
        </div>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="[...toggleVariants]"
      :states="['default', 'on', 'hover', 'on+hover', 'active', 'focus', 'disabled', 'on+disabled']"
      caption="Toggle group item"
      stack
    >
      <template #default="{ row, has }">
        <UiToggleGroup
          type="single"
          :variant="row.key"
          :model-value="has('on') ? 'events' : undefined"
          :disabled="has('disabled')"
          aria-label="Search for"
        >
          <UiToggleGroupItem value="events">Events</UiToggleGroupItem>
        </UiToggleGroup>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Choice (one option always stays on)</h3>
      <KitThemed v-slot="{ theme }">
        <ChoiceToggle
          v-model="visibility"
          :options="visibilities"
          item-test-id="kit-choice"
          class="justify-self-start"
          :aria-label="`Visibility, ${theme}`"
        />
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Toggle group (live)</h3>
      <KitThemed>
        <div class="flex flex-col items-start gap-4">
          <UiToggleGroup
            v-for="size in toggleSizes"
            :key="size"
            type="single"
            variant="outline"
            :size="size"
            default-value="add"
            :aria-label="`Operation, size ${size}`"
          >
            <UiToggleGroupItem value="add">Add ({{ size }})</UiToggleGroupItem>
            <UiToggleGroupItem value="subtract">Subtract</UiToggleGroupItem>
          </UiToggleGroup>
          <UiToggleGroup type="single" default-value="events" aria-label="Search for">
            <UiToggleGroupItem value="events" aria-label="Events only">
              <PhCalendarBlank size="18" />
            </UiToggleGroupItem>
            <UiToggleGroupItem value="characters" aria-label="Characters only">
              <PhUsers size="18" />
            </UiToggleGroupItem>
            <UiToggleGroupItem value="all" aria-label="Everything">
              <PhMagnifyingGlass size="18" />
            </UiToggleGroupItem>
          </UiToggleGroup>
        </div>
      </KitThemed>
    </div>
  </KitSection>
</template>
