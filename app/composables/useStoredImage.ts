export type ReadStoredImage = (bucket: string, path: string) => Promise<Uint8Array>

export function useStoredImage(): ReadStoredImage {
  const supabase = useSupabaseClient()

  return async (bucket, path) => {
    const { publicUrl } = supabase.storage.from(bucket).getPublicUrl(path).data
    const response = await fetch(publicUrl)
    if (!response.ok) throw new Error(`Image ${path} could not be read`)
    return new Uint8Array(await response.arrayBuffer())
  }
}
