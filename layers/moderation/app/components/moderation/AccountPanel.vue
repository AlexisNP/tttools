<script setup lang="ts">
import { PhArrowCounterClockwise, PhCircleNotch, PhProhibit } from "@phosphor-icons/vue"
import { canBanForGood, personName, type AccountDetail } from "@@/models/Moderation"
import {
  DEFINITIVE,
  formBanIssues,
  isSameFormBan,
  toBan,
  toFormBan,
  type FormBanIssue
} from "../../utils/banForm"
import { formatBanEnd } from "../../utils/moderationTime"

const { detail } = defineProps<{ detail: AccountDetail }>()
const emit = defineEmits<{ done: [] }>()

const { t, locale } = useI18n()
const user = useSupabaseUser()
const {
  sending,
  banIssue,
  decideAccount,
  ban: sendBan,
  unban
} = useModerationDecision(() => emit("done"))

const account = computed(() => detail.account)
const ban = computed(() => account.value.ban)
const isDefinitive = computed(() => !!ban.value && !ban.value.expiresAt)
const mayBanForGood = computed(() => canBanForGood(user.value?.user_role as string | undefined))
const isOwn = computed(() => user.value?.sub === account.value.id)

const canLift = computed(
  () => !!ban.value && !isOwn.value && (!isDefinitive.value || mayBanForGood.value)
)

const noForm = computed(() => {
  if (isOwn.value) return "own"
  if (ban.value && !canLift.value) return "adminsOnly"
  if (account.value.isStaff) return ban.value ? "staffBanned" : "staff"
  return null
})

const name = computed(
  () =>
    personName({ username: account.value.username, profile: { name: account.value.name } }) ??
    undefined
)
const hasOpenReport = computed(() => detail.reports.some(({ status }) => status === "open"))
const lastDecision = computed(
  () => detail.history.find(({ target }) => target === "account") ?? null
)

const fields = useTemplateRef<{ focusFirstIssue: () => void }>("fields")
const saved = computed(() => toFormBan(ban.value))
const form = ref(saved.value)
const formKey = ref(0)
const showIssues = ref(false)
const isConfirming = ref(false)

const issues = computed<FormBanIssue[]>(() => {
  if (banIssue.value) {
    const field = banIssue.value === "reason_required" ? "reasons" : "note"
    return [{ code: banIssue.value, field }]
  }
  return showIssues.value ? formBanIssues(form.value) : []
})

watch(form, () => {
  banIssue.value = null
})

watch(saved, (next, previous) => {
  if (isSameFormBan(form.value, next) || !isSameFormBan(form.value, previous)) return
  form.value = next
  formKey.value++
})

async function submit() {
  if (sending.value) return
  showIssues.value = true
  if (formBanIssues(form.value).length) {
    await nextTick()
    fields.value?.focusFirstIssue()
    return
  }
  if (form.value.duration === DEFINITIVE && !isDefinitive.value) {
    isConfirming.value = true
    return
  }
  await send()
}

async function send() {
  const isSaved = await sendBan(toBan(account.value.id, form.value), ban.value ? "change" : "ban")
  isConfirming.value = false
  if (isSaved) showIssues.value = false
}
</script>

<template>
  <aside
    id="review"
    aria-labelledby="review-title"
    class="grid min-w-0 content-start gap-5 rounded-lg border border-border bg-card p-5 md:p-6"
    data-testid="account-panel"
  >
    <div>
      <Heading id="review-title" level="h2">
        {{ ban ? t("admin.account.banned.title") : t("admin.account.ban") }}
      </Heading>
      <ModerationOtherDecision :decision="lastDecision" :name />
    </div>

    <dl
      v-if="ban"
      class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm [&_dt]:text-muted-foreground"
      data-testid="account-ban"
    >
      <dt>{{ t("admin.account.banned.why") }}</dt>
      <dd><ModerationBanReasons :reasons="ban.reasons" /></dd>
      <dt>{{ t("admin.account.banned.until") }}</dt>
      <dd>{{ formatBanEnd(ban, locale) || t("admin.account.definitive") }}</dd>
      <dt>{{ t("admin.account.banned.since") }}</dt>
      <dd>{{ formatFullDay(ban.createdAt, locale) }}</dd>
      <template v-if="noForm && ban.note">
        <dt>{{ t("admin.account.banned.note") }}</dt>
        <dd><RichText class="content wrap-anywhere" :html="ban.note" /></dd>
      </template>
    </dl>

    <p v-if="noForm" :data-testid="`account-${noForm}`">{{ t(`admin.account.${noForm}`) }}</p>

    <UiButton
      v-if="canLift"
      variant="outline"
      class="gap-2"
      :disabled="!!sending"
      data-testid="account-unban"
      @click="unban(account.id)"
    >
      <PhCircleNotch v-if="sending === 'unban'" class="animate-spin" aria-hidden="true" />
      <PhArrowCounterClockwise v-else aria-hidden="true" />
      {{ t("admin.account.lift") }}
    </UiButton>

    <template v-if="!noForm">
      <h3 v-if="ban" class="border-t border-border pt-4 font-bold">
        {{ t("admin.account.change") }}
      </h3>

      <form class="grid gap-5" novalidate data-testid="ban-form" @submit.prevent="submit">
        <ModerationBanForm
          ref="fields"
          :key="formKey"
          v-model="form"
          :issues
          :may-ban-for-good="mayBanForGood"
          :is-change="!!ban"
        />
        <div class="grid gap-2">
          <UiButton
            type="submit"
            variant="destructive"
            class="gap-2"
            :disabled="!!sending"
            :aria-describedby="ban ? undefined : 'ban-explain'"
            data-testid="ban-send"
          >
            <PhCircleNotch v-if="sending === 'ban'" class="animate-spin" aria-hidden="true" />
            <PhProhibit v-else aria-hidden="true" />
            {{ ban ? t("admin.account.change") : t("admin.account.ban") }}
          </UiButton>
          <p v-if="!ban" id="ban-explain" class="text-caption text-muted-foreground">
            {{ t("admin.account.explain") }}
          </p>
        </div>
      </form>

      <ModerationConfirmBan
        v-model:open="isConfirming"
        :name
        :form
        :sending="!!sending"
        @confirm="send"
      />
    </template>

    <div
      v-if="!isOwn && (hasOpenReport || account.name)"
      class="grid gap-4 border-t border-border pt-4"
      data-testid="account-less"
    >
      <h3 v-if="!noForm" class="text-sm font-bold">{{ t("admin.account.less") }}</h3>

      <div v-if="hasOpenReport" class="grid gap-2">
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

      <div v-if="account.name" class="grid gap-2">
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
    </div>
  </aside>
</template>
