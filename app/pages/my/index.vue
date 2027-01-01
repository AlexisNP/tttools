<script lang="ts" setup>
import type { RealtimeChannel } from "@supabase/supabase-js"
import type { World } from "@@/models/World"

const supabase = useSupabaseClient()
const user = useSupabaseUser()

definePageMeta({
  middleware: ["auth-guard", "reset-menu"],
  publicFooter: true,
  layout: "sidebar"
})

const {
  data: worlds,
  status: worldStatus,
  refresh
} = await useLazyFetch<{ data: World[] }>("/api/worlds/query", {
  query: { gmId: user?.value!.sub },
  key: "user-worlds",
  keepalive: true
})
const sortedWorlds = computed(() =>
  worlds.value?.data ? worlds.value.data.toSorted((a, b) => (a.id ?? 0) - (b.id ?? 0)) : []
)

const isLoading = computed(() => worldStatus.value === "pending" && !worlds.value?.data)

useLeaveOnSignOut()

const isCreateWorldModalOpen = ref<boolean>(false)

function hideCreateDialog() {
  isCreateWorldModalOpen.value = false
}

/**
 * === World subscriptions ===
 */
/** Active world channel */
let worldChannel: RealtimeChannel

onMounted(() => {
  worldChannel = supabase
    .channel("realtime-worlds-channel")
    .on("postgres_changes", { event: "*", schema: "public", table: "worlds" }, async () => {
      refresh()
    })
    .subscribe()
})

onUnmounted(() => {
  // Unsubscribe from realtime
  supabase.removeChannel(worldChannel)
})

const markedWorld = ref<World | null>(null)
const isEditWorldModalOpen = ref<boolean>(false)
const isDeleteWorldModalOpen = ref<boolean>(false)

function deployDeleteModal(world: World) {
  isDeleteWorldModalOpen.value = true
  markedWorld.value = world
}

function hideDeleteModal() {
  isDeleteWorldModalOpen.value = false
  markedWorld.value = null
}

function deployEditModal(world: World) {
  isEditWorldModalOpen.value = true
  markedWorld.value = world
}

function hideEditModal() {
  isEditWorldModalOpen.value = false
  markedWorld.value = null
}
async function handleWorldSaved() {
  await refresh()
  hideEditModal()
}
</script>

<template>
  <div class="px-4 py-4 md:px-14 md:py-8">
    <Head>
      <Title>{{ $t("pages.profile.metaTitle") }}</Title>
    </Head>

    <div class="flex items-center gap-3">
      <div class="md:hidden">
        <SidebarToggle />
      </div>

      <Heading level="h1">
        {{ $t("pages.profile.title", { user: user?.user_metadata?.full_name }) }}
      </Heading>
    </div>

    <ListSection class="mt-4" :title="$t('entity.world.namePlural')">
      <template v-if="sortedWorlds.length" #action>
        <ListAddButton
          :label="$t('entity.world.addSingle')"
          data-testid="world-add"
          @click="isCreateWorldModalOpen = true"
        />
      </template>

      <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
        <LazyCardLoading />
      </div>
      <CardEmpty v-else-if="worlds?.data && !sortedWorlds.length" class="max-w-xl">
        <p>{{ $t("entity.world.empty") }}</p>
        <ListAddButton
          :label="$t('entity.world.addSingle')"
          data-testid="world-add"
          @click="isCreateWorldModalOpen = true"
        />
      </CardEmpty>
      <ul v-else-if="worlds?.data" class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
        <li v-for="world in sortedWorlds" :key="world.id">
          <WorldPreviewCard
            :world="world"
            @on-edit="() => deployEditModal(world)"
            @on-delete="() => deployDeleteModal(world)"
          />
        </li>
      </ul>
      <CardError v-else-if="worldStatus === 'error'" class="max-w-xl">
        <template #content>{{ $t("entity.world.loadError") }}</template>
      </CardError>
    </ListSection>

    <WorldDialogCreate :modal-state="isCreateWorldModalOpen" @on-close="hideCreateDialog" />
    <WorldDialogEdit
      :world="markedWorld"
      :modal-state="isEditWorldModalOpen"
      @on-saved="handleWorldSaved"
      @on-close="hideEditModal"
    />
    <WorldDialogDelete
      :world="markedWorld"
      :modal-state="isDeleteWorldModalOpen"
      @on-close="hideDeleteModal"
    />
  </div>
</template>
