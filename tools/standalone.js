import {readFileSync,writeFileSync} from 'node:fs'
const read=name=>readFileSync('web/'+name,'utf8')
// A self-contained module keeps the WebGL code lazy even under file://.
const moduleURL=js=>'data:text/javascript;base64,'+Buffer.from(js).toString('base64')
const engine=moduleURL(read('three.module.min.js'))
const parts=['forge-kit','forge-hall','forge-hearth','forge-stations','gnome-faces','gnome-head','forge-workers',
  'observatory-dome','observatory','skyport','forge','alchemy','tower-shell','tower-foundation','tower-camera','tower-routes','tower-birds','tower-effects']
const rooms=moduleURL([
  "import * as T from '"+engine+"'",
  ...parts.map(file=>read(file+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')),
  read('rooms.js').replace(/^import .*$/gm,'').replace(/'(?:forge|room|gnome)-[a-z]+\.jpg'/g,
    file=>"'data:image/jpeg;base64,"+readFileSync('web/'+file.slice(1,-1)).toString('base64')+"'")
].join('\n'))
const js=['parse.js','interiors.js','diorama.js','tower.js','activity.js','music.js','app.js'].map(file=>read(file)
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')
  .replace("import('./rooms.js')",()=>"import('"+rooms+"')")
  .replace(/'(stars|forge|lab|dock|gnomes|trades|rook|props|rest|brewers|honors)\.png'/g,(_,name)=>"'data:image/png;base64,"+readFileSync('web/'+name+'.png').toString('base64')+"'")).join('\n')
const page=read('index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>\n<!-- '+read('three.LICENSE')+' -->')
  .replace(/value="music\/([a-z-]+\.mp3)"/g,(_,name)=>'value="data:audio/mpeg;base64,'+readFileSync('web/music/'+name).toString('base64')+'"')
  .replace('<script type="module" src="app.js"></script>',()=>'<script type="module">\n'+js+'\n</script>')
  .replace('const standalone=false','const standalone=true')
writeFileSync('daemonshire.html',page)
