import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initMusicPlayer} from '../web/music.js'
import {makeHandler} from '../server.js'

function player(){
  const nodes=Object.fromEntries(['musicPlay','musicTrack','musicVolume','musicStatus'].map(id=>[id,{
    setAttribute(name,value){this[name]=value}
  }]))
  nodes.musicTrack.value='music/embers.mp3'
  nodes.musicVolume.value='30'
  const media={currentTime:0,plays:0,pauses:0,
    async play(){this.plays++},pause(){this.pauses++}}
  let created=0
  initMusicPlayer({getElementById:id=>nodes[id],createElement(){created++;return media}})
  return {...nodes,media,created:()=>created}
}

test('music stays off until Play, loops the selected tune, and Stop rewinds it',async()=>{
  const p=player()
  assert.equal(p.created(),0)
  assert.equal(p.musicPlay['aria-pressed'],'false')
  await p.musicPlay.onclick()
  assert.equal(p.media.src,'music/embers.mp3')
  assert.equal(p.media.loop,true)
  assert.equal(p.media.volume,.3)
  assert.equal(p.musicPlay['aria-label'],'Stop music')
  p.media.currentTime=42
  p.musicPlay.onclick()
  assert.equal(p.media.pauses,1)
  assert.equal(p.media.currentTime,0)
  assert.equal(p.musicPlay['aria-label'],'Play music')
})

test('changing tunes continues playback only when already playing, and volume changes immediately',async()=>{
  const p=player()
  p.musicTrack.value='music/daybreak.mp3'
  p.musicTrack.onchange()
  assert.equal(p.created(),0)
  await p.musicPlay.onclick()
  p.musicTrack.value='music/lanterns.mp3'
  await p.musicTrack.onchange()
  assert.equal(p.created(),1,'one media element prevents overlapping tunes')
  assert.equal(p.media.src,'music/lanterns.mp3')
  assert.equal(p.media.plays,2)
  p.musicVolume.value='0';p.musicVolume.oninput()
  assert.equal(p.media.volume,0)
  p.musicVolume.value='75';p.musicVolume.oninput()
  assert.equal(p.media.volume,.75)
  p.musicPlay.onclick()
  p.musicTrack.value='music/after-hours.mp3';p.musicTrack.onchange()
  assert.equal(p.media.plays,2)
})

test('a failed play can be retried, while Stop ignores an earlier aborted play',async()=>{
  const p=player()
  p.media.play=async()=>{throw new Error('autoplay blocked')}
  await p.musicPlay.onclick()
  assert.equal(p.musicPlay['aria-pressed'],'false')
  assert.equal(p.musicStatus.hidden,false)
  let reject
  p.media.play=()=>new Promise((_,fail)=>{reject=fail})
  const pending=p.musicPlay.onclick()
  assert.equal(p.musicStatus.hidden,true)
  p.musicPlay.onclick()
  reject(new Error('aborted'));await pending
  assert.equal(p.musicPlay['aria-pressed'],'false')
  assert.equal(p.musicStatus.hidden,true)
  p.media.play=async()=>{}
  await p.musicPlay.onclick()
  assert.equal(p.musicPlay['aria-pressed'],'true')
  p.media.onerror()
  assert.equal(p.musicPlay['aria-pressed'],'false')
  assert.equal(p.musicStatus.hidden,false)
})

const tunes=['embers','after-hours','daybreak','copper-kettle','lanterns']
test('the local player serves exactly the five selected recordings and supports media byte ranges',async()=>{
  const handler=makeHandler(4173)
  async function get(url,range){
    const result={}
    await handler({method:'GET',url,headers:{host:'127.0.0.1:4173',...(range?{range}:{})}},
      {setHeader(){},writeHead(code,headers){Object.assign(result,{code,headers})},end(data){result.body=data}})
    return result
  }
  assert.equal((await get('/music.js')).headers['Content-Type'],'text/javascript')
  for(const name of tunes){
    const data=readFileSync('web/music/'+name+'.mp3')
    const full=await get('/music/'+name+'.mp3')
    assert.equal(full.code,200)
    assert.equal(full.headers['Content-Type'],'audio/mpeg')
    assert.ok(full.body.equals(data))
    for(const [range,start,end] of [['bytes=0-1',0,1],['bytes=100-',100,data.length-1],['bytes=-128',data.length-128,data.length-1]]){
      const part=await get('/music/'+name+'.mp3',range)
      assert.equal(part.code,206)
      assert.equal(part.headers['Content-Range'],`bytes ${start}-${end}/${data.length}`)
      assert.ok(part.body.equals(data.subarray(start,end+1)))
    }
    for(const range of ['bytes=999999999-','bytes=3-2','bytes=-0','bytes=-','invalid']){
      assert.equal((await get('/music/'+name+'.mp3',range)).code,416)
    }
  }
  assert.equal((await get('/music/skyport-market-morning.mp3')).code,403)
})

test('the offline player embeds the same five MP3s in the requested order',()=>{
  const page=readFileSync('daemonshire.html','utf8')
  const menu=page.match(/<select id="musicTrack"[^>]*>([\s\S]*?)<\/select>/)[1]
  const options=[...menu.matchAll(/<option value="data:audio\/mpeg;base64,([^"]+)">([^<]+)<\/option>/g)]
  assert.deepEqual(options.map(option=>option[2]),['Embers','After Hours','Daybreak','Copper Kettle','Lanterns'])
  for(const [i,option] of options.entries()){
    assert.ok(Buffer.from(option[1],'base64').equals(readFileSync('web/music/'+tunes[i]+'.mp3')))
  }
})
