(function(root){
const range=n=>Array.from({length:n},(_,i)=>i);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const students=c=>range(c.max).map(i=>i+1).filter(n=>!c.missing.includes(n));
const width=c=>c.cols||6;
const rightCol=(i,cols)=>cols-i%cols;
const frontSeats=c=>{const cols=width(c),start=Math.floor((cols-1)/2);return range(Math.min(2,c.rows)).flatMap(r=>range(Math.min(2,cols)).map(x=>r*cols+start+x))};
const ruleTargets=(c,r)=>r.type==='front'?frontSeats(c):r.type==='columns'?range(c.rows*width(c)).filter(i=>r.seats.some(j=>j%width(c)===i%width(c))):r.seats;
function migrate(db){for(const c of db.classes){c.cols=c.cols||6;for(const h of c.history)h.cols=h.cols||6;}return db}
function resize(c,cols,rows){
 const old=width(c), idx=i=>{const r=Math.floor(i/old),right=rightCol(i,old);return r<rows&&right<=cols?r*cols+cols-right:-1};
 const remapList=a=>a.map(idx).filter(i=>i>=0);
 const remapArray=a=>{const b=range(rows*cols).map(()=>null);a.forEach((n,i)=>{const j=idx(i);if(j>=0)b[j]=n});return b};
 const lost=c.off.some(i=>idx(i)<0)||c.previous.some((n,i)=>n!=null&&idx(i)<0)||c.result?.some((n,i)=>n!=null&&idx(i)<0)||Object.values(c.rules).some(r=>r.type!=='front'&&r.seats.some(i=>r.type==='columns'?rightCol(i,old)>cols:idx(i)<0));
 const rules=Object.fromEntries(Object.entries(c.rules).map(([n,r])=>[n,{...r,seats:r.type==='front'?frontSeats({cols,rows}):r.type==='columns'?range(rows*cols).filter(i=>r.seats.some(j=>rightCol(j,old)===rightCol(i,cols))):remapList(r.seats)}]));
 return {lost,layout:{cols,rows,off:remapList(c.off),previous:remapArray(c.previous),rules,result:null,locked:false}};
}
const available=c=>range(c.rows*width(c)).filter(i=>!c.off.includes(i));
const allowed=(c,n,i)=>available(c).includes(i)&&(!c.rules[n]||ruleTargets(c,c.rules[n]).includes(i))&&(!c.avoid||c.previous[i]!==n);
function solve(c){
 const ns=students(c), ss=available(c);
 if(!ns.length)return {error:'生徒が登録されていません。'};
 if(ns.length>ss.length)return {error:'座席が'+(ns.length-ss.length)+'席不足しています。'};
 const opts=new Map(ns.map(n=>[n,shuffle(ss.filter(i=>allowed(c,n,i)))]));
 const none=ns.filter(n=>!opts.get(n).length);
 if(none.length)return {error:none.join('、')+'番の条件を満たす座席がありません。前回の席・指定範囲・空席を確認してください。'};
 const owners=new Map();
 function assign(n,seen){for(const i of opts.get(n)){if(seen.has(i))continue;seen.add(i);if(!owners.has(i)||assign(owners.get(i),seen)){owners.set(i,n);return true}}return false}
 for(const n of shuffle(ns).sort((a,b)=>opts.get(a).length-opts.get(b).length)){if(!assign(n,new Set()))return {error:'すべての条件を同時に満たす配置がありません。指定範囲が重なる場合などは条件を見直してください。'};}
 const seats=range(c.rows*width(c)).map(i=>owners.get(i)||null);
 return {seats};
}
function valid(c,a){if(!a||a.length!==c.rows*width(c))return false;const ns=students(c),seen=a.filter(n=>n!=null);return seen.length===ns.length&&new Set(seen).size===ns.length&&seen.every(n=>ns.includes(n))&&a.every((n,i)=>n==null||allowed(c,n,i))}
root.Seating={range,shuffle,students,available,allowed,solve,valid,width,rightCol,frontSeats,ruleTargets,migrate,resize};
})(typeof module==='object'?module.exports:window);
