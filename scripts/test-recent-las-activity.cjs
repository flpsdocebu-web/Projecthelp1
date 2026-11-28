const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
function load(file,deps){const context={exports:{},Date,URL,Error,require:name=>{if(name in deps)return deps[name];throw Error(name);}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,context);return context.exports;}
const helper=load('lib/recent-las-activity.ts',{});
const iso=seconds=>new Date(seconds*1000).toISOString();
const now=new Date('2026-11-28T04:30:00.500Z');
assert.equal(iso(helper.recentActivityRange('hour',now).start),'2026-11-28T03:30:00.000Z');
assert.equal(iso(helper.recentActivityRange('day',now).start),'2026-11-27T04:30:00.000Z');
let range=helper.recentActivityRange('yesterday',now);assert.equal(iso(range.start),'2026-11-26T16:00:00.000Z');assert.equal(iso(range.end),'2026-11-27T16:00:00.000Z');
range=helper.recentActivityRange('month',now);assert.equal(iso(range.start),'2026-09-30T16:00:00.000Z');assert.equal(iso(range.end),'2026-10-31T16:00:00.000Z');
range=helper.recentActivityRange('year',now);assert.equal(iso(range.start),'2024-12-31T16:00:00.000Z');assert.equal(iso(range.end),'2025-12-31T16:00:00.000Z');
range=helper.recentActivityRange('yesterday',new Date('2026-01-01T00:30:00Z'));assert.equal(iso(range.start),'2025-12-30T16:00:00.000Z');
range=helper.recentActivityRange('month',new Date('2024-03-01T00:00:00Z'));assert.equal(iso(range.start),'2024-01-31T16:00:00.000Z');assert.equal(iso(range.end),'2024-02-29T16:00:00.000Z');
assert.throws(()=>helper.recentActivityRange('invalid'),/Invalid/);
let user=null,fail=false;const calls=[];let rows=[{id:'sample',title:'Example LAS',learningArea:'SCIENCE',gradeLevel:'Grade 6',term:'Term 2',lastAccessEpoch:1795830000,previews:'2',downloads:'1',prints:'0'}];
const route=load('app/api/activity/recent/route.ts',{'next/server':{NextResponse:{json:(body,options={})=>({body,status:options.status||200,headers:options.headers})}},'@/lib/auth':{currentUser:async()=>user},'@/lib/db':{db:{query:async(sql,args)=>{calls.push({sql,args});if(fail)throw Error('secret database failure');return [rows];}}},'@/lib/recent-las-activity':helper});
(async()=>{
 const req=period=>({url:'https://example.test/api/activity/recent?period='+period+'&userId=someone-else'});
 assert.equal((await route.GET(req('day'))).status,401);assert.equal(calls.length,0);
 user={id:'current-user',role:'student'};assert.equal((await route.GET(req('invalid'))).status,400);assert.equal(calls.length,0);
 let response=await route.GET(req('day'));assert.equal(response.status,200);assert.equal(response.headers['Cache-Control'],'private, no-store');assert.equal(calls[0].args[0],'current-user');assert.ok(calls[0].sql.includes('a.user_id=?'));assert.ok(calls[0].sql.includes('INNER JOIN resources'));assert.ok(calls[0].sql.includes('FROM_UNIXTIME(?)'));assert.ok(calls[0].sql.includes('ORDER BY MAX(a.created_at) DESC'));assert.equal(response.body.resources[0].downloads,1);assert.equal(response.body.hasMore,false);
 assert.ok(!JSON.stringify(response.body).includes('current-user'));assert.ok(!/\b(UPDATE|DELETE|INSERT)\b/i.test(calls[0].sql));
 rows=Array.from({length:51},(_,index)=>({...rows[0],id:String(index)}));response=await route.GET(req('year'));assert.equal(response.body.resources.length,50);assert.equal(response.body.hasMore,true);
 response=await route.GET(req('day&offset=50'));assert.equal(calls[calls.length-1].args[3],50);assert.equal((await route.GET(req('day&offset=-1'))).status,400);
 fail=true;response=await route.GET(req('hour'));assert.equal(response.status,503);assert.ok(!JSON.stringify(response).includes('secret database'));
 const source=fs.readFileSync('components/ResourceCard.tsx','utf8');assert.ok(source.includes('autoPreview && !autoOpened.current'));assert.ok(source.includes('las-activity-recorded'));assert.ok(source.includes('!previewOnly &&'));
 console.log('Recent LAS activity checks passed: rolling and Manila calendar windows, leap/year boundaries, sign-in required, self-only parameterized read, no account override, latest access grouping, 50-item cap, errors and preview integration. No activity records changed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
