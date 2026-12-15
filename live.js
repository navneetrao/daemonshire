// Read only complete JSONL records. Carry tool-call context across polls.
import {open,realpath} from 'node:fs/promises'
import {parse} from './web/parse.js'
const recent=10*60*1000, initialBytes=2*1024*1024, maxLine=16*1024*1024
export function watchState(options,now=Date.now()){
  return {options,since:now-recent,files:new Map(),events:[],next:0,sequence:0,rev:0,touched:now}
}
async function tail(w,f,emit){
  const prev=w.files.get(f.path)
  if(!prev&&f.meta.mtime<w.since)return
  if(await realpath(f.path)!==f.path)return
  const handle=await open(f.path,'r')
  try{
    const st=await handle.stat()
    if(!st.isFile())return
    let file=prev
    if(!file||file.ino!==st.ino||file.pos>st.size||(file.pos===st.size&&file.mtime!==st.mtimeMs)){
      const pos=Math.max(0,st.size-initialBytes)
      file={ino:st.ino,pos,skip:pos>0,fragment:Buffer.alloc(0),agent:w.next++,child:f.meta.child,calls:new Map(),...w.options}
      // A long Codex rollout can put its sub-agent identity before the live tail.
      if(pos>0&&!file.child&&f.meta.src==='Codex'){
        const head=Buffer.alloc(256*1024)
        const {bytesRead}=await handle.read(head,0,head.length,0)
        const end=head.subarray(0,bytesRead).indexOf(10)
        if(end>0){
          try{
            const meta=JSON.parse(head.toString('utf8',0,end))
            if(meta.type==='session_meta'&&meta.payload?.source?.subagent)file.child=true
          }catch{/* A malformed header must not prevent reading the tail. */}
        }
      }
      w.files.set(f.path,file)
    }
    file.mtime=st.mtimeMs
    if(file.pos===st.size)return
    const buf=Buffer.allocUnsafe(Math.min(256*1024,st.size-file.pos))
    while(file.pos<st.size){
      const {bytesRead}=await handle.read(buf,0,Math.min(buf.length,st.size-file.pos),file.pos)
      if(!bytesRead)break
      let start=0
      for(let i=0;i<bytesRead;i++)if(buf[i]===10){
        if(!file.skip){
          const line=Buffer.concat([file.fragment,buf.subarray(start,i)]).toString('utf8')
          try{parse(JSON.parse(line),e=>{
            if(e.t>=w.since)emit({...e,agent:file.agent})
          },file)}catch{/* Ignore incomplete or unsupported records. */}
        }
        file.skip=false;file.fragment=Buffer.alloc(0);start=i+1
      }
      if(!file.skip){
        file.fragment=Buffer.concat([file.fragment,buf.subarray(start,bytesRead)])
        if(file.fragment.length>maxLine){file.skip=true;file.fragment=Buffer.alloc(0)}
      }
      file.pos+=bytesRead
    }
  }finally{await handle.close()}
}
export async function snapshot(w,files,rev,writes=[]){
  let unreadable=0,changed=false
  for(const event of writes){event.seq=++w.sequence;w.events.push(event);changed=true}
  for(const f of files){
    try{
      await tail(w,f,e=>{
        e.seq=++w.sequence;w.events.push(e);changed=true
        if(w.events.length>=4000)w.events=w.events.sort((a,b)=>a.t-b.t).slice(-2000)
      })
    }catch{unreadable++}
  }
  if(changed){w.events=w.events.sort((a,b)=>a.t-b.t).slice(-2000);w.rev++}
  return {rev:w.rev,unreadable,...(w.rev!==rev?{events:w.events}:{})}
}
