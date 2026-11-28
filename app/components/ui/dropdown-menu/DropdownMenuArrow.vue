<script setup lang="ts">
import { DropdownMenuArrow, type DropdownMenuArrowProps, useForwardProps } from "reka-ui"

const props = defineProps<DropdownMenuArrowProps>()

const forwardedProps = useForwardProps(props)
</script>

<template>
  <DropdownMenuArrow class="fill-border" v-bind="forwardedProps">
    <slot />
  </DropdownMenuArrow>
</template>
