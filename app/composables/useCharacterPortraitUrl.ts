import { CHARACTER_PORTRAIT_BUCKET } from "@@/models/Characters"

const STORED_PATH = /^\d+\//

export function useCharacterPortraitUrl() {
  const supabase = useSupabaseClient()

  return (image: string | null | undefined): string | null | undefined =>
    image && STORED_PATH.test(image)
      ? supabase.storage.from(CHARACTER_PORTRAIT_BUCKET).getPublicUrl(image).data.publicUrl
      : image
}
