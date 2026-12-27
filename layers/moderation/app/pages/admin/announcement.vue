<script setup lang="ts">
import { PhCircleNotch } from "@phosphor-icons/vue"
import {
  formAnnouncementIssues,
  toAnnouncementRequest,
  toFormAnnouncement
} from "../../utils/announcementForm"

definePageMeta({ layout: "moderation", middleware: ["moderation-admin"] })

const { t, locale } = useI18n()
const { publishAnnouncement, removeAnnouncement } = useModeration()
const { announcement, refresh } = useAnnouncement()

const { sending, submit } = useModerationSubmit({
  issueCodes: [],
  refusalTitle: () => t("admin.announcement.errors.title"),
  refusalText: () => t("admin.detail.errors.unknown"),
  onDone: () => refresh()
})

const fields = useTemplateRef<{ focusFirstIssue: () => void }>("fields")
const form = ref(toFormAnnouncement())
const formKey = ref(0)
const showIssues = ref(false)
const issues = computed(() => (showIssues.value ? formAnnouncementIssues(form.value) : []))

const shownText = computed(() => {
  if (!announcement.value) return ""
  const { publishedAt, endsAt } = announcement.value
  const from = formatDateTime(publishedAt, locale.value)
  return endsAt
    ? t("admin.announcement.shownUntil", { from, to: formatDateTime(endsAt, locale.value) })
    : t("admin.announcement.shownForever", { from })
})

async function publish() {
  showIssues.value = true
  if (issues.value.length) {
    await nextTick()
    fields.value?.focusFirstIssue()
    return
  }
  const isPublished = await submit(
    "publish",
    () => publishAnnouncement(toAnnouncementRequest(form.value)),
    t("admin.announcement.done.publish")
  )
  if (!isPublished) return
  showIssues.value = false
  form.value = toFormAnnouncement()
  formKey.value++
}

function remove(id: number) {
  return submit("remove", () => removeAnnouncement(id), t("admin.announcement.done.remove"))
}
</script>

<template>
  <div class="px-5 py-8 md:px-14">
    <Head>
      <Title>{{ t("admin.sections.announcement") }} · {{ t("admin.title") }}</Title>
    </Head>

    <div class="grid max-w-6xl gap-8">
      <ModerationPageHeader
        :title="t('admin.sections.announcement')"
        :crumbs="[{ label: t('admin.sections.announcement') }]"
      >
        <template #after>
          <p class="max-w-prose text-muted-foreground">{{ t("admin.announcement.intro") }}</p>
        </template>
      </ModerationPageHeader>

      <section aria-labelledby="announcement-current" class="grid gap-3">
        <Heading id="announcement-current" level="h2">
          {{ t("admin.announcement.current") }}
        </Heading>
        <div
          v-if="announcement"
          class="grid gap-4 rounded-lg border border-border bg-card p-5 md:p-6"
          data-testid="announcement-current"
        >
          <dl
            class="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)] [&_dt]:text-sm [&_dt]:leading-6 [&_dt]:text-muted-foreground"
          >
            <dt>{{ t("admin.announcement.french") }}</dt>
            <dd lang="fr">
              <RichText class="content wrap-anywhere" :html="announcement.textFr" />
            </dd>
            <dt>{{ t("admin.announcement.english") }}</dt>
            <dd lang="en">
              <RichText class="content wrap-anywhere" :html="announcement.textEn" />
            </dd>
          </dl>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-caption text-muted-foreground" data-testid="announcement-dates">
              {{ shownText }}
            </p>
            <UiButton
              variant="destructive"
              size="sm"
              class="gap-1.5"
              :disabled="!!sending"
              data-testid="announcement-remove"
              @click="remove(announcement.id)"
            >
              <PhCircleNotch
                v-if="sending === 'remove'"
                size="16"
                class="animate-spin"
                aria-hidden="true"
              />
              {{ t("admin.announcement.remove") }}
            </UiButton>
          </div>
        </div>
        <p
          v-else
          class="rounded-lg border border-border bg-card px-5 py-4 text-muted-foreground"
          data-testid="announcement-none"
        >
          {{ t("admin.announcement.none") }}
        </p>
      </section>

      <section aria-labelledby="announcement-new" class="grid gap-4">
        <Heading id="announcement-new" level="h2">{{ t("admin.announcement.new") }}</Heading>
        <form
          class="grid max-w-2xl gap-5"
          novalidate
          data-testid="announcement-form"
          @submit.prevent="publish"
        >
          <ModerationAnnouncementForm ref="fields" :key="formKey" v-model="form" :issues />
          <p v-if="announcement" class="text-caption text-muted-foreground">
            {{ t("admin.announcement.replaces") }}
          </p>
          <UiButton
            type="submit"
            class="gap-2 justify-self-start"
            :disabled="!!sending"
            data-testid="announcement-publish"
          >
            <PhCircleNotch
              v-if="sending === 'publish'"
              size="18"
              class="animate-spin"
              aria-hidden="true"
            />
            {{ t("admin.announcement.publish") }}
          </UiButton>
        </form>
      </section>
    </div>
  </div>
</template>
