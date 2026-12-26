<script setup lang="ts">
import { PhCheckCircle } from "@phosphor-icons/vue"
import { selectedText } from "@/lib/interactive"

const { stayOpen = false } = defineProps<{ stayOpen?: boolean }>()

const { locale, setLocale } = useI18n()

const languages = [
  { code: "fr", name: "Français", flag: "/images/flag-fr.png" },
  { code: "en", name: "English", flag: "/images/flag-uk.png" }
] as const

function choose(event: Event, code: (typeof languages)[number]["code"]) {
  if (stayOpen) event.preventDefault()
  setLocale(code)
}
</script>

<template>
  <UiDropdownMenuItem
    v-for="language in languages"
    :key="language.code"
    class="flex gap-[.5ch] items-center rounded-none transition-colors"
    :class="{ [selectedText]: locale === language.code }"
    @select="choose($event, language.code)"
  >
    <PhCheckCircle v-if="locale === language.code" size="20" weight="fill" />
    <img v-else :src="language.flag" width="20" alt="" loading="eager" />
    <span>{{ language.name }}</span>
  </UiDropdownMenuItem>
</template>
