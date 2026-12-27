import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'bible-3d-map',
    compatibilityDate: '2026-12-27',
    compatibilityFlags: ['nodejs_compat'],
    assets: {
      notFoundHandling: 'single-page-application',
    },
  },
});
