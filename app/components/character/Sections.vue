<script lang="ts" setup>
import { PhPlus } from "@phosphor-icons/vue"
import { CHARACTER_SECTIONS_MAX, type CharacterSection } from "@@/models/Characters"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const { characterId, readOnly = false } = defineProps<{
  characterId: number
  readOnly?: boolean
}>()

const sections = defineModel<CharacterSection[]>({ required: true })
const hasUnsaved = defineModel<boolean>("unsaved", { default: false })

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()

const IDEAS = ["appearance", "personality", "story", "relations", "secrets"] as const

const isBusy = ref(false)
const form = useTemplateRef<{ focus: () => void } | { focus: () => void }[]>("form")

const {
  editedId,
  draft,
  error: formError,
  isDirty,
  open,
  close,
  save
} = useSectionEditing(sections, {
  characterId: () => characterId,
  isBusy,
  onUnsaved: () => [form.value].flat()[0]?.focus()
})
watch(isDirty, (dirty) => (hasUnsaved.value = dirty))

if (!readOnly) onNuxtReady(() => tryCatch(import("./SectionForm.vue")))

const isFull = computed(() => sections.value.length >= CHARACTER_SECTIONS_MAX)

async function focusOn(id: string) {
  await nextTick()
  document.getElementById(id)?.focus()
}

function add(idea?: (typeof IDEAS)[number]) {
  open("new", {
    title: idea ? t(`entity.character.section.idea.${idea}`) : "",
    content: "",
    hidden: idea === "secrets"
  })
}

function cancel() {
  const id = editedId.value
  close()
  void focusOn(id === "new" ? "section-add" : `section-edit-${id}`)
}

async function handleSave() {
  const saved = await save()
  if (saved) await focusOn(`section-title-${saved.id}`)
}

function tellError(error: unknown, key: "saveError" | "moveError") {
  if (tellIfBanned(error)) return
  toast({
    title: t(`entity.character.section.${key}`),
    variant: "destructive",
    duration: ToastLifetime.MEDIUM
  })
}

async function toggle(section: CharacterSection) {
  if (isBusy.value) return
  isBusy.value = true
  const { data, error } = await tryCatch(
    $fetch<CharacterSection>(`/api/characters/sections/${section.id}`, {
      method: "PATCH",
      body: { hidden: !section.hidden }
    })
  )
  isBusy.value = false
  if (error) return tellError(error, "saveError")
  sections.value = sections.value.map((other) => (other.id === data.id ? data : other))
}

async function move(section: CharacterSection, step: 1 | -1) {
  const from = sections.value.indexOf(section)
  const to = from + step
  if (isBusy.value || !sections.value[to]) return
  isBusy.value = true

  const moved = sections.value.toSpliced(from, 1).toSpliced(to, 0, section)
  const { error } = await tryCatch(
    $fetch(`/api/characters/${characterId}/sections/order`, {
      method: "PATCH",
      body: { ids: moved.map(({ id }) => id) }
    })
  )
  isBusy.value = false
  if (error) return tellError(error, "moveError")
  sections.value = moved
  await focusOn(`section-menu-${section.id}`)
}

const deleted = ref<CharacterSection | null>(null)
const isDeleting = ref(false)
function askDeletion(section: CharacterSection) {
  deleted.value = section
  isDeleting.value = true
}
function handleDeleted() {
  sections.value = sections.value.filter(({ id }) => id !== deleted.value?.id)
  isDeleting.value = false
}
function handleDialogClosed() {
  const menu = `section-menu-${deleted.value?.id}`
  void focusOn(document.getElementById(menu) ? menu : "section-add")
}
</script>

<template>
  <div>
    <ol v-if="sections.length">
      <li
        v-for="(section, index) in sections"
        :key="section.id"
        class="border-t py-6 last:border-b"
      >
        <LazyCharacterSectionForm
          v-if="draft && editedId === section.id"
          ref="form"
          v-model="draft"
          :is-saving="isBusy"
          :error="formError"
          @save="handleSave"
          @cancel="cancel"
        />
        <CharacterSection
          v-else
          :section
          :read-only
          :is-first="index === 0"
          :is-last="index === sections.length - 1"
          @edit="open(section.id, section)"
          @move="(step) => move(section, step)"
          @toggle="toggle(section)"
          @delete="askDeletion(section)"
        />
      </li>
    </ol>

    <div v-if="!readOnly" :class="sections.length ? 'pt-6' : 'border-t pt-6'">
      <LazyCharacterSectionForm
        v-if="draft && editedId === 'new'"
        ref="form"
        v-model="draft"
        :is-saving="isBusy"
        :error="formError"
        @save="handleSave"
        @cancel="cancel"
      />
      <template v-else>
        <p
          v-if="!sections.length"
          class="mb-4 max-w-[34rem] text-muted-foreground"
          data-testid="character-sections-empty"
        >
          {{ $t("entity.character.section.empty") }}
        </p>
        <p
          v-if="isFull"
          class="text-sm text-muted-foreground"
          data-testid="character-sections-full"
        >
          {{ $t("entity.character.section.full", { max: CHARACTER_SECTIONS_MAX }) }}
        </p>
        <UiButton
          v-else
          id="section-add"
          type="button"
          variant="outline"
          class="gap-1.5"
          data-testid="character-section-add"
          @click="add()"
        >
          <PhPlus size="16" weight="bold" />
          {{ $t("entity.character.section.add") }}
        </UiButton>
        <div v-if="!sections.length" class="mt-5 grid gap-2">
          <p id="section-ideas" class="text-sm text-muted-foreground">
            {{ $t("entity.character.section.ideas") }}
          </p>
          <ul class="flex flex-wrap gap-2" aria-labelledby="section-ideas">
            <li v-for="idea in IDEAS" :key="idea">
              <UiButton
                type="button"
                size="sm"
                variant="secondary"
                :data-testid="`character-section-idea-${idea}`"
                @click="add(idea)"
              >
                {{ $t(`entity.character.section.idea.${idea}`) }}
              </UiButton>
            </li>
          </ul>
        </div>
      </template>
    </div>

    <LazyCharacterDialogDelete
      v-if="deleted"
      :open="isDeleting"
      :title="$t('entity.character.section.delete')"
      :text="$t('entity.character.section.deleteText', { title: deleted.title })"
      :url="`/api/characters/sections/${deleted.id}`"
      @deleted="handleDeleted"
      @close="isDeleting = false"
      @closed="handleDialogClosed"
    />
  </div>
</template>
