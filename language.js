"use strict";
const IPOText=(()=>{
  const strings={
    "敲钟之后":"After the Bell","以 IPO 首日午间为起点，观察三个收盘时点的收益。":"From IPO midday, trace returns across three market closes.",
    "登录进入":"Enter the demo","课堂演示 · 无需账号":"Classroom demo · No account needed",
    "暂停动画":"Pause animation","继续动画":"Resume animation","返回开场":"Back to opening","上市首日 11:30":"Listing day · 11:30",
    "对照本案例的三套模型":"Compare models for this case","选择时点，比较每次加入照片或新闻后，中心估计变化了多少。":"Choose a horizon to see how the point estimate changes as photo and news inputs are added.",
    "比较时点":"Comparison horizon","金融基线":"Financial baseline","较上一模型":"Change vs previous model",
    "移除照片":"Remove photo","已移除照片。":"Photo removed.","已移除照片，当前显示仅金融预测。":"Photo removed. Showing the financial baseline.",
    "输入股票代码、上传照片即可分析。新闻选填。":"Enter a ticker and upload a photo. News is optional.",
    "股票代码":"Stock ticker","例如 601033.SH":"e.g. 601033.SH","查金融数据":"Find inputs","查看或补充金融数据":"View or enter financial inputs",
    "请输入沪、深或北交所的六位股票代码。":"Enter a six-digit Shanghai, Shenzhen or Beijing ticker.",
    "本页数据库没有这只股票的完整上市数据。请核对代码，或手动填写金融数据。":"This ticker has no complete listing record here. Check the ticker or enter the financial inputs manually.",
    "请加上交易所后缀（.SH、.SZ 或 .BJ）。":"Add the exchange suffix (.SH, .SZ or .BJ).",
    "只传照片可看表情分。填写金融数据后可预测收益，新闻选填。":"Upload a photo to see its expression score. Add financial inputs for a return forecast. News is optional.",
    "上市前新闻（选填）":"Pre-IPO news (optional)","开始分析":"Run analysis","放大照片":"Enlarge photo","照片预览":"Photo preview","关闭照片":"Close photo",
    "可用金融＋照片模型":"Financial + photo model available","补齐金融数据后即可查看收益预测":"Add financial inputs to see a return forecast",
    "请上传照片、粘贴新闻或填写金融数据。":"Upload a photo, paste news or enter financial inputs.",
    "IPO 午间研究":"IPO Midday Research","午间研究":"Midday Research","FIN3210 课程研究":"FIN3210 Course Research",
    "敲钟照片和上市前新闻，能改善 IPO 午间的收益预测吗？":"Do listing ceremony photos and pre-IPO news improve midday return forecasts?",
    "跳到预测工作台":"Skip to forecasting","页面导航":"Page navigation","预测工作台":"Forecast workspace","研究方法":"Methodology",
    "打开历史案例":"Explore historical cases","录入新案例":"Enter a new case","样本期 2025–2026":"2025–2026 sample","研究样本":"Sample",
    "家":"IPOs","预测基准":"Reference time","观察时点":"Horizons","分析对象":"Case selection","历史案例":"Historical cases","输入方式":"Input mode",
    "查找公司":"Find a company","输入简称或股票代码":"Company name or ticker","选择 IPO 公司":"Select an IPO","选一个历史案例":"Choose an example",
    "华润新能源":"CR New Energy","长进光子":"Long Advance Photonics","珈凯生物":"JAKA Biotech",
    "华润新能源上市仪式，参会者在交易所敲钟台两侧列队":"CR New Energy listing ceremony on the exchange floor",
    "所选公司的上市仪式照片":"Listing ceremony for this IPO","该案例已收录表情分，可直接查看预测。":"A photo score is available for this case.",
    "盘中金融数据":"Midday financial inputs","证券简称":"Company name","发行价（元）":"Offer price (CNY)","午间成交价（元）":"Midday price (CNY)",
    "发行总额（元）":"Gross proceeds (CNY)","上市前 5 日大盘涨跌（%）":"Pre-IPO 5-day market return (%)",
    "用照片和新闻自动评分":"Score photographs and news","选择随演示提供的模型文件（.bin）":"Choose the demo model file (.bin)",
    "敲钟照片":"Listing ceremony photo","待分析的照片":"Photo preview","上市前新闻":"Pre-IPO news","多篇新闻可以用空行分开":"Separate articles with a blank line",
    "使用已有分析分数":"Enter existing scores","照片表情分":"Photo expression score","新闻语调分":"News tone score","-1 至 +1":"-1 to +1",
    "计算收益区间":"Calculate return intervals","方向与收益区间":"Direction and return intervals","查看实际收益":"Show actual returns","隐藏实际收益":"Hide actual returns",
    "选择模型":"Select a model","仅金融":"Financial only","金融＋照片":"Financial + photo","金融＋照片＋新闻":"Financial + photo + news",
    "预测区间":"Forecast interval","中心估计":"Point estimate","实际收益":"Actual return","收益基准为上市首日 11:30 的成交价。":"Returns are measured from the listing-day 11:30 price.",
    "模型因子":"Model factors","历史检验":"Backtest","查看研究方法":"Read the methodology",
    "166 家完整样本，取末段 31 家比较样本外误差。三个时点的最低平均误差均来自金融基线。":"Of 166 complete cases, the final 31 form the test set. The financial baseline had the lowest mean error at all three horizons.",
    "每组采用标准化岭回归。按上市日期划分 84 家训练、47 家校准、31 家测试，另有 4 家跨窗口样本留出。预测区间宽度由校准集的误差确定。":"Each model uses standardised ridge regression. The chronological split has 84 training, 47 calibration and 31 test cases, with four boundary cases held out. Calibration errors determine interval widths.",
    "照片采用人脸表情分的等权平均，部分照片尚未核实是否在午间前公开。新闻按上市首日 09:15 截止。":"Face expression scores are averaged equally. Pre-midday publication is unverified for some photos. The news cutoff is 09:15 on listing day.",
    "回测指标":"Backtest metric","平均误差":"Mean error","相对金融基线":"Change vs baseline","模型":"Model",
    "平均绝对误差（百分点，越低越好）":"Mean absolute error (pp, lower is better)","误差相对金融基线的变化（百分点，正值为误差增加）":"Change vs financial baseline (pp; positive is worse)",
    "FIN3210 期末项目":"FIN3210 Final Project","课程研究演示":"Course research demo",
    "首日收盘":"Listing-day close","下一交易日收盘":"Next close","第 5 个交易日":"Fifth trading day","按交易日计算":"Trading-day horizon",
    "偏涨":"Upward","偏跌":"Downward","方向不明":"Inconclusive","持平":"Flat","待计算":"Awaiting inputs","至":"to","实际 ":"Actual ",
    "其他公司 · 手动录入金融数据":"Other company · enter inputs","自定义 IPO":"Custom IPO","没有匹配公司":"No matching companies",
    "照片表情":"Photo expression","新闻语调":"News tone","午间涨跌幅":"Midday return","发行规模 LN":"Log proceeds","上市前 5 日走势":"5-day market return","待输入":"Missing",
    "训练":"Train","校准":"Calibration","测试":"Test","跨窗口保留":"Boundary holdout","请先填写三项金融因子。":"Enter the financial inputs first.",
    "照片请控制在 25 MB 以内。":"Choose a photo smaller than 25 MB.","正在加载模型并计算。首次分析可能稍久。":"Loading models. The first analysis may take a moment.",
    "已用金融因子计算。":"Forecast calculated with financial inputs.","计算完成。":"Forecast complete.","模型文件已就绪。":"Model file ready."
  };
  function t(text) { return document.documentElement.lang==="en"?(strings[text]??text):text; }
  function choice(chinese,english) { return document.documentElement.lang==="en"?english:chinese; }
  const nodes=[];
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let node=walk.nextNode();node;node=walk.nextNode()){
    const key=node.data.trim();
    if (Object.hasOwn(strings,key)) nodes.push([node,node.data,key]);
  }
  for(const paragraph of document.querySelectorAll(".back-head > p")) {
    if (!Object.hasOwn(strings,paragraph.textContent)) continue;
    const chinese=paragraph.innerHTML;
    nodes.push([paragraph,chinese,paragraph.textContent]);
  }
  const attributes=[];
  for(const element of document.querySelectorAll("[aria-label],[placeholder],[alt]")){
    for(const name of ["aria-label","placeholder","alt"]){
      const key=element.getAttribute(name);
      if (Object.hasOwn(strings,key)) attributes.push([element,name,key]);
    }
  }
  function set(language){
    document.documentElement.lang=language;
    document.title=choice("IPO 午间研究｜FIN3210","IPO Midday Research | FIN3210");
    for(const [node,original,key] of nodes) {
      if(node.nodeType===Node.TEXT_NODE) node.data=original.replace(key,t(key));
      else if(language==="en") node.textContent=t(key);
      else node.innerHTML=original;
    }
    for(const [element,name,key] of attributes) element.setAttribute(name,t(key));
    document.querySelectorAll("[data-language]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.language===language)));
  }
  return {t,choice,set};
})();
