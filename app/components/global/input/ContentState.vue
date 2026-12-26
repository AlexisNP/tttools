<script lang="ts" setup>
import type { ContentState } from "@@/models/Entity"

defineProps<{
  id: string
  kind: "world" | "calendar"
}>()

const model = defineModel<ContentState>({ default: "draft" })

const states: ContentState[] = ["draft", "published", "archived"]
</script>

<template>
  <div class="grid gap-1.5">
    <UiSelect v-model="model">
      <UiSelectTrigger :id :aria-describedby="`${id}-help`">
        <UiSelectValue :placeholder="$t('ui.contentState.selectOne')" />
      </UiSelectTrigger>
      <UiSelectContent position="popper">
        <UiSelectGroup>
          <UiSelectItem v-for="state in states" :key="state" :value="state">
            {{ $t(`ui.contentState.${state}`) }}
          </UiSelectItem>
        </UiSelectGroup>
      </UiSelectContent>
    </UiSelect>
    <p :id="`${id}-help`" class="text-xs text-muted-foreground" data-testid="content-state-help">
      <template v-if="model">{{ $t(`ui.contentState.help.${kind}.${model}`) }}</template>
    </p>
  </div>
</template>
