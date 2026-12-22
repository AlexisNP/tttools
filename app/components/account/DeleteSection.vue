<script lang="ts" setup>
import type { AccountDeletion, AccountOverview } from "@@/models/Account"

const { overview } = defineProps<{ overview: AccountOverview }>()
const emit = defineEmits<{ closed: [deletion: AccountDeletion] }>()

const days = computed(() => overview.deletionDays)
</script>

<template>
  <section class="grid gap-5 rounded-lg border border-border bg-card p-4 md:p-7">
    <Heading level="h2">{{ $t("account.delete.title") }}</Heading>
    <p class="max-w-prose">{{ $t("account.delete.intro", { days }) }}</p>

    <div class="grid gap-5 lg:grid-cols-3 lg:gap-7">
      <div class="grid content-start gap-2 border-t border-border pt-3">
        <h3 class="font-bold">{{ $t("account.delete.now.title") }}</h3>
        <ul class="grid list-disc gap-1.5 pl-5 text-sm">
          <li>{{ $t("account.delete.now.hidden") }}</li>
          <li>{{ $t("account.delete.now.signIn") }}</li>
        </ul>
      </div>
      <div class="grid content-start gap-2 border-t border-border pt-3">
        <h3 class="font-bold">{{ $t("account.delete.later.title", { days }) }}</h3>
        <p class="text-sm">{{ $t("account.delete.later.intro") }}</p>
        <AccountErasedList :counts="overview" />
      </div>
      <div class="grid content-start gap-2 border-t border-border pt-3">
        <h3 class="font-bold">{{ $t("account.delete.stays.title") }}</h3>
        <AccountKeptList />
      </div>
    </div>

    <div class="grid sm:justify-start">
      <AccountDeleteDialog :days @closed="(deletion) => emit('closed', deletion)" />
    </div>
  </section>
</template>
