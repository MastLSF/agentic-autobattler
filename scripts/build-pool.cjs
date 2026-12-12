// Standalone Worker module and D1 migrations. No runtime game asset or player profile is served.
const fs=require("node:fs"),path=require("node:path");
const dir=path.resolve(__dirname,".."),dest=path.join(dir,"dist","pool-host");
const read=p=>fs.readFileSync(path.join(dir,p),"utf8");
const version=require("../game/brand.js").version;
const source=["const GAME_VERSION="+JSON.stringify(version)+";",read("game/tactics.js"),read("game/data.js"),read("server/official/worker.mjs")].join("\n");
module.exports=source;
if(require.main===module){
  for(const folder of ["worker","drizzle"])fs.mkdirSync(path.join(dest,folder),{recursive:true});
  fs.writeFileSync(path.join(dest,"worker/index.js"),source);
  for(const f of fs.readdirSync(path.join(dir,"server/official")).filter(f=>f.endsWith(".sql")))
    fs.writeFileSync(path.join(dest,"drizzle",f),read("server/official/"+f));
  console.log("Match pool worker prepared:",version);
}
