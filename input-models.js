"use strict";
const IPOInputModels = (() => {
  const library = typeof document === "undefined" ? null : new URL("runtime/", document.baseURI).href;
  const offline = typeof location !== "undefined" && location.protocol === "file:";
  let runtime;
  let vocabulary;
  const sessions=new Map();
  const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
  const softmax=values=>{
    const max=Math.max(...values);
    const exps=Array.from(values,v=>Math.exp(v-max));
    const total=exps.reduce((a,b)=>a+b,0);
    return exps.map(v=>v/total);
  };
  async function runtimeReady() {
    runtime??=(async()=>{
      if (offline) {
        const modulePath = "runtime/ort.wasm.min.mjs";
        const loaderPath = "runtime/ort-wasm-simd-threaded.mjs";
        const wasmPath = "runtime/ort-wasm-simd-threaded.wasm";
        const assetURL = async path => {
          const bytes = await readBytes(path);
          return URL.createObjectURL(new Blob([bytes], {type: "text/javascript"}));
        };
        const moduleUrl = await assetURL(modulePath);
        try {
          const ort = await import(moduleUrl);
          ort.env.wasm.numThreads = 1;
          ort.env.wasm.initTimeout = 30000;
          ort.env.wasm.wasmPaths = {mjs: await assetURL(loaderPath)};
          ort.env.wasm.wasmBinary = await readBytes(wasmPath);
          return ort;
        } finally {
          URL.revokeObjectURL(moduleUrl);
        }
      }
      const ort = await import(library+"ort.wasm.min.mjs");
      ort.env.wasm.numThreads=1;
      ort.env.wasm.wasmPaths=library;
      return ort;
    })().catch(error=>{runtime=null;throw error;});
    return runtime;
  }
  async function getFile(path) {
    const response=await fetch(path);
    if(!response.ok) throw new Error("模型资源加载失败。请重新打开演示包，或录入已有分数。");
    return response;
  }
  async function readBytes(path) {
    if (!offline) return new Uint8Array(await (await getFile(path)).arrayBuffer());
    const bytes = await IPOOfflineAssets.read(path);
    IPOOfflineAssets.release(path);
    return bytes;
  }
  async function loadBytes(parts,update,label) {
    const buffers=[];
    let fetched=0;
    for(const name of parts) {
      buffers.push(await readBytes("models/"+name));
      update(label+" "+(++fetched)+"/"+parts.length);
    }
    const bytes=new Uint8Array(buffers.reduce((n,b)=>n+b.byteLength,0));
    let offset=0;
    for(const part of buffers) {bytes.set(part,offset);offset+=part.byteLength;}
    return bytes;
  }
  async function session(key,update) {
    if(sessions.has(key)) return sessions.get(key);
    const pending=(async()=>{
      const ort=await runtimeReady();
      let weights;
      if(key==="face") {
        update("正在加载 SCRFD 人脸检测模型…");
        weights=await readBytes("models/scrfd-10g.onnx");
      } else {
        const parts=key==="expression"?globalThis.EXPRESSION_WEIGHTS:globalThis.FINANCE_WEIGHTS;
        if(!Array.isArray(parts)||!parts.length) throw new Error("自动分析权重不可用。");
        weights=await loadBytes(parts,update,key==="expression"?"加载表情模型":"加载新闻模型");
      }
      return [ort,await ort.InferenceSession.create(weights,{executionProviders:["wasm"],graphOptimizationLevel:"all"})];
    })().catch(error=>{sessions.delete(key);throw error;});
    sessions.set(key,pending);
    return pending;
  }
  function context(w,h) {
    const layer=document.createElement("canvas");layer.width=w;layer.height=h;
    return layer.getContext("2d",{willReadFrequently:true});
  }
  function floatRGB(ctx,w,h,shift,scale) {
    const rgba=ctx.getImageData(0,0,w,h).data;
    const n=w*h;
    const out=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      out[i]=(rgba[4*i]-shift)/scale;
      out[n+i]=(rgba[4*i+1]-shift)/scale;
      out[n*2+i]=(rgba[4*i+2]-shift)/scale;
    }
    return out;
  }
  function overlap(a,b) {
    const w=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]));
    const h=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
    return w*h/((a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-w*h);
  }
  async function detect(bitmap,update) {
    const [ort,net]=await session("face",update);
    const size=1280;
    const ratio=Math.min(size/bitmap.width,size/bitmap.height);
    const view=context(size,size);
    view.fillStyle="#000";view.fillRect(0,0,size,size);
    view.drawImage(bitmap,0,0,Math.max(1,Math.floor(bitmap.width*ratio)),Math.max(1,Math.floor(bitmap.height*ratio)));
    const tensor=new ort.Tensor("float32",floatRGB(view,size,size,127.5,128),[1,3,size,size]);
    const output=await net.run({[net.inputNames[0]]:tensor});
    const layers=net.outputNames.map(name=>output[name]);
    const candidates=[];
    for(const [k,stride] of [8,16,32].entries()){
      const sw=size/stride,n=sw*sw*2;
      const scores=layers[k];
      const distances=layers[k+3];
      if(scores.data.length!==n||distances.data.length!==4*n) throw new Error("人脸检测输出格式异常。");
      for(let i=0;i<n;i++){
        if(scores.data[i]<.5) continue;
        const cell=Math.floor(i/2);
        const cx=cell%sw*stride,cy=Math.floor(cell/sw)*stride;
        const box=[
          Math.max(0,(cx-distances.data[i*4]*stride)/ratio),
          Math.max(0,(cy-distances.data[i*4+1]*stride)/ratio),
          Math.min(bitmap.width,(cx+distances.data[i*4+2]*stride)/ratio),
          Math.min(bitmap.height,(cy+distances.data[i*4+3]*stride)/ratio),
          scores.data[i]
        ];
        if(box[2]>box[0]&&box[3]>box[1]) candidates.push(box);
      }
    }
    candidates.sort((a,b)=>b[4]-a[4]);
    const accepted=[];
    for(const box of candidates) if(!accepted.some(other=>overlap(other,box)>.4)) accepted.push(box);
    return accepted;
  }
  async function photo(file,update) {
    let bitmap;
    try {bitmap=await createImageBitmap(file);}catch{throw new Error("无法读取图片，请使用 JPG、PNG 或 WebP。");}
    try {
      const found=await detect(bitmap,update);
      if(!found.length) throw new Error("未检测到可用人脸。");
      const [ort,net]=await session("expression",update);
      const view=context(224,224);
      const values=[];
      for(const box of found){
        update("正在计算表情分 "+(values.length+1)+"/"+found.length+"…");
        const [x1,y1,x2,y2]=box.map(Math.trunc);
        const padX=Math.floor((x2-x1)*.2),padY=Math.floor((y2-y1)*.2);
        const x=Math.max(0,x1-padX),y=Math.max(0,y1-padY);
        const w=Math.min(bitmap.width,x2+padX)-x,h=Math.min(bitmap.height,y2+padY)-y;
        view.clearRect(0,0,224,224);
        view.drawImage(bitmap,x,y,w,h,0,0,224,224);
        const tensor=new ort.Tensor("float32",floatRGB(view,224,224,127.5,127.5),[1,3,224,224]);
        const out=await net.run({[net.inputNames[0]]:tensor});
        const [angry,disgust,fear,happy,,sad]=softmax(out[net.outputNames[0]].data);
        values.push(happy-angry-disgust-fear-sad);
      }
      return {score:mean(values),boxes:found.map(([x,y,x2,y2])=>[x,y,x2-x,y2-y])};
    } finally {bitmap.close();}
  }
  const boilerplate=/24小时滚动播报|新浪简介\||炒股就看金麒麟|海量资讯、精准解读|责任编辑[:：]|^URL:|^来源[:：]/;
  const routine=/中签号码|中签号出炉|配售结果|中签结果|发行价格|申购代码|将于.{0,18}上市|首次公开发行|中签率|有效申购|募资用于/;
  const direction=/同比.{0,10}(增长|下降|下滑|减少)|增长|下滑|亏损|扭亏|失去|流失|承压|质疑|违规|风险|依赖|下调|上调|不及|优势|领先|下降|改善|估值.{0,7}[偏过]高/;
  const signals=/同比|增长|下降|下滑|亏损|盈利|集中|风险|估值|溢价|低于|高于|毛利|订单|竞争|诉讼|合规|改善|萎缩|下调|上调|不及|承压|优势/;
  const negativeChange=/(?:营业收入|营收|净利润|归母净利|毛利率).{0,90}(?:同比|较上年).{0,8}(?:下滑|下降|减少|(?:变动)?[-−－]\s*\d+(?:\.\d+)?\s*%)/;
  const alreadyTraded=/异常交易|盘中临时停牌|首日盘中|开盘后|开盘即|开盘报|上市首日.{0,12}(?:涨|跌)/;
  const codePattern=/(?<!\d)(?:[0369]\d{5})(?:\.[A-Z]{2})?(?!\d)/g;
  function passages(body,item) {
    const parts=body.split(/(?<=[。！？；])|\n+/u).map(s=>s.trim()).filter(s=>s.length>=7&&!boilerplate.test(s));
    const code=item.id==="custom"?"":item.id.split(".")[0];
    const otherCode=text=>[...text.matchAll(codePattern)].some(x=>x[0].split(".")[0]!==code);
    const isRoundup=!!code&&/新股提示|新股日历|新股巡航|[数\d两三四五]只新股|等.{0,5}(上市|中签|申购)|、/.test(parts[0]??"")&&otherCode(body);
    const relevant=text=>text.includes(item.name)||(code&&text.includes(code));
    const seen=new Set();
    return parts.map((text,i)=>({text,i,rank:5*Number(!!relevant(text))+3*Number(signals.test(text))+2*Number(i<3)}))
      .filter(({text,i})=>!(/末.{0,8}位|^[\d\s，、,.%]+$/.test(text))&&(!isRoundup||(!otherCode(text)&&(relevant(text)||(i>0&&relevant(parts[i-1]))))))
      .sort((a,b)=>b.rank-a.rank||a.i-b.i).slice(0,8)
      .map(({text})=>text.slice(0,250)).filter(text=>{if(seen.has(text))return false;seen.add(text);return true;})
      .map(text=>({text,routine:(isRoundup||routine.test(text))&&!direction.test(text)}));
  }
  function tokenize(text,vocab) {
    const tokens=[];
    const breakOn=/([\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\p{P}\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e])/gu;
    const words=text.replace(/[\p{Cc}\p{Cf}]/gu,ch=>/\s/.test(ch)?" ":"")
      .toLowerCase().normalize("NFD").replace(/\p{Mn}/gu,"").replace(breakOn," $1 ").trim().split(/\s+/u);
    for (const word of words) {
      if(!word) continue;
      let start=0;
      const ids=[];
      while(start<word.length&&word.length<=100) {
        let end=word.length;
        while(end>start&&!Object.hasOwn(vocab,(start?"##":"")+word.slice(start,end))) end--;
        if(end===start) break;
        ids.push(vocab[(start?"##":"")+word.slice(start,end)]);
        start=end;
      }
      tokens.push(...(start<word.length?[vocab["[UNK]"]]:ids));
    }
    return [vocab["[CLS]"],...tokens.slice(0,254),vocab["[SEP]"]];
  }
  async function news(body,item,update) {
    const groups=body.split(/\n\s*\n/u).map(text=>passages(text,item)).filter(group=>group.length&&!group.some(r=>alreadyTraded.test(r.text)));
    if(!groups.length) throw new Error("没有可用的新闻段落，请试试上市前的原文。");
    const [ort,net]=await session("finance",update);
    vocabulary??=readBytes("models/tokenizer.json")
      .then(bytes=>JSON.parse(new TextDecoder().decode(bytes)).model.vocab)
      .catch(error=>{vocabulary=null;throw error;});
    const vocab=await vocabulary;
    const values=[];
    for (const [i,group] of groups.entries()) {
      update("正在分析新闻 "+(i+1)+"/"+groups.length+"…");
      const scores=[];
      for (const passage of group) {
        if(negativeChange.test(passage.text)) {scores.push(-1);continue;}
        if(passage.routine) {scores.push(0);continue;}
        const ids=tokenize(passage.text,vocab), dims=[1,ids.length];
        const make=value=>new ort.Tensor("int64",BigInt64Array.from(value,BigInt),dims);
        const out=await net.run({input_ids:make(ids),attention_mask:make(ids.map(()=>1)),token_type_ids:make(ids.map(()=>0))});
        const [positive,,negative]=softmax(out.logits.data);
        scores.push(positive-negative);
      }
      values.push(mean(scores));
    }
    return mean(values);
  }
  return {photo,news,tokenize};
})();
if(typeof module==="object") module.exports=IPOInputModels;

