<script lang="ts" setup>
defineProps<{ open: boolean }>()
const emit = defineEmits<{ stay: []; leave: [] }>()
</script>

<template>
  <UiAlertDialog :open>
    <UiAlertDialogContent class="max-w-lg" @escape-key-down="emit('stay')">
      <UiAlertDialogTitle>{{ $t("entity.character.section.leave.title") }}</UiAlertDialogTitle>
      <UiAlertDialogDescription>
        {{ $t("entity.character.section.leave.text") }}
      </UiAlertDialogDescription>
      <div class="flex flex-wrap justify-between gap-2" data-testid="character-leave-dialog">
        <UiButton
          type="button"
          size="sm"
          variant="outline"
          data-testid="character-stay"
          @click="emit('stay')"
        >
          {{ $t("entity.character.section.leave.stay") }}
        </UiButton>
        <UiButton
          type="button"
          size="sm"
          variant="destructive"
          data-testid="character-leave"
          @click="emit('leave')"
        >
          {{ $t("entity.character.section.leave.leave") }}
        </UiButton>
      </div>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
