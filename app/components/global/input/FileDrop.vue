<script lang="ts" setup>
import { PhCircleNotch, PhFileJs, PhFileZip, PhUploadSimple } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { choiceTile } from "@/lib/interactive"

const { label, hint, testId, loading, disabled } = defineProps<{
  label: string
  hint: string
  testId: string
  loading?: boolean
  loadingText?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ file: [file: File] }>()

const fileInput = useTemplateRef<HTMLInputElement>("fileInput")
const isDraggingFile = ref(false)
const isOff = computed(() => disabled || loading)

function take(file: File | null | undefined) {
  isDraggingFile.value = false
  if (file && !isOff.value) emit("file", file)
}

function onFilePicked() {
  const file = fileInput.value?.files?.[0]
  if (fileInput.value) fileInput.value.value = ""
  take(file)
}
</script>

<template>
  <div>
    <button
      type="button"
      :class="cn(choiceTile, 'border-dashed', { 'border-primary bg-muted': isDraggingFile })"
      :disabled="isOff"
      :data-testid="testId"
      @click="fileInput?.click()"
      @dragover.prevent="isDraggingFile = !isOff"
      @dragleave="isDraggingFile = false"
      @drop.prevent="take($event.dataTransfer?.files[0])"
    >
      <span class="flex items-center gap-2 pr-6 font-bold">
        <PhUploadSimple size="20" weight="bold" aria-hidden="true" />
        {{ label }}
      </span>
      <span class="text-sm text-muted-foreground">{{ hint }}</span>
      <span class="flex flex-wrap gap-3 text-sm font-semibold">
        <span class="flex items-center gap-1">
          <PhFileJs size="18" weight="fill" aria-hidden="true" />.json
        </span>
        <span class="flex items-center gap-1">
          <PhFileZip size="18" weight="fill" aria-hidden="true" />.zip
        </span>
      </span>

      <template v-if="loading">
        <PhCircleNotch
          size="20"
          class="absolute top-4 right-4 animate-spin opacity-70"
          :data-testid="`${testId}ing`"
          aria-hidden="true"
        />
        <span class="sr-only">{{ loadingText }}</span>
      </template>
    </button>
    <input
      ref="fileInput"
      type="file"
      accept=".json,.zip,application/json,application/zip"
      class="hidden"
      :data-testid="`${testId}-input`"
      @change="onFilePicked"
    />
  </div>
</template>
