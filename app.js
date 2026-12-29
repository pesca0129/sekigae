'use strict';
const {range,shuffle,students,available,solve,valid,rightCol,frontSeats,ruleTargets,migrate,resize}=Seating;
const $=id=>document.getElementById(id);
const STORE='seki-gae-v1';
const fresh=(name='クラス1')=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name,cols:6,rows:6,max:36,missing:[],off:[],rules:{},avoid:true,sound:false,previous:[],history:[],result:null,locked:false});
let db;try{db=JSON.parse(localStorage.getItem(STORE))}catch{};if(!db?.classes?.length){let c=fresh();db={active:c.id,classes:[c]}}
db=migrate(db);
let c,tab='basic',editOff=false,ruleStudent=null,ruleType='front',ruleSeats=[],prevDraft=null,swap=null,viewHistory=null,presenting=false,rolling=false,notice='',bad=false;
const front=()=>frontSeats(c);
const colheads=cols=>range(cols).map(i=>'<span>'+(cols-i)+'列</span>').join('');
function changeLayout(cols,rows){if(cols===c.cols&&rows===c.rows)return;const next=resize(c,cols,rows);if((next.lost||c.result&&!c.locked)&&!confirm(next.lost?'新しい広さに収まらない座席・条件があります。範囲外の位置を除いて変更しますか？履歴は残ります。':'未確定の抽選結果を取り消して教室の広さを変更しますか？')){render();return}Object.assign(c,next.layout);changed();tell(next.lost?'教室の広さを変更しました。座席条件と前回座席を確認してください。':'教室の広さを変更しました。',next.lost)}
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function save(){try{localStorage.setItem(STORE,JSON.stringify(db));return true}catch{notice='端末内への保存に失敗しました。バックアップを保存してください。';bad=true;return false}}
function tell(s='',error=false){notice=s;bad=error;showNotice()}
function showNotice(){$('notice').innerHTML=notice?'<div class="notice '+(bad?'error':'')+'">'+esc(notice)+'</div>':''}
function selectClass(){c=db.classes.find(x=>x.id===db.active)||db.classes[0];db.active=c.id;tab='basic';editOff=false;ruleStudent=null;prevDraft=null;swap=null;viewHistory=null;notice='';bad=false;save();render()}
function resetResult(){if(c.result){c.result=null;c.locked=false}swap=null;viewHistory=null}
function changed(){resetResult();save();render()}
function setTab(t){tab=t;editOff=false;ruleStudent=null;prevDraft=null;swap=null;viewHistory=null;notice='';render()}
function render(){
 $('classes').innerHTML=db.classes.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===c.id?'selected':'')+'>'+esc(x.name)+'</option>').join('');
 $('classTitle').textContent=c.name+' 座席表';$('summary').textContent=students(c).length+'人 ・ '+available(c).length+'席 ・ 横'+c.cols+'列 × 縦'+c.rows+'段';
 document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
 renderPanel();renderBoard();renderControls();showNotice()
}
function renderPanel(){
 let p=$('panel'),ns=students(c);
 if(tab==='basic'){
 p.innerHTML='<label>教室の広さ</label><div class="layout-pickers"><div><label for="cols">横（列数）</label><select id="cols">'+range(8).map(i=>'<option value="'+(i+1)+'">'+(i+1)+'列</option>').join('')+'</select></div><span>×</span><div><label for="rows">縦（段数）</label><select id="rows">'+range(10).map(i=>'<option value="'+(i+1)+'">'+(i+1)+'段</option>').join('')+'</select></div></div><label for="max">出席番号の最大値</label><input type="number" id="max" min="1" max="999" value="'+c.max+'"><label for="missing">欠番</label><input id="missing" inputmode="text" placeholder="例：4, 15, 23" value="'+c.missing.join(', ')+'"><p class="help">カンマ・読点・空白区切りで入力できます。</p><button class="full" id="applyRoster">人数・欠番を反映</button><hr><h3>空席設定</h3><p class="help">使わない座席を座席表から選択します。</p><button class="full '+(editOff?'primary':'')+'" id="editOff">'+(editOff?'空席設定を完了':'空席を選ぶ')+'</button><hr><label class="check"><input type="checkbox" id="avoid" '+(c.avoid?'checked':'')+'>前回と同じ席を禁止</label><label class="check"><input type="checkbox" id="sound" '+(c.sound?'checked':'')+'>抽選の効果音</label><p class="help">氏名や配慮理由は登録しません。設定・履歴はこのブラウザだけに保存されます。</p>';
 $('cols').value=c.cols;$('rows').value=c.rows;$('cols').onchange=e=>changeLayout(+e.target.value,c.rows);$('rows').onchange=e=>changeLayout(c.cols,+e.target.value);$('applyRoster').onclick=()=>{let max=Number($('max').value),parts=$('missing').value.trim().split(/[,、，\s]+/).filter(Boolean);if(!Number.isInteger(max)||max<1||max>999||parts.some(x=>!/^\d+$/.test(x)||+x<1||+x>max)){tell('最大値と欠番を正しい整数で入力してください。',true);return}c.max=max;c.missing=[...new Set(parts.map(Number))].sort((a,b)=>a-b);for(const n of Object.keys(c.rules))if(!students(c).includes(+n))delete c.rules[n];changed();tell('出席番号を反映しました。')};$('editOff').onclick=()=>{editOff=!editOff;render()};$('avoid').onchange=e=>{c.avoid=e.target.checked;changed()};$('sound').onchange=e=>{c.sound=e.target.checked;save()};
 }else if(tab==='rules'){
 let list=Object.entries(c.rules).filter(([n])=>ns.includes(+n));
 p.innerHTML='<p class="help">対象生徒の抽選範囲を指定します。発表画面には表示されません。</p><label for="ruleStudent">出席番号</label><select id="ruleStudent"><option value="">選択してください</option>'+ns.map(n=>'<option value="'+n+'">'+n+'番'+(c.rules[n]?'（設定済み）':'')+'</option>').join('')+'</select>'+
 (ruleStudent?'<label for="ruleType">指定方法</label><select id="ruleType"><option value="front">教卓前（2×2）</option><option value="columns">列指定（複数可）</option><option value="custom">任意の座席範囲</option><option value="fixed">固定席（1席）</option></select>'+(ruleType==='columns'?'<div class="chips">'+range(c.cols).map(i=>'<button data-col="'+i+'" class="'+(range(c.rows).every(r=>ruleSeats.includes(r*c.cols+i))?'active':'')+'">'+(c.cols-i)+'列</button>').join('')+'</div>':'')+'<p class="help">'+(ruleType==='front'?'中央の最前2段×2列が対象です（教室が狭い場合は存在する席のみ）。':ruleType==='columns'?'黒板に向かって右端が1列目です。列を選択します。':ruleType==='fixed'?'座席表で固定する1席を選択します。':'座席表から抽選対象を複数選択します。')+'</p><p class="help">選択中：'+ruleSeats.filter(i=>i<c.rows*c.cols).length+'席</p><button id="saveRule" class="full primary">条件を保存</button>':'')+
 '<hr><h3>設定済みの条件（'+list.length+'人）</h3>'+(list.length?list.map(([n,r])=>'<div class="rule-line"><div><strong>'+n+'番</strong><div class="help">'+ruleLabel(r)+'</div></div><div><button data-edit="'+n+'">編集</button> <button data-remove="'+n+'">解除</button></div></div>').join(''):'<p class="help">座席条件はまだありません。</p>');
 $('ruleStudent').value=ruleStudent||'';$('ruleStudent').onchange=e=>loadRule(+e.target.value);
 if(ruleStudent){$('ruleType').value=ruleType;$('ruleType').onchange=e=>{ruleType=e.target.value;ruleSeats=ruleType==='front'?front():[];render()};p.querySelectorAll('[data-col]').forEach(b=>b.onclick=()=>{let ids=range(c.rows).map(r=>r*c.cols+ +b.dataset.col);ruleSeats=ids.every(i=>ruleSeats.includes(i))?ruleSeats.filter(i=>!ids.includes(i)):[...new Set([...ruleSeats,...ids])];render()});$('saveRule').onclick=()=>{if(!ruleSeats.length||ruleType==='fixed'&&ruleSeats.length!==1){tell('対象座席を選択してください。',true);return}c.rules[ruleStudent]={type:ruleType,seats:[...ruleSeats]};ruleStudent=null;changed();tell('座席条件を保存しました。')}}
 p.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>loadRule(+b.dataset.edit));p.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{delete c.rules[b.dataset.remove];if(ruleStudent===+b.dataset.remove)ruleStudent=null;changed()});
 }else if(tab==='previous'){
 p.innerHTML='<p class="help">現在の座席表を入力すると、初回から同じ席を避けられます。確定した抽選結果は自動的に前回の席になります。</p><p>'+c.previous.filter(n=>n!=null).length+'人分の前回座席を保存済み</p>'+(prevDraft?'<p class="help">座席に出席番号を入力します。空欄は未登録・空席扱いです。</p><button id="savePrevious" class="full primary">前回の席を保存</button><button id="cancelPrevious" class="full">キャンセル</button>':'<button id="editPrevious" class="full">前回座席を入力・編集</button><button id="clearPrevious" class="full">前回座席を消去</button>');
 if(prevDraft){$('savePrevious').onclick=()=>{let vals=prevDraft.filter(n=>n!=null);if(vals.some(n=>!ns.includes(n))||new Set(vals).size!==vals.length){tell('存在しない出席番号、または重複入力があります。',true);return}c.previous=[...prevDraft];prevDraft=null;changed();tell('前回の座席を保存しました。')};$('cancelPrevious').onclick=()=>{prevDraft=null;render()}}else{$('editPrevious').onclick=()=>{prevDraft=range(c.rows*c.cols).map(i=>c.previous[i]??null);render()};$('clearPrevious').onclick=()=>{if(confirm('前回の座席を消去しますか？')){c.previous=[];changed()}}}
 }else{
 p.innerHTML='<p class="help">結果を確定すると、座席表が履歴に保存されます。</p>'+(c.history.length?c.history.map((h,i)=>'<div class="history-card"><strong>'+esc(new Date(h.date).toLocaleString('ja-JP'))+'</strong><p class="help">'+h.seats.filter(n=>n!=null).length+'人 ・ '+h.cols+'列 × '+h.rows+'段</p><button data-history="'+i+'">座席表を見る</button><button data-print="'+i+'">印刷・PDF</button></div>').join(''):'<p class="help">まだ履歴はありません。</p>');
 p.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{viewHistory=c.history[+b.dataset.history];renderBoard();renderControls()});p.querySelectorAll('[data-print]').forEach(b=>b.onclick=()=>{let h=c.history[+b.dataset.print];print(h.seats,h.rows,h.cols,h.off,h.date)});
 }
}
function ruleLabel(r){if(r.type==='front')return '教卓前 2×2';if(r.type==='columns')return r.seats.length?'右から'+[...new Set(r.seats.map(i=>rightCol(i,c.cols)))].sort((a,b)=>a-b).join('・')+'列目':'範囲外（再設定してください）';if(r.type==='fixed'){let i=r.seats[0];return i==null?'範囲外（再設定してください）':'前から'+(Math.floor(i/c.cols)+1)+'段・右から'+rightCol(i,c.cols)+'列'}return '座席範囲 '+r.seats.length+'席'}
function loadRule(n){ruleStudent=n||null;let r=c.rules[n];ruleType=r?.type||'front';ruleSeats=r?ruleTargets(c,r):front();render()}
function seatMarkup(i,value,off,picked=false,interactive=false,cols=c.cols){let cls='seat'+(off?' off':value==null?' empty':'')+(picked?' pick':'')+(swap===i&&interactive?' sel':'');let content=off?'×':value==null?'–':esc(value);return interactive?'<button class="'+cls+'" data-seat="'+i+'" aria-label="前から'+(Math.floor(i/cols)+1)+'段、右から'+rightCol(i,cols)+'列 '+(off?'使用しない席':value??'空席')+'">'+content+'</button>':'<div class="'+cls+'">'+content+'</div>'}
function renderBoard(){
 let h=viewHistory,rows=h?.rows||c.rows,cols=h?.cols||c.cols,off=h?.off||c.off;let a=h?.seats||(tab==='previous'?c.previous:c.result);
 $('colhead').style.setProperty('--cols',cols);$('seats').style.setProperty('--cols',cols);$('colhead').innerHTML=colheads(cols);
 $('seats').innerHTML=range(rows*cols).map(i=>prevDraft?'<div class="seat '+(c.off.includes(i)?'off':'')+'"><input type="number" min="1" max="'+c.max+'" data-prev="'+i+'" aria-label="前から'+(Math.floor(i/cols)+1)+'段、右から'+rightCol(i,cols)+'列" value="'+(prevDraft[i]??'')+'"></div>':seatMarkup(i,a?.[i]??null,off.includes(i),tab==='rules'&&ruleStudent&&ruleSeats.includes(i),!h,cols)).join('');
 $('seats').querySelectorAll('[data-prev]').forEach(b=>b.oninput=()=>{prevDraft[+b.dataset.prev]=b.value===''?null:Number(b.value)});
 $('seats').querySelectorAll('[data-seat]').forEach(b=>b.onclick=()=>seatClick(+b.dataset.seat));
 $('legend').innerHTML='<span>座席</span><span class="offkey">使用しない席</span>'+(tab==='rules'&&ruleStudent?'<span class="pickkey">抽選対象範囲</span>':'')+(editOff?'<b>座席をタップして切り替え</b>':tab==='previous'?'前回の座席':h?'保存済みの座席表':'生徒から見た向き（右端が1列目）');
}
function seatClick(i){
 if(tab==='basic'&&editOff){c.off=c.off.includes(i)?c.off.filter(x=>x!==i):[...c.off,i];changed();return}
 if(tab==='rules'&&ruleStudent){if(ruleType==='fixed')ruleSeats=[i];else if(ruleType==='custom')ruleSeats=ruleSeats.includes(i)?ruleSeats.filter(x=>x!==i):[...ruleSeats,i];else return;render();return}
 if(c.locked||!c.result||c.off.includes(i)||tab!=='basic')return;
 if(swap===null){swap=i;renderBoard();tell('移動先の座席を選択してください。');return}
 let a=[...c.result];[a[i],a[swap]]=[a[swap],a[i]];swap=null;
 if(!valid(c,a)){renderBoard();tell('その入れ替えは座席条件または前回座席の禁止に反します。',true);return}
 c.result=a;save();render();tell('座席を入れ替えました。')
}
function renderControls(){
 let el=$('resultControls');
 if(viewHistory){el.innerHTML='<button id="backHistory">現在の座席表に戻る</button><button id="printHistory">印刷・PDF</button>';$('backHistory').onclick=()=>{viewHistory=null;render()};$('printHistory').onclick=()=>print(viewHistory.seats,viewHistory.rows,viewHistory.cols,viewHistory.off,viewHistory.date);return}
 if(tab!=='basic'){el.innerHTML='<span class="help">基本設定に戻ると抽選・結果確認ができます。</span>';return}
 if(c.locked&&c.result){el.innerHTML='<button id="nextDraw" class="primary">次の席替えを準備</button><button id="printResult">印刷・PDF</button><span class="help">🔒 結果確定済み</span>';$('nextDraw').onclick=()=>{resetResult();save();render();tell('前回の結果を引き継ぎました。')}}
 else if(c.result){el.innerHTML='<button id="confirmResult" class="primary">結果を確定・ロック</button><button id="redraw">再抽選</button><button id="printResult">印刷・PDF</button><span class="help">2席を順番にタップして手動入れ替えできます。</span>';$('confirmResult').onclick=commit;$('redraw').onclick=teacherDraw}
 else{el.innerHTML='<button id="draw" class="primary">抽選する（先生用）</button><button id="check">条件を確認</button>';$('draw').onclick=teacherDraw;$('check').onclick=()=>{let r=solve(c);tell(r.error||'すべての条件を満たす座席配置が可能です。',!!r.error)}}
 if($('printResult'))$('printResult').onclick=()=>print(c.result,c.rows,c.cols,c.off)
}
function teacherDraw(){let r=solve(c);if(r.error){tell(r.error,true);return}c.result=r.seats;c.locked=false;swap=null;save();render();tell('抽選が完了しました。確定前に手動調整できます。')}
function commit(){if(c.locked||!valid(c,c.result)){tell('条件を満たす抽選結果がありません。',true);return}c.history.unshift({date:new Date().toISOString(),seats:[...c.result],rows:c.rows,cols:c.cols,off:[...c.off]});c.previous=[...c.result];c.locked=true;save();render();tell('結果を確定しました。次回の席替えに引き継ぎます。');if(presenting){$('presentMessage').textContent='席替え完了！';$('showConfirm').hidden=true;$('showDraw').hidden=true}}
function print(a,rows,cols,off,date){$('printPage').innerHTML='<h1>'+esc(c.name)+'　座席表</h1><p>'+esc(new Date(date||Date.now()).toLocaleDateString('ja-JP'))+'</p><div class="blackboard">黒 板</div><div class="teacher">教卓</div><div class="colhead" style="--cols:'+cols+'">'+colheads(cols)+'</div><div class="seats" style="--cols:'+cols+';--rows:'+rows+'">'+range(rows*cols).map(i=>seatMarkup(i,a[i],off.includes(i),false,false,cols)).join('')+'</div>';window.print()}
function renderShow(a){$('showSeats').style.setProperty('--cols',c.cols);$('showSeats').style.setProperty('--rows',c.rows);$('showColhead').style.setProperty('--cols',c.cols);$('showColhead').innerHTML=colheads(c.cols);$('showSeats').innerHTML=range(c.rows*c.cols).map(i=>seatMarkup(i,a?.[i]??null,c.off.includes(i))).join('')}
function toggleShow(){
 if(rolling)return;
 if(!c.locked&&!c.result){let r=solve(c);if(r.error){tell(r.error,true);return}}
 presenting=true;$('presentation').hidden=false;$('presentation').scrollTop=0;$('showClass').textContent=c.name;$('presentMessage').textContent=c.locked?'席替え完了！':c.result?'抽選結果':'準備完了！';$('showDraw').hidden=!!c.result;$('showConfirm').hidden=!c.result||c.locked;renderShow(c.result);document.body.style.overflow='hidden';requestFull()
}
function requestFull(){let el=$('presentation');if(!document.fullscreenElement&&el.requestFullscreen)el.requestFullscreen().catch(()=>{});}
function closeShow(){if(rolling)return;presenting=false;$('presentation').hidden=true;document.body.style.overflow='';if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});render()}
let audio=null;
function tone(hz=450,len=.08){if(!c.sound)return;try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume();let o=audio.createOscillator(),g=audio.createGain();o.frequency.value=hz;g.gain.setValueAtTime(.07,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+len);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+len)}catch{}}
function showDraw(){
 if(rolling)return;let r=solve(c);if(r.error){closeShow();tell(r.error,true);return}
 rolling=true;$('showDraw').disabled=true;$('endShow').disabled=true;$('presentMessage').textContent='抽選中…';$('showSeats').classList.add('rolling');let start=performance.now();tone(330);
 let interval=setInterval(()=>{let nums=shuffle(students(c)),k=0;renderShow(range(c.rows*c.cols).map(i=>c.off.includes(i)?null:nums[k++]??null));let left=Math.max(1,Math.ceil((3000-(performance.now()-start))/1000));$('presentMessage').textContent='抽選中… '+left;tone(270+left*80,.04)},120);
 setTimeout(()=>{clearInterval(interval);rolling=false;c.result=r.seats;c.locked=false;save();renderShow(c.result);$('showSeats').classList.remove('rolling');$('presentMessage').textContent='抽選結果！';$('showDraw').disabled=false;$('showDraw').hidden=true;$('showConfirm').hidden=false;$('endShow').disabled=false;tone(740,.3);render()},3000)
}
$('classes').onchange=e=>{db.active=e.target.value;selectClass()};$('addClass').onclick=()=>{let n=prompt('クラス名を入力', '');if(!n?.trim())return;let v=fresh(n.trim());db.classes.push(v);db.active=v.id;selectClass()};$('rename').onclick=()=>{let n=prompt('クラス名',c.name);if(n?.trim()){c.name=n.trim();save();render()}};$('deleteClass').onclick=()=>{if(db.classes.length<2){tell('最後のクラスは削除できません。',true);return}if(confirm(c.name+'の設定と履歴を削除しますか？')){db.classes=db.classes.filter(x=>x!==c);db.active=db.classes[0].id;selectClass()}};
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));$('present').onclick=toggleShow;$('endShow').onclick=closeShow;$('fullscreen').onclick=requestFull;$('showDraw').onclick=showDraw;$('showConfirm').onclick=commit;
$('backup').onclick=()=>{if(confirm('設定と履歴をファイルに書き出しますか？\nキャンセルを選ぶと、バックアップの読み込みを選べます。')){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));a.download='席替え-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}else if(confirm('バックアップを読み込み、現在のデータを置き換えますか？'))$('importFile').click()};
$('importFile').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let v=JSON.parse(await f.text());if(!Array.isArray(v.classes)||!v.classes.length||!v.classes.every(x=>typeof x.id==='string'&&typeof x.name==='string'&&Number.isInteger(x.rows)&&x.rows>=1&&x.rows<=10&&(x.cols==null||Number.isInteger(x.cols)&&x.cols>=1&&x.cols<=8)&&Number.isInteger(x.max)&&x.max>=1&&x.max<=999&&Array.isArray(x.missing)&&Array.isArray(x.off)&&x.rules&&typeof x.rules==='object'&&Object.values(x.rules).every(r=>Array.isArray(r.seats))&&Array.isArray(x.previous)&&Array.isArray(x.history)))throw Error();db=migrate(v);selectClass();tell('バックアップを読み込みました。')}catch{tell('バックアップ形式が正しくありません。',true)}e.target.value=''};
selectClass();
