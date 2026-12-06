<template>
  <!-- pointerdown.prevent keeps focus on the field being typed into -->
  <div class="grid grid-cols-3 gap-2 select-none">
    <button v-for="key in keys" :key="key.id" type="button" :disabled="key.id === 'blank'"
      :aria-label="key.label" @pointerdown.prevent @click="key.id !== 'blank' && emit('press', key.id)"
      class="h-14 rounded-2xl text-2xl font-bold transition active:scale-95 touch-manipulation"
      :class="key.id === 'blank' ? 'invisible' : (key.id === 'back' ? 'bg-slate-700/60 text-slate-200 active:bg-slate-600' : 'bg-slate-800 text-white active:bg-slate-700')">
      {{ key.text }}
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ decimal: { type: Boolean, default: true } })
const emit = defineEmits(['press'])

const keys = computed(() => [
  ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => ({ id: d, text: d, label: d })),
  props.decimal ? { id: '.', text: '.', label: 'จุดทศนิยม' } : { id: 'blank', text: '', label: '' },
  { id: '0', text: '0', label: '0' },
  { id: 'back', text: '⌫', label: 'ลบ' },
])
</script>
