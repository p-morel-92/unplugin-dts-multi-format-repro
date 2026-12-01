# unplugin-dts: modules are re-transformed for every output format

Minimal reproduction. With several output formats, the declarations plugin emits its files once
(after the first format) but its `transform` hook runs again on every module for each later format.

Versions: vite 8.3.8, rolldown 1.2.19, vite-plugin-dts 5.1.2, unplugin-dts 1.1.2, vue 3.5.46,
@vue/language-core 3.3.14, typescript 6.0.3.

## Run

```bash
npm install
npm run gen            # 200 small typed Vue components (pass a number to change: node scripts/gen.mjs 1000)
npm run build:one      # formats: es
npm run build:two      # formats: es, cjs
npm run build:two:skip # formats: es, cjs, transform skipped once declarations are emitted
```

`vite.config.mjs` wraps the plugin's `transform` handler only to count its calls, before and after
the plugin's `afterBuild` callback fires.

## Result

| Build | Components | Calls before emit | Calls after emit | Time after emit |
| --- | --- | --- | --- | --- |
| `build:one` | 200 | 402 | 0 | 0 ms |
| `build:two` | 200 | 402 | 402 | 186 ms |
| `build:two:skip` | 200 | 402 | 0 | 0 ms |
| `build:two` | 1000 | 2002 | 2002 | 793 ms |
| `build:two:skip` | 1000 | 2002 | 0 | 0 ms |
| `build:two`, plugin patched | 1000 | 2002 | 2002 | 22 ms |

- The second format doubles the number of `transform` calls. Their output is never emitted:
  `writeBundle` is guarded by the `bundled` flag and returns early.
- `dist` is byte-identical with and without the skipped calls (203 files for 200 components,
  1003 files for 1000).
- "Plugin patched" is the one-line change below in `unplugin-dts`: `dist` stays byte-identical and
  the time spent after the emit drops from 793 ms to 22 ms.

```diff
 async handler(code, id) {
   id = normalizePath(id).split("?")[0];
-  if (isDev || !runtime) return;
+  if (isDev || !runtime || bundled) return;
```

## Limits

- These components are trivial, so the wasted time is small here (under one second for 1000
  components) and the total build time does not move outside run-to-run noise. The cost grows with
  the cost of each module's declaration.
- Watch mode was checked with the patch on Vite only: `vite build --watch` with two formats still
  updated the emitted declarations after each of four successive edits to Vue components (`bundled`
  is reset in `watchChange`). Adding or removing files, plain `.ts` modules and other bundlers were
  not tried.
