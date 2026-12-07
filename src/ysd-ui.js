import {draft,quote,parcel} from './ysd.js?v=20261208-address1';
import {resolveAddress,addressProblems} from './ysd-resolution.js?v=20261208-address1';
export function previewYsd(rows){
 const orders=rows.map(draft),manual=new Map(),dialog=document.createElement('dialog');dialog.id='ysdPreview';dialog.className='dialog-form';
 dialog.style.cssText='width:min(650px,94vw);max-height:85vh;overflow:auto;padding:24px;border:0;border-radius:12px;color:inherit';
 const add=(parent,tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n};
 add(dialog,'h2','Export YSD Excel');const status=add(dialog,'p','Reading recipient details and checking localities…'),container=add(dialog,'div');
 const labels={name:'Recipient name',country:'Country',state:'State / province',city:'City',street:'Street and apartment',zip:'Postal code',phone:'Phone'},settings=Object.freeze({weight:'0.2',price:'4'});
 const about=add(dialog,'details');add(about,'summary','Export rules');add(about,'p','Quote '+quote+' · First item only (parcel summary). Weight 0.2 kg; unit value USD 4. Manufacturer IDs provisional. Locality data: GeoNames (CC BY 4.0).');
 const error=add(dialog,'p');error.setAttribute('role','alert');const actions=add(dialog,'div');actions.style.cssText='display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap';
 const cancel=add(actions,'button','Cancel');cancel.className='secondary';cancel.onclick=()=>dialog.close();
 const retry=add(actions,'button','Check again');retry.className='secondary';const save=add(actions,'button','Download YSD Excel');let ready=0,busy=false,generation=0;
 function render(){container.replaceChildren();ready=0;
   for(const r of orders){const problems=addressProblems(r);let issue='';try{parcel(r,settings)}catch(e){issue=e.message}
     if(!issue&&!problems.length){ready++;continue}
     const section=add(container,'section');section.style.cssText='border-top:1px solid #dbe5ed;padding:16px 0';add(section,'h3',r.creator+' · '+r.order);
     if(!problems.length){add(section,'p',issue);continue}
     const details=add(section,'details');add(details,'summary','Original recipient details');add(details,'pre',r.raw||'No recipient details saved').style.whiteSpace='pre-wrap';
     const grid=add(section,'div');grid.className='form-grid';
     for(const problem of problems){const k=problem.field,l=add(grid,'label',labels[k]+' · '+(problem.kind==='conflict'?'Choose the correct value':problem.kind==='missing'?'Still needed':'Check format'));let input;
       const values=problem.values?.length?problem.values:null;
       if(values){input=add(l,'select');for(const [value,label]of [['','Choose a value'],...values.map(v=>[v,v])]){const o=add(input,'option',label);o.value=value}const o=add(input,'option','Enter another value');o.value='__custom__'}
       else{input=add(l,'input');input.value=r[k]||''}
       input.dataset.field=k;input.dataset.order=r.order;add(l,'small',problem.reason);
       const changed=()=>{if(input.value==='__custom__'){const other=document.createElement('input');input.replaceWith(other);input=other;input.dataset.field=k;input.oninput=changed;return}const edits=manual.get(r)||{};edits[k]=input.value;manual.set(r,edits);save.disabled=true;status.textContent='Click Check again to apply the new information and complete related fields.'};input.oninput=changed;
     }
   }
   status.textContent=orders.length+' selected · '+ready+' ready'+(orders.length-ready?' · '+(orders.length-ready)+' need missing or conflicting details':'');save.disabled=ready!==orders.length||!orders.length;
 }
 async function check(autoDownload=false){if(busy)return;busy=true;const token=++generation;retry.disabled=true;save.disabled=true;error.textContent='';status.textContent='Reading recipient details and checking localities…';
   try{await Promise.all(orders.map(r=>resolveAddress(r,manual.get(r)||{})));if(!dialog.open||token!==generation)return;render();if(autoDownload&&ready===orders.length&&orders.length)await download()}
   catch(e){if(dialog.open)error.textContent='Could not finish checking: '+e.message}
   finally{busy=false;if(dialog.open)retry.disabled=false}
 }
 async function download(){save.disabled=true;try{const {ysdExcel}=await import('./ysd-excel.js?v=20261208-address1');if(!dialog.open)return;const file=ysdExcel(orders,settings),url=URL.createObjectURL(file),a=add(dialog,'a');a.href=url;a.download='matchmate-ysd-'+orders.length+'.xls';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);dialog.close()}catch(e){render();error.textContent=e.message}}
 retry.onclick=()=>check();save.onclick=()=>download();dialog.addEventListener('close',()=>{generation++;dialog.remove()},{once:true});document.body.append(dialog);dialog.showModal();void check(true);
}
