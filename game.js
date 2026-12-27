import {randomInt, randomUUID} from 'node:crypto';

const deck = `Acorn Anchor Angel Apple Arrow Atlas Bacon Badge Bagel Balloon Bamboo Band
Bank Barn Barrel Bat Beach Bear Bell Belt Bike Bird Boat Bolt Book Boot
Bottle Bow Box Bread Brick Bridge Brush Bubble Bucket Bug Button Cake Camera
Candle Candy Cape Car Castle Cat Cave Chain Chair Chalk Cheese Cherry Chess
Clock Cloud Coat Coin Comet Coral Crown Cup Dance Desert Diamond Dog Door
Drum Duck Eagle Earth Egg Engine Eye Fan Farm Feather Fence Field Fire Fish
Flag Flower Fly Forest Fork Fox Frog Ghost Glass Glove Goat Gold Grape Grass
Guitar Hammer Hat Heart Honey Horse Hotel Ice Island Jam Jet Key Kite Kiwi
Lake Lamp Lemon Light Lion Lock Magic Mango Map Mask Match Mirror Moon Mouse
Nail Nest Night Ocean Olive Orange Owl Paint Palm Panda Paper Park Pearl Pen
Piano Pie Pilot Pine Pipe Pizza Plane Planet Plate Pool Queen Rabbit Rain
Ring River Robot Rock Roof Rope Rose Sail Salt Sand School Seal Seed Shark
Shell Ship Shoe Shop Skate Sky Snake Snow Soap Sock Space Spoon Spring Star
Stone Storm Sun Sword Table Tent Tiger Toast Torch Train Tree Truck Watch
Wave Wheel Whale Wind Wing Wolf Wood Yarn Zebra`.split(/\s+/);
const lessons=[
 ['Orbit','Moon','Planet'],['Picnic','Basket','Blanket'],['Pirate','Ship','Treasure'],
 ['Concert','Guitar','Stage'],['Winter','Snow','Scarf'],['Post','Stamp','Letter'],
 ['Birthday','Cake','Candle'],['Circus','Clown','Tent'],['Royal','Crown','Queen'],['Baking','Oven','Flour']
];
export const rounds=5;
function shuffle(items){
 const out=[...items];
 for(let i=out.length-1;i>0;i--){
 const j=randomInt(i+1);
 [out[i],out[j]]=[out[j],out[i]];
 }
 return out;
}
function requireThat(ok,message){if(!ok) throw new Error(message)}
function clean(value,max){
 requireThat(typeof value==='string' && value.trim() && value.trim().length<=max && !/[\p{Cc}\p{Cf}]/u.test(value),'Enter 1–'+max+' characters.');
 return value.trim();
}
export function room(code,solo=false){
 return {code,solo,phase:'lobby',version:0,members:[],scores:[0,0],round:0};
}
export function join(r,name){
 requireThat(r.phase==='lobby' && (!r.solo||!r.members.length),'This game has started. Join in the next lobby.');
 const label=clean(name,16);
 requireThat(r.members.length<16,'The room is full.');
 requireThat(!r.members.some(m=>m.name.toLowerCase()===label.toLowerCase()),'That name is taken.');
 const member={id:randomUUID(),token:randomUUID(),name:label,team:0,operator:!r.members.length&&!r.solo};
 r.members.push(member);
 r.version++;
 if(r.solo) start(r);
 return member;
}
export function waiting(r){
 for(const t of [0,1]){
 const members=r.members.filter(m=>m.team===t);
 if(!members.length && t===1)continue;
 const team=t?'Coral':'Blue';
 if(!members.some(m=>m.operator))return team+' needs an operator.';
 if(!members.some(m=>!m.operator))return team+' needs a player.';
 }
 return '';
}
function start(r){
 r.scores=[0,0];r.round=0;
 r.lessons=shuffle(lessons).slice(0,rounds);
 r.deck=shuffle(deck.filter(w=>!r.solo||!r.lessons.flat().includes(w)));
 deal(r);
}
function deal(r){
 r.round++;
 r.phase='play';
 const [hint,...pair]=r.lessons[r.round-1];
 r.board=r.solo?shuffle([...pair,...r.deck.splice(0,10)]):r.deck.splice(0,12);
 const draw=shuffle(r.board);
 r.channels=Array.from({length:r.members.some(m=>m.team===1)?2:1},()=>({
 target:r.solo?pair:draw.splice(0,2), clue:r.solo?hint:'',picks:[],locked:false
 }));
}
function reveal(r){
 for(const [i,c] of r.channels.entries()){
 const hits=c.picks.filter(w=>c.target.includes(w)).length;
 c.points=hits===2?3:hits;
 r.scores[i]+=c.points;
 }
 r.phase=r.round===rounds?'final':'reveal';
}
export function act(r,m,a){
 const host=m===r.members[0];
 if(a.type==='seat'){
 requireThat(r.phase==='lobby' && [0,1].includes(a.team) && typeof a.operator==='boolean','Seats are locked during play.');
 requireThat(!a.operator||!r.members.some(p=>p!==m && p.team===a.team && p.operator),'That seat is taken.');
 m.team=a.team;m.operator=a.operator;
 }else if(a.type==='leave'||a.type==='remove'){
 requireThat(r.phase==='lobby' && (a.type==='leave'||host),'Only the host can manage the lobby.');
 const id=a.type==='leave'?m.id:a.id;
 requireThat(a.type==='leave'||id!==m.id,'Use Leave to exit.');
 r.members=r.members.filter(p=>p.id!==id);
 }else if(a.type==='start'){
 requireThat(host && r.phase==='lobby','Only the host can start.');
 requireThat(!waiting(r),waiting(r));
 start(r);
 }else if(a.type==='lobby'){
 requireThat(host && !r.solo,'Only the host can reopen the lobby.');
 Object.assign(r,{phase:'lobby',round:0,scores:[0,0],board:[],channels:[]});
 }else if(a.type==='next'){
 requireThat(host && ['reveal','final'].includes(r.phase),'Wait for the host.');
 if(r.phase==='final')start(r);else deal(r);
 }else{
 requireThat(r.phase==='play','This round is closed.');
 const c=r.channels[m.team];
 if(a.type==='clue'){
 requireThat(m.operator && !c.clue,'Only the operator can send one clue.');
 const clue=clean(a.clue,32);
 requireThat(!r.board.some(w=>clue.toLowerCase().split(/[^a-z]+/).includes(w.toLowerCase())),'Leave board words out of your clue.');
 c.clue=clue;
 }else{
 requireThat(!m.operator && c.clue && !c.locked,'Wait for your clue or the next round.');
 if(a.type==='pick'){
 requireThat(r.board.includes(a.word),'Choose a word on the board.');
 if(c.picks.includes(a.word))c.picks=c.picks.filter(w=>w!==a.word);
 else{
 requireThat(c.picks.length<2,'Deselect a word first.');
 c.picks.push(a.word);
 }
 }else{
 requireThat(a.type==='lock' && c.picks.length===2,'Select two words.');
 c.locked=true;
 if(r.channels.every(ch=>ch.locked))reveal(r);
 }
 }
 }
 r.version++;
}
export function view(r,m){
 const {code,solo,version,round,scores,phase}=r;
 const state={code,solo,version,round,rounds,scores,phase,me:m.id,
 members:r.members.map(({name,id,team,operator})=>({name,id,team,operator}))};
 if(phase==='lobby')return {...state,waiting:waiting(r)};
 const mine=r.channels[m.team];
 const show=phase!=='play';
 return {...state,board:r.board,clue:mine.clue,picks:mine.picks,locked:mine.locked,
 target:show||m.operator?mine.target:undefined,
 results:show?r.channels:undefined,
 ready:r.channels.map(c=>c.locked)};
}
