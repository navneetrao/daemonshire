import {readFileSync,writeFileSync} from 'node:fs'
const read=name=>readFileSync('web/'+name,'utf8')
const js=['parse.js','interiors.js','diorama.js','tower.js','activity.js','app.js'].map(file=>read(file)
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')
  .replace(/'(stars|forge|lab|dock|gnomes|trades|rook|props|rest|brewers|honors)\.png'/g,(_,name)=>"'data:image/png;base64,"+readFileSync('web/'+name+'.png').toString('base64')+"'")).join('\n')
const page=read('index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>')
  .replace('<script type="module" src="app.js"></script>',()=>'<script type="module">\n'+js+'\n</script>')
  .replace('const standalone=false','const standalone=true')
writeFileSync('daemonshire.html',page)
