import {defineConfig} from 'vite'
import {readFileSync,copyFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
const paper=existsSync(resolve('../paper/main.pdf'))?resolve('../paper/main.pdf'):resolve('paper.pdf')
export default defineConfig({
  base:'./',
  define:{__PAPER_BASE64__:JSON.stringify(readFileSync(paper).toString('base64'))},
  build:{assetsInlineLimit:6_000_000,cssCodeSplit:false, rollupOptions:{output:{inlineDynamicImports:true,format:'iife'}}},
  plugins:[{
    name:'presentation-source',
    transformIndexHtml:{
      order:'pre',
      handler(){
        return readFileSync(resolve('src/slide-template.html.in'),'utf8')
      }
    }
  },{
    name:'offline-html',
    apply:'build',
    enforce:'post',
    generateBundle(_,bundle){
      const html=bundle['index.html']
      if(!html)return
      for(const [path,entry] of Object.entries(bundle)){
        if(path.endsWith('.js')){
          html.source=html.source.replace(/<script[^>]+src="[^"]+\.js"[^>]*><\/script>/,'')
          html.source=html.source.replace('</body>',()=>'<script>'+entry.code.replaceAll('</script','<\\/script')+'</script></body>')
          delete bundle[path]
        }else if(path.endsWith('.css')){
          html.source=html.source.replace(/<link[^>]+href="[^"]+\.css"[^>]*>/,()=>'<style>'+entry.source+'</style>')
          delete bundle[path]
        }
      }
    },
    writeBundle(options){
      copyFileSync(paper,resolve(options.dir,'paper.pdf'))
      // The root file must also work when copied or opened directly from Explorer.
      copyFileSync(resolve(options.dir,'index.html'), resolve('index.html'))
    }
  }]
})
