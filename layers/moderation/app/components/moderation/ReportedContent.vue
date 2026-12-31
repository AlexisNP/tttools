<script setup lang="ts">
import type {
  ReportDetail,
  ReportDetailCalendar,
  ReportDetailCharacter,
  ReportDetailEvent,
  ReportDetailWorld,
  ReportSnapshot
} from "@@/models/Moderation"
import { bareDate, changedSince, characterBareDate, firstReport } from "../../utils/reportDetail"

const { detail } = defineProps<{ detail: ReportDetail }>()

const { t, locale } = useI18n()

type Version = "first" | "now"
const first = computed(() => firstReport(detail))
const version = ref<Version>(first.value ? "first" : "now")

interface Shown {
  title?: string
  pronouns?: string | null
  summary?: string | null
  description?: string | null
  location?: string | null
  wiki?: string | null
  world?: string | null
  date?: string
  category?: ReportDetailEvent["category"]
  lifeDates?: string[]
  portrait?: string | null
  sections?: ReportSnapshot["sections"]
  relationships?: ReportSnapshot["relationships"]
}

const shownFirst = computed<Shown | null>(() => {
  const snapshot = first.value?.snapshot
  if (!snapshot) return null
  return {
    title: snapshot.title ?? snapshot.name,
    pronouns: snapshot.pronouns,
    ...(detail.target === "character"
      ? {
          summary: snapshot.description,
          sections: snapshot.sections,
          relationships: snapshot.relationships
        }
      : { description: snapshot.description }),
    location: snapshot.location,
    wiki: snapshot.wiki,
    world: snapshot.world
  }
})

const shownNow = computed<Shown | null>(() => {
  const item = detail.item
  if (!item) return null
  if (detail.target === "event") {
    const event = item as ReportDetailEvent
    const months = event.calendar?.months
    const start = bareDate(event.startDate, months)
    return {
      title: event.title,
      description: event.description,
      location: event.location,
      wiki: event.wiki,
      category: event.category,
      date: event.endDate
        ? t("entity.calendar.date.fromTo", {
            startDate: start,
            endDate: bareDate(event.endDate, months)
          })
        : start
    }
  }
  if (detail.target === "calendar") {
    const calendar = item as ReportDetailCalendar
    return { title: calendar.name, world: calendar.world?.name }
  }
  if (detail.target === "character") {
    const character = item as ReportDetailCharacter
    const { birth, death, calendar } = character
    return {
      title: character.name,
      pronouns: character.pronouns,
      summary: character.description,
      wiki: character.wiki,
      world: character.world?.name,
      portrait: character.portraitPath,
      sections: character.sections,
      relationships: character.relationships,
      lifeDates: [
        ...(birth
          ? [t("admin.detail.born", { date: characterBareDate(birth, calendar?.months) })]
          : []),
        ...(death
          ? [t("admin.detail.died", { date: characterBareDate(death, calendar?.months) })]
          : [])
      ]
    }
  }
  const world = item as ReportDetailWorld
  return { title: world.name, description: world.description }
})

const shown = computed(() => (version.value === "first" ? shownFirst.value : shownNow.value))

const metaLine = computed(() =>
  [shown.value?.date, shown.value?.location].filter(Boolean).join(", ")
)

const hasUncopiedPortrait = computed(
  () => version.value === "first" && Boolean(shownNow.value?.portrait)
)

const copiedLine = computed(() => {
  if (!first.value) return ""
  const copied = t("admin.detail.copied", {
    date: formatDateTime(first.value.createdAt, locale.value)
  })
  const state = !detail.item
    ? t(`admin.detail.deleted.${detail.target}`)
    : changedSince(detail, first.value.createdAt)
      ? t(`admin.detail.changed.${detail.target}`)
      : t(`admin.detail.unchanged.${detail.target}`)
  return `${copied} ${state}`
})
</script>

<template>
  <section aria-labelledby="reported-content" class="grid gap-3" data-testid="reported-content">
    <UiTabs v-model="version" class="grid gap-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <Heading id="reported-content" level="h2">{{
          t(`admin.detail.${first ? "whatReported" : "content"}`)
        }}</Heading>
        <UiTabsList v-if="first" :aria-label="t('admin.detail.version')">
          <UiTabsTrigger value="first" data-testid="reported-first">
            {{ t("admin.detail.first") }}
          </UiTabsTrigger>
          <UiTabsTrigger value="now" data-testid="reported-now">
            {{ t("admin.detail.now") }}
          </UiTabsTrigger>
        </UiTabsList>
      </div>

      <UiTabsContent
        v-for="tab in ['first', 'now']"
        :key="tab"
        :value="tab"
        class="grain mt-0 rounded-lg border border-border bg-card"
      >
        <div class="grid gap-3.5 p-5 md:p-6" data-testid="reported-version">
          <template v-if="shown">
            <div v-if="shown.category || metaLine" class="flex flex-wrap items-center gap-3">
              <UiBadge
                v-if="shown.category"
                variant="outline"
                :class="[
                  'border-current font-bold lowercase text-(--fg-color)',
                  `element-${shown.category.color ?? 'white'}`
                ]"
                data-testid="reported-category"
              >
                {{ shown.category.name }}
              </UiBadge>
              <span v-if="metaLine" class="text-caption text-muted-foreground">{{ metaLine }}</span>
            </div>
            <p class="font-display text-card-title" data-testid="reported-title">
              {{ shown.title }}
            </p>
            <p
              v-if="shown.pronouns"
              class="text-caption wrap-anywhere text-muted-foreground"
              data-testid="reported-pronouns"
            >
              {{ t("admin.detail.pronouns", { pronouns: shown.pronouns }) }}
            </p>
            <p v-if="shown.world" class="text-muted-foreground">
              {{ t("admin.detail.inWorld", { world: shown.world }) }}
            </p>
            <p
              v-if="shown.summary"
              class="max-w-prose wrap-anywhere"
              data-testid="reported-summary"
            >
              {{ shown.summary }}
            </p>
            <p
              v-if="shown.lifeDates?.length"
              class="flex flex-wrap gap-x-4 text-caption text-muted-foreground"
              data-testid="reported-dates"
            >
              <span v-for="date in shown.lifeDates" :key="date">{{ date }}</span>
            </p>
            <div v-if="shown.portrait" class="w-32">
              <CharacterPortrait
                :image="shown.portrait"
                :alt="t('entity.character.portrait.alt', { name: shown.title })"
              />
            </div>
            <p
              v-if="hasUncopiedPortrait"
              class="max-w-prose text-caption text-muted-foreground"
              data-testid="reported-portrait-note"
            >
              {{ t("admin.detail.portraitNow") }}
            </p>
            <RichText
              v-if="shown.description"
              class="content max-w-prose"
              :html="shown.description"
            />
            <section
              v-for="(section, index) in shown.sections"
              :key="index"
              class="grid gap-1.5"
              data-testid="reported-section"
            >
              <h3 class="font-bold wrap-anywhere">{{ section.title }}</h3>
              <RichText
                v-if="section.content"
                class="content max-w-prose"
                :html="section.content"
              />
            </section>
            <section v-if="shown.relationships?.length" class="grid gap-1.5">
              <h3 class="font-bold">{{ t("entity.character.relationship.title") }}</h3>
              <ul class="grid max-w-prose gap-1">
                <li
                  v-for="(relationship, index) in shown.relationships"
                  :key="index"
                  class="wrap-anywhere"
                  data-testid="reported-relationship"
                >
                  {{
                    relationship.target
                      ? t("admin.detail.relationship", {
                          target: relationship.target,
                          name: relationship.name
                        })
                      : relationship.name
                  }}
                </li>
              </ul>
            </section>
            <p v-if="shown.wiki" class="break-all text-caption text-muted-foreground">
              {{ t("admin.detail.wiki", { url: shown.wiki }) }}
            </p>
          </template>
          <p v-else class="text-muted-foreground">
            {{ t(`admin.detail.deleted.${detail.target}`) }}
          </p>

          <p
            v-if="tab === 'first' && copiedLine"
            class="border-t border-border pt-3 text-caption text-muted-foreground"
            data-testid="reported-copied"
          >
            {{ copiedLine }}
          </p>
        </div>
      </UiTabsContent>
    </UiTabs>
  </section>
</template>
