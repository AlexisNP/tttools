<script lang="ts" setup>
import {
  ColorAreaArea,
  ColorAreaRoot,
  ColorAreaThumb,
  ColorFieldInput,
  ColorFieldRoot,
  ColorSliderRoot,
  ColorSliderThumb,
  ColorSliderTrack,
  ColorSwatch
} from "reka-ui"
import { cn } from "@/lib/utils"
import { clickable, fieldBase, fieldHover, focusRing } from "@/lib/interactive"

/**
 * Any colour, as "#rrggbb" (lower case), unlike `InputColor` and its app colours. A button
 * showing the colour opens a picker: saturation and brightness in an area, hue on a slider, and
 * the hex code to type or paste (applied on Enter or when leaving the field).
 */
const { id, label } = defineProps<{
  id: string
  /** What the colour is for, to name the picker's controls */
  label: string
}>()

const model = defineModel<string>({ required: true })

const thumbClass =
  "block size-4 rounded-full border-2 border-white shadow ring-1 ring-black/40 " + focusRing
</script>

<template>
  <UiPopover>
    <UiPopoverTrigger as-child>
      <button
        :id
        type="button"
        :class="
          cn('flex h-9 w-full items-center gap-2 px-2', fieldBase, fieldHover, focusRing, clickable)
        "
        data-testid="hex-color"
      >
        <ColorSwatch
          :color="model"
          class="size-5 shrink-0 rounded-sm border border-input bg-(--reka-color-swatch-color)"
          aria-hidden="true"
        />
        <span class="font-mono uppercase">{{ model }}</span>
      </button>
    </UiPopoverTrigger>
    <UiPopoverContent class="grid w-64 gap-3" data-testid="hex-color-picker">
      <ColorAreaRoot
        v-slot="{ style }"
        v-model="model"
        color-space="hsb"
        x-channel="saturation"
        y-channel="brightness"
      >
        <ColorAreaArea class="relative h-36 w-full rounded-md touch-none" :style="style">
          <ColorAreaThumb :class="thumbClass" :aria-label="label" />
        </ColorAreaArea>
      </ColorAreaRoot>

      <ColorSliderRoot
        v-model="model"
        channel="hue"
        color-space="hsb"
        class="relative flex h-4 w-full touch-none select-none items-center"
      >
        <ColorSliderTrack class="relative h-3 w-full grow rounded-full" />
        <ColorSliderThumb :class="thumbClass" />
      </ColorSliderRoot>

      <ColorFieldRoot v-model="model">
        <ColorFieldInput
          :class="cn('flex h-9 w-full px-3 font-mono uppercase', fieldBase, fieldHover, focusRing)"
          :aria-label="label"
          data-testid="hex-color-field"
        />
      </ColorFieldRoot>
    </UiPopoverContent>
  </UiPopover>
</template>
