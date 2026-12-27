<template>
  <div v-if="props.created || props.updated" class="content-dates">
    <span v-if="props.created"
      >Creado
      <time :datetime="String(props.created)" :title="absolute(props.created)">{{
        relative(props.created)
      }}</time></span
    >
    <span v-if="props.updated"
      >Actualizado
      <time :datetime="String(props.updated)" :title="absolute(props.updated)">{{
        relative(props.updated)
      }}</time></span
    >
  </div>
</template>

<script setup lang="ts">
import { formatPostDate, formatRelativeDay } from '../utils/post-date'

const props = withDefaults(
  defineProps<{ created?: Date | string | null; updated?: Date | string | null }>(),
  { created: null, updated: null },
)
const config = useAppConfig()
const now = ref<Date | null>(null)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  now.value = new Date()
  timer = setInterval(() => {
    now.value = new Date()
  }, 60_000)
})
onUnmounted(() => clearInterval(timer))
const absolute = (date: Date | string) =>
  formatPostDate(date, config.site.language, { year: 'numeric', month: 'long', day: 'numeric' })
const relative = (date: Date | string) =>
  now.value ? formatRelativeDay(date, config.site.language, now.value) : absolute(date)
</script>

<style scoped>
.content-dates {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  color: var(--comment);
  font-size: 0.8rem;
}
</style>
