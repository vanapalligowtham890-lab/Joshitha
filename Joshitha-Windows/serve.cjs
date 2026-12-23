const http=require('node:http'), fs=require('node:fs'), path=require('node:path')
const win=process.platform==='win32'
const folder=win?String.raw`C:\Users\vanap\OneDrive\Desktop\Joshitha`:__dirname
const file=path.join(folder,'Joshitha.html')
const html=fs.readFileSync(path.join(__dirname,'Joshitha.html'))
fs.mkdirSync(folder,{recursive:true})
if(!fs.existsSync(file)||!fs.readFileSync(file).equals(html)){
 if(fs.existsSync(file))fs.copyFileSync(file,file+'.'+Date.now()+'.bak',fs.constants.COPYFILE_EXCL)
 fs.writeFileSync(file,html)
}
const server=http.createServer((req,res)=>{
 if(!['/','/Joshitha.html'].includes(req.url)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
 res.end(fs.readFileSync(file))
})
let port=5173
function listen(){server.listen(port,'127.0.0.1')}
server.on('error',err=>{if(err.code==='EADDRINUSE'&&port<5190){port++;listen()}else throw err})
server.on('listening',()=>{
 const url='http://127.0.0.1:'+port+'/'
 console.log(file,url,'Keep this window open. Press Ctrl+C to stop.')
 if(win)require('node:child_process').execFile('explorer.exe',[url])
})
listen()
