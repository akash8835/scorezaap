// Independently scheduled guardian: remains alive when the ScoreZaap app fails.
// Uses no LLM tokens for routine health checks.
import {notify,VERSION} from './autopilot.js';
export const CHECKS=[['homepage','/'],['scores','/api/scores'],['news','/api/news'],['sitemap','/sitemap.xml'],['automation','/api/automation-health']];
export function validResponse(kind,status,text){
  if(status!==200)return false;
  if(kind==='homepage')return /ScoreZaap/.test(text)&&text.includes('id="scores"');
  if(kind==='sitemap')return text.includes('<urlset')&&text.includes('scorezaap.tech');
  let j;try{j=JSON.parse(text)}catch{return false}
  if(kind==='scores')return ['cricket','football','nba','mlb','nhl','tennis','f1'].some(s=>Array.isArray(j[s])&&j[s].length>0);
  if(kind==='news')return Array.isArray(j.items)&&j.items.length>0;
  if(kind==='automation')return j.state==='ok';
  return false;
}
async function store(env,value){await env.DB.prepare('INSERT INTO sz_autopilot(id,value,updated_at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at').bind('guardian',JSON.stringify(value),Date.now()).run()}
export async function check(env,fetcher=fetch){
  if(env.AUTOPILOT_DISABLED==='true')return {state:'disabled'};
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS sz_autopilot(id TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at INTEGER NOT NULL)').run();
  const oldRow=await env.DB.prepare('SELECT value FROM sz_autopilot WHERE id=?').bind('guardian').first();
  const old=oldRow?JSON.parse(oldRow.value):{};
  const failed=[];
  // Sequential and bounded: 5 reads/hour, no scraping or logged-in polling.
  for(const [kind,path] of CHECKS){
    try{
      const r=await fetcher('https://scorezaap.tech'+path,{headers:{'User-Agent':'ScoreZaap-Guardian/1.0'},signal:AbortSignal.timeout(12000)});
      if(!validResponse(kind,r.status,await r.text()))failed.push(kind);
    }catch{failed.push(kind)}
  }
  const state={version:VERSION,at:new Date().toISOString(),state:failed.length?'degraded':'ok',failed,consecutive:failed.length?(old.consecutive||0)+1:0,incident:old.incident||null};
  if(!env.CRON_SECRET){failed.push('repair_auth_missing');state.repair='not_configured'}
  if(env.CRON_SECRET){
    try{
      // Existing bounded internal repair planner, not arbitrary code execution.
      const r=await fetcher('https://scorezaap.tech/api/autopilot/run',{method:'POST',headers:{'x-refresh-token':env.CRON_SECRET},signal:AbortSignal.timeout(25000)});
      state.repair=r.ok?'checked':'unavailable';if(!r.ok)failed.push('autopilot');
      if(new Date().getUTCHours()===5){
        const daily=await fetcher('https://scorezaap.tech/api/autopilot/run?mode=daily',{method:'POST',headers:{'x-refresh-token':env.CRON_SECRET},signal:AbortSignal.timeout(25000)});
        state.daily=daily.ok?'requested':'unavailable';
      }
    }catch{state.repair='unavailable';failed.push('autopilot')}
  }
  state.state=failed.length?'degraded':'ok';
  if(failed.length&&!state.consecutive)state.consecutive=(old.consecutive||0)+1;
  // Confirm broad outage or repeated degraded checks before major-issue email.
  const incidentJobs=failed.filter(job=>job!=='repair_auth_missing');
  // Missing setup authorization is private readiness state, never a setup email.
  const major=incidentJobs.includes('homepage')&&incidentJobs.includes('scores') || incidentJobs.length>0&&state.consecutive>=2;
  const key=incidentJobs.join('|');
  if(major&&key!==old.incident?.key){
    const incident={key,jobs:incidentJobs,at:state.at};
    const mail=await notify(env,incident);state.mail=mail;
    if(mail.state==='accepted')state.incident=incident;
  }else if(!incidentJobs.length&&old.incident){
    const mail=await notify(env,old.incident,true);state.mail=mail;
    if(mail.state==='accepted')state.incident=null;
  }
  await store(env,state);return state;
}
export default {
  async scheduled(event,env,ctx){ctx.waitUntil(check(env).catch(()=>console.error('guardian_check_failed')))},
  async fetch(request,env){
    const url=new URL(request.url);
    if(!env.CRON_SECRET||request.headers.get('x-refresh-token')!==env.CRON_SECRET)return new Response('Not found',{status:404});
    if(url.pathname==='/run'&&request.method==='POST')return Response.json(await check(env));
    if(url.pathname==='/test-email'&&request.method==='POST'){
      // One-time delivery check. Fixed text, owner-approved recipients only, never repeats once accepted.
      await env.DB.prepare('CREATE TABLE IF NOT EXISTS sz_autopilot(id TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at INTEGER NOT NULL)').run();
      const done=await env.DB.prepare('SELECT value FROM sz_autopilot WHERE id=?').bind('mail_test').first();
      if(done)return Response.json({state:'already_sent'});
      if(!env.AUTOPILOT_EMAIL||!env.AUTOPILOT_EMAIL_TO||!env.AUTOPILOT_EMAIL_CC||!env.AUTOPILOT_EMAIL_FROM)return Response.json({state:'blocked',reason:'email_binding_not_configured'});
      try{
        const r=await env.AUTOPILOT_EMAIL.send({from:env.AUTOPILOT_EMAIL_FROM,to:env.AUTOPILOT_EMAIL_TO,cc:env.AUTOPILOT_EMAIL_CC,subject:'ScoreZaap: alert email test',text:"This is the one-time test of ScoreZaap bug alert emails. If you can read this, alerts are working. No action needed.\n\nScoreZaap Autopilot, Akash's site assistant"});
        const res={state:'accepted',messageId:r?.messageId||null,at:new Date().toISOString()};
        await env.DB.prepare('INSERT INTO sz_autopilot(id,value,updated_at) VALUES(?,?,?)').bind('mail_test',JSON.stringify(res),Date.now()).run();
        return Response.json(res);
      }catch(e){return Response.json({state:'failed',reason:String(e?.message||e).slice(0,200)})}
    }
    if(url.pathname==='/status'){
      const row=await env.DB.prepare('SELECT value FROM sz_autopilot WHERE id=?').bind('guardian').first();
      return new Response(row?.value||'{}',{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
    }
    return new Response('Not found',{status:404});
  }
};
