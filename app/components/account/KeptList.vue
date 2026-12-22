<script lang="ts" setup>
import { PhArrowSquareOut } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { buttonVariants } from "~/components/ui/button"

const user = useSupabaseUser()
const usesGoogle = computed(() => {
  const { provider, providers } = user.value?.app_metadata ?? {}
  return provider === "google" || !!providers?.includes("google")
})
</script>

<template>
  <div class="grid justify-items-start gap-2">
    <ul class="grid list-disc gap-1.5 pl-5 text-sm" data-testid="account-kept">
      <li>{{ $t("account.delete.stays.reports") }}</li>
      <li>{{ $t("account.delete.stays.copies") }}</li>
      <li>{{ $t("account.delete.stays.backups") }}</li>
      <i18n-t v-if="usesGoogle" keypath="account.delete.stays.google" tag="li" scope="global">
        <template #link>
          <a
            href="https://myaccount.google.com/connections"
            target="_blank"
            rel="noopener"
            :class="cn(buttonVariants({ variant: 'link' }), 'h-auto p-0')"
          >
            {{ $t("account.delete.stays.googleLink") }}
            <PhArrowSquareOut size="14" aria-hidden="true" />
          </a>
        </template>
      </i18n-t>
    </ul>
    <NuxtLink
      to="/privacy"
      :class="cn(buttonVariants({ variant: 'link' }), 'h-auto p-0')"
      data-testid="account-privacy"
    >
      {{ $t("account.delete.stays.privacy") }}
    </NuxtLink>
  </div>
</template>
