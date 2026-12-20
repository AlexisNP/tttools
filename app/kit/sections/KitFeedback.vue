<script setup lang="ts">
import { PhFlag } from "@phosphor-icons/vue"
import { UiButton, UiLabel, UiProgress, UiSkeleton, UiTextarea, WarningNote } from "#components"
import { Progress } from "@/components/ui/progress"
import { toast, toastVariants } from "@/components/ui/toast"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

const toastTexts = {
  default: { title: "Calendar copied", description: "The link is in your clipboard." },
  destructive: { title: "The calendar could not be saved", description: "Try again later." },
  success: { title: "Event deleted", description: "Market day is gone." },
  warning: {
    title: "2 events will be kept as orphans",
    description: "Their month no longer exists."
  }
}
type ToastVariant = keyof typeof toastTexts
const toastKinds = Object.keys(toastTexts) as ToastVariant[]

function showToast(variant: ToastVariant) {
  toast({ ...toastTexts[variant], variant })
}

/** As the calendar import shows its progress (useCalendarImport.ts) */
function showProgressToast() {
  toast({
    title: "Checking the file",
    description: h("span", { class: "grid gap-2" }, [
      h("span", { class: "break-all" }, "harptos.json"),
      h(Progress, { modelValue: 30 })
    ])
  })
}
</script>

<template>
  <KitSection
    id="feedback"
    title="Feedback"
    description="Toasts (bottom right on large screens, at the top on phones), progress bars and loading skeletons."
  >
    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Callout (WarningNote)</h3>
      <p class="max-w-prose text-xs text-muted-foreground">
        On the paper grain, wherever it sits. The <code>warning</code> tone (the default): what a
        save will do that the person may not expect, in the calendar edit form. The
        <code>destructive</code> tone: an error that needs explaining, under its field, which points
        at it with <code>aria-describedby</code>; short field errors stay <code>FieldError</code>.
        The <code>icon</code> slot replaces the icon.
      </p>
      <KitThemed v-slot="{ theme }">
        <div class="grid max-w-lg gap-2">
          <WarningNote>Primo holds 3 events: they will be kept, as orphaned events.</WarningNote>
          <WarningNote>
            <p>2 events would end up on a day the calendar no longer has:</p>
            <ul class="list-disc pl-5">
              <li>Market day</li>
              <li>The long night</li>
            </ul>
          </WarningNote>
          <div class="grid gap-1.5">
            <UiLabel :for="`kit-callout-details-${theme}`">Details</UiLabel>
            <UiTextarea
              :id="`kit-callout-details-${theme}`"
              aria-invalid="true"
              :aria-describedby="`kit-callout-error-${theme}`"
            />
            <WarningNote
              :id="`kit-callout-error-${theme}`"
              tone="destructive"
              data-testid="kit-callout-destructive"
            >
              Say what is wrong when you pick “Something else”.
            </WarningNote>
          </div>
          <WarningNote data-testid="kit-callout-icon">
            <template #icon><PhFlag size="16" weight="bold" /></template>
            This world was reported twice for someone else's work.
            <a href="#feedback" class="font-semibold underline">See the reports</a>
          </WarningNote>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Toast</h3>
      <div class="flex flex-wrap gap-3">
        <UiButton variant="outline" data-testid="kit-toast-default" @click="showToast('default')">
          Default toast
        </UiButton>
        <UiButton
          variant="outline"
          data-testid="kit-toast-destructive"
          @click="showToast('destructive')"
        >
          Destructive toast
        </UiButton>
        <UiButton variant="outline" data-testid="kit-toast-success" @click="showToast('success')">
          Success toast
        </UiButton>
        <UiButton variant="outline" data-testid="kit-toast-warning" @click="showToast('warning')">
          Warning toast
        </UiButton>
        <UiButton variant="outline" data-testid="kit-toast-progress" @click="showProgressToast">
          Toast with progress
        </UiButton>
      </div>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">
        Toast variants (static copies, with the toast's classes)
      </h3>
      <KitThemed>
        <div class="grid max-w-md gap-3">
          <div
            v-for="kind in toastKinds"
            :key="kind"
            :class="toastVariants({ variant: kind })"
            :data-testid="`kit-toast-static-${kind}`"
          >
            <div class="grid gap-1">
              <p class="text-[.85em] font-semibold">{{ toastTexts[kind].title }}</p>
              <p class="text-sm">{{ toastTexts[kind].description }}</p>
            </div>
          </div>
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Progress</h3>
      <KitThemed>
        <div class="grid max-w-md gap-3">
          <UiProgress
            v-for="value in [0, 40, 100]"
            :key="value"
            :model-value="value"
            :aria-label="`${value}%`"
          />
        </div>
      </KitThemed>
    </div>

    <div class="space-y-2">
      <h3 class="text-sm font-semibold">Skeleton</h3>
      <KitThemed>
        <div class="flex max-w-md items-center gap-4">
          <UiSkeleton class="size-12 shrink-0 rounded-full" />
          <div class="grid flex-1 gap-2">
            <UiSkeleton class="h-4 w-3/4" />
            <UiSkeleton class="h-4 w-1/2" />
            <UiSkeleton class="h-4 w-2/3" />
          </div>
        </div>
      </KitThemed>
    </div>
  </KitSection>
</template>
