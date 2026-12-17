<script setup lang="ts">
import { UiButton, UiProgress, UiSkeleton } from "#components"
import { Progress } from "@/components/ui/progress"
import { toast } from "@/components/ui/toast"
import KitSection from "../components/KitSection.vue"
import KitThemed from "../components/KitThemed.vue"

function showToast(variant: "default" | "destructive" | "success") {
  const texts = {
    default: { title: "Calendar copied", description: "The link is in your clipboard." },
    destructive: { title: "The calendar could not be saved", description: "Try again later." },
    success: { title: "Event deleted", description: "Market day is gone." }
  }
  toast({ ...texts[variant], variant })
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
        <UiButton variant="outline" data-testid="kit-toast-progress" @click="showProgressToast">
          Toast with progress
        </UiButton>
      </div>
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
