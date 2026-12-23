// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['.claude/*', 'dist/*', '.expo/*', 'ios/*', 'android/*', 'supabase/functions/*',
      // Liquid Glass UI (web beta), copied verbatim: never reformatted.
      'src/components/liquid-glass/**'],
  },
]);
