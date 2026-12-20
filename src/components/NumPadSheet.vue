<template>
  <Teleport to="body">
    <Transition name="numpad">
      <div v-if="activeField" ref="sheet" class="fixed inset-x-0 bottom-0 z-[95] flex justify-center pointer-events-none">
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
import { onMounted, onUnmounted, ref } from 'vue'
import { activeField } from '../numpad-store.js'
import { groupDigits } from '../numpad.js'
import KeyGrid from './KeyGrid.vue'

const sheet = ref(null)
let down = null
const closeIfOutside = (target) => {
  if (!activeField.value || sheet.value?.contains(target) || activeField.value.contains(target)) return
  activeField.value = null
}
const onDown = (event) => { down = { x: event.clientX, y: event.clientY, target: event.target } }
// A tap outside closes the pad; scrolling the form behind it does not.
const onUp = (event) => {
  const start = down
  down = null
  if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10) closeIfOutside(start.target)
}
const onCancel = () => { down = null }
const onFocusIn = (event) => closeIfOutside(event.target)
const listeners = { pointerdown: onDown, pointerup: onUp, pointercancel: onCancel, focusin: onFocusIn }
onMounted(() => Object.entries(listeners).forEach(([name, fn]) => document.addEventListener(name, fn, true)))
onUnmounted(() => Object.entries(listeners).forEach(([name, fn]) => document.removeEventListener(name, fn, true)))
</script>

<style scoped>
.numpad-enter-active, .numpad-leave-active { transition: transform .18s ease-out; }
.numpad-enter-from, .numpad-leave-to { transform: translateY(100%); }
</style>
