<template>
  <!-- Short fixed lists: one tap picks, and every choice is visible at once -->
  <div class="bg-brand-card p-4 rounded-2xl border border-slate-700/50">
    <div v-if="title" :id="titleId" class="text-xs font-semibold text-slate-400 mb-2">{{ title }}</div>
    <div role="radiogroup" :aria-labelledby="title ? titleId : undefined" :aria-label="title ? undefined : ariaLabel"
      class="flex gap-2" :class="segmented ? '' : 'flex-wrap max-h-44 overflow-y-auto hide-scrollbar'">
      <button v-for="option in options" :key="option.value" type="button" role="radio"
        :aria-checked="modelValue === option.value" :disabled="disabled.includes(option.value)"
        @click="emit('update:modelValue', option.value)"
        class="min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition active:scale-95 disabled:opacity-30 disabled:active:scale-100 touch-manipulation"
        :class="[segmented ? 'flex-1' : '', modelValue === option.value ? selectedClass : 'border-slate-700 bg-brand-bg text-slate-200']">
        <span>{{ option.label }}</span>
        <span v-if="option.hint" class="block text-[11px] font-medium opacity-80">{{ option.hint }}</span>
      </button>
    </div>
    <div v-if="!options.length && empty" class="text-xs text-slate-400 py-1">{{ empty }}</div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

let nextId = 0
const props = defineProps({
  modelValue: { type: String, default: '' },
  // [{ value, label, hint? }]
  options: { type: Array, required: true },
  title: { type: String, default: '' },
  ariaLabel: { type: String, default: '' },
  // Values that cannot be picked right now (e.g. the source account as destination)
  disabled: { type: Array, default: () => [] },
  // Two or three choices that share the row equally
  segmented: { type: Boolean, default: false },
  tone: { type: String, default: 'sky' },
  empty: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue'])
const titleId = `chip-picker-${++nextId}`
const tones = {
  sky: 'border-sky-400 bg-sky-500/20 text-white',
  violet: 'border-violet-400 bg-violet-500/20 text-white',
  yellow: 'border-yellow-400 bg-yellow-500/20 text-white',
}
const selectedClass = computed(() => tones[props.tone] || tones.sky)
</script>
