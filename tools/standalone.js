import {readFileSync,writeFileSync} from 'node:fs'
const read=name=>readFileSync('web/'+name,'utf8')
// A self-contained module keeps the WebGL code lazy even under file://.
const moduleURL=js=>'data:text/javascript;base64,'+Buffer.from(js).toString('base64')
const engine=moduleURL(read('three.module.min.js'))
const parts=['forge-kit','forge-hall','forge-hearth','forge-stations','forge-workers']
const forge=moduleURL([
  "import * as T from '"+engine+"'",
  ...parts.map(file=>read(file+'.js').replace(/^export /gm,'')),
  read('forge.js').replace(/^import .*$/gm,'').replace(/'forge-[a-z]+\.jpg'/g,
    file=>"'data:image/jpeg;base64,"+readFileSync('web/'+file.slice(1,-1)).toString('base64')+"'")
].join('\n'))
const js=['parse.js','interiors.js','diorama.js','tower.js','activity.js','app.js'].map(file=>read(file)
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')
  .replace("import('./forge.js')",()=>"import('"+forge+"')")
  .replace(/'(stars|forge|lab|dock|gnomes|trades|rook|props|rest|brewers|honors)\.png'/g,(_,name)=>"'data:image/png;base64,"+readFileSync('web/'+name+'.png').toString('base64')+"'")).join('\n')
const page=read('index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>\n<!-- '+read('three.LICENSE')+' -->')
  .replace('<script type="module" src="app.js"></script>',()=>'<script type="module">\n'+js+'\n</script>')
  .replace('const standalone=false','const standalone=true')
writeFileSync('daemonshire.html',page)
