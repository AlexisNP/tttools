<script setup lang="ts">
import { PhCircleNotch } from "@phosphor-icons/vue"
import { personName, type AccountDetail } from "@@/models/Moderation"

const { detail } = defineProps<{ detail: AccountDetail }>()
const emit = defineEmits<{ done: [] }>()

const { t } = useI18n()
const user = useSupabaseUser()
const { sending, decideAccount } = useModerationDecision(() => emit("done"))

const account = computed(() => detail.account)
const isOwn = computed(() => user.value?.sub === account.value.id)
const name = computed(
  () =>
    personName({ username: account.value.username, profile: { name: account.value.name } }) ??
    undefined
)
const hasOpenReport = computed(() => detail.reports.some(({ status }) => status === "open"))
const lastDecision = computed(
  () => detail.history.find(({ target }) => target === "account") ?? null
)
</script>

<template>
  <aside
    id="review"
    aria-labelledby="review-title"
    class="grid content-start gap-4 rounded-lg border border-border bg-card p-5 md:p-6"
    data-testid="account-panel"
  >
    <div>
      <Heading id="review-title" level="h2">{{ t("admin.detail.review") }}</Heading>
      <ModerationOtherDecision :decision="lastDecision" :name />
    </div>

    <p v-if="isOwn" class="text-muted-foreground" data-testid="account-own">
      {{ t("admin.account.own") }}
    </p>

    <div v-if="!isOwn && hasOpenReport" class="grid gap-2">
      <UiButton
        variant="outline"
        class="gap-2"
        :disabled="!!sending"
        aria-describedby="account-dismiss-hint"
        data-testid="account-dismiss"
        @click="decideAccount(account.id, 'dismiss')"
      >
        <PhCircleNotch v-if="sending === 'dismiss'" class="animate-spin" aria-hidden="true" />
        {{ t("admin.account.dismiss") }}
      </UiButton>
      <p id="account-dismiss-hint" class="text-caption text-muted-foreground">
        {{ t("admin.account.dismissHint") }}
      </p>
    </div>

    <div v-if="!isOwn && account.name" class="grid gap-2">
      <UiButton
        variant="outline"
        class="gap-2"
        :disabled="!!sending"
        aria-describedby="account-remove-name-hint"
        data-testid="account-remove-name"
        @click="decideAccount(account.id, 'remove_name')"
      >
        <PhCircleNotch v-if="sending === 'remove_name'" class="animate-spin" aria-hidden="true" />
        {{ t("admin.account.removeName") }}
      </UiButton>
      <p id="account-remove-name-hint" class="text-caption text-muted-foreground">
        {{ t("admin.account.removeNameHint") }}
        <template v-if="hasOpenReport">{{ t("admin.account.removeNameReports") }}</template>
      </p>
    </div>

    <p v-if="!isOwn && !hasOpenReport && !account.name" class="text-muted-foreground">
      {{ t("admin.account.nothing") }}
    </p>
  </aside>
</template>
