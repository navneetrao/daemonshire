import {workspaceWrites} from './workspace.js'
import {feedSettings,providers} from './feeds.js'
import {once} from 'node:events'
import {watchState,snapshot} from './live.js'
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {readdir,stat,readFile,realpath} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {homedir} from 'node:os'
import {join,sep,dirname} from 'node:path'
import {randomUUID} from 'node:crypto'
import {dateKey,readEvents,indexDays,ReplayLimit} from './web/parse.js'
import {pathToFileURL} from 'node:url'
export function makeHandler(port,home=homedir(),env=process.env){
const settings=feedSettings(home,env)
const files=new Map(),watches=new Map(),history=new Map()
async function discover(source,config={}){
  const found=new Map(),sources={},paths=new Set()
  for(const key of providers){
    if(source!=='both'&&source!==key)continue
    const status=sources[key]={count:0,last:0,errors:0}
    const {root,issue,file}=await settings.locate(config,key)
    if(issue){status.issue=issue;continue}
    if([...paths].some(path=>path===root||root.startsWith(path+sep)||path.startsWith(root+sep))){status.issue='This path overlaps the other provider.';continue}
    paths.add(root)
    if(config[key])status.folder=root
    const src=key==='codex'?'Codex':'Claude Code'
    if(file)await addSession(root,src,dirname(root),found,status)
    else await walk(root,src,root,found,status)
  }
  return {found,sources}
}
async function walk(dir,src,root,found,status,depth=0){
  if(depth>16){status.errors++;return}
  const entries=await readdir(dir,{withFileTypes:true}).catch(()=>{
    if(!depth)status.issue='Cannot read this folder.'
    status.errors++;return []
  })
  for(const e of entries){
    const path=join(dir,e.name)
    if(e.isDirectory())await walk(path,src,root,found,status,depth+1)
    if(!e.isFile()||!e.name.toLowerCase().endsWith('.jsonl'))continue
    await addSession(path,src,root,found,status)
  }
}
async function addSession(path,src,root,found,status){
  const s=await stat(path).catch(()=>null)
  if(!s?.isFile()){status.errors++;return}
  status.count++
  status.last=Math.max(status.last,s.mtimeMs)
  if(!s.size)return
  const id=randomUUID()
  found.set(id,{path,root,meta:{id,src,mtime:s.mtimeMs,size:s.size,child:dirname(path).split(sep).includes('subagents')}})
}
const assets=Object.fromEntries(['tower.js','interiors.js','diorama.js','stars.png','forge.png','lab.png','dock.png','gnomes.png','trades.png','rook.png','props.png','rest.png','brewers.png','honors.png'].map(name=>['/'+name,name]))
for(const name of ['three.module.min.js','rooms.js','tower-shell.js','tower-foundation.js','tower-camera.js','tower-routes.js','tower-birds.js','tower-effects.js','observatory-dome.js','observatory.js','skyport.js','alchemy.js','room-night.jpg','room-sunset.jpg','room-wood.jpg',
 'forge.js','forge-kit.js','forge-hall.js','forge-hearth.js','forge-stations.js','gnome-faces.js','gnome-head.js','forge-workers.js',
 'gnome-faces.jpg','gnome-fabric.jpg','forge-floor.jpg','forge-stone.jpg','forge-metal.jpg','forge-vista.jpg'])assets['/'+name]=name
for(const name of ['embers','after-hours','daybreak','copper-kettle','lanterns'])assets['/music/'+name+'.mp3']='music/'+name+'.mp3'
Object.assign(assets,{'/music.js':'music.js','/activity.js':'activity.js','/':'index.html','/app.js':'app.js','/parse.js':'parse.js','/style.css':'style.css'})
return async(req,res)=>{
  const end=(n,obj)=>{res.writeHead(n,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
  const host='127.0.0.1:'+port
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'")
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  if(req.headers.host!==host)return end(403,{})
  try{
    const path=req.url
    if(req.method==='GET'&&Object.hasOwn(assets,path)){
      const file=assets[path],data=await readFile(new URL('./web/'+file,import.meta.url))
      const headers={'Content-Type':{png:'image/png',jpg:'image/jpeg',html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',mp3:'audio/mpeg'}[file.split('.').pop()]}
      if(file.endsWith('.mp3')){
        headers['Accept-Ranges']='bytes'
        if(req.headers.range){
          const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
          const start=match?.[1]?Number(match[1]):Math.max(0,data.length-Number(match?.[2]))
          const end=match?.[1]&&match[2]?Math.min(Number(match[2]),data.length-1):data.length-1
          if(!match||(!match[1]&&!match[2])||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=data.length){
            res.writeHead(416,{...headers,'Content-Range':'bytes */'+data.length});return res.end()
          }
          res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${data.length}`,'Content-Length':end-start+1})
          return res.end(data.subarray(start,end+1))
        }
      }
      res.writeHead(200,{...headers,'Content-Length':data.length})
      return res.end(data)
    }
    if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-replay']!=='1')return end(403,{})
    const options={details:req.headers['x-names']==='1',excerpts:req.headers['x-excerpts']==='1'}
    if(path==='/feeds/config')return end(200,{config:await settings.read(),defaults:settings.defaults})
    if(path==='/feeds/check'||path==='/feeds/save'){
      let config
      try{
        let body=''
        req.setEncoding('utf8')
        for await(const chunk of req){
          body+=chunk
          if(body.length>16384)return end(413,{})
        }
        config=settings.clean(JSON.parse(body))
      }catch{return end(400,{error:'Invalid folder settings.'})}
      const {sources}=await discover('both',config)
      if(path==='/feeds/save'){
        if(Object.entries(sources).some(([key,status])=>config[key]&&status.issue))
          return end(200,{sources,saved:false})
        try{await settings.save(config)}
        catch{return end(500,{error:'Could not save settings.'})}
      }
      return end(200,{sources,saved:path==='/feeds/save'})
    }
    const live=/^\/live\/(codex|claude|both|auto)$/.exec(path)
    if(live){
      const now=Date.now()
      for(const [key,w] of watches)if(now-w.touched>300000)watches.delete(key)
      const id=req.headers['x-watch']||randomUUID()
      let w=watches.get(id)
      if(!w){
        if(req.headers['x-watch'])return end(410,{})
        if(watches.size>=12)watches.delete(watches.keys().next().value)
        const config=await settings.read()
        w=watchState({...options,provider:live[1]},now)
        w.config=config
        watches.set(id,w)
      }
      if(w.options.provider!==live[1]||w.busy)return end(409,{})
      clearTimeout(w.expiry)
      w.expiry=setTimeout(()=>watches.delete(id),300000)
      w.expiry.unref()
      w.touched=now;w.busy=true
      try{
        const provider=live[1]==='auto'?w.config.provider:live[1]
        const {found,sources}=await discover(provider,w.config)
        const workspace=live[1]==='auto'&&provider!=='claude'&&w.config.workspace!==false
        const writes=workspace?await workspaceWrites(home,w):[]
        const result=await snapshot(w,found.values(),Number(req.headers['x-revision']),writes)
        return end(200,{id,provider,sources,config:w.config,defaults:settings.defaults,...result})
      }finally{w.busy=false}
    }
    if(path==='/stop'){
      const key=req.headers['x-watch']
      clearTimeout(watches.get(key)?.expiry);watches.delete(key)
      return end(200,{})
    }
    if(/^\/discover(?:\/(codex|claude|both))?$/.test(path)){
      const provider=path.split('/')[2]||'both'
      const config=await settings.read()
      const {found}=await discover(provider,config)
      const result=[]
      for(const f of found.values()){
        const prior=history.get(f.path)
        if(prior){
          f.meta.id=prior.meta.id
          if(prior.meta.mtime===f.meta.mtime&&prior.meta.size===f.meta.size&&prior.meta.days)
            Object.assign(f.meta,{days:prior.meta.days,skipped:prior.meta.skipped,child:prior.meta.child})
        }
        history.set(f.path,f);files.set(f.meta.id,f)
        result.push(f.meta)
      }
      if(provider!=='claude'&&config.workspace!==false){
        // Keep workspace metadata behind opaque IDs, just like transcript files.
        const view={next:0,options:{details:true}}
        const changes=await workspaceWrites(home,view,Date.now(),true)
        const groups=new Map()
        for(const e of changes){
          if(!groups.has(e.agent))groups.set(e.agent,[])
          groups.get(e.agent).push(e)
        }
        for(const [folder,agent] of view.workspace?.projects||[]){
          const records=groups.get(agent)
          if(!records)continue
          const key='workspace:'+folder
          const id=history.get(key)?.meta.id||randomUUID(),days={}
          for(const e of records){
            const day=dateKey(e.t)
            days[day]=(days[day]||0)+1
          }
          const meta={id,src:'Work Mode',...(records[0].marker?{child:true}:{}),days,mtime:records.at(-1).t,size:0}
          const entry={meta,records}
          history.set(key,entry);files.set(id,entry);result.push(meta)
        }
      }
      return end(200,result.sort((a,b)=>b.mtime-a.mtime))
    }
    if(path==='/days'){
      const ids=(req.headers['x-files']||'').split(',')
      if(ids.length>32||ids.some(id=>!files.has(id)))return end(400,{})
      const controller=new AbortController()
      res.on?.('close',()=>controller.abort())
      const result=[]
      for(const id of ids){
        const f=files.get(id)
        if(controller.signal.aborted)return
        try{
          if(await realpath(f.path)!==f.path||!f.path.startsWith(f.root+sep))throw Error()
          if(!f.meta.days){
            const stream=createReadStream(f.path,{encoding:'utf8',signal:controller.signal})
            Object.assign(f.meta,await indexDays(stream,controller.signal))
          }
          result.push({id,days:f.meta.days,skipped:f.meta.skipped,child:f.meta.child})
        }catch{result.push({id,failed:true})}
      }
      return end(200,result)
    }
    const [id,query]=path.slice(1).split('?')
    const f=files.get(id)
    const range=options
    if(query){
      const params=new URLSearchParams(query)
      range.start=Number(params.get('start'))
      range.end=Number(params.get('end'))
      if(!(range.start<range.end))return end(400,{})
    }
    if(f?.records){
      const events=f.records.filter(e=>!query||e.t>=range.start&&e.t<range.end)
        .map(({file,project,...e})=>options.details?{...e,file,project}:e)
      if(req.headers['x-stream']==='1'){
        res.writeHead(200,{'Content-Type':'application/x-ndjson'})
        for(let i=0;i<events.length;i+=256)res.write(JSON.stringify(events.slice(i,i+256))+'\n')
        return res.end('{"skipped":0}\n')
      }
      return end(200,{events,skipped:0})
    }
    if(!f||await realpath(f.path)!==f.path||!f.path.startsWith(f.root+sep))return end(404,{})
    const controller=new AbortController()
    res.on?.('close',()=>controller.abort())
    const stream=createReadStream(f.path,{encoding:'utf8',signal:controller.signal})
    if(req.headers['x-stream']==='1'){
      res.writeHead(200,{'Content-Type':'application/x-ndjson'})
      let batch=[]
      const flush=()=>{if(batch.length){res.write(JSON.stringify(batch)+'\n');batch=[]}}
      async function* chunks(){
        for await(const part of stream){
          yield part
          if(res.writableNeedDrain)await once(res,'drain',{signal:controller.signal})
        }
      }
      const {skipped}=await readEvents(chunks(),0,{...range,child:f.meta.child,onEvent(e){
        batch.push(e);if(batch.length===256)flush()
      }})
      flush();return res.end(JSON.stringify({skipped})+'\n')
    }
    return end(200,await readEvents(stream,0,{...range,child:f.meta.child}))
  }catch(err){if(res.headersSent)return res.destroy();if(err instanceof ReplayLimit)return end(413,{error:err.message});end(500,{error:'Could not read local file'})}
}
}
export function startServer(args=process.argv.slice(2),env=process.env){
const port=Number(env.PORT??(args.includes('--open')?0:4173))
const server=createServer()
server.listen(port,'127.0.0.1',()=>{
  const actual=server.address().port
  server.on('request',makeHandler(actual))
  const url='http://127.0.0.1:'+actual
  console.log('Daemonshire  '+url+'\nPress Ctrl+C to stop.')
  if(args.includes('--open')){
    const command=process.platform==='darwin'?'open':process.platform==='win32'?'explorer.exe':'xdg-open'
    spawn(command,[url],{stdio:'ignore'}).on('error',()=>console.log('Open '+url+' in your browser.'))
  }
})
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)startServer()
