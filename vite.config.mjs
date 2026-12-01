import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

const formats = (process.env.FORMATS ?? 'es,cjs').split(',');
const skipAfterEmit = process.env.SKIP_AFTER_EMIT === '1';

// Counts the calls to the declarations plugin's transform hook, split by "before / after the declarations
// were emitted". With SKIP_AFTER_EMIT=1 the hook is skipped once they are emitted (the workaround).
const stats = { beforeEmit: { calls: 0, ms: 0 }, afterEmit: { calls: 0, ms: 0 } };
let emitted = false;

function observedDts() {
  const plugins = [dts({ afterBuild: () => void (emitted = true) })].flat();
  return plugins.map(plugin => {
    const { transform } = plugin;
    if (typeof transform !== 'object') return plugin;
    return {
      ...plugin,
      transform: {
        ...transform,
        async handler(...args) {
          const bucket = emitted ? stats.afterEmit : stats.beforeEmit;
          if (emitted && skipAfterEmit) return;
          const start = performance.now();
          try {
            return await transform.handler.apply(this, args);
          } finally {
            bucket.calls++;
            bucket.ms += performance.now() - start;
          }
        },
      },
    };
  });
}

process.on('exit', () => {
  const line = ({ calls, ms }) => `${calls} calls, ${Math.round(ms)} ms`;
  console.log(`\n[repro] formats: ${formats.join(', ')}${skipAfterEmit ? ' (transform skipped after emit)' : ''}`);
  console.log(`[repro] dts transform before declarations are emitted: ${line(stats.beforeEmit)}`);
  console.log(`[repro] dts transform after declarations are emitted:  ${line(stats.afterEmit)}`);
});

export default defineConfig({
  plugins: [vue(), observedDts()],
  build: {
    lib: { entry: 'src/index.ts', formats, fileName: 'index' },
    rolldownOptions: { external: ['vue'] },
  },
});
