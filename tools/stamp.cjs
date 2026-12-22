// Stamps index.html with the version of every file it loads, so browsers never mix old and new files.
// Run it after any change: node tools/stamp.cjs
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),index=path.join(root,'index.html');
const hash=s=>crypto.createHash('sha1').update(s).digest('hex').slice(0,10);
const read=f=>fs.readFileSync(path.join(root,f),'latin1').replace(/\r\n/g,'\n');
function stamped(){
  const html=fs.readFileSync(index,'utf8').replace(/((?:src|href)=")([\w./-]+\.(?:js|css))(?:\?v=\w*)?"/g,(_,a,f)=>a+f+'?v='+hash(read(f))+'"');
  const tiles=fs.readdirSync(path.join(root,'models/R05')).sort().map(f=>hash(read('models/R05/'+f))).join();
  const version=/(<meta name="version" content=")\w*"/;
  const blank=html.replace(version,'$1"').replace(/\r\n/g,'\n');
  return html.replace(version,'$1'+hash(blank+tiles)+'"');
}
module.exports={current:()=>stamped()===fs.readFileSync(index,'utf8')};
if(require.main===module){fs.writeFileSync(index,stamped());console.log('Stamped index.html');}
