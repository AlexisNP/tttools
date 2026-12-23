<script lang="ts" setup>
import { PhPencil, PhTrash } from "@phosphor-icons/vue"
import type { World } from "@@/models/World"
import { cn } from "@/lib/utils"

const props = defineProps<{
  world: World
}>()

const emit = defineEmits(["on-edit", "on-delete"])

const cardRef = ref(null)
const isCardHovered = useElementHover(cardRef)
const { focused: isCardFocused } = useFocusWithin(cardRef)

const { locale, t } = useI18n()
const createdAt = computed(() => formatDateTime(props.world.createdAt, locale.value))
const updatedAt = computed(() => formatDateTime(props.world.updatedAt, locale.value))

const contentStates = ["published", "draft", "archived"]
const stateLabel = computed(() =>
  props.world.state && contentStates.includes(props.world.state)
    ? t(`ui.contentState.${props.world.state}`)
    : ""
)
</script>

<template>
  <UiCard
    ref="cardRef"
    class="grain w-full h-full flex flex-col"
    :link="`/my/worlds/${world.id}`"
    :label="world.name"
    :class="cn(world.color ? `card-color element-${world.color}` : '')"
  >
    <!-- Under the card's full-size link (no pointer events): the whole card stays clickable -->
    <WorldBanner v-if="world.bannerPath" :path="world.bannerPath" variant="card" />

    <UiCardHeader class="gap-1" :class="cn({ '-mt-6': world.bannerPath })">
      <UiCardTitle>
        {{ world.name }}
      </UiCardTitle>
      <p v-if="stateLabel" class="text-caption text-muted-foreground" data-testid="world-card-meta">
        {{ stateLabel }}
      </p>
    </UiCardHeader>

    <UiCardContent class="grow">
      <RichText class="md:text-sm" :html="world.description" />

      <div v-if="isCardHovered || isCardFocused" class="flex gap-2 absolute top-4 right-4 z-20">
        <Transition name="fade" appear>
          <UiButton
            size="icon-xs"
            variant="outline"
            class="bg-card"
            :aria-label="$t('entity.editOne', { entity: world.name })"
            :title="$t('entity.editOne', { entity: world.name })"
            data-testid="world-card-edit"
            @click="emit('on-edit')"
          >
            <PhPencil size="16" weight="fill" />
          </UiButton>
        </Transition>
        <Transition name="fade" appear>
          <UiButton
            size="icon-xs"
            variant="destructive"
            class="bg-card"
            :aria-label="$t('entity.deleteOne', { entity: world.name })"
            :title="$t('entity.deleteOne', { entity: world.name })"
            data-testid="world-card-delete"
            @click="emit('on-delete')"
          >
            <PhTrash size="16" weight="fill" />
          </UiButton>
        </Transition>
      </div>
    </UiCardContent>

    <UiCardFooter class="border-inherit text-caption text-muted-foreground">
      <p>
        {{ $t("common.createdAt", { createdAt }) }}
        <template v-if="updatedAt">
          <br />
          {{ $t("common.updatedAt", { updatedAt }) }}
        </template>
      </p>
    </UiCardFooter>

    <!-- The card's border is 1px inside its radius -->
    <SceneFoot :scene="world.scene" class="rounded-b-[calc(var(--radius)-1px)]" />
  </UiCard>
</template>
