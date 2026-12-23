import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'

const result = await build({
  entryPoints: ['main.tsx'],
  bundle: true,
  minify: true,
  write: false,
  outdir: 'dist',
  loader: { '.webp': 'dataurl', '.woff2': 'dataurl' },
  plugins: [
    {
      name: 'm4a-dataurl',
      setup(b) {
        b.onLoad({ filter: /\.m4a$/ }, (args) => ({
          contents:
            'export default "data:audio/mp4;base64,' + readFileSync(args.path).toString('base64') + '"',
          loader: 'js',
        }))
      },
    },
  ],
  jsx: 'automatic',
  target: 'es2022',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const code = result.outputFiles.find((f) => f.path.endsWith('.js')).text.replaceAll('</script', '<\\/script')
const styles = result.outputFiles.find((f) => f.path.endsWith('.css')).text
const licenses = [
  '@fontsource/great-vibes',
  '@fontsource/cormorant-garamond',
  '@tweenjs/tween.js',
  'react',
  'react-dom',
  'scheduler',
]
  .map(
    (pkg) => pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8').replaceAll('\r\n', '\n')
  )
  .join('\n')
const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#03062a">
<meta name="description" content="A living portrait of Joshitha, drawn from thousands of tiny words in a moonlit garden.">
<title>Joshitha</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='%23ff91b3' d='M5 1h6v4h4v6h-4v4H5v-4H1V5h4Z'/%3E%3Cpath fill='%23fff3aa' d='M6 6h4v4H6z'/%3E%3C/svg%3E">
<style>body{background:#03062a;color:white;margin:0}${styles}</style>
</head><body><div id="root"></div><noscript>Enable JavaScript to play Joshitha's portrait.</noscript>
<script>${code}</script>
<!--${licenses}-->
</body></html>`
for (const path of ['Joshitha.html', '../index.html', '../Joshitha.html']) writeFileSync(path, html)
console.log('Built all three standalone HTML files (' + Buffer.byteLength(html) + ' bytes each)')
