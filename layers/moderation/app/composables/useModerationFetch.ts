import type { MaybeRefOrGetter } from "vue"
import type { AsyncData } from "#app"
import type { FetchError } from "ofetch"

export function useModerationFetch<T>(
  url: MaybeRefOrGetter<string>,
  options: { key: string; query?: MaybeRefOrGetter<Record<string, unknown>>; lazy?: boolean }
) {
  const { payload } = useNuxtApp()

  return useFetch(() => toValue(url), {
    key: options.key,
    lazy: options.lazy,
    query: computed(() => toValue(options.query)),
    default: () => payload.data[options.key]
  }) as AsyncData<T | undefined, FetchError | undefined>
}
