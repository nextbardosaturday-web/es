export const shapePhases={attack:'保持中',defend:'守備中',regain:'奪取直後',loss:'ロスト直後'};
export const shapeMeasures=[
  {key:'widthRatio',title:'横幅',description:'GKを除いた、最も左と右の選手の距離。フィールドの横幅に対する割合で比較します。',bins:[
    {label:'35%未満',min:0,max:.35},{label:'35〜60%未満',min:.35,max:.6},{label:'60%以上',min:.6,max:Infinity}]},
  {key:'gapRatio',title:'最大の前後間隔',description:'GKを除いて選手を前後順に並べたときの最大の空き。フィールドの縦の長さに対する割合で比較します。',bins:[
    {label:'10%未満',min:0,max:.1},{label:'10〜20%未満',min:.1,max:.2},{label:'20%以上',min:.2,max:Infinity}]},
  {key:'behind',title:'ボール後方の人数',description:'GKと保持者を除き、ボールより自陣側にいる選手の数。同じ前後位置の選手は含みません。'}
];

export function filterShape(rows,{size='7v7',phase='attack',state='level',category='official',from='',to='',field='',zone='all'}={}){
  return rows.filter(r=>r.size===size&&r.phase===phase&&(state==='all'||r.state===state)&&(category==='all'||r.category===category)
    &&(!from||r.date>=from)&&(!to||r.date<=to)&&(!field||r.fieldKey===field)&&(zone==='all'||r.ballZone===zone)
    &&Number.isFinite(r.seconds)&&r.seconds>0&&Number.isFinite(r.goals)&&Number.isFinite(r.against));
}

// Resample whole matches, keeping both teams and all their segments together.
// A zero-event group has no informative bootstrap interval: show no interval.
function matchInterval(rows){
  const grouped=new Map();
  for(const r of rows){const g=grouped.get(r.gameId)||{seconds:0,net:0,events:0};g.seconds+=r.seconds;g.net+=r.goals-r.against;g.events+=r.goals+r.against;grouped.set(r.gameId,g);}
  const matches=[...grouped.values()];
  if(matches.length<5||!matches.some(r=>r.events))return null;
  let seed=48271;const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const values=[];
  for(let b=0;b<500;b++){let seconds=0,net=0;for(let i=0;i<matches.length;i++){const r=matches[Math.floor(random()*matches.length)];seconds+=r.seconds;net+=r.net;}values.push(net/seconds*600);}
  values.sort((a,b)=>a-b);
  return [values[Math.floor(values.length*.025)],values[Math.ceil(values.length*.975)-1]];
}

export function summarizeShape(rows){
  const seconds=rows.reduce((n,r)=>n+r.seconds,0),goals=rows.reduce((n,r)=>n+r.goals,0),against=rows.reduce((n,r)=>n+r.against,0);
  const games=new Set(rows.map(r=>r.gameId)).size;
  return {games,segments:rows.length,seconds,goals,against,forRate:seconds?goals/seconds*600:null,againstRate:seconds?against/seconds*600:null,
    netRate:seconds?(goals-against)/seconds*600:null,interval:matchInterval(rows),limited:games<5||goals+against<5,
    examples:[...rows].sort((a,b)=>(b.goals+b.against)-(a.goals+a.against)||String(a.gameId).localeCompare(String(b.gameId))||a.time-b.time).slice(0,2)};
}

export function compareShapes(rows){
  // Different pitch geometries or player-count perspectives must never be pooled.
  if(new Set(rows.map(r=>r.fieldKey)).size>1||new Set(rows.map(r=>r.size)).size>1||new Set(rows.map(r=>r.phase)).size>1)throw new Error('Select one field, player count and phase');
  return shapeMeasures.map(measure=>{
    const bins=measure.bins||Array.from({length:Math.max(0,...rows.map(r=>r.ownCount-1))+1},(_,n)=>({label:`${n}人`,min:n,max:n+1}));
    return {...measure,groups:bins.map(bin=>({...bin,...summarizeShape(rows.filter(r=>Number.isFinite(r[measure.key])&&r[measure.key]>=bin.min&&r[measure.key]<bin.max))}))};
  });
}
