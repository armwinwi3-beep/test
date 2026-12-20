<template>
  <!-- inputmode="none": phones show our pad instead of their keyboard; desktop typing still works -->
  <input ref="el" type="text" inputmode="none" autocomplete="off" :value="draft"
    @focus="open" @click="open" @input="onType">
</template>

<script setup>
import { ref, watch, onBeforeUnmount, nextTick } from 'vue'
import { activeField } from '../numpad-store.js'
import { pressKey, cleanTyped } from '../numpad.js'

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  decimals: { type: Number, default: 2 },
  maxDigits: { type: Number, default: 9 },
  // Emit a Number (or '' when empty) instead of a string
  number: { type: Boolean, default: false },
  // Shown above the pad, so you can see what you are typing even if the field is covered
  label: { type: String, default: 'จำนวนเงิน' },
})
const emit = defineEmits(['update:modelValue'])
const el = ref(null)
const options = () => ({ decimals: props.decimals, maxDigits: props.maxDigits })

// Local text keeps "12." while typing even when the model is a number.
const draft = ref(props.modelValue === null || props.modelValue === undefined ? '' : String(props.modelValue))
watch(() => props.modelValue, value => {
  const text = value === null || value === undefined ? '' : String(value)
  if (text === '' ? draft.value !== '' : Number(text) !== Number(draft.value)) draft.value = text
})

const set = (text) => {
  draft.value = text
  if (el.value && el.value.value !== text) el.value.value = text
  emit('update:modelValue', props.number ? (text === '' || text === '0.' ? '' : Number(text)) : text)
}

const field = {
  get label() { return props.label },
  get value() { return draft.value },
  get decimal() { return props.decimals > 0 },
  press: (key) => set(pressKey(draft.value, key, options())),
  done: () => { close(); el.value?.blur() },
  // Tapping the field or its label is still "inside"
  contains: (node) => !!(el.value?.closest('label') || el.value)?.contains(node),
}

const open = () => {
  if (activeField.value === field) return
  activeField.value = field
  nextTick(() => el.value?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
}
// Losing focus does not close the pad: phones and LINE drop focus on their own mid-typing.
// NumPadSheet closes it when the user taps or moves elsewhere.
const close = () => { if (activeField.value === field) activeField.value = null }
const onType = (event) => set(cleanTyped(event.target.value, options()))

onBeforeUnmount(close)
// Open explicitly too: no focus event fires while the app itself is in the background.
defineExpose({ focus: () => { el.value?.focus(); open() } })
</script>
