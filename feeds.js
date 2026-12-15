// Persist only the chosen providers, session paths and Work Mode preference.
import {access,mkdir,readFile,writeFile,rename,rm,realpath,stat} from 'node:fs/promises'
import {constants} from 'node:fs'
import {isAbsolute,join,resolve,dirname,sep} from 'node:path'
import {randomUUID} from 'node:crypto'

export const providers=['codex','claude']
export function feedSettings(home,env){
  const defaults={
    codex:resolve(env.CODEX_HOME||join(home,'.codex'),'sessions'),
    claude:resolve(env.CLAUDE_CONFIG_DIR||join(home,'.claude'),'projects')
  }
  const location=join(home,'.config','daemonshire','feeds.json')
  function clean(value){
    const provider=value?.provider
    if(![...providers,'both'].includes(provider))throw Error('Choose a feed.')
    const out={provider,...(value.workspace===false?{workspace:false}:{})}
    for(const key of providers){
      const input=value[key]??''
      if(typeof input!=='string'||input.length>4096||/[\x00-\x1f]/.test(input))throw Error('Invalid folder path.')
      out[key]=input.trim()
    }
    return out
  }
  async function read(){
    try{return clean(JSON.parse(await readFile(location,'utf8')))}
    catch(error){return {provider:'both',codex:'',claude:'',...(error.code==='ENOENT'?{}:{warning:'Settings unavailable. Using defaults.'})}}
  }
  async function save(config){
    await mkdir(dirname(location),{recursive:true,mode:0o700})
    const tmp=location+'.'+randomUUID()
    try{
      await writeFile(tmp,JSON.stringify(clean(config)),{mode:0o600,flag:'wx'})
      await rename(tmp,location)
    }finally{await rm(tmp,{force:true}).catch(()=>{})}
  }
  async function locate(config,key){
    const raw=config[key]||defaults[key]
    const path=/^~[\\/]/.test(raw)?join(home,raw.slice(2)):raw
    if(!isAbsolute(path))return {issue:'Use an absolute path or ~/.'}
    try{
      let root=await realpath(path)
      const info=await stat(root)
      if(config[key]&&info.isFile()&&/\.jsonl$/i.test(root)){
        await access(root,constants.R_OK)
        return {root,file:true}
      }
      if(!info.isDirectory())return {issue:'Choose a folder or a JSONL session file.'}
      if(root===dirname(root)||root===await realpath(home))return {issue:'Choose a session folder inside this directory.'}
      // Accept either the log directory or a tool configuration directory.
      const child=join(root,key==='codex'?'sessions':'projects')
      if(config[key]&&await stat(child).then(s=>s.isDirectory(),()=>false)){
        const target=await realpath(child)
        if(!target.startsWith(root+sep))return {issue:'Enter the resolved session directory directly.'}
        root=target
      }
      return {root}
    }catch(error){return {issue:error.code==='ENOENT'?'Path not found.':'Cannot read this path.'}}
  }
  return {clean,defaults,read,save,locate}
}
