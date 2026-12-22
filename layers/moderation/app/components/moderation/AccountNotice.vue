<script lang="ts" setup>
import { PhProhibit } from "@phosphor-icons/vue"
import { SUPPORT_EMAIL } from "@@/models/Account"
import type { AccountBan } from "@@/models/Moderation"
import { textLink } from "@/lib/interactive"
import { formatBanEnd } from "../../utils/moderationTime"

const { ban, isClosed } = defineProps<{ ban: AccountBan; isClosed?: boolean }>()

const { t, locale } = useI18n()

const id = useId()

const kind = computed(() => (ban.expiresAt ? "until" : "definitive"))

const date = computed(() => formatBanEnd(ban, locale.value))

const appeal = computed(
  () => `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t("account.banned.subject"))}`
)
</script>

<template>
  <section
    :aria-labelledby="`${id}-title`"
    class="grain grid gap-4 rounded-lg border border-destructive bg-card p-4 text-card-foreground md:p-7"
    data-testid="account-banned"
  >
    <div class="flex items-start gap-2.5 text-destructive">
      <PhProhibit size="20" weight="bold" class="mt-1 shrink-0" aria-hidden="true" />
      <Heading :id="`${id}-title`" level="h2">
        {{ $t(`account.banned.title.${kind}`, { date }) }}
      </Heading>
    </div>

    <p class="max-w-prose">{{ $t(`account.banned.text.${kind}`) }}</p>

    <div class="grid gap-2.5">
      <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <p :id="`${id}-why`" class="font-medium">{{ $t("account.banned.why") }}</p>
        <ModerationBanReasons
          :reasons="ban.reasons"
          :aria-labelledby="`${id}-why`"
          data-testid="account-banned-reasons"
        />
      </div>
      <RichText
        v-if="ban.note"
        class="content max-w-prose border-l-2 border-border pl-3 text-sm wrap-anywhere"
        :html="ban.note"
        data-testid="account-banned-note"
      />
      <i18n-t keypath="account.banned.rules" tag="p" scope="global">
        <template #rules>
          <NuxtLink to="/rules" :class="textLink">{{ $t("report.rules") }}</NuxtLink>
        </template>
      </i18n-t>
    </div>

    <p v-if="!isClosed" class="max-w-prose">{{ $t("account.banned.still") }}</p>

    <i18n-t keypath="account.banned.appeal" tag="p" scope="global">
      <template #email>
        <a :href="appeal" :class="textLink" data-testid="account-banned-appeal">{{
          SUPPORT_EMAIL
        }}</a>
      </template>
    </i18n-t>
  </section>
</template>
