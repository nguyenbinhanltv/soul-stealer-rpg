import type { CSSOptions } from 'vite';

/**
 * Every build of the interface needs this. It writes the named screens of src/styles/screens.css out where a rule asks
 * for one. Lightning CSS can do that too, but joins two conditions with `or`, which drops the rule on iOS 16.3 and older.
 */
export const styles: CSSOptions = {
  postcss: {
    plugins: [
      {
        postcssPlugin: 'screens',
        Once(root) {
          const screens = new Map<string, string>();
          root.walkAtRules('custom-media', (rule) => {
            const [, name, size] = rule.params.match(/^(--[\w-]+)\s+([^]+)$/)!;
            screens.set(name, size);
            rule.remove();
          });
          root.walkAtRules('media', (rule) => {
            rule.params = rule.params.replace(/\((--[\w-]+)\)/g, (_, name: string) => {
              const size = screens.get(name);
              if (!size) throw rule.error(`screens.css names no screen ${name}`);
              return size;
            });
          });
        },
      },
    ],
  },
};
