<script setup lang="ts">
import { PhPencilSimple, PhTrash } from "@phosphor-icons/vue"
import {
  CountBadge,
  UiAccordion,
  UiAccordionContent,
  UiAccordionHeader,
  UiAccordionItem,
  UiAccordionTrigger,
  UiButton,
  UiInput,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger
} from "#components"
import { cn } from "@/lib/utils"
import { accordionRowTrigger, tabList, tabTrigger } from "@/lib/interactive"
import KitMatrix from "../components/KitMatrix.vue"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const triggerRow = [{ key: "trigger", label: "trigger" }]
const tabLinkRows = [
  { key: "plain", label: "link", count: undefined },
  { key: "count", label: "link with a count", count: 7 }
]

const sections = [
  { key: "overview", label: "Overview", count: undefined },
  { key: "reports", label: "Reports", count: 7 },
  { key: "validation", label: "Validation", count: 5 },
  { key: "hidden", label: "Taken down", count: 2 },
  { key: "history", label: "History", count: undefined }
]
const accordionRows = [
  { key: "closed", label: "closed" },
  { key: "open", label: "open" }
]
const eras = ["Age of Dawn", "Age of Kings"]
const rowEvents = [
  {
    title: "Arrival of the salt caravan",
    text: "Forty mules, two of them carrying nothing but letters.",
    date: "2 Thawmoon 1452"
  },
  {
    title: "Lantern Night",
    text: "Every house puts a light on the water for the sailors who did not come home.",
    date: "1 Thawmoon 1452"
  }
]
</script>

<template>
  <KitSection
    id="disclosure"
    title="Disclosure"
    description="Tabs (ink when active), the same tabs as links for a section's pages, and accordions (the eras, seasons, moons and categories lists)."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Tabs (live)</h3>
      <KitThemed>
        <UiTabs default-value="general" class="w-full max-w-md">
          <UiTabsList>
            <UiTabsTrigger value="general">General</UiTabsTrigger>
            <UiTabsTrigger value="months">Months</UiTabsTrigger>
            <UiTabsTrigger value="moons" disabled>Moons (disabled)</UiTabsTrigger>
          </UiTabsList>
          <UiTabsContent value="general" class="p-2 text-sm">General settings.</UiTabsContent>
          <UiTabsContent value="months" class="p-2 text-sm">The months.</UiTabsContent>
        </UiTabs>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="triggerRow"
      :states="['default', 'active', 'hover', 'active+hover', 'focus', 'disabled']"
      caption="Tab trigger"
    >
      <template #default="{ has }">
        <UiTabs :default-value="has('active') ? 'events' : 'other'">
          <UiTabsList>
            <UiTabsTrigger value="events" :disabled="has('disabled')">Events</UiTabsTrigger>
          </UiTabsList>
        </UiTabs>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Tab links (a section's pages)</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        Navigation drawn as tabs (<code>tabList</code>, <code>tabTrigger</code>): links, the current
        page in ink through <code>aria-current="page"</code>, a <code>CountBadge inline</code> after
        a label. Narrower than its links, the strip scrolls sideways.
      </p>
      <KitThemed v-slot="{ theme }">
        <div class="grid gap-4">
          <nav
            :aria-label="`Moderation sections, ${theme}`"
            :class="cn(tabList, 'max-w-full justify-start self-start overflow-x-auto')"
          >
            <a
              v-for="section in sections"
              :key="section.key"
              href="#disclosure"
              :aria-current="section.key === 'reports' ? 'page' : undefined"
              :class="cn(tabTrigger, 'flex-none')"
            >
              {{ section.label }}
              <CountBadge v-if="section.count" :count="section.count" inline />
            </a>
          </nav>
          <div class="w-[343px] rounded-md border border-dashed border-border p-2">
            <nav
              :aria-label="`Moderation sections on a phone, ${theme}`"
              :class="cn(tabList, 'flex max-w-full justify-start overflow-x-auto')"
            >
              <a
                v-for="section in sections"
                :key="section.key"
                href="#disclosure"
                :aria-current="section.key === 'overview' ? 'page' : undefined"
                :class="cn(tabTrigger, 'flex-none')"
              >
                {{ section.label }}
                <CountBadge v-if="section.count" :count="section.count" inline />
              </a>
            </nav>
          </div>
        </div>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="tabLinkRows"
      :states="['default', 'current', 'hover', 'current+hover', 'focus']"
      caption="Tab link"
    >
      <template #default="{ row, has }">
        <div :class="tabList">
          <a
            href="#disclosure"
            :aria-current="has('current') ? 'page' : undefined"
            :class="tabTrigger"
          >
            Reports
            <CountBadge v-if="row.count" :count="row.count" inline />
          </a>
        </div>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Accordion (live, as the accordion lists build it)</h3>
      <KitThemed>
        <UiAccordion
          type="multiple"
          :default-value="[eras[1]!]"
          class="max-w-xl divide-y divide-border rounded-md border border-border"
        >
          <UiAccordionItem v-for="era in eras" :key="era" :value="era" class="p-2">
            <UiAccordionHeader>
              <UiAccordionTrigger>
                <span class="sr-only">Show the options of {{ era }}</span>
              </UiAccordionTrigger>
              <UiInput :model-value="era" :aria-label="`Name of ${era}`" class="h-9 flex-1" />
              <UiButton
                variant="destructive"
                size="icon"
                class="size-9 shrink-0"
                :aria-label="`Delete ${era}`"
              >
                <PhTrash size="18" />
              </UiButton>
            </UiAccordionHeader>
            <UiAccordionContent class="px-1 pt-3 pb-1 text-sm sm:pl-10">
              The era's options.
            </UiAccordionContent>
          </UiAccordionItem>
        </UiAccordion>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="accordionRows"
      :states="['default', 'hover', 'focus', 'active', 'disabled']"
      caption="Accordion trigger"
    >
      <template #default="{ row, has }">
        <UiAccordion type="single" :default-value="row.key === 'open' ? 'item' : undefined">
          <UiAccordionItem value="item" :disabled="has('disabled')">
            <UiAccordionHeader>
              <UiAccordionTrigger>
                <span class="sr-only">Show the options</span>
              </UiAccordionTrigger>
            </UiAccordionHeader>
          </UiAccordionItem>
        </UiAccordion>
      </template>
    </KitMatrix>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Accordion rows (live)</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        For lists read rather than edited: the trigger takes the row
        (<code>accordionRowTrigger</code>), its title after the caret, without a border. Other
        controls stay beside it. On a phone, the title wraps and the date goes under it.
      </p>
      <KitThemed v-slot="{ theme }" stack>
        <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
          <UiAccordion
            type="multiple"
            :default-value="[rowEvents[1]!.title]"
            class="divide-y divide-border rounded-md border border-border bg-card max-md:hidden"
            data-testid="kit-accordion-rows"
          >
            <UiAccordionItem
              v-for="event in rowEvents"
              :key="event.title"
              :value="event.title"
              class="px-2 py-1.5"
            >
              <UiAccordionHeader class="gap-1">
                <UiAccordionTrigger :class="accordionRowTrigger">
                  <span class="max-w-[60%] shrink-0 truncate font-medium">{{ event.title }}</span>
                  <span
                    class="min-w-0 flex-1 truncate text-sm text-muted-foreground group-data-[state=open]:invisible"
                  >
                    {{ event.text }}
                  </span>
                  <span class="shrink-0 text-sm text-muted-foreground">{{ event.date }}</span>
                </UiAccordionTrigger>
                <UiButton
                  variant="ghost"
                  size="icon"
                  class="size-9 shrink-0"
                  :aria-label="`Edit ${event.title}, ${theme}`"
                >
                  <PhPencilSimple size="18" />
                </UiButton>
              </UiAccordionHeader>
              <UiAccordionContent class="px-9 pt-1 pb-2 text-sm">
                {{ event.text }}
              </UiAccordionContent>
            </UiAccordionItem>
          </UiAccordion>

          <UiAccordion
            type="multiple"
            :default-value="[rowEvents[1]!.title]"
            class="w-[343px] max-w-full divide-y divide-border rounded-md border border-border bg-card"
          >
            <UiAccordionItem
              v-for="event in rowEvents"
              :key="event.title"
              :value="event.title"
              class="p-1"
            >
              <UiAccordionHeader>
                <UiAccordionTrigger
                  :class="cn(accordionRowTrigger, 'items-start py-1.5 [&>svg]:mt-1')"
                >
                  <span class="grid min-w-0 flex-1">
                    <span class="font-medium wrap-anywhere">{{ event.title }}</span>
                    <span class="text-sm text-muted-foreground">{{ event.date }}</span>
                  </span>
                </UiAccordionTrigger>
              </UiAccordionHeader>
              <UiAccordionContent class="pr-2 pb-2 pl-8.5 text-sm">
                {{ event.text }}
              </UiAccordionContent>
            </UiAccordionItem>
          </UiAccordion>
        </div>
      </KitThemed>
    </div>

    <KitMatrix
      :rows="accordionRows"
      :states="['default', 'hover', 'focus', 'active', 'disabled']"
      caption="Accordion row trigger"
      stack
    >
      <template #default="{ row, has }">
        <UiAccordion
          type="single"
          :default-value="row.key === 'open' ? 'item' : undefined"
          class="w-40"
        >
          <UiAccordionItem value="item" :disabled="has('disabled')">
            <UiAccordionHeader>
              <UiAccordionTrigger :class="accordionRowTrigger">
                <span class="truncate font-medium">Lantern Night</span>
              </UiAccordionTrigger>
            </UiAccordionHeader>
          </UiAccordionItem>
        </UiAccordion>
      </template>
    </KitMatrix>
  </KitSection>
</template>
