<script setup lang="ts">
import Concept from './Concept.vue'
import { concepts, families, useI18n } from './lib'
const { lang, t } = useI18n()
</script>

<template>
  <section v-for="f in families" :key="f.id">
    <h2 :id="f.id.toLowerCase()" :class="`fam-${f.id}`" style="color: var(--fam)">{{ f.id }}: {{ f[lang].name }}</h2>
    <table>
      <thead><tr><th>{{ t.concept }}</th><th>{{ t.forChildren }}</th><th>{{ t.navTales }}</th></tr></thead>
      <tbody>
        <tr v-for="c in concepts.filter((x: any) => x.family === f.id)" :key="c.id">
          <td><Concept :id="c.id" /></td>
          <td>{{ c[lang].child }}</td>
          <td>{{ c.lead.length }} {{ t.strong }}, {{ c.supporting.length }} {{ t.moderate }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
