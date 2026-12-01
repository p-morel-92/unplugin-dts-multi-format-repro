// Generates N small typed Vue components and an index that re-exports them.
import { mkdirSync, writeFileSync } from 'node:fs';

const count = Number(process.argv[2] ?? 200);
mkdirSync('src/components', { recursive: true });

const names = [];
for (let i = 0; i < count; i++) {
  const name = `Comp${String(i).padStart(3, '0')}`;
  names.push(name);
  writeFileSync(
    `src/components/${name}.vue`,
    `<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ label: string; value?: number }>();
const emit = defineEmits<{ change: [value: number] }>();
const text = computed(() => \`\${props.label}: \${props.value ?? ${i}}\`);
</script>

<template>
  <button @click="emit('change', ${i})">{{ text }}</button>
</template>
`,
  );
}

writeFileSync(
  'src/index.ts',
  names.map(name => `export { default as ${name} } from './components/${name}.vue';`).join('\n') + '\n',
);
console.log(`generated ${count} components`);
