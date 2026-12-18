// Guard: the site had no football results at all because it only asked ESPN's
// five named league boards for their current matchday. The all-leagues board,
// which takes a date and still carries yesterday, is now merged in.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('index.js','utf8');
const helpers=source.indexOf('function szFootballMatchState(');
const start=source.indexOf('async function fetchFootball('),end=source.indexOf('__name(fetchFootball',start);
assert(start>0&&end>start,'fetchFootball must be extractable');

const fullTime=(id,name,home,away,hs,as)=>({id,name,date:'2026-12-16T19:30Z',competitions:[{status:{type:{state:'post',completed:true,description:'Full Time',detail:'FT',shortDetail:'FT'}},venue:{fullName:'Selhurst Park'},competitors:[{homeAway:'home',score:String(hs),winner:hs>as,team:{displayName:home,abbreviation:home.slice(0,3),logo:'x'}},{homeAway:'away',score:String(as),winner:as>hs,team:{displayName:away,abbreviation:away.slice(0,3),logo:'y'}}]}]});
const timed={id:99,homeTeam:{name:'A',tla:'A'},awayTeam:{name:'B',tla:'B'},score:{},status:'TIMED',competition:{code:'PL',name:'Premier League'},utcDate:'2026-12-19T15:00:00Z'};

// The all-leagues board is asked for yesterday, today and tomorrow relative to
// the day the code runs, so build the mock keys the same way instead of pinning
// one calendar date that goes stale overnight.
const dayKey=(offset)=>new Date(Date.now()+offset*864e5).toISOString().slice(0,10).replace(/-/g,'');
const boards={
  ['soccer/all/scoreboard?dates='+dayKey(-1)]:{events:[fullTime('401932163','Sunderland at Crystal Palace','Crystal Palace','Sunderland',1,0)]},
  ['soccer/all/scoreboard?dates='+dayKey(0)]:{events:[]},
  ['soccer/all/scoreboard?dates='+dayKey(1)]:{events:[]},
  'soccer/uefa.nations/scoreboard':{events:[fullTime('401932163','Sunderland at Crystal Palace','Crystal Palace','Sunderland',1,0)]}
};
const fd={matches:[timed]};
let seen=[];
const id=(f)=>f;
const c=vm.createContext({Response,Headers,Date,WeakMap,console,__name:id,__name2:id,__name22:id,__name222:id,__name2222:id,__name22222:id,__name222222:id,__name2222222:id,__name22222222:id,
  fetch:async(u)=>{seen.push(u);
    if(String(u).startsWith('mock')) return new Response(JSON.stringify(fd),{status:200});
    for(const k of Object.keys(boards)) if(String(u).includes(k)) return new Response(JSON.stringify(boards[k]),{status:200});
    return new Response('{}',{status:404});
  }});
Object.assign(c,{ESPN_API:'https://site.api.espn.com/apis/site/v2/sports',FOOT_API:'mock',FOOT_COMPS:['PL'],FOOT_ESPN_LEAGUES:[['uefa.nations','UEFA Nations League']],FOOT_ESPN_BOARD_DAYS:[-1,0,1],FOOT_TO_ESPN:{},szFootballReconcile:async()=>{},
  szFdFetch:async(env,u)=>c.fetch(u),szFdResetAt:()=>Date.now()});
const e2m=source.indexOf('function espnEventToMatch(');
vm.runInContext([source.slice(helpers,source.indexOf('function espnEventToMatch(',helpers)),source.slice(e2m,source.indexOf('__name(espnEventToMatch',e2m)),source.slice(start,end)].join('\n'),c);

(async()=>{
  const out=await c.fetchFootball({}, {}, []);
  const fin=out.filter((m)=>m.status==='finished');
  assert.equal(fin.length,1,'the finished ESPN match reaches the list exactly once');
  assert.equal(fin[0].home.name,'Crystal Palace','home team is named');
  assert.equal(fin[0].away.name,'Sunderland','away team is named');
  assert.ok(/1\s*-\s*0/.test(fin[0].scores[0].value),'the result carries its score');
  assert.equal(fin[0].statusText,'FT','the status text is the provider wording');
  assert.ok(out.some((m)=>m.status==='upcoming'&&m.id==='99'),'a timed fixture still lands');
  assert.ok(seen.some((u)=>String(u).includes('soccer/all/scoreboard?dates='+dayKey(-1))),'the dated all-leagues board is requested');
  console.log('football results merge: 6 cases passed');
})().catch((e)=>{console.error(e);process.exit(1);});
