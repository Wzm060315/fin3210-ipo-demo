"use strict";
const $ = id => document.getElementById(id);
const data = IPO_DATA;
const companies = new Map(data.cases.map(item => [item.id,item]));
const labels = {finance:"仅金融",photo:"金融＋照片",full:"金融＋照片＋新闻"};
const horizons = [
  ["T+0","首日收盘"],
  ["T+1","下一交易日收盘"],
  ["T+5","第 5 个交易日"]
];
let mode = "history";
let model = "finance";
let visibleActual = false;
let analysis = null;
let boxes = [];
let imageUrl = "";
let sequence = 0;
const dateFormat = value => value || "按交易日计算";
const percent = value => (value>0?"+":"")+(value*100).toFixed(1)+"%";
const directions = {up:"偏涨",down:"偏跌",uncertain:"方向不明"};

function element(tag,text,className) {
  const item=document.createElement(tag);
  if (text!==undefined) item.textContent=text;
  if (className) item.className=className;
  return item;
}
const historyCases=Object.keys(data.images);
for(const company of data.cases) {
  const option=element("option",company.name+" · "+company.id);
  option.value=company.id;
  $("company").append(option);
}
const customOption=element("option","其他公司 · 手动录入金融数据");
customOption.value="custom";
$("company").append(customOption);
for(const code of historyCases) {
  const button=element("button",companies.get(code).name);
  button.type="button";
  button.dataset.company=code;
  button.addEventListener("click",()=>{ $("company").value=code; changeCompany(); });
  $("examples").append(button);
}
$("company").value=historyCases[0] || data.cases[0].id;
for(const [id,name] of Object.entries(labels)) {
  const tr=element("tr");
  if (id==="finance") tr.className="baseline";
  const rowTitle=element("th",name);
  rowTitle.scope="row";tr.append(rowTitle);
  for(const [period] of horizons) {
    const m=data.metrics.find(x=>x.model===id && x.horizon===period);
    const best=Math.min(...data.metrics.filter(x=>x.horizon===period).map(x=>x.mae));
    tr.append(element("td",(m.mae*100).toFixed(2),m.mae===best?"best":""));
  }
  $("metrics").append(tr);
}

function current() {
  if($("company").value!=="custom") return companies.get($("company").value);
  const number=id=>$(id).value.trim()===""?NaN:Number($(id).value);
  const issue=number("custom-issue");
  const noon=number("custom-noon");
  const gross=number("custom-gross");
  const market=number("custom-market");
  return {
    id:"custom",name:$("custom-name").value.trim()||"自定义 IPO",k:[null,null,null],noon,
    inputs:[null,null,issue>0&&noon>0?noon/issue-1:NaN,gross>0?Math.log(gross):NaN,market/100]
  };
}
function showStatus(message,error=false) {
  $("state").textContent=message;
  $("state").classList.toggle("error",error);
}
function changeCompany() {
  if ($("company").value==="custom" && mode==="history") {
    setMode("upload");
    return;
  }
  visibleActual=false;
  analysis=null;
  sequence++;
  $("run").disabled=false;
  boxes=[];
  drawBoxes();
  showStatus("");
  render();
}
function setMode(next) {
  mode=next;
  if(mode==="history"&&$("company").value==="custom") $("company").value=historyCases[0]||data.cases[0].id;
  changeCompany();
}
function createCard(index,result,item,scale) {
  const [id,sub]=horizons[index];
  const card=element("article",undefined,"card");
  const period=element("h4",undefined,"period");
  period.append(element("span",id,"period-code"),element("span",sub,"period-name"));
  const heading=element("div",undefined,"period-heading");
  heading.append(period,element("p",dateFormat(item.k[index]),"date"));
  card.append(heading);
  if (!result) {
    card.append(element("p","待计算","signal"),element("p","—","range"));
    return card;
  }
  const range=element("p",undefined,"range");
  range.append(element("span",percent(result.lower)),element("span","至","range-divider"),element("span",percent(result.upper)));
  const summary=element("div",undefined,"period-result");
  summary.append(range,element("span",directions[result.direction],"signal "+result.direction));
  card.dataset.direction=result.direction;
  const pos=value=>50+50*value/scale;
  const track=element("div",undefined,"track");
  track.setAttribute("aria-hidden","true");
  const span=element("span",undefined,"segment");
  span.style.left=pos(result.lower)+"%";
  span.style.width=(pos(result.upper)-pos(result.lower))+"%";
  const dot=element("span",undefined,"dot");
  dot.style.left=pos(result.estimate)+"%";
  track.append(span,element("span",undefined,"zero"),dot);
  if (visibleActual && mode==="history") {
    const actualPin=element("span",undefined,"actual-pin");
    actualPin.style.left=pos(item.target[index])+"%";
    track.append(actualPin);
    summary.append(element("p","实际 "+percent(item.target[index]),"actual"));
  }
  const centerDirection=result.estimate>0?"偏涨":result.estimate<0?"偏跌":"持平";
  const axis=element("div",undefined,"axis");
  axis.setAttribute("aria-hidden","true");
  const limit=Math.round(scale*100);
  axis.append(element("span","−"+limit+"%"),element("span","0%"),element("span","+"+limit+"%"));
  const estimate=element("div",undefined,"estimate");
  estimate.append(element("span","中心估计"),element("strong",percent(result.estimate)+" · "+centerDirection));
  const plot=element("div",undefined,"plot");
  plot.append(track,axis,estimate);
  card.append(plot,summary);
  return card;
}
function render() {
  const item=current();
  const usingArchived=mode==="history";
  const values=usingArchived?item.inputs:[analysis?.photo??null,analysis?.news??null,...item.inputs.slice(2)];
  const available={finance:values.slice(2).every(Number.isFinite),photo:values.slice(2).every(Number.isFinite)&&Number.isFinite(values[0]),full:values.every(Number.isFinite)};
  document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));
  $("history-view").hidden=!usingArchived;
  $("upload-form").hidden=usingArchived;
  $("custom-finance").hidden=item.id!=="custom";
  $("reveal").hidden=!usingArchived;
  $("reveal").textContent=visibleActual?"隐藏实际收益":"查看实际收益";
  $("reveal").setAttribute("aria-pressed",String(visibleActual));
  $("actual-key").hidden=!visibleActual || !usingArchived;
  $("reference").textContent=item.name+(Number.isFinite(item.noon)?" · 午间基准 ¥"+item.noon.toFixed(2):" · 等待金融数据");
  $("case-details").textContent=usingArchived?item.date+" 上市 · "+item.counts[0]+" 张有效照片 · "+item.counts[2]+" 篇新闻 · "+item.part:"";
  const image=data.images[item.id];
  $("case-image").hidden=!image;
  $("photo-empty").hidden=!!image;
  if (image && $("case-image").getAttribute("src")!==image) $("case-image").setAttribute("src",image);
  for(const b of $("examples").children) b.setAttribute("aria-pressed",String(b.dataset.company===item.id));
  document.querySelectorAll("[data-model]").forEach(b=>{
    b.setAttribute("aria-pressed",String(b.dataset.model===model));
    b.disabled=!available[b.dataset.model] && b.dataset.model!==model;
  });
  const isReady=available[model]&&(usingArchived||analysis);
  const results=horizons.map(([h])=>isReady?forecastInterval(data.models[model][h],values):null);
  const observed=visibleActual&&usingArchived?item.target.map(Math.abs):[];
  const extent=Math.max(.1,...observed,...results.filter(Boolean).flatMap(r=>[Math.abs(r.lower),Math.abs(r.upper),Math.abs(r.estimate)]));
  const scale=Math.ceil((extent+.02)*10)/10;
  $("cards").replaceChildren(...results.map((result,i)=>createCard(i,result,item,scale)));
  const dl=element("dl",undefined,"factors");
  ["照片表情","新闻语调","午间涨跌幅","发行规模 LN","上市前 5 日走势"].forEach((label,i)=>{
    const row=element("div");
    row.append(element("dt",label),element("dd",Number.isFinite(values[i])?i===2||i===4?percent(values[i]):values[i].toFixed(3):"待输入"));
    dl.append(row);
  });
  $("factor-list").replaceChildren(dl);
}
function drawBoxes() {
  const img=$("preview-image"), layer=$("face-boxes");
  layer.replaceChildren();
  if(!img.naturalWidth||!boxes.length) return;
  const scale=Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
  const left=(img.clientWidth-img.naturalWidth*scale)/2;
  const top=(img.clientHeight-img.naturalHeight*scale)/2;
  for(const [x,y,w,h] of boxes) {
    const outline=element("span",undefined,"face-outline");
    Object.assign(outline.style,{left:(left+x*scale)+"px",top:(top+y*scale)+"px",width:w*scale+"px",height:h*scale+"px"});
    layer.append(outline);
  }
}
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
document.querySelector("[data-open-history]").addEventListener("click",()=>setMode("history"));
document.querySelector("[data-open-upload]").addEventListener("click",()=>setMode("upload"));
document.querySelectorAll("[data-model]").forEach(b=>b.addEventListener("click",()=>{ model=b.dataset.model;render(); }));
$("company").addEventListener("change",changeCompany);
$("reveal").addEventListener("click",()=>{ visibleActual=!visibleActual;render(); });
$("photo").addEventListener("change",()=>{
  changeCompany();
  if(imageUrl) URL.revokeObjectURL(imageUrl);
  const file=$("photo").files[0];
  $("preview").hidden=!file;
  if(file) {
    imageUrl=URL.createObjectURL(file);
    $("preview-image").src=imageUrl;
  }
});
$("news").addEventListener("input",()=>{ if(analysis||$("run").disabled) changeCompany(); });
for(const id of ["custom-name","custom-issue","custom-noon","custom-gross","custom-market","face-score","news-score"]) $(id).addEventListener("input",()=>{if(analysis||$("run").disabled) changeCompany();else render();});
window.addEventListener("resize",drawBoxes);
$("preview-image").addEventListener("load",drawBoxes);

if (globalThis.IPO_PORTABLE) {
  $("model-file-panel").hidden=false;
  $("automatic-fields").hidden=true;
  $("manual").open=true;
  $("model-file").addEventListener("change",async()=>{
    const file=$("model-file").files[0];
    if (!file) return;
    const status=$("model-file-status");
    try {
      await IPOOfflineAssets.select(file);
      if ($("model-file").files[0]!==file) return;
      status.textContent="模型文件已就绪。";
      $("automatic-fields").hidden=false;
      $("manual").open=false;
    } catch(error) {
      if ($("model-file").files[0]===file) status.textContent=error.message;
    }
  });
}

$("upload-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const item=current();
  if(!item.inputs.slice(2).every(Number.isFinite)) {showStatus("请先填写三项金融因子。",true);return;}
  const file=$("photo").files[0], news=$("news").value.trim();
  const manualFace=$("face-score").value.trim(), manualNews=$("news-score").value.trim();
  if(manualFace===""&&file&&file.size>25*1024*1024) {showStatus("照片请控制在 25 MB 以内。",true);return;}
  const run=++sequence;
  analysis=null; boxes=[]; drawBoxes(); render();
  $("run").disabled=true;
  showStatus("正在加载模型并计算。首次分析可能稍久。");
  try {
    let face=manualFace===""?null:Number(manualFace);
    let sentiment=manualNews===""?null:Number(manualNews);
    const errors=[];
    if(face===null&&file) {
      try {
        const result=await IPOInputModels.photo(file,message=>{if(run===sequence) showStatus(message);});
        if(run!==sequence) return;
        face=result.score; boxes=result.boxes; drawBoxes();
      } catch(error) {errors.push("照片："+error.message);}
    }
    if(run!==sequence) return;
    if(sentiment===null&&news) {
      try {sentiment=await IPOInputModels.news(news,item,message=>{if(run===sequence) showStatus(message);});}
      catch(error){errors.push("新闻："+error.message);}
    }
    if(run!==sequence) return;
    analysis={photo:face,news:sentiment};
    model=Number.isFinite(face)?Number.isFinite(sentiment)?"full":"photo":"finance";
    if(errors.length) showStatus(errors.join(" ")+" 可在下方录入已有分数。",true);
    else if (!file&&!news&&manualFace===""&&manualNews==="") showStatus("已用金融因子计算。");
    else showStatus("计算完成"+(boxes.length?"，本次计入 "+boxes.length+" 张人脸。":"。"));
    render();
  } finally {
    if(run===sequence) $("run").disabled=false;
  }
});
render();

