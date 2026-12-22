<script lang="ts" setup>
import { computed } from "vue"

import {
  PhCheckCircle,
  PhEnvelope,
  PhGearSix,
  PhUser,
  PhMoon,
  PhPalette,
  PhSignIn,
  PhSignOut,
  PhSun,
  PhTranslate,
  PhUserCircle,
  PhBrowser
} from "@phosphor-icons/vue"
import { ghostOpen, selectedText } from "@/lib/interactive"

const { auth } = useSupabaseClient()
const user = useSupabaseUser()
const userMeta = computed(() => user.value?.user_metadata)
const userName = computed<string | undefined>(
  () => userMeta.value?.name ?? userMeta.value?.full_name
)
const profileUrl: string = `${useRequestURL().origin}/my/`

const { locale, setLocale } = useI18n()

const menuOpened = ref<boolean>(false)
const emailLoginOpened = ref<boolean>(false)
const isDev = import.meta.dev

function closeMenu() {
  menuOpened.value = false
}
watch(user, closeMenu)

async function handleGoogleLogin() {
  const { error } = await auth.signInWithOAuth({
    provider: "google",
    options: {
      queryParams: {
        access_type: "offline",
        prompt: "consent"
      },
      redirectTo: profileUrl
    }
  })

  if (error) {
    console.log(error.message)
  }
}

async function handleLogout() {
  const { error } = await auth.signOut()

  if (error) {
    console.log(error.message)
  }
}
</script>

<template>
  <ClientOnly>
    <UiDropdownMenu v-model:open="menuOpened">
      <UiDropdownMenuTrigger as-child>
        <UiButton variant="ghost" class="w-full justify-start p-2 h-fit" :class="ghostOpen">
          <TransitionGroup name="fade-group" appear>
            <div v-if="user" key="user" class="flex gap-2 items-center min-w-0">
              <!-- Empty alt: the name beside the picture already names the button -->
              <UiAvatar id="user-avatar" size="sm" class="shrink-0 rounded-sm ring-1 ring-border">
                <UiAvatarImage :src="userMeta?.avatar_url" alt="" referrerpolicy="no-referrer" />
                <UiAvatarFallback>
                  <PhUser size="16" weight="fill" />
                </UiAvatarFallback>
              </UiAvatar>

              <div class="text-xs truncate">
                {{ userName ?? $t("ui.sidebarMenu.account") }}
              </div>
            </div>
            <div v-else key="guest" class="flex gap-2 items-center" data-testid="user-menu-guest">
              <PhUserCircle size="24" weight="fill" />
              <span class="text-xs">{{ $t("ui.sidebarMenu.account") }}</span>
            </div>
          </TransitionGroup>
        </UiButton>
      </UiDropdownMenuTrigger>

      <UiDropdownMenuContent
        class="w-72 p-0 pb-1"
        :align="'start'"
        :side="'top'"
        :side-offset="10"
        :align-offset="25"
        :collision-padding="40"
      >
        <template v-if="user">
          <p class="p-2 text-xs text-muted-foreground">
            {{ $t("ui.greeting", { user: user?.email }) }}
          </p>
        </template>

        <template v-else>
          <p class="p-2 text-xs text-muted-foreground">
            {{ $t("ui.anonymousGreeting") }}
          </p>
        </template>

        <UiDropdownMenuSub>
          <UiDropdownMenuSubTrigger class="rounded-none">
            <span class="flex gap-[.5ch] items-center">
              <PhPalette size="20" weight="fill" />
              <span>
                {{ $t("ui.sidebarMenu.appearance") }}
              </span>
            </span>
          </UiDropdownMenuSubTrigger>
          <UiDropdownMenuPortal>
            <UiDropdownMenuSubContent>
              <UiDropdownMenuItem
                class="flex gap-[.5ch] items-center rounded-none transition-colors"
                :class="{ [selectedText]: $colorMode.preference === 'dark' }"
                @select.prevent="$colorMode.preference = 'dark'"
              >
                <PhCheckCircle v-if="$colorMode.preference === 'dark'" size="20" weight="fill" />
                <PhMoon v-else size="20" />

                <span>
                  {{ $t("ui.dark") }}
                </span>
              </UiDropdownMenuItem>
              <UiDropdownMenuItem
                class="flex gap-[.5ch] items-center rounded-none transition-colors"
                :class="{ [selectedText]: $colorMode.preference === 'light' }"
                @select.prevent="$colorMode.preference = 'light'"
              >
                <PhCheckCircle v-if="$colorMode.preference === 'light'" size="20" weight="fill" />
                <PhSun v-else size="20" />

                <span>
                  {{ $t("ui.light") }}
                </span>
              </UiDropdownMenuItem>
              <UiDropdownMenuItem
                class="flex gap-[.5ch] items-center rounded-none transition-colors"
                :class="{ [selectedText]: $colorMode.preference === 'system' }"
                @select.prevent="$colorMode.preference = 'system'"
              >
                <PhCheckCircle v-if="$colorMode.preference === 'system'" size="20" weight="fill" />
                <PhBrowser v-else size="20" />

                <span>
                  {{ $t("ui.system") }}
                </span>
              </UiDropdownMenuItem>
            </UiDropdownMenuSubContent>
          </UiDropdownMenuPortal>
        </UiDropdownMenuSub>

        <UiDropdownMenuSub>
          <UiDropdownMenuSubTrigger class="rounded-none">
            <span class="flex gap-[.5ch] items-center">
              <PhTranslate size="20" />
              <span>
                {{ $t("ui.sidebarMenu.language") }}
              </span>
            </span>
          </UiDropdownMenuSubTrigger>
          <UiDropdownMenuPortal>
            <UiDropdownMenuSubContent>
              <UiDropdownMenuSubContent>
                <UiDropdownMenuItem
                  class="flex gap-[.5ch] items-center rounded-none transition-colors"
                  :class="{ [selectedText]: locale === 'fr' }"
                  @select.prevent="setLocale('fr')"
                >
                  <PhCheckCircle v-if="locale === 'fr'" size="20" weight="fill" />
                  <img v-else src="/images/flag-fr.png" width="20" alt="" loading="eager" />
                  <span>Français</span>
                </UiDropdownMenuItem>
                <UiDropdownMenuItem
                  class="flex gap-[.5ch] items-center rounded-none transition-colors"
                  :class="{ [selectedText]: locale === 'en' }"
                  @select.prevent="setLocale('en')"
                >
                  <PhCheckCircle v-if="locale === 'en'" size="20" weight="fill" />
                  <img v-else src="/images/flag-uk.png" width="20" alt="" loading="eager" />
                  <span>English</span>
                </UiDropdownMenuItem>
              </UiDropdownMenuSubContent>
            </UiDropdownMenuSubContent>
          </UiDropdownMenuPortal>
        </UiDropdownMenuSub>

        <UiDropdownMenuSeparator />

        <template v-if="user">
          <UiDropdownMenuItem as-child class="flex gap-[.5ch] items-center rounded-none">
            <NuxtLink to="/my/account" data-testid="account-link">
              <PhGearSix size="20" weight="fill" />
              <span>
                {{ $t("account.title") }}
              </span>
            </NuxtLink>
          </UiDropdownMenuItem>
          <UiDropdownMenuItem
            class="flex gap-[.5ch] items-center rounded-none"
            @click="handleLogout"
          >
            <PhSignOut size="20" weight="fill" />
            <span>
              {{ $t("ui.sidebarMenu.logout") }}
            </span>
          </UiDropdownMenuItem>
        </template>

        <UiDropdownMenuItem
          v-if="!user"
          class="flex gap-[.5ch] items-center rounded-none"
          @click="handleGoogleLogin"
        >
          <PhSignIn size="18" weight="fill" />
          <span>
            {{ $t("ui.sidebarMenu.login") }}
          </span>
        </UiDropdownMenuItem>

        <!-- Email magic-link login, local dev only (prod uses Google) -->
        <UiDropdownMenuItem
          v-if="!user && isDev"
          class="flex gap-[.5ch] items-center rounded-none"
          @click="emailLoginOpened = true"
        >
          <PhEnvelope size="18" weight="fill" />
          <span>
            {{ $t("ui.sidebarMenu.loginEmail") }}
          </span>
        </UiDropdownMenuItem>
      </UiDropdownMenuContent>
    </UiDropdownMenu>

    <UserEmailLogin v-if="isDev" v-model:open="emailLoginOpened" />
  </ClientOnly>
</template>
