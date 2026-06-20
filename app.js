const STORAGE_KEY = "lawyer_weight_loss_supervisor_v1";

const defaultState = {
  profile: {
    height: 176,
    startWeight: 93.25,
    currentWeight: 93.25,
    targetWeight: 85,
    calorieTarget: 1900
  },
  logs: [],
  dark: false
};

function todayStr(){
  return new Date().toISOString().slice(0,10);
}

function fmt(n, d=2){
  if(n === null || n === undefined || Number.isNaN(Number(n))) return "--";
  return Number(n).toFixed(d);
}

function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      profile: {...defaultState.profile, ...(parsed.profile || {})},
      logs: Array.isArray(parsed.logs) ? parsed.logs : []
    };
  }catch(e){
    console.error(e);
    return structuredClone(defaultState);
  }
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();

const $ = id => document.getElementById(id);

function applyTheme(){
  document.body.classList.toggle("dark", !!state.dark);
}

function bmi(weight = state.profile.currentWeight){
  const h = Number(state.profile.height) / 100;
  if(!h || !weight) return null;
  return Number(weight) / (h*h);
}

function bmiText(value){
  if(value === null) return "BMI --";
  let category = "正常";
  if(value < 18.5) category = "偏瘦";
  else if(value < 24) category = "正常";
  else if(value < 28) category = "超重";
  else category = "肥胖";
  return `BMI ${fmt(value,1)} · ${category}`;
}

function lastLog(){
  const sorted = [...state.logs].sort((a,b)=>a.date.localeCompare(b.date));
  return sorted[sorted.length-1] || null;
}

function getLog(date){
  return state.logs.find(x => x.date === date);
}

function upsertLog(log){
  const idx = state.logs.findIndex(x => x.date === log.date);
  if(idx >= 0) state.logs[idx] = log;
  else state.logs.push(log);
  state.logs.sort((a,b)=>a.date.localeCompare(b.date));
}

function scoreLog(log){
  let score = 0;
  const notes = [];

  if(Number(log.weight) > 0) score += 10; else notes.push("今天没有记录体重。");
  if(Number(log.steps) >= 8000) score += 20; else notes.push("步数未到 8000，晚饭后补走 15-20 分钟。");
  if(Number(log.exerciseMin) >= 30) score += 15; else if(Number(log.exerciseMin) > 0) score += 8;
  if(Number(log.sleepHours) >= 7) score += 15; else notes.push("睡眠不足 7 小时，减脂会更难控制食欲。");
  if(log.proteinOk === "yes") score += 15; else notes.push("蛋白质没达标，下一餐优先吃肉、蛋、鱼、豆腐。");
  const target = Number(state.profile.calorieTarget);
  const calories = Number(log.calories);
  if(calories > 0 && calories <= target + 150) score += 15;
  else if(calories > 0 && calories <= target + 400) score += 8;
  else if(calories > target + 400) notes.push("热量明显超标，明天正常吃，不要暴力断食。");
  if(Number(log.alcohol) === 0) score += 10;
  else if(Number(log.alcohol) <= 2) score += 5;
  else notes.push("饮酒超过 2 个标准杯，本周其余时间尽量不喝。");
  if(log.lateSnack === "no") score += 10; else notes.push("有宵夜，优先从戒宵夜开始减肚子。");

  score = Math.min(100, score);
  return {score, notes};
}

function renderProfile(){
  $("height").value = state.profile.height;
  $("currentWeight").value = state.profile.currentWeight;
  $("targetWeight").value = state.profile.targetWeight;
  $("calorieTarget").value = state.profile.calorieTarget;

  const b = bmi();
  $("bmiBadge").textContent = bmiText(b);

  $("statStart").textContent = fmt(state.profile.startWeight,2);
  const latest = lastLog();
  const latestWeight = latest?.weight || state.profile.currentWeight;
  $("statChange").textContent = fmt(Number(latestWeight) - Number(state.profile.startWeight),2);
  $("statToGoal").textContent = fmt(Number(latestWeight) - Number(state.profile.targetWeight),2);
  $("statStreak").textContent = calcStreak();
}

function renderToday(){
  const date = todayStr();
  $("todayDate").textContent = date;
  const log = getLog(date);
  $("logWeight").value = log?.weight ?? "";
  $("logWaist").value = log?.waist ?? "";
  $("steps").value = log?.steps ?? "";
  $("calories").value = log?.calories ?? "";
  $("exerciseMin").value = log?.exerciseMin ?? "";
  $("sleepHours").value = log?.sleepHours ?? "";
  $("alcohol").value = log?.alcohol ?? "";
  $("proteinOk").value = log?.proteinOk ?? "yes";
  $("lateSnack").value = log?.lateSnack ?? "no";
  $("note").value = log?.note ?? "";
  renderTodayScore();
}

function renderTodayScore(){
  const log = getLog(todayStr());
  const box = $("todayScore");
  if(!log){
    box.className = "score-box";
    box.innerHTML = "今天还没有打卡。建议先记录体重、步数、饮食和睡眠。";
    return;
  }
  const {score, notes} = scoreLog(log);
  let cls = "score-good";
  if(score < 70) cls = "score-warn";
  if(score < 50) cls = "score-bad";
  box.className = `score-box ${cls}`;
  const tips = notes.length ? `<ul>${notes.map(n=>`<li>${n}</li>`).join("")}</ul>` : "今天执行很好，继续保持。";
  const alcoholTip = Number(log.alcohol) > 0 ? `<p><b>酒局提醒：</b>酒后第二天不要断食惩罚，正常高蛋白、少油少盐、补水、快走 40 分钟。</p>` : "";
  box.innerHTML = `<b>今日执行分：${score}/100</b>${alcoholTip}${tips}`;
}

function getRecentLogs(days=7){
  const now = new Date(todayStr());
  const start = new Date(now);
  start.setDate(now.getDate() - days + 1);
  return state.logs.filter(log => {
    const d = new Date(log.date);
    return d >= start && d <= now;
  }).sort((a,b)=>a.date.localeCompare(b.date));
}

function avg(arr){
  const vals = arr.map(Number).filter(n => !Number.isNaN(n) && n > 0);
  if(!vals.length) return null;
  return vals.reduce((a,b)=>a+b,0)/vals.length;
}

function calcStreak(){
  let count = 0;
  let d = new Date(todayStr());
  const dates = new Set(state.logs.map(x => x.date));
  while(dates.has(d.toISOString().slice(0,10))){
    count++;
    d.setDate(d.getDate()-1);
  }
  return count;
}

function renderAdvice(){
  const logs = getRecentLogs(7);
  const box = $("coachAdvice");
  const now = new Date(todayStr());
  const start = new Date(now);
  start.setDate(now.getDate()-6);
  $("weekRange").textContent = `${start.toISOString().slice(0,10)} 至 ${todayStr()}`;

  const items = [];
  if(logs.length < 4){
    items.push(["warn", "本周记录少于 4 天。先把“每天记录”作为第一目标，减肥最怕靠感觉。"]);
  }else{
    items.push(["good", `本周已记录 ${logs.length} 天，监督习惯正在建立。`]);
  }

  const weights = logs.filter(x=>Number(x.weight)>0);
  if(weights.length >= 2){
    const first = Number(weights[0].weight);
    const last = Number(weights[weights.length-1].weight);
    const change = last - first;
    if(change <= -0.3 && change >= -1.2){
      items.push(["good", `本周体重趋势下降 ${fmt(Math.abs(change),2)} kg，速度比较合理。`]);
    }else if(change < -1.2){
      items.push(["warn", `本周下降 ${fmt(Math.abs(change),2)} kg，速度偏快，注意别过度节食，保证蛋白质和睡眠。`]);
    }else if(change > 0.2){
      items.push(["warn", `本周体重上升 ${fmt(change,2)} kg。先检查酒局、宵夜、主食第二碗、外卖油脂。`]);
    }else{
      items.push(["warn", "本周体重变化不明显。若连续两周不降，可每天少 150-200 kcal 或把步数提高到 9000。"]);
    }
  }else{
    items.push(["warn", "体重记录不足，建议每天早起上厕所后称重，看周平均。"]);
  }

  const avgSteps = avg(logs.map(x=>x.steps));
  if(avgSteps !== null){
    if(avgSteps >= 8000) items.push(["good", `本周平均步数 ${Math.round(avgSteps)}，达到基础减脂要求。`]);
    else items.push(["warn", `本周平均步数 ${Math.round(avgSteps)}，建议提高到 8000；最简单是午饭后和晚饭后各走 15 分钟。`]);
  }

  const alcoholTotal = logs.reduce((s,x)=>s+Number(x.alcohol || 0),0);
  const alcoholDays = logs.filter(x=>Number(x.alcohol || 0)>0).length;
  if(alcoholDays === 0) items.push(["good", "本周没有饮酒，减肚子会更顺利。"]);
  else if(alcoholDays <= 2 && alcoholTotal <= 5) items.push(["warn", `本周饮酒 ${alcoholDays} 天，共约 ${fmt(alcoholTotal,1)} 标准杯。下酒菜优先鱼虾肉蛋和青菜，少花生、炸物、夜宵。`]);
  else items.push(["warn", `本周饮酒偏多：${alcoholDays} 天，共约 ${fmt(alcoholTotal,1)} 标准杯。建议下周最多 1-2 次，每次 2 杯左右。`]);

  const avgSleep = avg(logs.map(x=>x.sleepHours));
  if(avgSleep !== null){
    if(avgSleep >= 7) items.push(["good", `本周平均睡眠 ${fmt(avgSleep,1)} 小时，继续保持。`]);
    else items.push(["warn", `本周平均睡眠 ${fmt(avgSleep,1)} 小时。律师工作忙也尽量固定入睡时间，睡少会增加食欲。`]);
  }

  box.innerHTML = items.map(([type,text])=>`<div class="advice-item ${type}">${text}</div>`).join("");
}

function renderHistory(){
  const body = $("historyBody");
  const rows = [...state.logs].sort((a,b)=>b.date.localeCompare(a.date)).map(log => {
    const s = scoreLog(log).score;
    return `<tr>
      <td>${log.date}</td>
      <td>${log.weight || "--"}</td>
      <td>${log.waist || "--"}</td>
      <td>${log.steps || "--"}</td>
      <td>${log.calories || "--"}</td>
      <td>${log.exerciseMin || "--"}</td>
      <td>${log.sleepHours || "--"}</td>
      <td>${log.alcohol || 0}</td>
      <td>${s}</td>
    </tr>`;
  });
  body.innerHTML = rows.join("") || `<tr><td colspan="9">暂无记录</td></tr>`;
}

function renderChart(){
  const canvas = $("weightChart");
  const ctx = canvas.getContext("2d");
  const cssWidth = canvas.clientWidth;
  const cssHeight = canvas.height;
  const scale = window.devicePixelRatio || 1;
  canvas.width = cssWidth * scale;
  canvas.height = cssHeight * scale;
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,cssWidth,cssHeight);

  const logs = state.logs.filter(x=>Number(x.weight)>0).slice(-30);
  ctx.font = "13px sans-serif";
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--muted");
  if(logs.length < 2){
    ctx.fillText("至少记录 2 次体重后显示趋势图。", 16, 35);
    return;
  }

  const weights = logs.map(x=>Number(x.weight));
  const min = Math.min(...weights, Number(state.profile.targetWeight)) - 0.8;
  const max = Math.max(...weights, Number(state.profile.startWeight)) + 0.8;
  const pad = 36;
  const w = cssWidth - pad*2;
  const h = cssHeight - pad*2;

  function x(i){ return pad + (logs.length === 1 ? 0 : i/(logs.length-1))*w; }
  function y(val){ return pad + (max-val)/(max-min)*h; }

  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue("--border");
  ctx.lineWidth = 1;
  for(let i=0;i<4;i++){
    const yy = pad + i*h/3;
    ctx.beginPath(); ctx.moveTo(pad, yy); ctx.lineTo(pad+w, yy); ctx.stroke();
  }

  const targetY = y(Number(state.profile.targetWeight));
  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue("--danger");
  ctx.setLineDash([6,6]);
  ctx.beginPath(); ctx.moveTo(pad, targetY); ctx.lineTo(pad+w, targetY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--danger");
  ctx.fillText(`目标 ${state.profile.targetWeight}kg`, pad+4, targetY-6);

  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue("--primary");
  ctx.lineWidth = 3;
  ctx.beginPath();
  logs.forEach((log,i)=>{
    if(i===0) ctx.moveTo(x(i), y(Number(log.weight)));
    else ctx.lineTo(x(i), y(Number(log.weight)));
  });
  ctx.stroke();

  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--primary");
  logs.forEach((log,i)=>{
    ctx.beginPath();
    ctx.arc(x(i), y(Number(log.weight)), 4, 0, Math.PI*2);
    ctx.fill();
  });

  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--muted");
  ctx.fillText(`${fmt(max,1)}kg`, 4, pad+4);
  ctx.fillText(`${fmt(min,1)}kg`, 4, pad+h);
  ctx.fillText(logs[0].date.slice(5), pad, cssHeight-10);
  ctx.fillText(logs[logs.length-1].date.slice(5), pad+w-42, cssHeight-10);
}

function renderAll(){
  applyTheme();
  renderProfile();
  renderToday();
  renderAdvice();
  renderHistory();
  setTimeout(renderChart, 50);
}

$("saveProfileBtn").addEventListener("click", () => {
  state.profile.height = Number($("height").value) || state.profile.height;
  state.profile.currentWeight = Number($("currentWeight").value) || state.profile.currentWeight;
  state.profile.targetWeight = Number($("targetWeight").value) || state.profile.targetWeight;
  state.profile.calorieTarget = Number($("calorieTarget").value) || state.profile.calorieTarget;
  if(!state.profile.startWeight) state.profile.startWeight = state.profile.currentWeight;
  saveState();
  renderAll();
  alert("目标已保存。");
});

$("resetDemoBtn").addEventListener("click", () => {
  if(!confirm("确认恢复默认目标？历史记录不会删除。")) return;
  state.profile = structuredClone(defaultState.profile);
  saveState();
  renderAll();
});

$("saveLogBtn").addEventListener("click", () => {
  const log = {
    date: todayStr(),
    weight: Number($("logWeight").value) || "",
    waist: Number($("logWaist").value) || "",
    steps: Number($("steps").value) || 0,
    calories: Number($("calories").value) || 0,
    exerciseMin: Number($("exerciseMin").value) || 0,
    sleepHours: Number($("sleepHours").value) || 0,
    alcohol: Number($("alcohol").value) || 0,
    proteinOk: $("proteinOk").value,
    lateSnack: $("lateSnack").value,
    note: $("note").value.trim()
  };
  upsertLog(log);
  if(log.weight) state.profile.currentWeight = log.weight;
  saveState();
  renderAll();
});

$("clearTodayBtn").addEventListener("click", () => {
  if(!confirm("确认删除今天的记录？")) return;
  state.logs = state.logs.filter(x=>x.date !== todayStr());
  saveState();
  renderAll();
});

$("themeBtn").addEventListener("click", () => {
  state.dark = !state.dark;
  saveState();
  renderAll();
});

$("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state,null,2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `减肥监督数据_${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

$("importFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const imported = JSON.parse(reader.result);
      if(!imported.profile || !Array.isArray(imported.logs)) throw new Error("格式错误");
      state = imported;
      saveState();
      renderAll();
      alert("导入成功。");
    }catch(err){
      alert("导入失败：JSON 格式不正确。");
    }
  };
  reader.readAsText(file);
});

$("deleteAllBtn").addEventListener("click", () => {
  if(!confirm("确认删除全部数据？此操作不可恢复。")) return;
  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(defaultState);
  renderAll();
});

window.addEventListener("resize", renderChart);
renderAll();
