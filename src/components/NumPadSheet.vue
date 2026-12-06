<template>
  <Teleport to="body">
    <Transition name="numpad">
      <div v-if="activeField" class="fixed inset-x-0 bottom-0 z-[95] flex justify-center pointer-events-none">
        <!-- pointerdown.prevent: tapping the pad must not take focus away from the field -->
        <div class="pointer-events-auto w-full max-w-[480px] rounded-t-3xl border-t border-slate-700 bg-gray-950/95 backdrop-blur px-4 pt-3 shadow-2xl"
          style="padding-bottom: max(1rem, env(safe-area-inset-bottom))" role="group" aria-label="แป้นตัวเลข" @pointerdown.prevent>
          <div class="flex items-center gap-3 mb-3">
            <div class="min-w-0 flex-1">
              <div class="text-[11px] font-semibold text-slate-400 truncate">{{ activeField.label }}</div>
              <div class="text-2xl font-black text-white truncate" aria-live="polite">{{ activeField.value ? groupDigits(activeField.value) : '0' }}</div>
            </div>
            <button type="button" @click="activeField.done()" class="min-h-[44px] rounded-xl bg-yellow-500 px-5 text-sm font-bold text-gray-950 active:scale-95">เสร็จ</button>
          </div>
          <KeyGrid :decimal="activeField.decimal" @press="key => activeField.press(key)" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { activeField } from '../numpad-store.js'
import { groupDigits } from '../numpad.js'
import KeyGrid from './KeyGrid.vue'
</script>

<style scoped>
.numpad-enter-active, .numpad-leave-active { transition: transform .18s ease-out; }
.numpad-enter-from, .numpad-leave-to { transform: translateY(100%); }
</style>
