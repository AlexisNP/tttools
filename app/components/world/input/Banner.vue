<script lang="ts" setup>
import { PhCircleNotch, PhImage, PhTrash } from "@phosphor-icons/vue"
import { WORLD_BANNER_MAX_SIDE, worldBannerIssues } from "@@/models/World"
import type { FormImage } from "~/utils/browser/imageForm"

/**
 * The world's banner in the edit form: a preview, a button to pick an image and one to remove
 * the banner. A picked image is shrunk and checked here, then kept in the model until the form
 * is saved; nothing is sent before.
 */
const props = defineProps<{
  /** Id of the pick button, for the label */
  id?: string
}>()

const banner = defineModel<FormImage>({ required: true })

const { t } = useI18n()

const fileInput = useTemplateRef<HTMLInputElement>("fileInput")

const { previewUrl, isPreparing, error, handleFile, remove } = useImageInput(banner, {
  maxSide: WORLD_BANNER_MAX_SIDE,
  issues: worldBannerIssues
})
</script>

<template>
  <div class="grid gap-3">
    <WorldBanner v-if="banner.kind === 'stored'" :path="banner.path" variant="card" />
    <div
      v-else-if="banner.kind === 'new' && previewUrl"
      data-testid="world-banner-preview"
      class="h-28 sm:h-32 rounded-t-lg overflow-hidden"
    >
      <!-- Styled like the stored banner (WorldBanner), so the preview shows the result -->
      <img
        :src="previewUrl"
        alt=""
        class="size-full object-cover mask-b-from-10% opacity-75 max-sm:opacity-25"
      />
    </div>
    <div
      v-else
      class="h-28 sm:h-32 rounded-lg border border-dashed grid place-items-center text-sm text-muted-foreground"
    >
      <span class="flex items-center gap-2">
        <PhImage size="20" />
        {{ t("entity.world.banner.empty") }}
      </span>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <UiButton
        :id="props.id"
        type="button"
        variant="outline"
        :disabled="isPreparing"
        data-testid="world-banner-choose"
        @click="fileInput?.click()"
      >
        <PhCircleNotch v-if="isPreparing" size="18" class="opacity-50 animate-spin" />
        <PhImage v-else size="18" />
        {{
          isPreparing
            ? t("entity.world.banner.preparing")
            : banner.kind === "none"
              ? t("entity.world.banner.choose")
              : t("entity.world.banner.replace")
        }}
      </UiButton>

      <UiButton
        v-if="banner.kind !== 'none'"
        type="button"
        variant="destructive"
        size="icon"
        class="size-10 shrink-0"
        :aria-label="t('entity.world.banner.remove')"
        :title="t('entity.world.banner.remove')"
        :disabled="isPreparing"
        data-testid="world-banner-remove"
        @click="remove"
      >
        <PhTrash size="18" />
      </UiButton>

      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        class="hidden"
        data-testid="world-banner-file"
        @change="handleFile"
      />
    </div>

    <p class="text-sm text-muted-foreground">{{ t("entity.world.banner.hint") }}</p>
    <FieldError v-if="error" data-testid="world-banner-error">
      {{ t(`entity.world.banner.errors.${error}`) }}
    </FieldError>
  </div>
</template>
