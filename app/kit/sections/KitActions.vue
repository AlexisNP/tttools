<script setup lang="ts">
import { PhCalendarBlank, PhMagnifyingGlass, PhPlus, PhUsers } from "@phosphor-icons/vue"
import { UiBadge, UiButton, UiToggleGroup, UiToggleGroupItem } from "#components"
import type { ButtonVariants } from "@/components/ui/button"
import type { BadgeVariants } from "@/components/ui/badge"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitSpecimen from "../components/KitSpecimen.vue"
import KitThemed from "../components/KitThemed.vue"
import { RED_FILL } from "../knownIssues"

type ButtonVariant = NonNullable<ButtonVariants["variant"]>
type ButtonSize = NonNullable<ButtonVariants["size"]>

const buttonVariants: { key: ButtonVariant; label: string }[] = [
  { key: "default", label: "default" },
  { key: "secondary", label: "secondary" },
  { key: "outline", label: "outline" },
  { key: "ghost", label: "ghost" },
  { key: "link", label: "link" },
  { key: "destructive", label: "destructive" },
  { key: "outline-destructive", label: "outline-destructive" },
  { key: "gradient", label: "gradient (QuickCreateEvent)" }
]

const buttonSizes: { key: ButtonSize; label: string }[] = [
  { key: "lg", label: "lg" },
  { key: "default", label: "default" },
  { key: "sm", label: "sm" },
  { key: "xs", label: "xs" },
  { key: "icon", label: "icon" },
  { key: "icon-sm", label: "icon-sm" },
  { key: "icon-xs", label: "icon-xs" }
]

const buttonIssues = Object.fromEntries(
  [
    "destructive:default",
    "destructive:hover",
    "destructive:focus",
    "destructive:active",
    "outline-destructive:hover"
  ].map((cell) => [cell, RED_FILL])
)

const badgeVariants: NonNullable<BadgeVariants["variant"]>[] = [
  "default",
  "secondary",
  "destructive",
  "outline"
]

const toggleVariants = [
  { key: "default", label: "default" },
  { key: "outline", label: "outline" }
] as const

const toggleSizes = ["sm", "default", "lg"] as const
</script>

<template>
  <KitSection
    id="actions"
    title="Actions"
    description="Buttons, badges and toggle groups (app/components/ui, styles from app/lib/interactive.ts)."
  >
    <KitMatrix :rows="buttonVariants" caption="Button variants" :known-issues="buttonIssues">
      <template #default="{ row, has }">
        <UiButton :variant="row.key" :disabled="has('disabled')">Save</UiButton>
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
          <PhPlus size="18" />
          <template v-if="!row.key.startsWith('icon')">Add</template>
        </UiButton>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Badge</h3>
      <KitThemed>
        <div class="flex flex-wrap items-center gap-3">
          <KitSpecimen
            v-for="variant in badgeVariants"
            :key="variant"
            :known-issue="variant === 'destructive' ? RED_FILL : undefined"
          >
            <UiBadge :variant="variant">{{ variant }}</UiBadge>
          </KitSpecimen>
          <KitSpecimen
            v-for="variant in badgeVariants"
            :key="`${variant}-icon`"
            :known-issue="variant === 'destructive' ? RED_FILL : undefined"
          >
            <UiBadge :variant="variant">
              <PhCalendarBlank size="14" class="mr-1" aria-hidden="true" />
              {{ variant }}
            </UiBadge>
          </KitSpecimen>
        </div>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="[...toggleVariants]"
      :states="['default', 'on', 'hover', 'on+hover', 'focus', 'disabled', 'on+disabled']"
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
