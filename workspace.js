// Desktop Work Mode may materialize files without a local agent transcript.
// File timestamps are evidence of writes only. Never inspect file contents.
import {readdir,realpath,lstat} from 'node:fs/promises'
import {join,sep} from 'node:path'
import {leaf} from './web/parse.js'

const phases={
  start:['Launch','Helper started'],read:['Survey','Helper reading'],
  edit:['Construct','Helper editing'],test:['Execute','Helper testing'],
  done:['Return','Helper finished'],stop:['Aborted','Helper stopped']
}
const hour=3600000
async function entries(dir){
  return readdir(dir,{withFileTypes:true}).catch(()=>[])
}
export async function workspaceWrites(home,watch,now=Date.now(),history=false){
  const root=await realpath(join(home,'Documents','Codex')).catch(()=>null)
  if(!root)return []
  const since=history?0:now-hour,events=[]
  const state=watch.workspace??={projects:new Map(),seen:new Map()}
  let remaining=10000
  async function scan(folder,output,dir,depth=0){
    if(depth>5||remaining<=0)return
    for(const file of await entries(dir)){
      if(--remaining<0)return
      if(file.name.startsWith('.')||['node_modules','__pycache__','venv','vendor'].includes(file.name))continue
      const path=join(dir,file.name)
      if(file.isDirectory()){await scan(folder,output,path,depth+1);continue}
      if(!file.isFile()||!leaf(file.name)||/\.jsonl$/i.test(file.name))continue
      // Continue reading markers from earlier installations.
      const inMarkers=dir===join(folder,'work','daemonshire')||dir===join(folder,'work','clockwork')
      const mark=inMarkers&&/^([a-z0-9_-]{1,32})\.[0-9]{1,6}\.(start|read|edit|test|done|stop)\.(?:daemonshire|guild)$/i.exec(file.name)
      if(inMarkers&&!mark)continue
      const s=await lstat(path).catch(()=>null)
      if(!s?.isFile()||s.mtimeMs<since||s.mtimeMs>now+1000||(!s.size&&!mark))continue
      const prior=state.seen.get(path)
      if(prior?.t===s.mtimeMs&&prior.size===s.size)continue
      state.seen.set(path,{t:s.mtimeMs,size:s.size})
      if(!state.projects.has(folder))state.projects.set(folder,watch.next++)
      const workspaceId=state.projects.get(folder)
      if(mark){
        const key=join(dir,mark[1])
        if(!state.projects.has(key))state.projects.set(key,watch.next++)
        const [kind,label]=phases[mark[2].toLowerCase()]
        events.push({agent:state.projects.get(key),workspaceId,t:s.mtimeMs,src:'Work Mode',
          child:true,marker:true,kind,label,...(watch.options.details?{project:leaf(folder),file:mark[1]}:{})})
        continue
      }
      const agent=workspaceId
      const names=watch.options.details?{file:file.name,project:leaf(folder)}:{}
      events.push({agent,workspaceId,t:s.mtimeMs,src:'Work Mode',kind:'File change',station:output?1:2,
        label:output?'Output saved':'File updated',...names})
    }
  }
  const days=(await entries(root)).filter(d=>d.isDirectory()&&/^\d{4}-\d\d-\d\d$/.test(d.name))
    .sort((a,b)=>b.name.localeCompare(a.name))
  for(const day of days){
    if(remaining<=0)break
    const dateDir=join(root,day.name)
    for(const folder of await entries(dateDir)){
      if(!folder.isDirectory()||folder.name.startsWith('.'))continue
      const path=join(dateDir,folder.name)
      for(const area of ['outputs','work']){
        const dir=join(path,area)
        if(await realpath(dir).catch(()=>null)!==dir||!dir.startsWith(root+sep))continue
        await scan(path,area==='outputs',dir)
      }
    }
  }
  for(const [file,meta] of state.seen)if(meta.t<since)state.seen.delete(file)
  return events.sort((a,b)=>a.t-b.t).slice(history?-10000:-500)
}
