<script lang="ts" setup>
import { ListboxContent } from "reka-ui"
</script>

<template>
  <ListboxContent
    class="flex max-h-[300px] flex-col overflow-x-hidden overflow-y-auto outline-hidden"
  >
    <div role="presentation">
      <slot />
    </div>
  </ListboxContent>
</template>
