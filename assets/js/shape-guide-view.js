import {filterShape,compareShapes,summarizeShape,shapePhases} from './shape-guide.mjs?v=20261205shape';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number.isFinite(n)?n.toFixed(2):'—';
const signed=n=>Number.isFinite(n)?(n>0?'+':'')+n.toFixed(2):'—';
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
let source=null,filters={};

function scene(r){
  const label=r.goals?'得点あり':r.against?'失点あり':'得失点なし';
  return `<a href="match.html?id=${encodeURIComponent(r.gameId)}&amp;t=${r.time}&amp;view=replay">${esc(r.gameId)} ${clock(r.time)}〜${clock(r.end)} · ${r.side==='TEAM_WEST'?'西':'東'} · ${label}</a>`;
}

export function shapeCards(rows){
  return compareShapes(rows).map(m=>{
    const max=Math.max(1,...m.groups.flatMap(g=>[g.forRate||0,g.againstRate||0]));
    return `<article class="shape-card"><h3>${m.title}</h3><p class="subtle">${m.description}</p><div class="shape-table-wrap"><table><thead><tr><th scope="col">配置・観測量</th><th scope="col">得点<br><small>／10分</small></th><th scope="col">失点<br><small>／10分</small></th><th scope="col">差<br><small>／10分</small></th></tr></thead><tbody>${m.groups.map(g=>`<tr><th scope="row">${g.label}<small>${g.games}試合 · ${g.segments}区間<br>${(g.seconds/60).toFixed(1)}分</small>${g.segments&&g.limited?'<span class="shape-insufficient">参考・資料不足</span>':''}</th><td>${fmt(g.forRate)}<small>実数 ${g.goals}</small><span class="shape-bar shape-for" style="--bar:${100*(g.forRate||0)/max}%" aria-hidden="true"></span></td><td>${fmt(g.againstRate)}<small>実数 ${g.against}</small><span class="shape-bar shape-against" style="--bar:${100*(g.againstRate||0)/max}%" aria-hidden="true"></span></td><td>${signed(g.netRate)}<small>${g.interval?'参考範囲<br>'+signed(g.interval[0])+'〜'+signed(g.interval[1]):'範囲未推定'}</small></td></tr>`).join('')}</tbody></table></div><details><summary>観測区間をリプレイで確認</summary>${m.groups.filter(g=>g.segments).map(g=>`<p>${g.label}</p><div class="guide-links">${g.examples.map(scene).join('')}</div>`).join('')||'<p>該当する区間はありません。</p>'}</details></article>`;
  }).join('');
}

export function renderShapeGuide(data,commonFilters){
  source=data.shape;filters=commonFilters;
  if(!source){$('guideShapeSummary').textContent='配置分析データが未生成です。解析側で npm run copy を実行してください。';$('guideShapeCards').innerHTML='';return;}
  const phase=$('guideShapePhase').value,zone=$('guideShapeZone').value;
  const base=filterShape(source.observations||[],{...filters,phase,zone});
  const fields=[...new Set(base.map(r=>r.fieldKey))].sort(),select=$('guideShapeField'),previous=select.value;
  select.innerHTML=fields.map(key=>`<option value="${esc(key)}">${esc(key.replace('x',' × '))} ブロック</option>`).join('');
  select.value=fields.includes(previous)?previous:(fields[0]||'');select.disabled=fields.length<=1;
  const rows=filterShape(base,{...filters,phase,zone,field:select.value}),summary=summarizeShape(rows);
  const countLabel=filters.size.replace('v','対').replace('-unequal','（自チーム対相手）');
  $('guideShapeSummary').textContent=rows.length?`${countLabel}・${shapePhases[phase]}：${summary.games}試合、${summary.segments}区間、観測時間 ${(summary.seconds/60).toFixed(1)}分。得点 ${summary.goals}・失点 ${summary.against}。`:'この条件の観測区間はありません。人数・点差・局面などの条件を変更してください。';
  $('guideShapeCards').innerHTML=rows.length?shapeCards(rows):'';
  const coverage=(source.coverage||[]).filter(r=>(filters.category==='all'||r.category===filters.category)&&(!filters.from||r.date>=filters.from)&&(!filters.to||r.date<=filters.to));
  const total=coverage.reduce((n,r)=>n+r.goals,0),linked=coverage.reduce((n,r)=>n+r.linkedGoals,0),failed=coverage.filter(r=>r.reason).length;
  $('guideShapeCoverage').textContent=`生成状況（選択した区分・日付の全人数・全局面）：${linked} / ${total}得点に配置区間を関連付け。${failed?failed+'試合は座標・スコアなどの不足で対象外。':''} 区間に結び付かない得点は、表の実数に含みません。`;
}

for(const id of ['guideShapePhase','guideShapeZone','guideShapeField'])$(id).addEventListener('change',()=>renderShapeGuide({shape:source},filters));
