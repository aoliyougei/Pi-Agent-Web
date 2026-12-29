import assert from 'node:assert/strict';
export const web='http://127.0.0.1:30141/api',control='http://127.0.0.1:8081';
export const ctl=async(path,post=false)=>(await fetch(control+'/'+path,{method:post?'POST':'GET'})).json();
export const {fixtures:f,cwd,b,root,pid}=await ctl('fixture');
export const q='?cwd='+encodeURIComponent(cwd);
export async function api(path,body,method=body?'POST':'GET'){
 const res=await fetch(web+'/'+path,{method,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
 const data=await res.json(); if(!res.ok) throw Error(`${path} ${res.status} ${data.code} ${String(data.error).slice(0,140)}`);return data;
}
export const cmd=async(id,type,params={})=>(await api('agent/'+id,{cwd,type,...params})).data;
export const detail=id=>api('sessions/'+id+q);
export const tools=async id=>(await cmd(id,'get_tools')).filter(t=>t.active).map(t=>t.name).sort();
export const make=async(provider='joint',toolNames=[])=> (await api('agent/new',{type:'ensure_session',cwd,provider,modelId:provider==='openrouter'?'local-account':'echo',toolNames})).sessionId;
export async function wait(check){for(let i=0;i<300;i++){const result=await check();if(result)return result;await new Promise(r=>setTimeout(r,60));}throw Error('timeout: '+String(check).slice(0,90));}
export const idle=id=>wait(async()=>{const s=await cmd(id,'get_state');return !s.isPromptRunning&&!s.isStreaming&&!s.isCompacting&&s});
export async function ask(id,message){await cmd(id,'prompt',{message});await idle(id);return (await detail(id)).context.messages;}
export async function stats(id){const a=(await detail(id)).stats, c=await cmd(id,'get_session_stats');assert.equal(a.costSource,c.costSource);assert.ok(Math.abs(a.cost-c.cost)<1e-8);return [a.cost,a.costSource];}
