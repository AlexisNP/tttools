<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import { REPORT_REASONS, type OwnReport } from "@@/models/Moderation"
import type { APIError } from "@@/models/Errors"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

type ReportStep = "loading" | "form" | "signedOut" | "already" | "limit"

const REFUSAL_CODES = ["report_target_not_found", "report_own_content"]

const { t, locale } = useI18n()
const { toast } = useToast()
const user = useSupabaseUser()
const { auth } = useSupabaseClient()
const { reportItem, reportOpen, closeReport, fetchOwnReport, sendReport } = useModeration()

const step = ref<ReportStep>("loading")
const form = ref<FormReport>(toFormReport())
const ownReport = ref<OwnReport | null>(null)
const triedSending = ref(false)
const sending = ref(false)

const detailsIssue = computed(() =>
  triedSending.value ? formReportIssues(form.value)[0] : undefined
)

const subtitle = computed(() => {
  const item = reportItem.value
  if (!item) return ""
  return item.calendarName
    ? t("report.eventIn", { name: item.name, calendar: item.calendarName })
    : item.name
})

async function prepare() {
  const item = reportItem.value
  if (!item) return

  form.value = toFormReport()
  triedSending.value = false
  ownReport.value = null

  if (!user.value) {
    step.value = "signedOut"
    return
  }

  step.value = "loading"
  const { data } = await tryCatch(fetchOwnReport(item))
  if (reportItem.value !== item) return

  ownReport.value = data ?? null
  step.value = data ? "already" : "form"
}

watch([reportOpen, reportItem], ([open]) => open && prepare(), { immediate: true })

async function send() {
  const item = reportItem.value
  if (!item || sending.value) return

  triedSending.value = true
  if (!isValidFormReport(form.value)) return

  sending.value = true
  const { error } = await tryCatch(sendReport(toReport(item, form.value)))
  sending.value = false

  if (!error) {
    closeReport()
    toast({
      title: t("report.sent.title"),
      description: t("report.sent.text"),
      variant: "success",
      duration: ToastLifetime.MEDIUM
    })
    return
  }

  const refusal = (error as { data?: APIError }).data
  if (refusal?.statusCode === 403) {
    step.value = "signedOut"
    return
  }

  const code = refusal?.statusCode === 401 ? refusal.data?.errors?.[0]?.code : undefined
  if (code === "report_limit") {
    step.value = "limit"
    return
  }
  if (code === "already_reported") {
    const { data } = await tryCatch(fetchOwnReport(item))
    ownReport.value = data ?? null
    step.value = "already"
    return
  }

  toast({
    title: t("report.errors.title"),
    description: t(
      code && REFUSAL_CODES.includes(code) ? `report.errors.${code}` : "report.errors.unknown"
    ),
    variant: "destructive",
    duration: ToastLifetime.MEDIUM
  })
}

async function signIn() {
  await auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.href }
  })
}
</script>

<template>
  <UiDialog :open="reportOpen" @update:open="(open) => !open && closeReport()">
    <UiDialogContent class="max-w-lg content-start">
      <template v-if="reportItem">
        <template v-if="step === 'loading'">
          <UiDialogHeader class="pr-6">
            <UiDialogTitle>{{ $t(`report.title.${reportItem.target}`) }}</UiDialogTitle>
            <UiDialogDescription>{{ subtitle }}</UiDialogDescription>
          </UiDialogHeader>
          <div class="grid place-items-center py-8 text-muted-foreground">
            <PhCircleNotch size="32" class="animate-spin" :aria-label="$t('report.loading')" />
          </div>
        </template>

        <form
          v-else-if="step === 'form'"
          class="grid gap-5"
          data-testid="report-form"
          novalidate
          @submit.prevent="send"
        >
          <UiDialogHeader class="pr-6">
            <UiDialogTitle>{{ $t(`report.title.${reportItem.target}`) }}</UiDialogTitle>
            <UiDialogDescription>{{ subtitle }}</UiDialogDescription>
          </UiDialogHeader>

          <fieldset class="grid gap-3">
            <legend id="report-reason-legend" class="mb-3 text-sm font-medium">
              {{ $t("report.reason") }}
            </legend>
            <UiRadioGroup
              v-model="form.reason"
              aria-labelledby="report-reason-legend"
              class="gap-2.5"
              data-testid="report-reasons"
            >
              <div v-for="reason in REPORT_REASONS" :key="reason" class="flex items-center gap-2">
                <UiRadioGroupItem
                  :id="`report-reason-${reason}`"
                  :value="reason"
                  :data-testid="`report-reason-${reason}`"
                />
                <UiLabel :for="`report-reason-${reason}`" class="font-normal">
                  {{ $t(`report.reasons.${reason}`) }}
                </UiLabel>
              </div>
            </UiRadioGroup>
          </fieldset>

          <div class="grid gap-2">
            <UiLabel for="report-details">{{ $t("report.details") }}</UiLabel>
            <UiTextarea
              id="report-details"
              v-model="form.details"
              rows="3"
              :aria-invalid="detailsIssue ? 'true' : undefined"
              :aria-describedby="detailsIssue ? 'report-details-error' : 'report-details-hint'"
              data-testid="report-details"
            />
            <WarningNote
              v-if="detailsIssue"
              id="report-details-error"
              tone="destructive"
              data-testid="report-details-error"
            >
              <p>{{ $t(`report.issues.${detailsIssue.code}`) }}</p>
            </WarningNote>
            <p v-else id="report-details-hint" class="text-xs text-muted-foreground">
              {{ $t("report.detailsHint") }}
            </p>
          </div>

          <p class="text-sm text-muted-foreground">{{ $t("report.anonymous") }}</p>

          <UiDialogFooter class="gap-2">
            <UiButton type="button" variant="link" @click="closeReport">
              {{ $t("ui.action.cancel") }}
            </UiButton>
            <UiButton
              type="submit"
              class="gap-2"
              :disabled="!form.reason || sending"
              data-testid="report-send"
            >
              <PhCircleNotch v-if="sending" size="16" class="animate-spin" aria-hidden="true" />
              {{ $t("report.send") }}
            </UiButton>
          </UiDialogFooter>
        </form>

        <template v-else-if="step === 'already'">
          <UiDialogHeader class="pr-6">
            <UiDialogTitle>{{ $t(`report.already.title.${reportItem.target}`) }}</UiDialogTitle>
            <UiDialogDescription>{{ subtitle }}</UiDialogDescription>
          </UiDialogHeader>
          <p class="text-sm" data-testid="report-already">
            <template v-if="ownReport">
              {{
                $t("report.already.when", {
                  date: formatDateTime(ownReport.createdAt, locale),
                  reason: $t(`report.reasonsInline.${ownReport.reason}`)
                })
              }}
            </template>
            {{ $t("report.already.text") }}
          </p>
          <UiDialogFooter>
            <UiButton variant="outline" @click="closeReport">{{ $t("ui.action.close") }}</UiButton>
          </UiDialogFooter>
        </template>

        <template v-else-if="step === 'signedOut'">
          <UiDialogHeader class="pr-6">
            <UiDialogTitle>{{ $t("report.signedOut.title") }}</UiDialogTitle>
            <UiDialogDescription>{{ subtitle }}</UiDialogDescription>
          </UiDialogHeader>
          <i18n-t
            keypath="report.signedOut.text"
            tag="p"
            scope="global"
            class="text-sm"
            data-testid="report-signed-out"
          >
            <template #notice>
              <NuxtLink to="/about" class="underline underline-offset-4" @click="closeReport">
                {{ $t("report.legalNotice") }}
              </NuxtLink>
            </template>
          </i18n-t>
          <UiDialogFooter class="gap-2">
            <UiButton type="button" variant="link" @click="closeReport">
              {{ $t("ui.action.cancel") }}
            </UiButton>
            <UiButton data-testid="report-sign-in" @click="signIn">
              {{ $t("report.signedOut.signIn") }}
            </UiButton>
          </UiDialogFooter>
        </template>

        <template v-else-if="step === 'limit'">
          <UiDialogHeader class="pr-6">
            <UiDialogTitle>{{ $t("report.limit.title") }}</UiDialogTitle>
            <UiDialogDescription>{{ subtitle }}</UiDialogDescription>
          </UiDialogHeader>
          <i18n-t
            keypath="report.limit.text"
            tag="p"
            scope="global"
            class="text-sm"
            data-testid="report-limit"
          >
            <template #notice>
              <NuxtLink to="/about" class="underline underline-offset-4" @click="closeReport">
                {{ $t("report.legalNotice") }}
              </NuxtLink>
            </template>
          </i18n-t>
          <UiDialogFooter>
            <UiButton variant="outline" @click="closeReport">{{ $t("ui.action.close") }}</UiButton>
          </UiDialogFooter>
        </template>
      </template>
    </UiDialogContent>
  </UiDialog>
</template>
