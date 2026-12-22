<script lang="ts" setup>
import { PhEyeSlash, PhShieldCheck } from "@phosphor-icons/vue"
import type { Moderation, ContentTarget } from "@@/models/Moderation"
import type { APIError } from "@@/models/Errors"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import { formatDay } from "../../utils/moderationTime"

const REFUSALS = ["target_not_found", "review_already_requested", "review_not_needed"]

const props = defineProps<{
  target: ContentTarget
  targetId: number
  moderation: Moderation
  calendarNb?: number
}>()

const emit = defineEmits<{ requested: [at: string] }>()

const { t, locale } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()
const { requestReview } = useModeration()

const titleId = useId()
const sending = ref(false)

const isHidden = computed(() => !!props.moderation.hiddenAt)
const requestedOn = computed(() => formatDay(props.moderation.reviewRequestedAt, locale.value))

const title = computed(() =>
  isHidden.value
    ? t(`moderationNotice.hidden.${props.target}`)
    : t("moderationNotice.notListed.title")
)

const consequence = computed(() => {
  if (!isHidden.value) return t("moderationNotice.notListed.text")
  if (props.target === "event") return ""
  if (props.target === "calendar") return t("moderationNotice.onlyYou.calendar")
  return props.calendarNb === undefined
    ? t("moderationNotice.onlyYou.world")
    : t("moderationNotice.onlyYou.worldCount", props.calendarNb)
})

async function request() {
  if (sending.value) return
  sending.value = true
  const { data, error } = await tryCatch(
    requestReview({ target: props.target, targetId: props.targetId })
  )
  sending.value = false

  if (!error) {
    emit("requested", data.createdAt)
    return
  }

  if (tellIfBanned(error)) return

  const code = (error as { data?: APIError }).data?.data?.errors?.[0]?.code
  toast({
    title: t("moderationNotice.errors.title"),
    description: t(`moderationNotice.errors.${code && REFUSALS.includes(code) ? code : "unknown"}`),
    variant: "destructive",
    duration: ToastLifetime.MEDIUM
  })
}
</script>

<template>
  <section
    :aria-labelledby="titleId"
    class="grain flex items-start gap-3 rounded-lg border p-4 text-sm"
    :class="
      isHidden
        ? 'border-destructive bg-card text-card-foreground'
        : 'border-warning bg-warning-muted text-warning-foreground'
    "
    :data-testid="`moderation-notice-${target}`"
  >
    <span class="mt-0.5 shrink-0" :class="{ 'text-destructive': isHidden }" aria-hidden="true">
      <PhEyeSlash v-if="isHidden" size="20" />
      <PhShieldCheck v-else size="20" />
    </span>

    <div class="grid min-w-0 gap-2">
      <component
        :is="target === 'event' ? 'p' : 'h2'"
        :id="titleId"
        class="font-bold"
        :class="{ 'text-destructive': isHidden }"
      >
        {{ title }}
      </component>

      <p v-if="consequence">{{ consequence }}</p>

      <div v-if="moderation.note" class="grid gap-1">
        <p>{{ t("moderationNotice.note") }}</p>
        <RichText
          class="content max-h-48 overflow-y-auto wrap-break-word"
          :html="moderation.note"
          data-testid="moderation-notice-note"
        />
      </div>

      <p v-if="isHidden && target !== 'event' && !requestedOn">
        {{ t("moderationNotice.whatToDo") }}
      </p>

      <UiButton
        size="sm"
        variant="outline"
        class="justify-self-start"
        :class="{ 'border-current hover:bg-current/15 active:bg-current/30': !isHidden }"
        :disabled="sending || !!requestedOn"
        data-testid="moderation-notice-request"
        @click="request"
      >
        {{
          requestedOn
            ? t("moderationNotice.requestedOn", { date: requestedOn })
            : t("moderationNotice.request")
        }}
      </UiButton>

      <p role="status" class="text-xs empty:hidden" :class="{ 'text-muted-foreground': isHidden }">
        <template v-if="requestedOn">{{ t("moderationNotice.waiting") }}</template>
      </p>
    </div>
  </section>
</template>
