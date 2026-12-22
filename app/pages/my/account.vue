<script lang="ts" setup>
import type { AccountDeletion, AccountOverview } from "@@/models/Account"
import type { OwnProfile } from "@@/models/Profile"

definePageMeta({
  middleware: ["auth-guard"],
  publicFooter: true,
  layout: "sidebar"
})

const { t, locale } = useI18n()
const user = useSupabaseUser()
const { keep } = useAccountDeletion()

watch(user, (current) => {
  if (!current) navigateTo("/")
})

const { data: overview, status } = useLazyFetch<AccountOverview>("/api/account", {
  key: "account-overview",
  server: false
})
const date = computed(() => formatFullDay(overview.value?.deletion?.dueAt, locale.value))

const page = useTemplateRef<HTMLElement>("page")

async function setDeletion(deletion: AccountDeletion | null) {
  if (!overview.value) return
  overview.value = { ...overview.value, deletion }
  await nextTick()
  page.value?.querySelector<HTMLElement>(deletion ? "h2" : "h1")?.focus()
}

function setProfile(profile: OwnProfile) {
  if (overview.value) overview.value = { ...overview.value, profile }
}

watch(overview, (current) => {
  if (current) keep({ deletion: current.deletion })
})
</script>

<template>
  <div ref="page" class="px-4 py-4 md:px-14 md:py-8">
    <Head>
      <Title>{{ t("account.title") }}</Title>
    </Head>

    <header class="mb-6 grid gap-3">
      <Breadcrumb :items="[{ label: t('account.title') }]" />
      <Heading level="h1" tabindex="-1" class="outline-hidden">{{ t("account.title") }}</Heading>
      <p class="text-sm break-words text-muted-foreground">
        {{ t("account.signedInAs", { email: user?.email }) }}
      </p>
    </header>

    <div class="grid max-w-5xl gap-6">
      <AccountClosedNotice
        v-if="overview?.deletion"
        :date
        :is-banned="!!overview.ban"
        @restored="setDeletion(null)"
      />
      <ModerationAccountNotice
        v-if="overview?.ban"
        :ban="overview.ban"
        :is-closed="!!overview.deletion"
      />

      <UiSkeleton v-if="!overview && status !== 'error'" class="h-80 w-full rounded-lg" />
      <AccountPublicName
        v-else-if="overview && !overview.deletion && !overview.ban"
        :profile="overview.profile"
        @saved="setProfile"
      />

      <AccountExport />

      <CardError v-if="status === 'error'" />
      <template v-else-if="!overview">
        <UiSkeleton class="h-96 w-full rounded-lg" data-testid="account-loading" />
      </template>
      <section
        v-else-if="overview.deletion"
        class="grid gap-5 rounded-lg border border-border bg-card p-4 md:p-7 lg:grid-cols-2 lg:gap-7"
      >
        <div class="grid content-start gap-2">
          <h2 class="font-bold">{{ t("account.closed.erased", { date }) }}</h2>
          <AccountErasedList :counts="overview" />
        </div>
        <div class="grid content-start gap-2">
          <h2 class="font-bold">{{ t("account.delete.stays.title") }}</h2>
          <AccountKeptList />
        </div>
      </section>
      <AccountDeleteSection v-else :overview @closed="setDeletion" />
    </div>
  </div>
</template>
