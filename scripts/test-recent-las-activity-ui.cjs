const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const compile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const periods={exports:{}},labels={exports:{}};vm.runInNewContext(compile('lib/recent-las-activity.ts'),periods);vm.runInNewContext(compile('lib/learning-area-uploads.ts'),labels);
const slots=[],effects=[],pending=[],requests=[],events={};let cursor=0,interval;
const jsx=(type,props)=>typeof type==='function'?type(props||{}):({type,props:props||{}});
const react={useId:()=> 'recent-test',useRef(initial){const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],value=>slots[i]=typeof value==='function'?value(slots[i]):value];},useEffect(fn,deps){const i=cursor++;if(!effects[i]||deps.some((d,j)=>d!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
const context={exports:{},Date,Error,AbortController,window:{setInterval(fn,ms){assert.equal(ms,60000);interval=fn;return 1;},clearInterval(){},addEventListener:(key,fn)=>events[key]=fn,removeEventListener:key=>delete events[key]},fetch:(url,options)=>new Promise((resolve,reject)=>requests.push({url,options,resolve,reject})),require(name){if(name==='react')return react;if(name==='react/jsx-runtime')return {jsx,jsxs:jsx};if(name==='@/lib/recent-las-activity')return periods.exports;if(name==='@/lib/learning-area-uploads')return labels.exports;if(name==='./ResourceCard')return {default:props=>({type:'resource-preview',props})};throw Error(name);}};
vm.runInNewContext(compile('components/RecentLasActivity.tsx'),context);
function render(){cursor=0;const tree=context.exports.default();while(pending.length)pending.shift()();return tree;}
function nodes(tree){if(!tree||typeof tree!=='object')return [];if(Array.isArray(tree))return tree.flatMap(nodes);return [tree,...nodes(tree.props.children)];}
const text=tree=>tree==null?'':Array.isArray(tree)?tree.map(text).join(' ').replace(/\s+/g,' ').trim():typeof tree==='object'?text(tree.props.children):String(tree);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const history={start:'2026-11-27T00:00:00Z',end:'2026-11-28T00:00:00Z',hasMore:false,resources:[{id:'las-1',title:'SCIENCE LAS',learningArea:'SCIENCE',gradeLevel:'Grade 6',term:'Term 2',lastAccess:'2026-11-28T00:00:00Z',previews:2,downloads:1,prints:0}]};
(async()=>{
 let tree=render();assert.equal(requests.length,0);assert.equal(nodes(tree).filter(n=>n.props['aria-expanded']===false).length,5);assert.ok(!text(tree).includes('Manila calendar dates'));
 const toggle=(label)=>nodes(tree).find(n=>n.type==='button'&&text(n).startsWith(label)).props.onClick();
 toggle('Last 24 hours');render();tree=render();assert.equal(requests[0].url,'/api/activity/recent?period=day');assert.equal(nodes(tree).filter(n=>n.props['aria-expanded']===true).length,1);
 requests[0].resolve({ok:true,json:async()=>history});await tick();tree=render();assert.ok(text(tree).includes('SCIENCE LAS'));assert.ok(text(tree).includes('2 previews'));
 nodes(tree).find(n=>n.type==='button'&&n.props['aria-label']==='Open SCIENCE LAS').props.onClick();tree=render();let preview=nodes(tree).find(n=>n.type==='resource-preview');assert.equal(preview.props.item.id,'las-1');assert.equal(preview.props.autoPreview,true);assert.equal(preview.props.previewOnly,true);
 toggle('Last 1 hour');render();assert.ok(requests[0].options.signal.aborted);assert.equal(requests[1].url,'/api/activity/recent?period=hour');tree=render();assert.ok(!text(tree).includes('SCIENCE LAS'));
 requests[1].resolve({ok:true,json:async()=>({...history,resources:[]})});await tick();tree=render();assert.ok(text(tree).includes('No LAS accessed.'));
 events['las-activity-recorded']();assert.equal(requests.length,3);requests[2].reject(Error('offline'));await tick();tree=render();assert.ok(text(tree).includes('could not be refreshed'));assert.ok(!text(tree).includes('No LAS accessed.'));
 assert.ok(!nodes(tree).some(n=>n.type==='button'&&text(n).includes('Refresh')));interval();requests[3].resolve({status:401});await tick();tree=render();assert.ok(text(tree).includes('Log in to view activity'));
 toggle('Last 1 hour');render();tree=render();assert.equal(nodes(tree).filter(n=>n.props['aria-expanded']===true).length,0);assert.equal(Object.keys(events).length,0);
 toggle('Last year');render();requests[4].resolve({ok:true,json:async()=>({...history,hasMore:true})});await tick();tree=render();
 const more=nodes(tree).find(n=>n.type==='button'&&text(n)==='Show more LAS');assert.ok(more);const moreTask=more.props.onClick();assert.ok(requests[5].url.endsWith('&offset=1'));requests[5].resolve({ok:true,json:async()=>({...history,hasMore:false,resources:[{...history.resources[0],id:'las-2',title:'NEXT LAS'}]})});await moreTask;await tick();tree=render();assert.ok(text(tree).includes('NEXT LAS'));assert.ok(text(tree).includes('SCIENCE LAS'));assert.ok(!text(tree).includes('Show more LAS'));
 for(const effect of effects)effect?.cleanup?.();assert.equal(Object.keys(events).length,0);
 console.log('Recent activity UI checks passed: five periods, loading/empty/login/error states, click-to-preview, interval/activity refresh, cancellation on filter change and cleanup.');
})().catch(error=>{console.error(error);process.exitCode=1;});
