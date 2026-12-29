<script setup lang="ts">
import {
  PhCalendarBlank,
  PhCaretRight,
  PhCheck,
  PhGear,
  PhInfo,
  PhList,
  PhPencilSimple,
  PhTranslate,
  PhTrash
} from "@phosphor-icons/vue"
import {
  ColumnFilter,
  UiAlertDialog,
  UiAlertDialogContent,
  UiAlertDialogDescription,
  UiAlertDialogTitle,
  UiAlertDialogTrigger,
  UiButton,
  UiCommand,
  UiCommandEmpty,
  UiCommandGroup,
  UiCommandInput,
  UiCommandItem,
  UiDialog,
  UiDialogContent,
  UiDialogDescription,
  UiDialogFooter,
  UiDialogHeader,
  UiDialogTitle,
  UiDialogTrigger,
  UiDropdownMenu,
  UiDropdownMenuContent,
  UiDropdownMenuGroup,
  UiDropdownMenuItem,
  UiDropdownMenuLabel,
  UiDropdownMenuSeparator,
  UiDropdownMenuSub,
  UiDropdownMenuSubContent,
  UiDropdownMenuSubTrigger,
  UiDropdownMenuTrigger,
  UiInput,
  UiLabel,
  UiPopover,
  UiPopoverContent,
  UiPopoverTrigger,
  UiSheet,
  UiSheetContent,
  UiSheetHeader,
  UiSheetTrigger,
  UiSwitch,
  UiTooltip,
  UiTooltipContent,
  UiTooltipProvider,
  UiTooltipTrigger
} from "#components"
import { itemBase, itemDestructive, itemDisabled, itemHighlight } from "@/lib/interactive"
import { cn } from "@/lib/utils"
import KitCommandList from "../components/KitCommandList.vue"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const pinned = ref(false)
const popoverOpen = ref(false)
const tooltipOpen = ref(false)
const menuOpen = ref(false)
watch(pinned, (value) => {
  popoverOpen.value = value
  tooltipOpen.value = value
  menuOpen.value = value
})

/** While pinned, the overlays stay open whatever gets the focus or the clicks */
function keepPinned(event: Event) {
  if (pinned.value) event.preventDefault()
}

const dialogOpen = ref(false)
const alertOpen = ref(false)
const language = ref("en")

/**
 * Menu items as `UiDropdownMenuItem` renders them: merged with `cn`, as its `class` prop is.
 * Reka sets the attributes itself.
 */
const itemClass = ["px-2 py-1.5 gap-[1ch]", itemBase, itemHighlight, itemDisabled]
const itemRows = [
  { key: "item", label: "item" },
  { key: "destructive", label: "destructive item (itemDestructive)" }
]

const categories = ["Feasts", "Wars", "Births", "Deaths"]
const selectedCategories = ref<string[]>(["Wars"])

const typeGroup = {
  key: "types",
  heading: "Types",
  options: [
    { value: "world", label: "Worlds" },
    { value: "calendar", label: "Calendars" },
    { value: "event", label: "Events" }
  ]
}
const reasonGroup = {
  key: "reasons",
  heading: "Reasons",
  options: [
    { value: "spam", label: "Spam or advertising" },
    { value: "hateful", label: "Hateful or harassing" },
    { value: "copyright", label: "Someone else's work" },
    { value: "other", label: "Something else" }
  ]
}
const filteredTypes = ref<string[]>([])
const filteredReasons = ref<string[]>(["spam"])
const phoneFilter = ref<string[]>([])
const funnelRows = [
  { key: "empty", label: "nothing chosen", chosen: [] as string[] },
  { key: "filtered", label: "a value chosen", chosen: ["event"] }
]

/** Parts of the primitives no screen of the app uses: left out of the kit */
const unusedParts = [
  "UiCommandDialog",
  "UiCommandShortcut",
  "UiCommandSeparator",
  "UiDialogScrollContent",
  "UiDialogClose",
  "UiDropdownMenuCheckboxItem",
  "UiDropdownMenuRadioGroup / RadioItem",
  "UiDropdownMenuShortcut",
  "UiDropdownMenuArrow",
  "UiSheetTitle",
  "UiSheetFooter",
  "UiToastAction",
  "UiBreadcrumbEllipsis",
  "UiCardDescription",
  "UiSelectLabel",
  "UiSelectSeparator"
]
</script>

<template>
  <KitSection
    id="overlays"
    title="Overlays"
    description="Dialogs, sheet, popover, tooltip, menu, command and the column filter. Overlays open at the end of the page, so they follow the page's mode (the light one in Both)."
  >
    <div class="space-y-3">
      <div class="flex items-center gap-2">
        <UiSwitch id="kit-pin-overlays" v-model="pinned" data-testid="kit-pin-overlays" />
        <UiLabel for="kit-pin-overlays">Pin open: popover, tooltip and menu together</UiLabel>
      </div>

      <div class="flex min-h-96 flex-wrap items-start gap-x-48 gap-y-8 rounded-lg border p-4 pt-14">
        <UiPopover v-model:open="popoverOpen">
          <UiPopoverTrigger as-child>
            <UiButton variant="outline">Popover</UiButton>
          </UiPopoverTrigger>
          <UiPopoverContent
            align="start"
            @focus-outside="keepPinned"
            @interact-outside="keepPinned"
            @open-auto-focus="keepPinned"
          >
            <div class="space-y-3 text-sm">
              <p class="font-semibold">Market day</p>
              <p class="text-muted-foreground">3 Secundo 5, in the main square.</p>
              <UiButton size="sm" variant="secondary">
                <PhPencilSimple size="16" />
                Edit
              </UiButton>
            </div>
          </UiPopoverContent>
        </UiPopover>

        <UiTooltipProvider :delay-duration="250">
          <UiTooltip v-model:open="tooltipOpen">
            <UiTooltipTrigger as-child>
              <UiButton variant="outline" size="icon-sm" aria-label="Previous event">
                <PhInfo size="18" />
              </UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent @pointer-down-outside="keepPinned">Previous event</UiTooltipContent>
          </UiTooltip>
        </UiTooltipProvider>

        <UiDropdownMenu v-model:open="menuOpen" :modal="false">
          <UiDropdownMenuTrigger as-child>
            <UiButton variant="outline" size="icon" aria-label="Calendar actions">
              <PhList size="20" />
            </UiButton>
          </UiDropdownMenuTrigger>
          <UiDropdownMenuContent
            align="start"
            @focus-outside="keepPinned"
            @interact-outside="keepPinned"
          >
            <UiDropdownMenuLabel>Calendar</UiDropdownMenuLabel>
            <UiDropdownMenuGroup>
              <UiDropdownMenuItem class="flex items-center gap-[1ch]">
                <PhPencilSimple size="18" />
                Edit the calendar
              </UiDropdownMenuItem>
              <UiDropdownMenuItem class="flex items-center gap-[1ch]" disabled>
                <PhCalendarBlank size="18" />
                Export (disabled)
              </UiDropdownMenuItem>
            </UiDropdownMenuGroup>
            <UiDropdownMenuSeparator />
            <UiDropdownMenuSub>
              <UiDropdownMenuSubTrigger class="flex items-center gap-[1ch]">
                <PhTranslate size="18" />
                Language
              </UiDropdownMenuSubTrigger>
              <UiDropdownMenuSubContent>
                <UiDropdownMenuItem
                  v-for="code in ['en', 'fr']"
                  :key="code"
                  class="flex items-center justify-between gap-[1ch]"
                  @select.prevent="language = code"
                >
                  {{ code === "en" ? "English" : "Français" }}
                  <PhCheck v-if="language === code" size="16" class="text-primary-strong" />
                </UiDropdownMenuItem>
              </UiDropdownMenuSubContent>
            </UiDropdownMenuSub>
            <UiDropdownMenuItem class="flex items-center gap-[1ch]">
              <PhGear size="18" />
              Options
            </UiDropdownMenuItem>
            <UiDropdownMenuSeparator />
            <UiDropdownMenuItem class="flex items-center gap-[1ch]" :class="itemDestructive">
              <PhTrash size="18" />
              Delete the calendar
            </UiDropdownMenuItem>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
      </div>
    </div>

    <KitMatrix
      :rows="itemRows"
      :states="['default', 'highlighted', 'disabled']"
      caption="Menu item (static copy, highlighted forced)"
      stack
    >
      <template #default="{ row, state }">
        <div class="w-56 rounded-lg border border-popover-border bg-popover p-1">
          <div
            :class="cn(itemClass, row.key === 'destructive' && itemDestructive)"
            :data-highlighted="state === 'highlighted' ? '' : undefined"
            :data-disabled="state === 'disabled' ? '' : undefined"
            role="menuitem"
            :aria-disabled="state === 'disabled' ? 'true' : undefined"
          >
            <PhTrash v-if="row.key === 'destructive'" size="18" />
            <PhPencilSimple v-else size="18" />
            {{ row.key === "destructive" ? "Delete the calendar" : "Edit the calendar" }}
          </div>
        </div>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Dialogs and sheet</h3>
      <KitThemed>
        <div class="flex flex-wrap gap-3">
          <UiDialog v-model:open="dialogOpen">
            <UiDialogTrigger as-child>
              <UiButton variant="outline">Dialog</UiButton>
            </UiDialogTrigger>
            <UiDialogContent>
              <UiDialogHeader>
                <UiDialogTitle>New world</UiDialogTitle>
                <UiDialogDescription>A world holds calendars and characters.</UiDialogDescription>
              </UiDialogHeader>
              <div class="grid gap-4">
                <div class="grid gap-2">
                  <UiLabel for="kit-dialog-name">Name</UiLabel>
                  <UiInput id="kit-dialog-name" placeholder="Faerûn" />
                </div>
                <div class="grid gap-2">
                  <UiLabel for="kit-dialog-system">Game system</UiLabel>
                  <UiInput id="kit-dialog-system" placeholder="D&D 5e" />
                </div>
              </div>
              <UiDialogFooter>
                <UiButton variant="outline" @click="dialogOpen = false">Cancel</UiButton>
                <UiButton @click="dialogOpen = false">Create</UiButton>
              </UiDialogFooter>
            </UiDialogContent>
          </UiDialog>

          <UiAlertDialog v-model:open="alertOpen">
            <UiAlertDialogTrigger as-child>
              <UiButton variant="destructive">Alert dialog</UiButton>
            </UiAlertDialogTrigger>
            <UiAlertDialogContent>
              <UiAlertDialogTitle>Delete this calendar?</UiAlertDialogTitle>
              <UiAlertDialogDescription>
                Its events go with it. This cannot be undone.
              </UiAlertDialogDescription>
              <footer class="flex justify-between gap-2">
                <UiButton size="sm" variant="outline" @click="alertOpen = false">Back</UiButton>
                <UiButton size="sm" variant="destructive" @click="alertOpen = false">
                  Delete Harptos
                </UiButton>
              </footer>
            </UiAlertDialogContent>
          </UiAlertDialog>

          <UiSheet>
            <UiSheetTrigger as-child>
              <UiButton variant="outline">Sheet (left, as the phone sidebar)</UiButton>
            </UiSheetTrigger>
            <UiSheetContent side="left" class="gap-4 p-2">
              <UiSheetHeader />
              <nav aria-label="Kit sheet" class="grid gap-1 text-sm">
                <a href="#overlays" class="rounded-md px-3 py-2 hover:bg-primary/70">My worlds</a>
                <a href="#overlays" class="rounded-md px-3 py-2 hover:bg-primary/70">Explore</a>
                <a href="#overlays" class="rounded-md px-3 py-2 hover:bg-primary/70">About</a>
              </nav>
            </UiSheetContent>
          </UiSheet>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Command (inline, as in the event categories picker)</h3>
      <KitThemed v-slot="{ theme }">
        <div class="flex flex-wrap items-start gap-6">
          <UiCommand
            v-model="selectedCategories"
            :multiple="true"
            class="h-64 w-64 rounded-md border border-popover-border"
          >
            <UiCommandInput
              placeholder="Search a category"
              :aria-controls="`kit-command-${theme}`"
            />
            <KitCommandList :id="`kit-command-${theme}`" aria-label="Categories">
              <UiCommandGroup heading="Categories">
                <UiCommandItem
                  v-for="category in categories"
                  :key="category"
                  :value="category"
                  class="flex cursor-pointer items-center justify-between"
                >
                  {{ category }}
                  <PhCheck v-if="selectedCategories.includes(category)" />
                </UiCommandItem>
              </UiCommandGroup>
            </KitCommandList>
          </UiCommand>
          <UiCommand class="h-32 w-64 rounded-md border border-popover-border">
            <UiCommandInput
              placeholder="Search a category"
              :aria-controls="`kit-command-empty-${theme}`"
            />
            <UiCommandEmpty>No category found.</UiCommandEmpty>
            <KitCommandList :id="`kit-command-empty-${theme}`" aria-label="Categories" />
          </UiCommand>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Column filter (ColumnFilter, live)</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        A funnel after a column's label opens the inline command in a popover; several values can be
        chosen. The funnel is filled in ink while a value is chosen. On phones, where the table is a
        list of cards, one "Filter" button opens every group.
      </p>
      <KitThemed>
        <div class="flex flex-wrap items-start gap-8">
          <table class="text-left text-xs text-muted-foreground">
            <thead>
              <tr>
                <th scope="col" class="px-4 py-2 font-medium">Reported item</th>
                <th scope="col" class="px-4 py-2 font-medium">
                  <span class="inline-flex items-center gap-1">
                    Type
                    <ColumnFilter
                      v-model="filteredTypes"
                      label="Filter by type"
                      placeholder="Search a type"
                      empty="No type found."
                      :groups="[typeGroup]"
                    />
                  </span>
                </th>
                <th scope="col" class="px-4 py-2 font-medium">
                  <span class="inline-flex items-center gap-1">
                    Reasons
                    <ColumnFilter
                      v-model="filteredReasons"
                      label="Filter by reason"
                      placeholder="Search a reason"
                      empty="No reason found."
                      :groups="[reasonGroup]"
                    />
                  </span>
                </th>
              </tr>
            </thead>
          </table>
          <div class="flex w-[343px] items-center justify-between gap-3">
            <p class="text-sm text-muted-foreground">7 open reports on 4 items</p>
            <ColumnFilter
              v-model="phoneFilter"
              variant="button"
              align="end"
              label="Filter the reports"
              text="Filter"
              placeholder="Search a type or a reason"
              empty="Nothing found."
              :groups="[typeGroup, reasonGroup]"
            />
          </div>
        </div>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="funnelRows"
      :states="['default', 'hover', 'focus']"
      caption="Column filter funnel"
    >
      <template #default="{ row, state, theme }">
        <ColumnFilter
          :model-value="row.chosen"
          :label="`Filter by type, ${row.label}, ${state}, ${theme}`"
          placeholder="Search a type"
          empty="No type found."
          :groups="[typeGroup]"
        />
      </template>
    </KitMatrix>

    <p class="max-w-prose text-xs text-muted-foreground">
      <PhCaretRight size="12" class="inline" aria-hidden="true" />
      Not in the kit, because no screen uses them: {{ unusedParts.join(", ") }}.
    </p>
  </KitSection>
</template>
