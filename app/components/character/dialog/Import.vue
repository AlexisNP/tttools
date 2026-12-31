<script lang="ts" setup>
import {
  PhCalendarDots,
  PhCircleNotch,
  PhEye,
  PhFileJs,
  PhFileZip,
  PhTag,
  PhUsers
} from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import { CATEGORY_MAX, type Category } from "@@/models/Category"
import { CHARACTERS_MAX, type Character } from "@@/models/Characters"
import type { World } from "@@/models/World"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const { open, world, characters, calendars, categories, hasFailed } = defineProps<{
  open: boolean
  world: World
  characters?: Character[]
  calendars?: Calendar[]
  categories?: Category[]
  hasFailed?: boolean
}>()

const emit = defineEmits<{
  close: []
  closed: [event: Event]
  imported: []
  reload: []
}>()

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()
const { isImporting, portraits, importCharacters } = useCharacterImport()

const isReading = ref(false)
const picked = shallowRef<(CharactersFile & { name: string }) | null>(null)
const problem = ref<CharacterImportProblem | null>(null)
const skipPresent = ref(true)
const allPrivate = ref(false)

function chooseAgain() {
  picked.value = null
  problem.value = null
  skipPresent.value = true
  allPrivate.value = false
}
watch(
  () => open,
  (isOpen) => {
    if (isOpen && !isImporting.value) chooseAgain()
  }
)

const isBusy = computed(() => isReading.value || isImporting.value)
const isReady = computed(() => !!characters && !!calendars && !!categories)
const plan = computed(() =>
  picked.value && characters && calendars && categories
    ? planImport(
        picked.value.data,
        { characters, calendars, categories },
        { skipPresent: skipPresent.value, allPrivate: allPrivate.value }
      )
    : null
)
const summary = computed(() => plan.value?.summary)
const canImport = computed(
  () => !!summary.value?.count && !summary.value.isWorldFull && !isBusy.value
)

const quoted = (names: string[]) =>
  names.map((name) => t("entity.character.import.quoted", { name })).join(", ")

const visibility = computed(() => {
  if (!summary.value) return ""
  const { count, public: shown, private: kept } = summary.value
  const isSeen = world.state === "published" && !world.moderation?.hiddenAt
  const text = !shown
    ? t("entity.character.import.onlyPrivate", count)
    : !kept
      ? t("entity.character.import.onlyPublic", count)
      : t("entity.character.import.publicAndPrivate", {
          shown: t("entity.character.import.public", shown),
          kept: t("entity.character.import.private", kept)
        })
  return shown && isSeen ? `${text} ${t("entity.character.import.visible", count)}` : text
})

const facts = computed(() => {
  if (!summary.value) return []
  const { newCategories, calendars: placedOn } = summary.value
  return [
    { id: "visibility", icon: PhEye, text: visibility.value },
    ...(newCategories.length
      ? [
          {
            id: "categories",
            icon: PhTag,
            text: t(
              "entity.character.import.newCategories",
              { count: newCategories.length, names: newCategories.join(", ") },
              newCategories.length
            )
          }
        ]
      : []),
    ...(placedOn.length
      ? [
          {
            id: "calendars",
            icon: PhCalendarDots,
            text: t("entity.character.import.onCalendar", { names: quoted(placedOn) })
          }
        ]
      : [])
  ]
})

const yearsOnly = computed(() => {
  if (!summary.value?.yearsOnly.count) return null
  const { count, calendars: missing } = summary.value.yearsOnly
  const reason = missing.length
    ? t("entity.character.import.noCalendar", { names: quoted(missing) }, missing.length)
    : t("entity.character.import.noSuchDay", count)
  return `${t("entity.character.import.yearsOnly", { count }, count)} ${reason}`
})

const problemText = computed(() => {
  const found = problem.value
  if (!found) return null
  if (found.code !== "invalid_character") {
    return t(`entity.character.import.problems.${found.code}`, {
      max: found.code === "categories_full" ? CATEGORY_MAX : CHARACTERS_MAX
    })
  }

  const { number, name, part, item, isTooLong, more } = found
  const who = name
    ? t("entity.character.import.problems.named", { number, name })
    : t("entity.character.import.problems.unnamed", { number })
  const place = isTooLong ? "sectionTooLong" : part && item ? `${part}Item` : part
  return [
    place
      ? t("entity.character.import.problems.invalid_character", {
          who,
          where: t(`entity.character.import.parts.${place}`, { number: item ?? "" })
        })
      : t("entity.character.import.problems.invalid_details", { who }),
    ...(more ? [t("entity.character.import.problems.more", { count: more }, more)] : []),
    t("entity.character.import.problems.none")
  ].join(" ")
})

async function read(file: File) {
  isReading.value = true
  problem.value = null
  const { data, error } = await tryCatch(readCharactersFile(file))
  isReading.value = false
  if (data) picked.value = { ...data, name: file.name }
  else {
    problem.value = error instanceof CharacterImportError ? error.problem : { code: "unknown" }
  }
}

async function submit() {
  if (!canImport.value || !plan.value || !picked.value) return
  problem.value = null
  const { data, error } = await tryCatch(
    importCharacters(world.id!, plan.value, picked.value.images)
  )
  if (error) {
    if (!tellIfBanned(error)) problem.value = characterRefusal(errorIssues(error))
    emit("reload")
    return
  }

  const { created, failedPortraits, isBanned } = data
  if (!isBanned) {
    toast({
      title: t("entity.character.import.done", { count: created }, created),
      ...(failedPortraits
        ? {
            description: t(
              "entity.character.import.failedPortraits",
              { count: failedPortraits },
              failedPortraits
            ),
            variant: "warning",
            duration: ToastLifetime.LONG
          }
        : { variant: "success", duration: ToastLifetime.MEDIUM })
    })
  }
  emit("imported")
}

function close() {
  if (!isBusy.value) emit("close")
}
function holdWhileBusy(event: Event) {
  if (isBusy.value) event.preventDefault()
}
</script>

<template>
  <UiDialog :open @update:open="(isOpen) => !isOpen && close()">
    <UiDialogContent
      class="max-w-140 outline-hidden max-md:inset-0 max-md:max-h-full max-md:w-full max-md:max-w-full max-md:translate-0 max-md:content-start max-md:rounded-none"
      @escape-key-down="holdWhileBusy"
      @pointer-down-outside="holdWhileBusy"
      @interact-outside="holdWhileBusy"
      @close-auto-focus="emit('closed', $event)"
    >
      <UiDialogHeader class="pr-6 text-left">
        <UiDialogTitle>{{ t("entity.character.files.import") }}</UiDialogTitle>
        <UiDialogDescription class="wrap-anywhere">
          {{ t("entity.character.import.text", { world: world.name }) }}
        </UiDialogDescription>
      </UiDialogHeader>

      <div class="grid min-w-0 gap-5" data-testid="characters-import">
        <div v-if="isImporting" class="grid gap-2" data-testid="characters-import-progress">
          <template v-if="portraits">
            <p id="characters-import-label" class="text-sm font-semibold">
              {{ t("entity.character.import.portraits", portraits) }}
            </p>
            <UiProgress
              :model-value="Math.round((portraits.done / portraits.total) * 100)"
              aria-labelledby="characters-import-label"
            />
            <p role="status" class="text-caption text-muted-foreground">
              {{ t("entity.character.import.keepOpen", summary?.count ?? 0) }}
            </p>
          </template>
          <p v-else role="status" class="flex items-center gap-2 text-sm">
            <PhCircleNotch size="18" class="animate-spin" aria-hidden="true" />
            {{ t("entity.character.import.creating", summary?.count ?? 0) }}
          </p>
        </div>

        <template v-else-if="!isReady">
          <div v-if="hasFailed" class="grid justify-items-start gap-2">
            <FieldError role="alert" data-testid="characters-import-load-error">
              {{ t("entity.character.import.loadError") }}
            </FieldError>
            <UiButton type="button" variant="outline" size="sm" @click="emit('reload')">
              {{ t("ui.action.retry") }}
            </UiButton>
          </div>
          <p v-else role="status" class="flex items-center gap-2 text-sm text-muted-foreground">
            <PhCircleNotch size="18" class="animate-spin" aria-hidden="true" />
            {{ t("entity.isLoading") }}
          </p>
        </template>

        <InputFileDrop
          v-else-if="!picked"
          :label="t('entity.character.import.choose')"
          :hint="t('entity.character.import.chooseHint')"
          :loading="isReading"
          :loading-text="t('entity.character.import.reading')"
          test-id="characters-import-file"
          @file="read"
        />

        <template v-else-if="summary">
          <div class="flex min-w-0 items-center gap-2 text-sm">
            <component
              :is="/\.zip$/i.test(picked.name) ? PhFileZip : PhFileJs"
              size="20"
              weight="fill"
              class="shrink-0"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1 font-medium wrap-anywhere">{{ picked.name }}</span>
            <UiButton
              type="button"
              variant="ghost"
              size="sm"
              data-testid="characters-import-change"
              @click="chooseAgain"
            >
              {{ t("entity.character.import.change") }}
            </UiButton>
          </div>

          <p
            v-if="!summary.count"
            role="status"
            class="text-sm"
            data-testid="characters-import-nothing"
          >
            {{ t("entity.character.import.nothing", summary.present) }}
          </p>
          <ul
            v-else
            class="divide-y rounded-md border bg-card text-sm"
            data-testid="characters-import-facts"
          >
            <li class="flex gap-2.5 px-3 py-2.5">
              <PhUsers size="18" class="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>
                <strong class="font-bold">{{
                  t("entity.character.import.count", { count: summary.count }, summary.count)
                }}</strong><template v-if="summary.portraits">{{
                  t(
                    "entity.character.import.withPortraits",
                    { count: summary.portraits },
                    summary.count
                  )
                }}</template>
              </span>
            </li>
            <li v-for="{ id, icon, text } in facts" :key="id" class="flex gap-2.5 px-3 py-2.5">
              <component
                :is="icon"
                size="18"
                class="mt-0.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span class="min-w-0 wrap-anywhere">{{ text }}</span>
            </li>
          </ul>

          <WarningNote v-if="yearsOnly" data-testid="characters-import-years">
            <p class="wrap-anywhere">{{ yearsOnly }}</p>
          </WarningNote>

          <div v-if="summary.present" class="flex items-start gap-3">
            <UiSwitch
              id="characters-import-skip"
              v-model="skipPresent"
              class="mt-0.5"
              data-testid="characters-import-skip"
            />
            <UiLabel for="characters-import-skip" class="grid gap-1">
              {{
                t(
                  "entity.character.import.skipPresent",
                  { count: summary.present },
                  summary.present
                )
              }}
              <span class="text-caption font-normal text-muted-foreground">
                {{ t("entity.character.import.skipPresentHint") }}
              </span>
            </UiLabel>
          </div>
          <div v-if="summary.count" class="flex items-start gap-3">
            <UiSwitch
              id="characters-import-private"
              v-model="allPrivate"
              class="mt-0.5"
              data-testid="characters-import-private"
            />
            <UiLabel for="characters-import-private" class="grid gap-1">
              {{ t("entity.character.import.allPrivate") }}
              <span class="text-caption font-normal text-muted-foreground">
                {{ t("entity.character.import.allPrivateHint", summary.count) }}
              </span>
            </UiLabel>
          </div>
        </template>

        <FieldError
          v-if="summary?.isWorldFull && !isImporting"
          role="alert"
          data-testid="characters-import-full"
        >
          {{ t("entity.character.import.problems.world_full", { max: CHARACTERS_MAX }) }}
        </FieldError>
        <FieldError
          v-else-if="problemText && !isBusy"
          role="alert"
          class="wrap-anywhere"
          data-testid="characters-import-error"
        >
          {{ problemText }}
        </FieldError>

        <footer v-if="!isImporting" class="flex flex-wrap justify-end gap-2">
          <UiButton type="button" variant="outline" :disabled="isBusy" @click="close">
            {{ t("ui.action.cancel") }}
          </UiButton>
          <UiButton
            v-if="summary"
            type="button"
            :disabled="!canImport"
            data-testid="characters-import-submit"
            @click="submit"
          >
            {{
              summary.count
                ? t("entity.character.import.submit", { count: summary.count }, summary.count)
                : t("entity.character.import.submitNone")
            }}
          </UiButton>
        </footer>
      </div>
    </UiDialogContent>
  </UiDialog>
</template>
