<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhDotsThree, PhDownloadSimple, PhPlus, PhTag, PhUploadSimple } from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import type { Character } from "@@/models/Characters"
import type { World } from "@@/models/World"

definePageMeta({
  middleware: ["auth-guard"],
  publicFooter: true,
  layout: "sidebar"
})

const id = useRoute().params.id
const user = useSupabaseUser()
useLeaveOnSignOut()

const { categories, hasFailed, refresh: refreshCategories } = useCharacterCategories(String(id))
const [
  { data: loaded, error: worldError },
  { data: characters, error, refresh: refreshCharacters },
  { data: calendars, error: calendarsError, refresh: refreshCalendars }
] = await Promise.all([
  useFetch<{ data: World | null }>("/api/worlds/query", {
    key: `user-world-${id}`,
    query: { id }
  }),
  useFetch<{ data: Character[] }>("/api/characters/query", {
    key: `world-characters-${id}`,
    query: { worldId: id }
  }),
  useFetch<{ data: Calendar[] }>("/api/calendars/query", {
    key: `world-calendars-${id}`,
    query: { worldId: id }
  })
])
throwLoadError(worldError.value, "World not loaded")

const world = computed(() => {
  const data = loaded.value?.data
  return data && data.gmId === user.value?.sub ? data : null
})

const isManaging = ref(false)
const hasOpenedCategories = useOpenedOnce(isManaging)

const isExporting = ref(false)
const hasOpenedExport = useOpenedOnce(isExporting)
const isImporting = ref(false)
const hasOpenedImport = useOpenedOnce(isImporting)
const filesMenu = useTemplateRef<ComponentPublicInstance>("filesMenu")
const importButton = useTemplateRef<ComponentPublicInstance>("importButton")

function handleFilesClosed(event: Event) {
  event.preventDefault()
  const opener = importButton.value ?? filesMenu.value
  ;(opener?.$el as HTMLElement | undefined)?.focus()
}

async function reloadForImport() {
  await Promise.all([refreshCharacters(), refreshCategories(), refreshCalendars()])
}
async function handleImported() {
  isImporting.value = false
  await reloadForImport()
}

async function handleCategoriesSaved() {
  await Promise.all([refreshCategories(), refreshCharacters()])
  isManaging.value = false
}
</script>

<template>
  <div class="px-4 py-4 md:px-14 md:py-8">
    <Head>
      <Title>{{ $t(world ? "entity.character.namePlural" : "entity.world.notFound") }}</Title>
    </Head>

    <template v-if="world">
      <Breadcrumb
        class="mb-5"
        :items="[{ label: world.name, to: `/my/worlds/${id}` }, { translateKey: 'characters' }]"
      />

      <header class="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Heading level="h1">{{ $t("entity.character.namePlural") }}</Heading>
        <div class="flex flex-wrap gap-2 max-sm:w-full">
          <UiButton
            v-if="characters"
            type="button"
            variant="outline"
            class="gap-1.5"
            data-testid="character-categories"
            @click="isManaging = true"
          >
            <PhTag size="18" />
            {{ $t("entity.category.namePlural") }}
          </UiButton>
          <CharacterNew v-if="calendars?.data" v-slot="{ open }" :world :calendars="calendars.data">
            <UiButton
              type="button"
              class="gap-1.5 max-sm:flex-1"
              data-testid="character-new"
              @click="open"
            >
              <PhPlus size="18" />
              <span class="max-sm:hidden">{{ $t("entity.character.new") }}</span>
              <span class="sm:hidden">{{ $t("entity.character.newShort") }}</span>
            </UiButton>
          </CharacterNew>
          <UiDropdownMenu v-if="characters">
            <UiDropdownMenuTrigger as-child>
              <UiButton
                ref="filesMenu"
                type="button"
                size="icon"
                variant="outline"
                :aria-label="$t('entity.character.files.menu')"
                :title="$t('entity.character.files.menu')"
                data-testid="characters-menu"
              >
                <PhDotsThree size="22" weight="bold" />
              </UiButton>
            </UiDropdownMenuTrigger>
            <UiDropdownMenuContent align="end" :collision-padding="16">
              <UiDropdownMenuItem
                class="flex items-center gap-[1ch]"
                data-testid="characters-import-open"
                @select="isImporting = true"
              >
                <PhUploadSimple size="18" />
                {{ $t("entity.character.files.import") }}
              </UiDropdownMenuItem>
              <UiDropdownMenuItem
                v-if="characters.data.length"
                class="flex items-center gap-[1ch]"
                data-testid="characters-export-all"
                @select="isExporting = true"
              >
                <PhDownloadSimple size="18" />
                {{ $t("entity.character.files.exportAll") }}
              </UiDropdownMenuItem>
            </UiDropdownMenuContent>
          </UiDropdownMenu>
        </div>
      </header>

      <CardError v-if="error" class="max-w-xl">
        <template #title>{{ $t("error.default.title") }}</template>
        <template #content>{{ $t("entity.character.list.error") }}</template>
      </CardError>
      <CardEmpty v-else-if="!characters?.data.length" class="max-w-xl">
        <p>{{ $t("entity.character.list.empty") }}</p>
        <UiButton
          ref="importButton"
          type="button"
          variant="outline"
          class="gap-1.5"
          data-testid="characters-import-empty"
          @click="isImporting = true"
        >
          <PhUploadSimple size="18" />
          {{ $t("entity.character.files.import") }}
        </UiButton>
      </CardEmpty>
      <CharacterList
        v-else
        :characters="characters.data"
        :categories
        :world
        :calendars="calendars?.data"
        :reload="refreshCharacters"
      />

      <LazyCharacterDialogExport
        v-if="hasOpenedExport"
        :open="isExporting"
        :characters="characters?.data ?? []"
        :world
        is-whole
        @close="isExporting = false"
        @closed="handleFilesClosed"
      />
      <LazyCharacterDialogImport
        v-if="hasOpenedImport"
        :open="isImporting"
        :world
        :characters="characters?.data"
        :calendars="calendars?.data"
        :categories
        :has-failed="!!error || !!calendarsError || hasFailed"
        @imported="handleImported"
        @reload="reloadForImport"
        @close="isImporting = false"
        @closed="handleFilesClosed"
      />
      <LazyCharacterDialogCategories
        v-if="hasOpenedCategories"
        :open="isManaging"
        :world
        :characters="characters?.data ?? []"
        :categories
        :has-failed="hasFailed"
        @saved="handleCategoriesSaved"
        @close="isManaging = false"
        @retry="refreshCategories"
      />
    </template>

    <NotFound
      v-else
      :title="$t('entity.world.notFound')"
      :text="$t('entity.world.notFoundDescription')"
      to="/my"
      data-testid="world-not-found"
    />
  </div>
</template>
