const app=document.querySelector('#app');
const dialog=document.querySelector('dialog');
const sheet=document.querySelector('#sheet');
const notice=document.querySelector('#notice');
const names=['Blue','Coral'];
let state,token,loading=false,offline=false,timeout;
const icons={
 plus:'M12 5v14M5 12h14',
 join:'M3 12h12m-5-5 5 5-5 5m6-14h5v18h-5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3Q12 12 12 14m0 3h.01',
 solo:'M10 15l4-6m-8 4h.1m12-2h.1M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2',
 close:'M6 6l12 12M6 18 18 6',
 send:'M3 10 21 3l-7 18-3-8-8-3zm8 3L21 3',
 check:'M4 12l5 5L20 6',
 copy:'M9 9h12v12H9zM15 6V3H3v12h3',
 radio:'M12 12h.01M8 8a6 6 0 0 0 0 8m8 0a6 6 0 0 0 0-8M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
const escapeHtml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function storage(key,value){
 try{if(value===undefined)return localStorage.getItem(key);localStorage.setItem(key,value)}
 catch{if(value)notify('Storage unavailable. Keep this tab open.')}
}
function notify(message){
 clearTimeout(timeout);notice.textContent=message;
 timeout=setTimeout(()=>notice.textContent='',3800);
}
function modal(title,body){
 sheet.innerHTML='<div class="row"><h2 id="title">'+title+'</h2><button class="plain" data-do="close" aria-label="Close">'+icon('close')+'</button></div>'+body+'<p role="alert" id="error"></p>';
 dialog.showModal();
}
const button=(action,label,cls='primary',extra='')=>`<button class="${cls}" data-do="${action}" ${extra}>${label}</button>`;
function home(){
 state=null;token=null;
 app.innerHTML=`<section class="home">
 <img src="/radios.svg" alt="" width="420" height="236">
 <h1>Paircast</h1>
 <p>One clue. Two words. Think in sync.</p>
 <div class="actions">
 ${button('create',icon('plus')+'Create room')}
 ${button('join',icon('join')+'Join room','secondary')}
 </div>
 <div class="links">${button('help',icon('help')+'How to play','plain')}${button('practice',icon('solo')+'Solo practice','plain')}</div>
 </section>`;
}
function entry(join,code=''){
 modal(join?'Join room':'Create room',`<form id="${join?'join':'create'}">
 ${join?`<label>Room code<input name="code" required maxlength="5" minlength="5" autocomplete="off" autocapitalize="characters" value="${escapeHtml(code)}" placeholder="ABCDE"></label>`:''}
 <label>Your name<input name="name" maxlength="16" required autocomplete="nickname" placeholder="Nickname" value="${escapeHtml(storage('name')||'')}"></label>
 <button class="primary">${join?'Join room':'Create room'}</button></form>`);
 sheet.querySelector(code?'input[name=name]':'input').focus();
}
function help(){
 modal('How to play',`<div class="guide"><h3>Get on the same channel</h3>
 <p>Open the room link on each phone. Play together on Blue with 2 or more people. With 4 or more, add Coral to compete. Each team needs one operator and at least one player.</p>
 <h3>Connect two words</h3><p>Only the operator sees the secret pair. Send one short clue that links them. For <b>Wave</b> and <b>Shell</b>, try “Seaside”. Don’t use words on the board.</p>
 <h3>Pick together</h3><p>Players tap two words. Everyone on the team shares the picks. Tap again to undo. Any player can lock them in. Both teams play at once.</p>
 <h3>Score the pair</h3><p>Earn 1 point for one match or 3 for both. After five rounds, the higher score wins. Playing together? Aim for 15.</p></div>
 ${button('close','Got it')}`);
}
const me=()=>state.members.find(m=>m.id===state.me);
const host=()=>state.members[0].id===state.me;
function lobby(){
 const link=location.origin+'/?room='+state.code;
 const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 let invite;
 if(local)invite='<p class="hint">For other phones, start a room at the Wi-Fi address printed by the server.</p>';
 else{
 const qr=qrcode(0,'M');qr.addData(link);qr.make();
 invite=`<div class="qr">${qr.createSvgTag({cellSize:4,margin:10,scalable:true})}</div>`;
 }
 return `<h2>Room lobby</h2>
 <section class="ticket">${local?'':invite}<div><small>Room code</small><strong>${state.code}</strong>
 ${local?'':button('copy',icon('copy')+'Copy invite','plain')}</div>${local?invite:''}</section>
 <p class="hint">Play together on Blue or split into two teams.</p>
 <div class="teams">${names.map((name,t)=>{
 const team=state.members.filter(m=>m.team===t);
 return `<section class="team t${t}"><h3>${name}</h3>
 ${[true,false].map(op=>{
 const members=team.filter(m=>m.operator===op);
 const seated=members.some(m=>m.id===state.me);
 return `<div class="seat"><b>${op?'Operator':'Players'}</b>
 ${members.map(m=>`<div class="person">${escapeHtml(m.name)}${m.id===state.me?' (you)':''}${m.id===state.members[0].id?' ★':''} ${host()&&m.id!==state.me?button('remove','×','plain',`data-id="${m.id}" aria-label="Remove ${escapeHtml(m.name)}"`):''}</div>`).join('')}
 ${seated||op&&members.length?'':button('seat',op?'Be operator':'Join as player','tiny',`data-team="${t}" data-role="${op}"`)}</div>`;
 }).join('')}</section>`;
 }).join('')}</div>
 <p class="hint">${state.waiting||(host()?'Everyone’s ready!':'Waiting for the host to start.')}</p>
 ${host()?button('start','Start game','primary',state.waiting?'disabled':''):''}
 ${button('leave','Leave room','plain bottom')}`;
}
function play(){
 const s=state;
 const {team,operator}=me();
 const final=s.phase==='final';
 const show=!!s.results;
 const canPick=!show&&!operator&&s.clue&&!s.locked;
 const duel=s.ready.length>1;
 let title=s.locked?'Waiting for '+names[1-team]:s.clue?'“'+escapeHtml(s.clue)+'”':operator?'Link the two stars':'Waiting for a clue…';
 if(show)title=final?(duel?(s.scores[0]===s.scores[1]?'It’s a tie!':names[Number(s.scores[1]>s.scores[0])]+' wins!'):s.scores[0]+' out of 15!'):['No matches','One match!',null,'Perfect pair!'][s.results[team].points];
 return `<div class="score"><span>Round ${s.round} / ${s.rounds}</span>
 ${s.ready.map((_,i)=>`<b class="t${i}">${names[i]} · ${s.scores[i]}</b>`).join('')}</div>
 <div class="brief t${team}"><small>${s.solo?'Solo practice':names[team]+' · '+(operator?'Operator':'Player')}</small><h2>${title}</h2>
 ${show?'':`<p>${s.locked?'Your pair is locked in.':operator?(s.clue?'Watch your team choose.':'Keep your screen private.'):canPick?'Choose two words together.':'Look over the words while you wait.'}</p>`}</div>
 <div class="board t${team}">${s.board.map(w=>{
 const chosen=s.picks.includes(w),target=s.target?.includes(w);
 return button('pick',`${target?'<span aria-label="target">★</span>':''}${w}${chosen?icon('check'):''}`,'tile'+(chosen?' selected':'')+(target?' target':''),`data-word="${w}" aria-pressed="${chosen}" ${canPick?'':'disabled'}`);
 }).join('')}</div>
 ${show?s.results.map((c,i)=>`<section class="result t${i}"><b>${names[i]} · “${escapeHtml(c.clue)}” (+${c.points})</b>
 <div>★ ${c.target.join(' + ')}</div><div>Picks · ${c.picks.join(' + ')}</div></section>`).join('')+
 (host()?button('next',final?'Play again':'Next round'):'<p>Waiting for the host…</p>'):''}
 ${!show&&operator&&!s.clue?`<form id="clue"><input required aria-label="Clue" placeholder="Type a clue" maxlength="32" name="clue" autocomplete="off"><button class="primary">${icon('send')} Send</button></form>`:''}
 ${canPick?button('lock',s.picks.length===2?'Lock in pair':s.picks.length+' of 2 selected','primary',s.picks.length===2?'':'disabled'):''}
 ${s.solo?button('exit','End practice','plain bottom'):host()?button('reset','Back to lobby','plain bottom'):''}`;
}
function render(){
 const draft=app.querySelector('[name=clue]');
 const typed=draft?.value;
 const focused=draft===document.activeElement;
 const active=document.activeElement?.dataset.word;
 app.innerHTML=`<section class="game">
 <header class="row"><b>${icon('radio')}Paircast</b><span>${state.solo?'':state.code}</span>
 ${button('help',icon('help'),'plain','aria-label="How to play"')}</header>
 ${state.phase==='lobby'?lobby():play()}</section>`;
 const input=app.querySelector('[name=clue]');
 if(input && typed && state.phase==='play'){input.value=typed}
 if(input && focused)input.focus();
 if(active)app.querySelector('[data-word="'+active+'"]')?.focus({preventScroll:true});
}
function exit(){
 history.replaceState(null,'','/');
 home();
}
async function send(type,data={}){
 if(loading&&type!=='sync')return;
 const polling=type==='sync';
 if(!polling)loading=true;
 const initial=state;
 const key=data.code||state?.code;
 const session=token;
 try{
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({type,token,code:key,version:state?.version,...data}),signal:AbortSignal.timeout(7000)});
 const result=await res.json();
 if(polling && (session!==token||initial!==state||loading))return;
 if(offline){notice.textContent='';offline=false}
 if(result.left||result.gone){
 if(key)storage(key,'');
 if(state||polling)exit();
 }
 if(result.state){
 state=result.state;
 if(result.token){
 token=result.token;
 storage(state.code,token);
 if(data.name)storage('name',data.name.trim());
 history.replaceState(null,'','/?room='+state.code);
 }
 if(!polling)dialog.close();
 render();
 }
 if(result.error){
 if(dialog.open)sheet.querySelector('#error').textContent=result.error;else notify(result.error);
 }
 }catch(err){
 console.error(err);
 if(dialog.open&&!polling)sheet.querySelector('#error').textContent='Could not connect. Try again.';
 else if(state){offline=true;notice.textContent='Connection lost. Reconnecting…'}
 else notify('Could not connect. Try again.');
 }finally{if(!polling)loading=false}
}
document.addEventListener('submit',event=>{
 event.preventDefault();
 const fields=Object.fromEntries(new FormData(event.target));
 if(fields.code)fields.code=fields.code.trim().toUpperCase();
 send(event.target.id,fields);
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-do]');
 if(!b||b.disabled)return;
 const {do:action,team,role,id,word}=b.dataset;
 switch(action){
 case 'create':case 'join':return entry(action==='join');
 case 'close':return dialog.close();
 case 'help':return help();
 case 'seat':return send('seat',{team:Number(team),operator:role==='true'});
 case 'remove':return modal('Remove player?',button('confirm','Remove from room','primary','data-id="'+id+'"'));
 case 'confirm':return send('remove',{id});
 case 'reset':return modal('Return to lobby?','<p>Everyone will return to team selection. The current scores will reset.</p>'+button('lobby','Return to lobby'));
 case 'exit':return exit();
 case 'pick':return send('pick',{word});
 case 'copy':
 try{await navigator.clipboard.writeText(location.href);notify('Invite copied.')}
 catch{modal('Room invite','<p>Copy this link to invite friends.</p><input aria-label="Invite link" readonly value="'+escapeHtml(location.href)+'">');sheet.querySelector('input').select()}
 return;
 default:return send(action);
 }
});
async function poll(){
 if(state&&!loading&&!document.hidden)await send('sync');
 setTimeout(poll,850);
}
async function init(){
 const code=new URLSearchParams(location.search).get('room')?.toUpperCase();
 home();
 if(/^[A-Z2-9]{5}$/.test(code)){
 token=storage(code);
 if(token)await send('sync',{code});
 if(!state){token=null;entry(true,code)}
 }
 poll();
}
init();
