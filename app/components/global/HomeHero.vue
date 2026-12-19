<script setup lang="ts">
/**
 * The front page's band: the headline and a sample date on the left, the tagline and the way in
 * on the right, the ridge behind and the ruler of ages over its foot.
 *
 * It lays itself out on its own width (container queries), so the kit can show the phone layout
 * in a narrow frame. On a phone the band grows with its text and the ridge keeps a fixed height
 * at its foot; the ridge sits under the grain (z -1) so the speckle covers the mountains too.
 */
const { titleTag = "h1" } = defineProps<{
  /** The kit shows the band under its own h1, so it asks for an h2. */
  titleTag?: "h1" | "h2"
}>()

const { t } = useI18n()

const eras = computed(() =>
  (["ash", "vel", "winter"] as const).map((era) => ({ label: t(`pages.home.eras.${era}`) }))
)
</script>

<template>
  <div class="@container">
    <section
      class="grain relative flex flex-col overflow-hidden rounded-xl border bg-background @3xl:h-150"
      data-testid="home-hero"
    >
      <Ridge class="absolute inset-x-0 bottom-0 -z-2 h-96 @3xl:h-full" />

      <div class="grid gap-6 p-6 @3xl:grid-cols-[3fr_2fr] @3xl:gap-14 @3xl:p-14">
        <div class="space-y-5">
          <component :is="titleTag" class="font-display text-display text-balance">
            {{ $t("pages.home.h1") }}
          </component>
          <i18n-t keypath="pages.home.sample" tag="p" scope="global" class="max-w-prose">
            <template #date>
              <strong class="font-bold">{{ $t("pages.home.sampleDate") }}</strong>
            </template>
          </i18n-t>
        </div>

        <div class="space-y-5 @3xl:pt-3">
          <p class="max-w-prose">{{ $t("pages.home.tagline") }}</p>
          <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
            <UserDashboardLink />
            <UiButton variant="link" class="px-0" as-child>
              <NuxtLink to="/explore">{{ $t("pages.home.explore") }}</NuxtLink>
            </UiButton>
          </div>
        </div>
      </div>

      <div class="mt-auto px-6 pt-36 pb-6 @3xl:px-14 @3xl:pt-0 @3xl:pb-10">
        <AgesRuler :eras :today="$t('pages.home.today')" :caption="$t('pages.home.rulerCaption')" />
      </div>
    </section>
  </div>
</template>
