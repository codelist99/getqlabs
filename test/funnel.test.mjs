import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('OTO accept button sends the one-click product and advances to the next page',async()=>{
  let clickListener,request,assigned;
  const link={tagName:'A',href:'https://offer.test/buy/oto1',dataset:{},style:{},innerHTML:'BUY NOW',parentElement:{querySelector:()=>null},getAttribute:()=>'/buy/oto1',setAttribute(){},removeAttribute(){},after(){}};
  const document={
    addEventListener:(name,listener)=>{if(name==='click')clickListener=listener},
    querySelectorAll:()=>[],documentElement:{},body:{},
    createTreeWalker:()=>({nextNode:()=>false}),createElement:()=>({dataset:{},style:{},remove(){}})
  };
  const location={search:'',assign:value=>{assigned=value}};
  const nativeOpen=()=>null;
  const context=vm.createContext({
    window:{QL_PRODUCT:'oto1',open:nativeOpen},document,location,URLSearchParams,NodeFilter:{SHOW_TEXT:4},
    MutationObserver:class{observe(){}},setTimeout,console,
    fetch:async(url,options)=>{request={url,options};return{ok:true,json:async()=>({next:'/oto2'})}}
  });
  vm.runInContext(await readFile(new URL('../public/funnel.js',import.meta.url),'utf8'),context);
  clickListener({composedPath:()=>[link],target:link,preventDefault(){},stopImmediatePropagation(){}});
  for(let attempt=0;attempt<10&&!assigned;attempt++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(request.url,'/api/purchase');
  assert.deepEqual(JSON.parse(request.options.body),{product:'oto1'});
  assert.equal(assigned,'/oto2');
});
