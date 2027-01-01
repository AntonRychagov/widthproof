export const css = `
*{box-sizing:border-box}
:root{color-scheme:light;--text:#1b2131;--sub:#59657b;--stroke:#dde1eb;--accent:#533ce2;--purple:#f1eeff;--red:#bd3449;--mint:#047759;--mono:ui-monospace,Consolas,monospace}
body{margin:0;color:var(--text);background:#f6f7fb;font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}
button,a,input,select{font:inherit;color:inherit}
button,a{cursor:pointer;touch-action:manipulation}
button{border:none;background:none;padding:0}
button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #9785ff;outline-offset:3px}
a{text-decoration:none}
button:disabled{opacity:.55;cursor:default}
.wrap{width:min(1240px,93%);margin:auto}
header{background:#fff;border-bottom:1px solid var(--stroke)}
header .wrap,nav,.brand,.row,.actions,.modes,.key,.tag{display:flex;align-items:center}
header .wrap{gap:48px;min-height:70px}
.brand{font-size:22px;font-weight:760;letter-spacing:-.9px;gap:10px}
.brand svg{height:34px;width:34px}
nav{gap:28px;align-self:stretch}
nav button{line-height:1;font-size:15px;position:relative;font-weight:600;color:var(--sub)}
nav button[aria-pressed=true]{color:var(--accent)}
nav button[aria-pressed=true]:after{content:'';position:absolute;bottom:-27px;height:3px;border-radius:4px;background:var(--accent);left:0;right:0}
.actions{gap:12px;margin-left:auto}
.btn{display:inline-flex;gap:8px;align-items:center;justify-content:center;min-height:40px;padding:8px 14px;border:1px solid #d5d9e3;border-radius:9px;font-weight:600;font-size:14px;background:white;line-height:1.3}
.btn:hover,.item:hover{background:#f7f6ff;border-color:#aea5ef}
.primary{color:white;background:var(--accent);border-color:transparent}
.primary:hover{background:#412abe}
.icon{display:inline-flex;flex:none;align-items:center;justify-content:center}
.icon svg{width:18px;height:18px}
main{padding:30px 0 42px}
h1,h2,h3,p{margin:0;overflow-wrap:anywhere}
h1{font-size:clamp(26px,3vw,34px);line-height:1.25;font-weight:700;letter-spacing:-1.2px}
h2{font-size:21px;line-height:1.26;letter-spacing:-.55px}
h3{font-size:16px}
p{color:var(--sub)}
.lead{margin-top:7px;line-height:1.5}
.row{gap:12px;flex-wrap:wrap}
.between{justify-content:space-between}
.mainrow{display:grid;grid-template-columns: minmax(295px,30fr) minmax(0,70fr);gap:22px;margin-top:24px;align-items:start}
.panel,.item{background:white;border:1px solid var(--stroke);border-radius:16px;box-shadow:0 2px 3px #20223804}
.panel{padding:22px;min-width:0}
.tag{gap:6px;color:#494f66;background:#eef0f6;padding:5px 10px;border-radius:8px;font-size:14px;font-weight:600;width:fit-content}
.tag.bad{color:var(--red);background:#ffe9ed}
.tag.good{color:var(--mint);background:#e2f6ec}
.item{display:block;width:100%;text-align:left;padding:17px 18px;margin:0 0 12px}
.item[aria-pressed=true]{border-color:#7762eb;box-shadow:0 0 0 1px #7762eb;background:#f8f7ff}
.item[aria-pressed=true] .pointer{color:var(--accent)}
.item .name{display:flex;align-items:center;gap:10px;font-weight:650;font-size:17px;letter-spacing:-.2px;overflow-wrap:anywhere}
.item .name .icon{color:var(--red);background:#ffeaef;border-radius:8px;padding:7px}
.pointer{margin-left:auto;color:#8a94a9;font-size:21px;line-height:1}
small,.small{font-size:14px;color:var(--sub);overflow-wrap:anywhere}
.mono,code,pre{font:14px/1.45 var(--mono);overflow-wrap:anywhere}
.title{margin:8px 0 14px}
.dim{color:var(--sub)}
.axis{margin-top:15px;display:flex;border-radius:4px;overflow:hidden;height:10px;gap:1px;background:#fff}
.axis b{height:100%;flex:auto;background:#dde3ef}
.axis b.red{background:#ef5269}
.left{min-width:0}
.left .panel{margin-top:16px}
.left .small{margin-top:5px}
.left .axisnote{font:13px/1.4 var(--mono);margin-top:6px;color:var(--sub)}
.link{color:var(--accent);font-weight:600;font-size:14px;display:inline-flex;align-items:center;gap:7px}
.link:hover{text-decoration:underline}
.demo-links{gap:6px 20px;margin-top:10px}
.demo-links .link{min-height:28px}
.demo-links .mobile-github{display:none}
.modes{gap:3px;width:fit-content;border-radius:9px;padding:4px;background:#eef0f6}
.modes button{min-height:30px;padding:4px 11px;font-size:14px;font-weight:550;border-radius:6px;color:#505972}
.modes button[aria-pressed=true]{color:var(--text);background:white;box-shadow:0 1px 3px #14194522}
.stage{border:1px solid #e1e4ed;margin:18px 0;border-radius:12px;background:radial-gradient(#d5d9e7 .85px,transparent 1px) #f2f4fa 0 0/14px 14px;padding:19px;display:flex;align-items:start;gap:20px;justify-content:center;overflow:hidden}
.shot{flex:1;min-width:0;max-width:520px}
.shot .bar{margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:600;gap:3px}
.shot .bar span{background:#fff;padding:3px 8px;border-radius:7px;font-size:13px;color:var(--sub);font-family:var(--mono)}
.frame{position:relative;overflow:hidden;border-radius:11px;box-shadow:0 3px 14px #131c3814,0 0 0 1px #dce1ec;background:white}
.frame img{width:100%;display:block}
.marker{position:absolute;box-shadow:0 0 0 2px #f9274c,inset 0 0 0 1px #fff9;border-radius:7px;background:#ff264416;pointer-events:none}
.edge{position:absolute;top:0;bottom:0;right:0;width:10%;background:linear-gradient(90deg,transparent,#ff24492e);border-right:3px dashed #e03550}
.hint{margin-top:8px;color:var(--sub);font-size:15px}
.changes{margin:13px 0 0;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:baseline;gap:8px 12px}
.changes code{display:inline-block;background:var(--purple);padding:3px 7px;border-radius:6px;color:#4832bc;max-width:170px}
.changes span{overflow-wrap:anywhere}
pre{background:#181d30;border-radius:12px;padding:16px;color:#edebff;white-space:pre-wrap;overflow:auto;margin:12px 0}
details{margin-top:16px}summary{cursor:pointer;font-weight:600;font-size:15px}
.note{padding:6px 3px}
.note p{font-size:14px;margin:8px 0}
.ruleline{margin:16px 0;border:0;border-top:1px solid var(--stroke)}
footer{color:var(--sub);margin-top:24px;font-size:14px}
.field{display:block;margin:20px 0 7px;font-weight:600;font-size:15px}
input[type=text],textarea{color:var(--text);padding:12px;border:1px solid #c9cfe0;border-radius:9px;width:100%;background:#fff;font:inherit;resize:vertical;min-height:80px}
input[type=range]{width:100%;accent-color:var(--accent)}
.checkbox{display:flex;gap:10px;align-items:center;margin:15px 0;cursor:pointer}
input[type=checkbox]{accent-color:var(--accent);height:18px;width:18px}
#sandbox{overflow:hidden;position:relative;background:white;border-radius:12px;box-shadow:0 2px 14px #0e15351c}
iframe{border:0;transform-origin:top left;pointer-events:none}
.steps{max-width:860px;margin:22px auto 0}
.steps p{margin:10px 0 15px}
.steps h2{margin-top:18px}
.steps h2:first-child{margin-top:0}
.steps .row{margin-bottom:16px}
.mainrow.mcp-grid{grid-template-columns:minmax(0,37fr) minmax(0,63fr)}
.tool-line{margin-top:14px}
.tool-line code{font-weight:bold;color:var(--accent)}
.scan-line{margin-top:20px}
.widths{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:15px 0}
.widths>div{border-radius:10px;padding:13px 10px;text-align:center;display:grid;gap:4px}
.widths .fail{background:#ffeaef;color:#ac1d38}
.widths .pass{background:#e2f6ec;color:#06694f}
.widths span{font-size:14px}
@media(min-width:1000px){.mainrow:has(#sandbox){grid-template-columns:40fr 60fr}}
@media(max-width:970px){
  header .wrap{gap:22px}nav{gap:16px}.actions .project{display:none}
  .demo-links .mobile-github{display:inline-flex}
  .mainrow,.mainrow.mcp-grid{grid-template-columns:minmax(0,1fr);gap:16px}
  .list{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}
  .item{margin:0;padding:13px}.note{padding:0}.note p{margin-bottom:0}
  .title{margin-top:0}
}
@media(max-width:760px){
  header .wrap{flex-wrap:wrap;gap:12px;padding-top:13px;min-height:60px}
  nav{order:3;flex:0 0 100%;gap:14px;min-height:40px;justify-content:space-between}
  nav button[aria-pressed=true]:after{bottom:-13px}nav button{font-size:14px}
  header .actions{gap:8px}
  header .btn{padding:8px 11px;min-height:36px}
  .brand{font-size:20px;gap:7px}.brand svg{width:30px;height:30px}
  .stage{padding:14px;gap:12px}.panel{padding:16px}
  .hide-small{display:none}
  .list{display:flex;overflow:auto;padding:3px 2px;scroll-snap-type:x proximity}
  .item{flex:0 0 min(78vw,260px);scroll-snap-align:center}
  .item .name{font-size:15px}.item .name .icon{padding:4px}
  .axis{margin-top:9px;height:7px;gap:0}
  .mainrow{margin-top:16px}.actions{gap:8px}
  .lead,.changes{font-size:15px}main{padding-top:22px}
  h2{font-size:19px}footer{margin-top:15px}.note p{font-size:13px}
}
@media(max-width:540px){
  .demo-links{gap:5px 16px}
  .widths{grid-template-columns:repeat(2,1fr)}
  .stage.paired{flex-direction:column;align-items:center}
  .paired .shot{width:100%}
  .shot{max-width:390px}
  .changes{grid-template-columns:minmax(0,1fr);gap:4px}
  .changes code{width:fit-content}
  .modes{flex-wrap:wrap}
  .modes button{padding:4px 9px}
}
@media(max-width:360px){.wrap{width:94%}.panel{padding:12px}.stage{padding:11px}.actions .btn{padding:6px 9px}.brand{font-size:18px}nav{gap:7px}nav button{font-size:13px}}
`;
