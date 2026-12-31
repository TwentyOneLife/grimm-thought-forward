<script setup lang="ts">
import { withBase } from 'vitepress'
import Concept from './Concept.vue'
import { tales, useI18n } from './lib'
const { lang, t, link } = useI18n()
const strong = tales.filter((x: any) => x.strong).sort((a: any, b: any) => (a.order ?? 99) - (b.order ?? 99)) // book order
</script>

<template>
  <div class="sg-cards">
    <article v-for="x in strong" :key="x.id" :class="['sg-card', { full: x.book }]" :style="{ '--tale': x.color }">
      <img v-if="x.book" :src="withBase(`/bilder/${x.slug}/kinder/${lang === 'de' ? '' : lang + '/'}ds09.webp`)" alt="" loading="lazy" />
      <span class="sg-card-num"><strong v-if="x.band">{{ t.seriesNo.replace('{n}', x.band) }} · </strong>KHM {{ x.num }}<template v-if="x.ageNote"> · {{ t.ageNote }}</template></span>
      <a class="sg-card-title" :href="link(`/tales/${x[lang].slug}`)">{{ x[lang].title }}</a>
      <span class="sg-card-lesson">{{ x[lang].lesson }}</span>
      <span class="sg-chiprow"><Concept v-for="c in x.concepts" :key="c" :id="c" label="id" /></span>
    </article>
  </div>
</template>
