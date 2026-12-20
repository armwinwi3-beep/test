<template>
  <!-- Screen readers get the plain number; the rolling digits are only for the eye -->
  <span class="rolling" :class="{ 'rolling-appear': appear }"><span class="sr-only">{{ text }}</span><span aria-hidden="true" class="select-none"><span
    v-for="cell in cells" :key="cell.key" :class="cell.digit ? 'rolling-cell' : ''"><template v-if="cell.digit"><span class="rolling-ghost">0</span><span class="rolling-column" :style="{ '--d': cell.char }"><span v-for="n in 10" :key="n">{{ n - 1 }}</span></span></template><template v-else>{{ cell.char }}</template></span></span></span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  text: { type: String, required: true },
  // Roll up from zero the first time it is shown
  appear: { type: Boolean, default: false },
})
// Keyed from the right: the satang and unit columns stay put when the number gains a digit.
const cells = computed(() => [...props.text].map((char, i, all) => {
  const digit = /\d/.test(char)
  return { char, digit, key: `${all.length - i}${digit ? 'd' : char}` }
}))
</script>
