/**
 * One-off: writes the website's built-in FAQs and legal pages as JSON for the
 * backend seed (backend/src/scripts/seed-data/website-content.json).
 * Run: npx vite build --ssr scripts/exportContent.js --outDir <tmp> && node <tmp>/exportContent.js <out.json>
 */
import { writeFileSync } from 'node:fs'
import { faqCategories } from '../src/modules/landing-page/data/faqs.js'
import { legalLastUpdated, privacyPolicy, termsAndConditions } from '../src/modules/landing-page/data/legal.js'

const out = {
  faqCategories,
  legal: [
    { slug: 'privacy-policy', lastUpdated: legalLastUpdated, ...privacyPolicy },
    { slug: 'terms', lastUpdated: legalLastUpdated, ...termsAndConditions },
  ],
}
writeFileSync(process.argv[2], JSON.stringify(out, null, 2) + '\n')
console.log(`wrote ${faqCategories.length} FAQ categories and ${out.legal.length} legal pages`)
