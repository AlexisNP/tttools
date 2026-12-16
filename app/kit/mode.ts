import type { InjectionKey, Ref } from "vue"

/** Light or dark only, or both side by side (the page in light, a dark copy next to it) */
export type KitMode = "light" | "dark" | "both"

export const kitModes: KitMode[] = ["both", "light", "dark"]

export const kitModeKey: InjectionKey<Ref<KitMode>> = Symbol("kitMode")
