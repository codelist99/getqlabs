import test from 'node:test';
import assert from 'node:assert/strict';
import { commasRequest } from '../lib/commas.mjs';
import { products } from '../lib/products.mjs';

test('Commas requests keep the API key server-side and return response data',async()=>{
  const previous=process.env.COMMAS_API_KEY;process.env.COMMAS_API_KEY='test-server-key';let request;
  try{
    const result=await commasRequest('/customers',{fetchImpl:async(url,options)=>{request={url,options};return{ok:true,json:async()=>({data:{customers:[]}})}}});
    assert.deepEqual(result,{customers:[]});assert.equal(request.options.headers['x-api-key'],'test-server-key');assert.equal(request.options.body,undefined);
  }finally{if(previous===undefined)delete process.env.COMMAS_API_KEY;else process.env.COMMAS_API_KEY=previous}
});

test('MoneyLabs funnel catalog and route order remain unchanged',()=>{
  assert.deepEqual(Object.fromEntries(Object.entries(products).map(([id,p])=>[id,[p.amount,p.next]])),{
    front:[47,'/oto1'],oto1:[197,'/oto2'],oto1_downsell:[97,'/oto2'],oto2:[97,'/oto3'],oto2_downsell:[47,'/oto3'],oto3:[67,'/oto4'],oto3_downsell:[37,'/oto4'],oto4:[127,'/oto5'],oto4_downsell:[97,'/oto5'],oto5:[147,'/oto6'],oto5_downsell:[47,'/oto6'],oto6:[97,'/oto7'],oto6_downsell:[47,'/oto7'],oto7:[167,'/thankyou'],oto7_downsell:[67,'/thankyou']
  });
});
