<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import type { RPGDate } from "@@/models/Date"
import {
  PhAlarm,
  PhCircleNotch,
  PhEye,
  PhEyeClosed,
  PhMapPinArea,
  PhTag
} from "@phosphor-icons/vue"
import { isPrivateEvent } from "@@/models/Category"

const { t } = useI18n()
const { tellIfBanned } = useAccountBan()

const emit = defineEmits(["event-created"])

const props = defineProps<{
  date?: RPGDate
  btnClass?: string
}>()

const { eventSkeleton } = storeToRefs(useCalendar())
const { submitSkeleton, cancelLatestRequest } = useCalendar()

const newEventTitle = shallowRef<ComponentPublicInstance>()
useFocus(newEventTitle, { initialValue: true })

const isLoading = ref(false)

const formErrors = reactive<{ message: string | null }>({
  message: null
})

async function handleSubmit() {
  // Prevent form submission if already loading
  if (isLoading.value) return

  isLoading.value = true

  const { error } = await tryCatch(submitSkeleton())

  if (error) {
    const message = isLimitReached(error) ? t("entity.calendar.event.full") : error.message
    formErrors.message = tellIfBanned(error) ? null : message
    isLoading.value = false
    return
  }

  emit("event-created")
  isLoading.value = false
}

/**
 * Click on the cancel button
 *
 * Must cancel the abortController in the store, and stop the loading
 */
function handleCancel() {
  cancelLatestRequest()
  isLoading.value = false
}
</script>

<template>
  <form @submit.prevent="handleSubmit">
    <div class="grid grid-cols-2 gap-y-3">
      <div class="col-span-2 pl-8">
        <InputTitleField
          id="new-event-title"
          ref="newEventTitle"
          v-model="eventSkeleton.title"
          name="new-event-title"
          required
          :placeholder="$t('entity.calendar.event.title')"
          :maxlength="120"
          pattern="([A-Za-zÀ-ÖØ-öø-ÿ0-9\s\&\-\~]+){3,120}"
        />
        <div class="mt-2 mb-1 text-xs text-muted-foreground">
          {{ t("entity.calendar.event.patterns.title") }}
        </div>
      </div>

      <div class="col-span-2 my-2 pl-8">
        <InputEditor v-model="eventSkeleton.description" disable-blocks />

        <div class="mt-2 mb-1 text-xs text-muted-foreground">
          {{ t("entity.calendar.event.patterns.description") }}
        </div>
      </div>

      <div class="col-span-2">
        <!-- Wraps on narrow screens: dates with an era's year can be long -->
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <PhAlarm size="18" weight="fill" class="shrink-0" />

          <CalendarInputRPGDate
            v-model:model-value="eventSkeleton.startDate"
            :placeholder="$t('entity.calendar.date.start')"
            :initial-date="props.date"
            :required="true"
          />

          <span>—</span>

          <CalendarInputRPGDate
            v-model:model-value="eventSkeleton.endDate"
            :placeholder="$t('entity.calendar.date.end')"
            :initial-date="props.date"
          />
        </div>
      </div>

      <div class="col-span-2">
        <CalendarInputRepeat
          v-model="eventSkeleton.repeat"
          :start-date="eventSkeleton.startDate"
          :end-date="eventSkeleton.endDate"
        />
      </div>

      <div class="col-span-2">
        <div class="flex items-center gap-4">
          <PhTag size="18" weight="fill" class="shrink-0" />

          <CalendarInputEventCategory
            v-model="eventSkeleton.category"
            :placeholder="$t('entity.category.addPrimary')"
          />
        </div>
      </div>

      <div class="col-span-2 mb-2">
        <div class="flex items-center gap-4">
          <PhMapPinArea size="18" weight="fill" />

          <div class="grow">
            <InputTitleField
              id="new-event-location"
              v-model="eventSkeleton.location"
              name="new-event-location"
              :placeholder="$t('entity.calendar.event.addLocation')"
              :maxlength="160"
              pattern="([A-Za-zÀ-ÖØ-öø-ÿ0-9\s\&\-\~]+){3,160}"
              size="line"
            />
            <div class="mt-2 mb-1 text-xs text-muted-foreground">
              {{ t("entity.calendar.event.patterns.location") }}
            </div>
          </div>
        </div>
      </div>

      <div class="col-span-2">
        <div class="flex items-center gap-4">
          <PhEye v-if="!isPrivateEvent(eventSkeleton)" size="18" weight="fill" />
          <PhEyeClosed v-else size="18" />

          <div class="flex items-center gap-x-2">
            <UiCheckbox id="new-event-visibility" v-model="eventSkeleton.hidden" />
            <UiLabel for="new-event-visibility">
              {{ $t("entity.calendar.event.hiddenLabel") }}
            </UiLabel>
          </div>
        </div>
        <p
          v-if="eventSkeleton.category?.hidden && !eventSkeleton.hidden"
          class="mt-1 ml-[34px] text-xs opacity-75"
          data-testid="private-by-category"
        >
          {{
            $t("entity.calendar.event.privateByCategory", {
              category: eventSkeleton.category.name
            })
          }}
        </p>
      </div>

      <div class="pl-8">
        <FieldError v-if="formErrors.message">{{ formErrors.message }}</FieldError>
      </div>

      <div class="flex gap-2 justify-end">
        <Transition name="fade-delay">
          <UiButton
            v-if="isLoading"
            type="button"
            size="sm"
            variant="destructive"
            @click.prevent="handleCancel"
          >
            {{ $t("ui.action.cancel") }}
          </UiButton>
        </Transition>

        <UiButton size="sm" :disabled="isLoading">
          <Transition name="fade">
            <PhCircleNotch v-if="isLoading" size="20" class="opacity-50 animate-spin" />
          </Transition>

          {{ $t("ui.action.save") }}
        </UiButton>
      </div>
    </div>
  </form>
</template>
