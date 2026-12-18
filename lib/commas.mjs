const bases={production:'https://www.fanbasis.com/public-api',sandbox:'https://api-sandbox.commas.net/public-api'};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

export const commasEnvironment=()=>String(process.env.COMMAS_ENV||'').toLowerCase()==='sandbox'?'sandbox':'production';

export async function commasRequest(route,{method='GET',body,idempotencyKey,fetchImpl=fetch,environment=commasEnvironment()}={}){
  if(!process.env.COMMAS_API_KEY)throw Error('Commas is not configured');
  const attempts=1;let lastError;
  for(let attempt=0;attempt<attempts;attempt++){
    const response=await fetchImpl(`${bases[environment==='sandbox'?'sandbox':'production']}${route}`,{method,headers:{'x-api-key':process.env.COMMAS_API_KEY,...(body?{'content-type':'application/json'}:{}),...(idempotencyKey?{'idempotency-key':idempotencyKey}:{})},body:body?JSON.stringify(body):undefined}),result=await response.json().catch(()=>({}));
    if(response.ok)return result.data??result;
    lastError=Object.assign(Error(result.message||`Commas request failed (${response.status})`),{status:response.status});
    if(![404,409,429].includes(response.status)&&response.status<500)throw lastError;
    if(attempt<attempts-1)await wait(Math.min(1000+attempt*500,5000));
  }
  throw lastError;
}

export async function commasProfile(email,{fetchImpl=fetch,environment=commasEnvironment()}={}){
  for(let attempt=0;attempt<4;attempt++){
    const found=await commasRequest(`/customers?search=${encodeURIComponent(email)}&per_page=20`,{fetchImpl,environment}),customers=found.customers||found.data||[],customer=customers.find(item=>String(item.email||'').toLowerCase()===String(email).toLowerCase());
    if(customer){const methods=await commasRequest(`/customers/${encodeURIComponent(customer.id)}/payment-methods`,{fetchImpl,environment}),paymentMethods=methods.payment_methods||methods.data||[],payment=paymentMethods.find(item=>item.is_default)||paymentMethods[0];if(payment)return{customerId:String(customer.id),paymentMethodId:String(payment.id||payment.payment_method_uuid)}}
    if(attempt<3)await wait(1500);
  }
  throw Error('Your saved payment method is not ready yet. Please wait a moment and try again.');
}

export async function commasCharge({customerId,paymentMethodId,product,orderId,fetchImpl=fetch,environment=commasEnvironment()}){
  const data=await commasRequest(`/customers/${encodeURIComponent(customerId)}/charge`,{method:'POST',idempotencyKey:`qlabs-${orderId}-${product.id}`,fetchImpl,environment,body:{payment_method_id:paymentMethodId,amount_cents:Math.round(product.amount*100),description:product.name,metadata:{offer:'getqlabs',order_id:String(orderId),product_id:product.id}}});
  if(data.status&&data.status!=='succeeded')throw Error('Payment was not approved.');
  const transactionId=String(data.charge_id||data.transaction_id||'');if(!transactionId)throw Error('Commas did not return a transaction ID.');
  return{transactionId,responseCode:data.status||'succeeded',responseText:'Approved'};
}

export async function commasRefund({transactionId,amount,idempotencyKey,fetchImpl=fetch,environment=commasEnvironment()}){
  const data=await commasRequest(`/checkout-sessions/transactions/${encodeURIComponent(transactionId)}/refund`,{method:'POST',idempotencyKey,fetchImpl,environment,body:{amount_cents:Math.round(amount*100),reason:'Customer requested refund'}});
  return{transactionId:String(data.refund_id||transactionId),action:'refund'};
}
