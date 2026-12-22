<script setup lang="ts">
const { caption } = defineProps<{ caption: string }>()
</script>

<template>
  <div class="overflow-x-auto rounded-lg border border-border bg-card">
    <table
      class="w-full min-w-[860px] border-separate border-spacing-0 text-sm [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_tbody_th]:px-4 [&_tbody_th]:py-3 [&_tbody_th]:text-left [&_tbody_th]:align-top [&_tbody_th]:font-normal [&_tbody_tr:not(:last-child)>*]:border-b [&_tbody_tr>*]:border-border"
    >
      <caption class="sr-only">
        {{
          caption
        }}
      </caption>
      <thead
        class="text-left text-xs text-muted-foreground [&_th]:border-b [&_th]:border-border [&_th]:px-4 [&_th]:py-3 [&_th]:font-medium"
      >
        <tr>
          <slot name="head" />
        </tr>
      </thead>
      <tbody>
        <slot />
      </tbody>
    </table>
  </div>
</template>
