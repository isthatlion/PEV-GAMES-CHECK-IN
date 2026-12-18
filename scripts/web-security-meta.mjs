// Adds browser safety rules to the exported website (run by the deploy workflow after `expo export`).
// GitHub Pages can't send these as server headers, so they go into index.html as <meta> tags.
// Only the deployed site gets them, so the local dev server is unaffected.
import fs from 'node:fs';

const file = process.argv[2] || 'dist/index.html';
const supabase = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(supabase)) {
  console.error('EXPO_PUBLIC_SUPABASE_URL is missing or unexpected; refusing to write a policy that would block the database.');
  process.exit(1);
}
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // react-native-web writes its styles at runtime
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabase.replace('https://', 'wss://')}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "worker-src 'self' blob:",
].join('; ');
const tags = [
  `<meta http-equiv="Content-Security-Policy" content="${csp}" />`,
  '<meta name="referrer" content="strict-origin-when-cross-origin" />',
].join('\n    ');

let html = fs.readFileSync(file, 'utf8');
if (html.includes('Content-Security-Policy')) process.exit(0);
html = html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    ${tags}`);
if (!html.includes('Content-Security-Policy')) {
  console.error('Could not find where to add the safety rules in ' + file);
  process.exit(1);
}
fs.writeFileSync(file, html);
console.log('Added Content-Security-Policy and Referrer-Policy to ' + file);
