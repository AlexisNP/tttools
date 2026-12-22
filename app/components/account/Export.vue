<template>
  <section class="grid gap-4 rounded-lg border border-border bg-card p-4 md:p-7">
    <Heading level="h2">{{ $t("account.export.title") }}</Heading>
    <p class="max-w-prose">{{ $t("account.export.text") }}</p>
    <AccountExportButton class="sm:justify-self-start" />
  </section>
</template>
