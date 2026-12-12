"use strict";
const $ = id => document.getElementById(id);
const {t,choice}=IPOText;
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
let comparePeriod = 0;
let visibleActual = false;
let analysis = null;
let boxes = [];
let imageUrl = "";
let sequence = 0;
let statusMessage="";
let lookupRecord=null;
let lookupMessage="";
const financeInputs=["custom-name","custom-issue","custom-noon","custom-gross","custom-market"];
const financeRecords=Object.entries(globalThis.IPO_FINANCE??{});
const dateFormat = value => value || t("按交易日计算");
const percent = value => (value>0?"+":"")+(value*100).toFixed(1)+"%";
const directions = {up:"偏涨",down:"偏跌",uncertain:"方向不明"};

function element(tag,text,className) {
  const item=document.createElement(tag);
  if (text!==undefined) item.textContent=t(text);
  if (className) item.className=className;
  return item;
}
// Quick picks are independent of the full photo archive.
const historyCases=["001248.SZ","688635.SH","920165.BJ"];
for(const company of data.cases) {
  const option=element("option",t(company.name)+" · "+company.id);
  option.dataset.search=company.name+" "+company.id;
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
  button.addEventListener("click",()=>{ $("case-search").value=""; filterCases(); $("company").value=code; changeCompany(); });
  $("examples").append(button);
}
$("company").value=historyCases[0] || data.cases[0].id;
function renderMetrics(showDelta) {
  $("metrics").replaceChildren();
  $("metrics-caption").textContent=t(showDelta?"误差相对金融基线的变化（百分点，正值为误差增加）":"平均绝对误差（百分点，越低越好）");
  for(const [id,name] of Object.entries(labels)) {
    const row=element("tr");
    if (id==="finance") row.className="baseline";
    const title=element("th",name);
    title.scope="row";
    row.append(title);
    for(const [period] of horizons) {
      const atPeriod=data.metrics.filter(metric=>metric.horizon===period);
      const value=atPeriod.find(metric=>metric.model===id).mae;
      const baseline=atPeriod.find(metric=>metric.model==="finance").mae;
      const delta=(value-baseline)*100;
      const best=Math.min(...atPeriod.map(metric=>metric.mae));
      row.append(element("td",showDelta?(delta>0?"+":"")+delta.toFixed(2):(value*100).toFixed(2),showDelta&&delta>0?"higher-error":value===best?"best":""));
    }
    $("metrics").append(row);
  }
}
document.querySelectorAll("[data-metric]").forEach(button=>button.addEventListener("click",()=>{
  document.querySelectorAll("[data-metric]").forEach(option=>option.setAttribute("aria-pressed",String(option===button)));
  renderMetrics(button.dataset.metric==="delta");
}));
renderMetrics(false);

function filterCases() {
  const query=$("case-search").value.trim().toLowerCase();
  const matches=[];
  for (const option of $("company").options) {
    const matched=option.value!=="custom"&&(option.dataset.search+" "+option.textContent).toLowerCase().includes(query);
    option.hidden=Boolean(query)&&!matched&&!option.selected;
    if (matched) matches.push(option.value);
  }
  $("search-status").hidden=!query;
  $("search-status").textContent=matches.length?choice("找到 "+matches.length+" 家 · 按回车打开首个结果",matches.length+" found · press Enter to open the first match"):t("没有匹配公司");
  return matches;
}
$("case-search").addEventListener("input",filterCases);
$("case-search").addEventListener("keydown",event=>{
  if (event.key!=="Enter"||event.isComposing) return;
  const [match]=filterCases();
  if (!match) return;
  $("company").value=match;
  filterCases();
  changeCompany();
});

function current() {
  if($("company").value!=="custom") return companies.get($("company").value);
  const number=id=>$(id).value.trim()===""?NaN:Number($(id).value);
  const issue=number("custom-issue");
  const noon=number("custom-noon");
  const gross=number("custom-gross");
  const market=number("custom-market");
  return {
    id:"custom",name:$("custom-name").value.trim()||t("自定义 IPO"),k:[null,null,null],noon,
    inputs:[null,null,issue>0&&noon>0?noon/issue-1:NaN,gross>0?Math.log(gross):NaN,market/100]
  };
}
function renderLookup() {
  $("lookup-note").textContent=lookupRecord?choice(
    lookupRecord.name+" · "+lookupRecord.code+" · "+lookupRecord.date+" 上市 · 午间报价 "+lookupRecord.time,
    t(lookupRecord.name)+" · "+lookupRecord.code+" · Listed "+lookupRecord.date+" · Midday quote "+lookupRecord.time
  ):t(lookupMessage);
  $("ipo-lookup").classList.toggle("matched",Boolean(lookupRecord));
}
function lookupFinance() {
  const input=$("stock-code").value.trim().toUpperCase();
  const code=input.replace(/^(SH|SZ|BJ)(\d{6})$/,"$2.$1");
  const matches=/^\d{6}(?:\.(?:SH|SZ|BJ))?$/.test(code)?financeRecords.filter(([id])=>code.includes(".")?id===code:id.startsWith(code+".")):[];
  if(matches.length!==1) {
    lookupMessage=matches.length>1?"请加上交易所后缀（.SH、.SZ 或 .BJ）。":/^\d{6}(?:\.(?:SH|SZ|BJ))?$/.test(code) ?
      "本页数据库没有这只股票的完整上市数据。请核对代码，或手动填写金融数据。":"请输入沪、深或北交所的六位股票代码。";
    $("finance-fields").open=true;
    renderLookup();
    return;
  }
  const [[id,record]]=matches;
  lookupRecord={code:id,...record};
  [record.name,record.issue,record.noon,record.gross,record.market*100].forEach((value,index)=>{$(financeInputs[index]).value=value;});
  renderLookup();
  render();
}
$("lookup-finance").addEventListener("click",lookupFinance);
$("stock-code").addEventListener("input",()=>{
  if(lookupRecord) financeInputs.forEach(id=>{$(id).value="";});
  lookupRecord=null;
  lookupMessage="";
  renderLookup();
  render();
});
function showStatus(message,error=false) {
  statusMessage=message;
  const progress=[
    [/^计算完成，本次计入 (\d+) 张人脸。$/,"Forecast complete. Faces scored: $1."],
    [/^(?:正在计算表情分|正在分析新闻|加载表情模型|加载新闻模型) (\d+\/\d+).*$/,"Processing $1…"],
    [/^正在加载 SCRFD.*$/,"Loading the face detector…"]
  ];
  const rule=progress.find(([pattern])=>pattern.test(message));
  $("state").textContent=choice(message,rule?message.replace(...rule):error&&t(message)===message&&message?"Analysis could not finish. You can enter existing scores below.":t(message));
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
  $("upload-form").setAttribute("aria-busy","false");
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
    summary.append(element("p",t("实际 ")+percent(item.target[index]),"actual"));
  }
  const centerDirection=result.estimate>0?"偏涨":result.estimate<0?"偏跌":"持平";
  const axis=element("div",undefined,"axis");
  axis.setAttribute("aria-hidden","true");
  const limit=Math.round(scale*100);
  axis.append(element("span","−"+limit+"%"),element("span","0%"),element("span","+"+limit+"%"));
  const estimate=element("div",undefined,"estimate");
  estimate.append(element("span","中心估计"),element("strong",percent(result.estimate)+" · "+t(centerDirection)));
  const plot=element("div",undefined,"plot");
  plot.append(track,axis,estimate);
  card.append(plot,summary);
  return card;
}
function renderComparison(values,available,ready) {
  const variants=Object.keys(labels).filter(key=>available[key]);
  const show=ready&&variants.length>1;
  $("case-compare").hidden=!show;
  $("compare-rows").replaceChildren();
  if(!show||!$("case-compare").open) return;
  const period=horizons[comparePeriod][0];
  const forecasts=variants.map(key=>forecastInterval(data.models[key][period],values));
  const scale=Math.max(.1,...forecasts.flatMap(f=>[Math.abs(f.lower),Math.abs(f.upper),Math.abs(f.estimate)]))*1.02;
  const x=value=>50+50*value/scale;
  forecasts.forEach((forecast,index)=>{
    const row=element("div",undefined,"compare-row");
    const band=element("div",undefined,"track");
    band.setAttribute("aria-hidden","true");
    const segment=element("span",undefined,"segment");
    segment.style.left=x(forecast.lower)+"%";
    segment.style.width=(x(forecast.upper)-x(forecast.lower))+"%";
    const estimate=element("span",undefined,"dot");
    estimate.style.left=x(forecast.estimate)+"%";
    band.append(segment,element("span",undefined,"zero"),estimate);
    const numbers=element("div",undefined,"compare-numbers");
    const interval=percent(forecast.lower)+" "+t("至")+" "+percent(forecast.upper);
    const delta=index?forecast.estimate-forecasts[index-1].estimate:0;
    const change=(delta>=0?"+":"")+(delta*100).toFixed(2)+choice(" 个百分点"," pp");
    numbers.append(element("strong",percent(forecast.estimate)),element("span",interval),
      element("small",index?t("较上一模型")+" "+change:t("金融基线")));
    row.append(element("span",labels[variants[index]],"compare-model"),band,numbers);
    $("compare-rows").append(row);
  });
}
document.querySelectorAll("[data-compare-period]").forEach(button=>button.addEventListener("click",()=>{
  comparePeriod=Number(button.dataset.comparePeriod);
  document.querySelectorAll("[data-compare-period]").forEach(option=>option.setAttribute("aria-pressed",String(option===button)));
  render();
}));
$("case-compare").addEventListener("toggle",render);
function showHistoryPhoto(item, retry=false) {
  const trigger=$("case-photo-trigger");
  const src=data.images[item.id];
  const alt=choice(item.name+"上市仪式",t(item.name)+" listing ceremony");
  trigger.setAttribute("aria-label",t("放大照片")+" · "+alt);
  function setState(state) {
    trigger.dataset.state=state;
    trigger.hidden=state!=="ready";
    $("photo-empty").hidden=state==="ready";
    $("retry-photo").hidden=state!=="error";
    $("photo-message").textContent=state==="ready"?"":t(state==="error"?"照片加载失败。":"正在加载上市照片…");
  }
  if (!retry && trigger.dataset.company===item.id) {
    if (trigger.firstChild) trigger.firstChild.alt=alt;
    setState(trigger.dataset.state);
    return;
  }
  trigger.dataset.company=item.id;
  const photo=new Image();
  photo.id="case-image";
  photo.alt=alt;
  photo.decoding="async";
  trigger.replaceChildren(photo);
  setState(src?"loading":"error");
  if (!src) return;
  // An earlier company's request may still finish after a new selection.
  photo.onload=()=>{ if (trigger.firstChild===photo) setState("ready"); };
  photo.onerror=()=>{ if (trigger.firstChild===photo) setState("error"); };
  photo.src=src;
}
$("retry-photo").addEventListener("click",()=>showHistoryPhoto(current(),true));
function render() {
  const item=current();
  const usingArchived=mode==="history";
  $("case-search").disabled=!usingArchived;
  if (!usingArchived && $("case-search").value) {
    $("case-search").value="";
    filterCases();
  }
  const values=usingArchived?item.inputs:[analysis?.photo??null,analysis?.news??null,...item.inputs.slice(2)];
  const available={finance:values.slice(2).every(Number.isFinite),photo:values.slice(2).every(Number.isFinite)&&Number.isFinite(values[0]),full:values.every(Number.isFinite)};
  document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));
  $("history-view").hidden=!usingArchived;
  $("upload-form").hidden=usingArchived;
  $("ipo-lookup").hidden=item.id!=="custom";
  $("finance-fields").hidden=item.id!=="custom";
  const hasPhotoScore=!usingArchived&&Number.isFinite(analysis?.photo);
  $("photo-result").hidden=!hasPhotoScore;
  if(hasPhotoScore){
    $("photo-result-score").textContent=analysis.photo.toFixed(3);
    $("photo-result-note").textContent=available.finance?t("可用金融＋照片模型"):t("补齐金融数据后即可查看收益预测");
  }
  $("reveal").hidden=!usingArchived;
  $("reveal").textContent=t(visibleActual?"隐藏实际收益":"查看实际收益");
  $("reveal").setAttribute("aria-pressed",String(visibleActual));
  $("actual-key").hidden=!visibleActual || !usingArchived;
  $("reference").textContent=t(item.name)+(Number.isFinite(item.noon)?choice(" · 午间基准 ¥"," · 11:30 price ¥")+item.noon.toFixed(2):choice(" · 等待金融数据"," · Financial inputs required"));
  $("case-details").textContent=usingArchived?choice(
    item.date+" 上市 · "+item.counts[0]+" 张有效照片 · "+item.counts[2]+" 篇新闻 · "+item.part,
    item.date+" listing · "+item.counts[0]+" photo(s) · "+item.counts[2]+" article(s) · "+t(item.part)
  ):"";
  if (usingArchived) showHistoryPhoto(item);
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
  renderComparison(values,available,usingArchived||analysis);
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
document.querySelector("[data-open-upload]").addEventListener("click",()=>{
  $("company").value="custom";
  setMode("upload");
});
document.querySelectorAll("[data-model]").forEach(b=>b.addEventListener("click",()=>{ model=b.dataset.model;render(); }));
$("company").addEventListener("change",()=>{ filterCases(); changeCompany(); });
$("reveal").addEventListener("click",()=>{ visibleActual=!visibleActual;render(); });
function updatePhotoPreview() {
  if(imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl="";
  const file=$("photo").files[0];
  $("preview").hidden=!file;
  if(file) {
    imageUrl=URL.createObjectURL(file);
    $("preview-image").src=imageUrl;
  } else {
    $("preview-image").removeAttribute("src");
  }
}
$("photo").addEventListener("change",()=>{
  changeCompany();
  updatePhotoPreview();
});
$("remove-photo").addEventListener("click",()=>{
  sequence++;
  const previousAnalysis=analysis;
  analysis=previousAnalysis?{photo:null,news:previousAnalysis.news}:null;
  boxes=[];
  model="finance";
  $("photo").value="";
  if(photoDialog.open) photoDialog.close();
  updatePhotoPreview();
  drawBoxes();
  $("run").disabled=false;
  $("upload-form").setAttribute("aria-busy","false");
  const financeReady=previousAnalysis&&current().inputs.slice(2).every(Number.isFinite);
  showStatus(financeReady?"已移除照片，当前显示仅金融预测。":"已移除照片。");
  render();
  $("photo").focus();
});
$("news").addEventListener("input",()=>{ if(analysis||$("run").disabled) changeCompany(); });
for(const id of ["face-score","news-score"]) $(id).addEventListener("input",()=>{if(analysis||$("run").disabled) changeCompany();else render();});
for(const id of ["custom-name","custom-issue","custom-noon","custom-gross","custom-market"]) $(id).addEventListener("input",render);
window.addEventListener("resize",drawBoxes);
$("preview-image").addEventListener("load",drawBoxes);
const photoDialog=$("photo-dialog");
if(matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches){
  document.querySelectorAll("[data-spotlight]").forEach(panel=>{
    panel.addEventListener("pointermove",event=>{
      const bounds=panel.getBoundingClientRect();
      panel.style.setProperty("--spot-x",(event.clientX-bounds.left)+"px");
      panel.style.setProperty("--spot-y",(event.clientY-bounds.top)+"px");
    });
  });
}
document.querySelectorAll("[data-enlarge]").forEach(button=>button.addEventListener("click",()=>{
  const source=$(button.dataset.enlarge);
  if(!source.currentSrc) return;
  $("enlarged-photo").src=source.currentSrc;
  $("enlarged-photo").alt=source.alt;
  photoDialog.showModal();
}));
photoDialog.addEventListener("click",event=>{if(event.target===photoDialog) photoDialog.close();});
photoDialog.addEventListener("close",()=>{$("enlarged-photo").removeAttribute("src");});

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
      status.textContent=t("模型文件已就绪。");
      $("automatic-fields").hidden=false;
      $("manual").open=false;
    } catch(error) {
      if ($("model-file").files[0]===file) status.textContent=error.message;
    }
  });
}

$("upload-form").addEventListener("submit",async event=>{
  event.preventDefault();
  if($("company").value==="custom"&&$("stock-code").value.trim()&&!lookupRecord&&!current().inputs.slice(2).every(Number.isFinite)) lookupFinance();
  const item=current();
  const file=$("photo").files[0], news=$("news").value.trim();
  const manualFace=$("face-score").value.trim(), manualNews=$("news-score").value.trim();
  if(!item.inputs.slice(2).every(Number.isFinite)&&!file&&!news&&!manualFace&&!manualNews) {
    showStatus("请上传照片、粘贴新闻或填写金融数据。",true);
    return;
  }
  if(manualFace===""&&file&&file.size>25*1024*1024) {showStatus("照片请控制在 25 MB 以内。",true);return;}
  const run=++sequence;
  analysis=null; boxes=[]; drawBoxes(); render();
  $("run").disabled=true;
  $("upload-form").setAttribute("aria-busy","true");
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
    if(run===sequence) {
      $("run").disabled=false;
      $("upload-form").setAttribute("aria-busy","false");
    }
  }
});
render();
document.querySelectorAll("[data-language]").forEach(button=>button.addEventListener("click",()=>setLanguage(button.dataset.language)));
function setLanguage(language) {
  IPOText.set(language);
  for(const option of $("company").options) {
    const item=companies.get(option.value);
    option.textContent=item?t(item.name)+" · "+item.id:t("其他公司 · 手动录入金融数据");
  }
  for(const button of $("examples").children) button.textContent=t(companies.get(button.dataset.company).name);
  renderMetrics(document.querySelector('[data-metric="delta"]').getAttribute("aria-pressed")==="true");
  filterCases();
  renderLookup();
  showStatus(statusMessage,$("state").classList.contains("error"));
  render();
  try { localStorage.setItem("ipo-language",language); } catch {}
}
try { if (localStorage.getItem("ipo-language")==="en") setLanguage("en"); } catch {}
