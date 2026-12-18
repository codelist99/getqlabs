import test from 'node:test';
import assert from 'node:assert/strict';
import { commasCharge, commasEnvironment, commasRequest } from '../lib/commas.mjs';
import { products } from '../lib/products.mjs';

test('Commas requests keep the API key server-side and return response data',async()=>{
  const previous=process.env.COMMAS_API_KEY;process.env.COMMAS_API_KEY='test-server-key';let request;
  try{
    const result=await commasRequest('/customers',{fetchImpl:async(url,options)=>{request={url,options};return{ok:true,json:async()=>({data:{customers:[]}})}}});
    assert.deepEqual(result,{customers:[]});assert.equal(request.options.headers['x-api-key'],'test-server-key');assert.equal(request.options.body,undefined);
  }finally{if(previous===undefined)delete process.env.COMMAS_API_KEY;else process.env.COMMAS_API_KEY=previous}
});

test('Commas sandbox one-click charge uses the saved payment method and an idempotency key',async()=>{
  const previousKey=process.env.COMMAS_API_KEY;process.env.COMMAS_API_KEY='sandbox-server-key';let request;
  try{
    const result=await commasCharge({
      customerId:'sandbox-customer',paymentMethodId:'sandbox-payment',orderId:42,environment:'sandbox',
      product:{id:'oto1',name:'MoneyLabs Done-For-You',amount:1},
      fetchImpl:async(url,options)=>{request={url,options};return{ok:true,json:async()=>({data:{status:'succeeded',charge_id:'sandbox-charge'}})}}
    });
    assert.equal(request.url,'https://api-sandbox.commas.net/public-api/customers/sandbox-customer/charge');
    assert.equal(request.options.headers['x-api-key'],'sandbox-server-key');
    assert.equal(request.options.headers['idempotency-key'],'qlabs-42-oto1');
    assert.deepEqual(JSON.parse(request.options.body),{payment_method_id:'sandbox-payment',amount_cents:100,description:'MoneyLabs Done-For-You',metadata:{offer:'getqlabs',order_id:'42',product_id:'oto1'}});
    assert.deepEqual(result,{transactionId:'sandbox-charge',responseCode:'succeeded',responseText:'Approved'});
  }finally{if(previousKey===undefined)delete process.env.COMMAS_API_KEY;else process.env.COMMAS_API_KEY=previousKey}
});

test('Commas sandbox one-click charge rejects a declined saved payment',async()=>{
  const previousKey=process.env.COMMAS_API_KEY;process.env.COMMAS_API_KEY='sandbox-server-key';
  try{
    await assert.rejects(()=>commasCharge({customerId:'sandbox-customer',paymentMethodId:'sandbox-payment',orderId:43,environment:'sandbox',product:{id:'oto1',name:'MoneyLabs Done-For-You',amount:1},fetchImpl:async()=>({ok:true,json:async()=>({data:{status:'declined',charge_id:'sandbox-decline'}})})}),/Payment was not approved/);
  }finally{if(previousKey===undefined)delete process.env.COMMAS_API_KEY;else process.env.COMMAS_API_KEY=previousKey}
});

test('Commas defaults to production unless sandbox is explicitly selected',()=>{
  const previous=process.env.COMMAS_ENV;
  try{delete process.env.COMMAS_ENV;assert.equal(commasEnvironment(),'production');process.env.COMMAS_ENV='sandbox';assert.equal(commasEnvironment(),'sandbox')}
  finally{if(previous===undefined)delete process.env.COMMAS_ENV;else process.env.COMMAS_ENV=previous}
});

test('MoneyLabs funnel catalog and route order remain unchanged',()=>{
  assert.deepEqual(Object.fromEntries(Object.entries(products).map(([id,p])=>[id,[p.amount,p.next]])),{
    front:[1,'/oto1'],oto1:[1,'/oto2'],oto1_downsell:[1,'/oto2'],oto2:[97,'/oto3'],oto2_downsell:[47,'/oto3'],oto3:[67,'/oto4'],oto3_downsell:[37,'/oto4'],oto4:[127,'/oto5'],oto4_downsell:[97,'/oto5'],oto5:[147,'/oto6'],oto5_downsell:[47,'/oto6'],oto6:[97,'/oto7'],oto6_downsell:[47,'/oto7'],oto7:[167,'/thankyou'],oto7_downsell:[67,'/thankyou']
  });
});
