// Builds everything into one self-contained index.html
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const p = (...a) => path.join(root, ...a);
const vite = p('node_modules/.bin/vite');
execFileSync(vite, ['build', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' });
execFileSync(vite, ['build', '--ssr', 'src/entry-server.tsx', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' });

const content = JSON.parse(readFileSync(p('content.json'), 'utf8'));
const it = content.it;
const { render } = await import(pathToFileURL(p('dist/server/entry-server.js')).href + `?t=${Date.now()}`);
const html = render(content);

const css = readFileSync(p('dist/client', readdirSync(p('dist/client')).find((f) => f.endsWith('.css'))), 'utf8');
const js = readFileSync(p('dist/client/app.js'), 'utf8').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

const b64 = (f) => readFileSync(p('fonts', f)).toString('base64');
const fonts = `@font-face{font-family:"Inter";font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${b64('Inter.woff2')}) format("woff2")}`;
const still = 'data:image/webp;base64,' + readFileSync(p('assets/fallback.webp')).toString('base64');

const mark = [...readFileSync(p('src/mark.ts'), 'utf8').matchAll(/'(M[^']+)'/g)].map((m) => m[1]).join('');
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10.5 -22.750 78 78"><rect x="-10.5" y="-22.750" width="78" height="78" rx="17" fill="#000"/><path d="${mark}" fill="none" stroke="#fff" stroke-width="5.600" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const c = content.contatti;
const ld = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Maira Gironi',
  honorificPrefix: 'Dott.ssa',
  jobTitle: 'Neurologa',
  description: it.descrizione,
  knowsLanguage: ['it', 'en'],
  knowsAbout: ['Sclerosi multipla', 'Neurologia', 'Neuroimmunologia'],
  worksFor: [
    {
      '@type': 'Hospital',
      name: 'IRCCS Ospedale San Raffaele',
      address: { '@type': 'PostalAddress', streetAddress: 'Via Olgettina 60', addressLocality: 'Milano', addressCountry: 'IT' },
    },
    { '@type': 'MedicalOrganization', name: 'SYNLAB' },
  ],
  alumniOf: [
    { '@type': 'CollegeOrUniversity', name: 'Università degli Studi di Milano' },
    { '@type': 'CollegeOrUniversity', name: 'Università La Sapienza' },
  ],
  sameAs: [c.linkedin, c.schedaOspedale].filter(Boolean),
};

const page = `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(it.titoloPagina)}</title>
<meta name="description" content="${esc(it.descrizione)}">
<meta name="theme-color" content="#000000">
<meta name="format-detection" content="telephone=no">
<meta name="apple-mobile-web-app-title" content="Maira Gironi">
<meta property="og:type" content="profile">
<meta property="og:locale" content="it_IT">
<meta property="og:title" content="${esc(it.titoloPagina)}">
<meta property="og:description" content="${esc(it.descrizione)}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">

<!--
  TESTI E DATI DEL SITO
  Modifica i valori tra virgolette e salva: la pagina si aggiorna da sola.
  Un valore vuoto ("") nasconde la riga o il pulsante corrispondente.
  "foto" accetta il nome di un'immagine nella stessa cartella, per esempio "maira.jpg".
-->
<script type="application/json" id="contenuti">
${JSON.stringify(content, null, 2).replace(/</g, '\\u003c')}
</script>

<!-- Mac, iPhone e iPad usano l'SF Pro di sistema. Gli altri dispositivi usano Inter (SIL Open Font License 1.1). -->
<script>if(/Mac|iPhone|iPad|iPod/.test(navigator.platform||navigator.userAgent))document.documentElement.classList.add('apple')</script>
<style id="font">
${fonts}
</style>

<style>
${css.trim()}
</style>
<style>.fallback{background:url(${still}) 78% 40%/auto 118% no-repeat;opacity:.9}</style>
<noscript><style>[style*="opacity:0"]{opacity:1!important;filter:none!important;transform:none!important}[style*="clip-path"]{clip-path:none!important}.scan-line{display:none}#sito>div::before{content:"";position:fixed;inset:0;background:url(${still}) 78% 40%/auto 118% no-repeat;opacity:.45}</style></noscript>
<style>.statico [style*="opacity:0"]{opacity:1!important;filter:none!important;transform:none!important}.statico [style*="clip-path"]{clip-path:none!important}.statico .scan-line{display:none}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<div id="sito">${html}</div>
<!-- Componenti di interfaccia da 21st.dev/@ibelick (Motion Primitives), licenza MIT, (c) 2024 ibelick -->
<script>
${js.trim()}
</script>
</body>
</html>
`;

writeFileSync(p('index.html'), page);
const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0) + ' KB';
console.log('index.html', kb(page), '| js', kb(js), '| css', kb(css), '| font', kb(fonts), '| html', kb(html));
