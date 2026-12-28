<script lang="ts" setup>
import { PhArrowBendDoubleUpLeft, PhPlus } from "@phosphor-icons/vue"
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

const [{ data: loaded, error: worldError }, { data: characters, error }, { data: calendars }] =
  await Promise.all([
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

watch(user, (current) => {
  if (!current) void navigateTo("/")
})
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
        <CharacterNew v-if="calendars?.data" v-slot="{ open }" :world :calendars="calendars.data">
          <UiButton type="button" class="gap-1.5" data-testid="character-new" @click="open">
            <PhPlus size="18" />
            {{ $t("entity.character.new") }}
          </UiButton>
        </CharacterNew>
      </header>

      <CardError v-if="error" class="max-w-xl">
        <template #title>{{ $t("error.default.title") }}</template>
        <template #content>{{ $t("entity.character.list.error") }}</template>
      </CardError>
      <CardEmpty v-else-if="!characters?.data.length" class="max-w-xl">
        <p>{{ $t("entity.character.list.empty") }}</p>
      </CardEmpty>
      <CharacterList v-else :characters="characters.data" :gm-id="world.gmId" />
    </template>

    <ScenePattern v-else class="min-h-96 rounded-xl">
      <div class="grid justify-items-start gap-4" data-testid="world-not-found">
        <Heading level="h1">{{ $t("entity.world.notFound") }}</Heading>
        <p>{{ $t("entity.world.notFoundDescription") }}</p>
        <UiButton class="gap-2" as-child>
          <NuxtLink to="/my">
            <PhArrowBendDoubleUpLeft size="24" />
            {{ $t("entity.world.backToList") }}
          </NuxtLink>
        </UiButton>
      </div>
    </ScenePattern>
  </div>
</template>
