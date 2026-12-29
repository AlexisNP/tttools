import {
  CHARACTER_SECTIONS_MAX,
  type CharacterSection,
  type CharacterSectionRequest
} from "@@/models/Characters"
import { isSameSection, toSection } from "~/utils/character/characterForm"
import { isLimitReached } from "~/utils/errors/errorIssues"

export type EditedSection = CharacterSection["id"] | "new"

export function useSectionEditing(
  sections: Ref<CharacterSection[]>,
  {
    characterId,
    isBusy,
    onUnsaved
  }: {
    characterId: MaybeRefOrGetter<number>
    isBusy: Ref<boolean>
    onUnsaved: () => void
  }
) {
  const { t } = useI18n()
  const { tellIfBanned } = useAccountBan()

  const editedId = ref<EditedSection | null>(null)
  const original = ref<CharacterSectionRequest | null>(null)
  const draft = ref<CharacterSectionRequest | null>(null)
  const error = ref<string>()

  const isDirty = computed(
    () => !!draft.value && !!original.value && !isSameSection(draft.value, original.value)
  )
  watch(isDirty, (dirty) => {
    if (!dirty) error.value = undefined
  })

  function open(id: EditedSection, { title, content, hidden }: CharacterSectionRequest) {
    if (isBusy.value) return
    if (isDirty.value) {
      error.value = t("entity.character.section.unsaved")
      onUnsaved()
      return
    }
    original.value = { title, content, hidden }
    draft.value = { title, content, hidden }
    editedId.value = id
  }

  function close() {
    editedId.value = null
    original.value = null
    draft.value = null
    error.value = undefined
  }

  async function save(): Promise<CharacterSection | undefined> {
    if (!draft.value || isBusy.value) return
    const id = editedId.value
    isBusy.value = true
    error.value = undefined

    const { data, error: failure } = await tryCatch(
      id === "new"
        ? $fetch<CharacterSection>(`/api/characters/${toValue(characterId)}/sections`, {
            method: "POST",
            body: toSection(draft.value)
          })
        : $fetch<CharacterSection>(`/api/characters/sections/${id}`, {
            method: "PATCH",
            body: toSection(draft.value)
          })
    )
    isBusy.value = false

    if (failure) {
      if (tellIfBanned(failure)) return
      error.value = isLimitReached(failure)
        ? t("entity.character.section.full", { max: CHARACTER_SECTIONS_MAX })
        : t("entity.character.section.saveError")
      return
    }

    sections.value =
      id === "new"
        ? [...sections.value, data]
        : sections.value.map((section) => (section.id === id ? data : section))
    close()
    return data
  }

  return { editedId, draft, error, isDirty, open, close, save }
}
