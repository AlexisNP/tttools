<script lang="ts" setup>
import { PhArrowBendDoubleUpLeft } from "@phosphor-icons/vue"

defineOptions({ inheritAttrs: false })

const {
  title,
  text,
  to,
  level = "h1"
} = defineProps<{
  title: string
  text: string
  to: "/my" | "/explore"
  level?: "h1" | "h3"
}>()
</script>

<template>
  <ScenePattern class="min-h-96 rounded-xl">
    <div class="grid justify-items-start gap-4" v-bind="$attrs">
      <Heading :level>{{ title }}</Heading>
      <p>{{ text }}</p>
      <UiButton class="gap-2" as-child>
        <NuxtLink :to>
          <template v-if="to === '/my'">
            <PhArrowBendDoubleUpLeft size="24" />
            {{ $t("entity.world.backToList") }}
          </template>
          <template v-else>{{ $t("profile.notFound.link") }}</template>
        </NuxtLink>
      </UiButton>
    </div>
  </ScenePattern>
</template>
