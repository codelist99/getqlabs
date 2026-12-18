const base='https://www.fanbasis.com/public-api';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

export async function commasRequest(route,{method='GET',body,idempotencyKey,fetchImpl=fetch}={}){
  if(!process.env.COMMAS_API_KEY)throw Error('Commas is not configured');
  const attempts=method==='GET'&&(route.startsWith('/payments/')||route.startsWith('/transactions/'))?3:1;let lastError;
  for(let attempt=0;attempt<attempts;attempt++){
    const response=await fetchImpl(`${base}${route}`,{method,headers:{'x-api-key':process.env.COMMAS_API_KEY,...(body?{'content-type':'application/json'}:{}),...(idempotencyKey?{'idempotency-key':idempotencyKey}:{})},body:body?JSON.stringify(body):undefined}),result=await response.json().catch(()=>({}));
    if(response.ok)return result.data??result;
    if(method==='GET'&&(route.startsWith('/payments/')||route.startsWith('/transactions/')))console.warn('Commas verification endpoint response',{endpoint:route.startsWith('/payments/')?'payments':'transactions',status:response.status,message:String(result.message||'').slice(0,120)});
    lastError=Object.assign(Error(result.message||`Commas request failed (${response.status})`),{status:response.status});
    if(![404,409,429].includes(response.status)&&response.status<500)throw lastError;
    if(attempt<attempts-1)await wait(Math.min(1000+attempt*500,5000));
  }
  throw lastError;
}

export async function commasProfile(email){
  for(let attempt=0;attempt<4;attempt++){
    const found=await commasRequest(`/customers?search=${encodeURIComponent(email)}&per_page=20`),customers=found.customers||found.data||[],customer=customers.find(item=>String(item.email||'').toLowerCase()===String(email).toLowerCase());
    if(customer){const methods=await commasRequest(`/customers/${encodeURIComponent(customer.id)}/payment-methods`),paymentMethods=methods.payment_methods||methods.data||[],payment=paymentMethods.find(item=>item.is_default)||paymentMethods[0];if(payment)return{customerId:String(customer.id),paymentMethodId:String(payment.id||payment.payment_method_uuid)}}
    if(attempt<3)await wait(1500);
  }
  throw Error('Your saved payment method is not ready yet. Please wait a moment and try again.');
}

export async function commasCharge({customerId,paymentMethodId,product,orderId}){
  const data=await commasRequest(`/customers/${encodeURIComponent(customerId)}/charge`,{method:'POST',idempotencyKey:`qlabs-${orderId}-${product.id}`,body:{payment_method_id:paymentMethodId,amount_cents:Math.round(product.amount*100),description:product.name,metadata:{offer:'getqlabs',order_id:String(orderId),product_id:product.id}}});
  if(data.status&&data.status!=='succeeded')throw Error('Payment was not approved.');
  const transactionId=String(data.charge_id||data.transaction_id||'');if(!transactionId)throw Error('Commas did not return a transaction ID.');
  return{transactionId,responseCode:data.status||'succeeded',responseText:'Approved'};
}

export async function commasRefund({transactionId,amount,idempotencyKey}){
  const data=await commasRequest(`/checkout-sessions/transactions/${encodeURIComponent(transactionId)}/refund`,{method:'POST',idempotencyKey,body:{amount_cents:Math.round(amount*100),reason:'Customer requested refund'}});
  return{transactionId:String(data.refund_id||transactionId),action:'refund'};
}
