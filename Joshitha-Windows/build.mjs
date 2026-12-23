import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'

const m4aPlugin={
  name:'m4a-dataurl',
  setup(b){
    b.onLoad({filter:/\.m4a$/},args=>({
      contents:`export default "data:audio/mp4;base64,${readFileSync(args.path).toString('base64')}"`,
      loader:'js'
    }))
  }
}

const r=await build({
  entryPoints:['main.tsx'],
  bundle:true,
  minify:true,
  write:false,
  loader:{'.webp':'dataurl'},
  plugins:[m4aPlugin],
  jsx:'automatic',
  define:{'process.env.NODE_ENV':'"production"'}
})
const code=r.outputFiles[0].text.replaceAll('</script','<\\/script')
writeFileSync('Joshitha.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JOSHITHA</title><body style="background:#000;margin:0"><div id="root"></div><script>'+code+'</script></body></html>')
