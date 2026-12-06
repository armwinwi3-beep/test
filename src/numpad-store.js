import { shallowRef } from 'vue'

// The field the on-screen pad is typing into, or null when the pad is closed.
// Only one field is focused at a time, so one pad serves the whole app.
export const activeField = shallowRef(null)
