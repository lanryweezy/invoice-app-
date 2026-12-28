import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  integrations: [
    mdx(),
    react(),
    tailwind({ applyBaseStyles: false }),
    sitemap({
      customPages: [
        'https://www.invoiceapp.ng/editor',
        'https://www.invoiceapp.ng/clients',
        'https://www.invoiceapp.ng/accounting',
        'https://www.invoiceapp.ng/receipts',
        'https://www.invoiceapp.ng/recurring',
        'https://www.invoiceapp.ng/integrations',
        'https://www.invoiceapp.ng/cli',
        'https://www.invoiceapp.ng/privacy',
        'https://www.invoiceapp.ng/terms',
        'https://www.invoiceapp.ng/support',
      ],
    }),
  ],
  site: 'https://www.invoiceapp.ng',
  output: 'static',
});
