<script setup lang="ts">
defineProps<{ total: number; pageSize: number }>()

const page = defineModel<number>("page", { required: true })
</script>

<template>
  <ListPagination v-model:page="page" :total :page-size data-testid="moderation-pagination" />
</template>
