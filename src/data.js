import{downloadCollaborationCsv}from'./collaboration-export.js?v=20261121-collab-export1';
import{shippingAddressText}from'./shipping-address.js';
import{demoDatabase}from'./demo.js?v=20260825-shared-auth1';
import{instagramHandle,accountKey,creatorSearch,validateInstagramAccount}from'./identity.js';
import{handoffSnapshot,requirePackingDetails,shippingStatusPatch,directShippingPatch,latestShipment}from'./shipping-handoff.js?v=20261120-simple1';

const cfg=window.MATCHMATE_CONFIG||{};
const publishableKey=cfg.supabasePublishableKey||cfg.supabaseAnonKey||'';
const demoMode=new URLSearchParams(location.search).get('demo')==='1'||!cfg.supabaseUrl||!publishableKey;
const demo=demoMode?demoDatabase(Number(new URLSearchParams(location.search).get('size'))||1000,{skuPreview:new URLSearchParams(location.search).get('preview')==='sku'}):null;
let session=null;
let requestController=new AbortController();
const supabase=cfg.supabaseUrl&&publishableKey&&window.supabase?.createClient?window.supabase.createClient(cfg.supabaseUrl,publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}):null;

export const dataMode=demoMode?'demo':'live';
export function currentSession(){return session}
export const autoFollowersEnabled=!demoMode&&cfg.creatorFollowersAutoFetch===true;
export async function fetchCreatorFollowers(creatorId,{retry=false}={}){
  if(!autoFollowersEnabled)return{status:'disabled'};
  const response=await fetch(`${cfg.supabaseUrl}/functions/v1/creator-followers`,{method:'POST',headers:headers(),body:JSON.stringify(retry?{creatorId,retry:true}:{creatorId}),signal:requestController.signal});
  if(!response.ok)return{status:'pending'};
  return response.json();
}
function requireAuthClient(){if(!supabase)throw new Error('CRM authentication is not configured.');return supabase}
function setSession(nextSession){
  if(!nextSession&&session){requestController.abort();requestController=new AbortController()}
  session=nextSession||null;return session;
}
export async function restoreSession(){requireAuthClient();const{data,error}=await supabase.auth.getSession();if(error)throw error;return setSession(data.session)}
export async function signInWithPassword(email,password){requireAuthClient();const{data,error}=await supabase.auth.signInWithPassword({email:String(email||'').trim(),password:String(password||'')});if(error)throw error;if(!data.session)throw new Error('No session was returned.');return setSession(data.session)}
export async function signOut(){setSession(null);requireAuthClient();const{error}=await supabase.auth.signOut({scope:'local'});if(error)throw error}
export function onAuthStateChange(callback){requireAuthClient();return supabase.auth.onAuthStateChange((event,nextSession)=>{setSession(nextSession);callback?.(event,nextSession)})}
const UUID_FIELDS=new Set(['id','creator_id','campaign_id','collaboration_id','product_id','shipment_id','address_id','deliverable_id','publication_id','converted_collaboration_id','entity_id','created_by','owner_id']);
const ARRAY_FIELDS=new Set(['languages','tags']);
const DATE_FIELDS=new Set(['start_date','end_date','due_date','completed_at','last_contact_at','next_follow_up_at','last_verified_at','due_at','shipped_at','delivered_at','published_at','last_metrics_at','archived_at']);
const NUMBER_FIELDS=new Set(['followers','engagement_rate','neck_size_cm','weight_kg','budget','inventory_quantity','reserved_quantity','approved_budget','quantity','views','likes','comments','shares','saves','quantity_delta','file_size_bytes']);
const TABLE_WRITE_FIELDS={
  creators:['id','handle','display_name','legal_name','nickname','timezone','languages','preferred_contact_method','contact_email','contact_phone','preferred_channel','relationship_status','fit_verdict','tier','account_type','appearance','dog_size','fit_notes','tags','do_not_contact','owner_id','created_by','archived_at','location','source_group','source_detail','followers','notes','database_notes'],
  creator_accounts:['id','creator_id','platform','handle','profile_url','followers','engagement_rate','is_primary','link_status','last_verified_at','created_by','owner_id','archived_at'],
  creator_pets:['id','creator_id','name','breed','size','neck_size_cm','weight_kg','fit_notes','created_by','owner_id','archived_at'],
  creator_addresses:['id','creator_id','label','recipient_name','full_address','phone','country','is_default','created_by','owner_id','archived_at'],
  outreach_records:['id','creator_id','status','channel','last_contact_at','next_follow_up_at','notes','message_summary','conversation_url','converted_collaboration_id','created_by','owner_id','archived_at'],
  collaborations:['id','creator_id','campaign_id','collaboration_name','type','stage','start_date','due_date','completed_at','rights_status','payment_status','approved_budget','is_repeat','notes','created_by','owner_id','archived_at'],
  collaboration_products:['id','collaboration_id','product_id','quantity','is_primary','notes','created_by','owner_id','archived_at'],
  deliverables:['id','collaboration_id','type','platform','quantity','status','due_at','brief_url','notes','created_by','owner_id','archived_at'],
  shipments:['id','collaboration_id','status','carrier','service_level','tracking_number','tracking_url','address_id','address_snapshot','shipped_at','delivered_at','exception_notes','created_by','owner_id','archived_at'],
  publications:['id','collaboration_id','deliverable_id','platform','format','url','status','published_at','views','likes','comments','shares','saves','last_metrics_at','notes','created_by','owner_id','archived_at'],
  assets:['id','collaboration_id','deliverable_id','publication_id','asset_type','file_name','storage_path','external_url','mime_type','file_size_bytes','usage_notes','rights_status','created_by','owner_id','archived_at'],
  activity_logs:['id','entity_type','entity_id','collaboration_id','creator_id','action','before_data','after_data','note','created_by','owner_id','archived_at']
};
const NULLABLE_TEXT_FIELDS={
  creators:['legal_name','nickname','timezone','preferred_contact_method','contact_email','contact_phone','preferred_channel','fit_verdict','tier','account_type','appearance','dog_size','fit_notes','location','source_group','source_detail','notes','database_notes'],
  creator_accounts:['profile_url','link_status'],creator_pets:['name','breed','size','fit_notes'],creator_addresses:['label','recipient_name','phone','country'],
  outreach_records:['channel','notes','message_summary','conversation_url'],collaborations:['collaboration_name','notes'],collaboration_products:['notes'],
  deliverables:['type','platform','brief_url','notes'],shipments:['carrier','service_level','tracking_number','tracking_url','exception_notes'],
  publications:['format','url','notes'],assets:['asset_type','file_name','storage_path','external_url','mime_type','usage_notes','rights_status'],activity_logs:['note']
};
const SAFE_DEFAULTS={
  creator_accounts:{platform:'Instagram',is_primary:false},creator_addresses:{is_default:false},outreach_records:{status:'Not Contacted'},
  collaborations:{type:'Seeding',stage:'Confirmed — Awaiting Details',rights_status:'Not Discussed',payment_status:'Gifted',is_repeat:false},
  collaboration_products:{quantity:1,is_primary:false},deliverables:{quantity:1,status:'Pending'},shipments:{status:'Draft',address_snapshot:{}},
  publications:{platform:'Instagram',status:'Planned'}
};
export function writableFieldsFor(table){return[...(TABLE_WRITE_FIELDS[table]||[])]}
export function normalizeWritePayload(record={},table=''){
  const allowed=TABLE_WRITE_FIELDS[table],payload=allowed?Object.fromEntries(Object.entries(record).filter(([key])=>allowed.includes(key))):{...record};delete payload._meta;
  const isUpdate=Boolean(payload.id);
  for(const key of UUID_FIELDS){if(key in payload&&typeof payload[key]==='string'&&!payload[key].trim()){if(key==='id')delete payload[key];else payload[key]=null}}
  for(const key of ARRAY_FIELDS){if(key in payload&&payload[key]==='')payload[key]=[]}
  for(const key of DATE_FIELDS){if(key in payload&&payload[key]==='')payload[key]=null}
  for(const key of NUMBER_FIELDS){
    if(!(key in payload))continue;
    if(payload[key]===''){payload[key]=key==='quantity'?1:null;continue}
    if(typeof payload[key]==='string')payload[key]=Number(payload[key]);
  }
  for(const key of NULLABLE_TEXT_FIELDS[table]||[]){if(key in payload&&typeof payload[key]==='string'&&!payload[key].trim())payload[key]=null}
  if(!isUpdate)for(const[key,value]of Object.entries(SAFE_DEFAULTS[table]||{})){if(!(key in payload)||payload[key]===''||payload[key]==null)payload[key]=value}
  if(table==='shipments'&&String(payload.tracking_number||'').trim()&&['Draft','Ready'].includes(payload.status)){
    payload.status='Shipped';payload.shipped_at=payload.shipped_at||new Date().toISOString();
  }
  return payload;
}
export function creatorAddressSnapshot(address={}){
  const fullAddress=String(address.full_address||'').trim();
  if(!fullAddress)return{};
  return{
    label:String(address.label||'').trim()||null,
    recipient_name:String(address.recipient_name||'').trim()||null,
    phone:String(address.phone||'').trim()||null,
    country:String(address.country||'').trim()||null,
    full_address:fullAddress,
    source:'creator_addresses'
  };
}
function headers(extra={}){if(!session?.access_token)throw new Error('session expired');return{apikey:publishableKey,Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json',...extra}}
async function request(path,options={}){
  const response=await fetch(`${cfg.supabaseUrl}/rest/v1/${path}`,{...options,signal:options.signal||requestController.signal,headers:headers(options.headers)});
  if(response.status===401)throw new Error('session expired');
  if(!response.ok)throw new Error(await response.text());
  const text=await response.text();return{data:text?JSON.parse(text):null,count:parseCount(response.headers.get('content-range'))};
}
function parseCount(value){const total=String(value||'').split('/')[1];return total&&total!=='*'?Number(total):null}
function cleanSearch(value=''){return value.replace(/[,%()]/g,' ').trim()}
function queryString({select='*',page=1,pageSize=50,sort='updated_at.desc',search='',filters={}}={}){
  const q=new URLSearchParams({select,order:sort,limit:String(pageSize),offset:String((page-1)*pageSize)});
  if(search){const safe=cleanSearch(search);q.set('or',`(display_name.ilike.*${safe}*,nickname.ilike.*${safe}*,contact_email.ilike.*${safe}*,creator_code.ilike.*${safe}*)`)}
  Object.entries(filters).filter(([,v])=>v!==''&&v!=null).forEach(([k,v])=>q.set(k,`eq.${v}`));
  return q.toString();
}
function encodeListQuery({select='*',page=1,pageSize=50,sort='updated_at.desc',search='',filters={},searchFields=[]}={}){
  const q=new URLSearchParams({select,order:sort,limit:String(pageSize),offset:String((page-1)*pageSize)});
  if(search){const safe=cleanSearch(search);q.set('or',`(${searchFields.map(field=>`${field}.ilike.*${safe}*`).join(',')})`)}
  const{created_from,created_to,...exactFilters}=filters;
  const createdFilters=[];
  if(created_from)createdFilters.push(`created_at.gte.${created_from}T00:00:00Z`);
  if(created_to){const end=new Date(`${created_to}T00:00:00Z`);end.setUTCDate(end.getUTCDate()+1);createdFilters.push(`created_at.lt.${end.toISOString()}`)}
  if(createdFilters.length===1){const[field,operator,...value]=createdFilters[0].split('.');q.set(field,`${operator}.${value.join('.')}`)}
  else if(createdFilters.length>1)q.set('and',`(${createdFilters.join(',')})`);
  Object.entries(exactFilters).filter(([,v])=>v!==''&&v!=null).forEach(([key,value])=>{
    if(key==='product_id')q.set('product_ids',`cs.{${value}}`);
    else if(key==='owner_id'&&value==='__unassigned__')q.set('owner_id','is.null');
    else if(key==='start_date')q.set('start_date',`gte.${value}`);
    else if(key==='end_date')q.set('start_date',`lte.${value}`);
    else q.set(key,`eq.${value}`);
  });
  return q.toString();
}
function localRows(table,{page=1,pageSize=50,search='',filters={},sort='updated_at.desc'}={}){
  let rows=[...(demo[table]||[])];
  if(search){const needle=search.toLowerCase();rows=rows.filter(row=>JSON.stringify(row).toLowerCase().includes(needle))}
  Object.entries(filters).filter(([,v])=>v!==''&&v!=null).forEach(([k,v])=>rows=rows.filter(row=>String(row[k]??'')===String(v)));
  const[field,direction]=sort.split('.');rows.sort((a,b)=>String(a[field]||'').localeCompare(String(b[field]||''))*(direction==='asc'?1:-1));
  return{data:rows.slice((page-1)*pageSize,page*pageSize),count:rows.length};
}
export async function list(table,options={}){
  if(demoMode)return localRows(table,options);
  return request(`${table}?${queryString(options)}`,{headers:{Prefer:'count=exact'}});
}
export async function getOne(table,id){
  if(demoMode)return(demo[table]||[]).find(row=>row.id===id)||null;
  const{data}=await request(`${table}?id=eq.${encodeURIComponent(id)}&select=*`);return data?.[0]||null;
}
export async function related(table,column,id,select='*'){
  if(demoMode)return(demo[table]||[]).filter(row=>row[column]===id&&!row.archived_at);
  const{data}=await request(`${table}?${column}=eq.${encodeURIComponent(id)}&archived_at=is.null&select=${encodeURIComponent(select)}&order=created_at.desc`);return data||[];
}
const orderCreationPermit=Symbol('explicit-order-creation');
export async function save(table,record,permit){
  if(table==='collaborations'&&!record.id&&permit!==orderCreationPermit)throw new Error('Use + Order to create an order. Other actions must edit an existing order.');
  if(table==='shipments'&&record.firstShipmentOnly&&!record.id)return insertFirstShipment(record);
  const payload=normalizeWritePayload(record,table);
  if(demoMode){const rows=demo[table]||(demo[table]=[]);const index=rows.findIndex(row=>row.id===payload.id);if(index>=0)rows[index]={...rows[index],...payload,updated_at:new Date().toISOString()};else rows.unshift({...payload,id:payload.id||crypto.randomUUID(),created_at:new Date().toISOString(),updated_at:new Date().toISOString()});return index>=0?rows[index]:rows[0]}
  if(payload.id){const id=payload.id;delete payload.id;const{data}=await request(`${table}?id=eq.${encodeURIComponent(id)}&select=*`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)});return data?.[0]}
  const{data}=await request(`${table}?select=*`,{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)});return data?.[0];
}
export async function archive(table,id){return save(table,{id,archived_at:new Date().toISOString()})}
async function insertFirstShipment(record){
  const id=record.collaboration_id,message='A shipment already exists for this order. Reopen Shipments and edit the existing parcel.';
  if(!id)throw Error('Missing collaboration.');
  if((await related('shipments','collaboration_id',id)).length)throw Error(message);
  const payload=normalizeWritePayload({...record,id},'shipments');
  if(demoMode){if(demo.shipments.some(s=>s.id===id))throw Error(message);return save('shipments',payload);}
  try{return (await request('shipments?select=*',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)})).data[0];}
  catch(error){if(String(error.message).includes('23505'))throw Error(message);throw error;}
}
// Compare-and-swap prevents a stale handoff editor from overwriting a teammate.
export async function saveIfUnchanged(table,before,patch){
  if(demoMode){const latest=await getOne(table,before.id);if(!latest||latest.updated_at!==before.updated_at)throw Error('HANDOFF_CONFLICT');return save(table,{id:before.id,...patch});}
  const q=new URLSearchParams({id:'eq.'+before.id,updated_at:before.updated_at?'eq.'+before.updated_at:'is.null',select:'*'});
  const payload=normalizeWritePayload({id:before.id,...patch},table);delete payload.id;
  const result=await request(table+'?'+q,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)});
  if(result.data?.length!==1)throw Error('HANDOFF_CONFLICT');return result.data[0];
}
async function allActiveRows(table){
  const rows=[];for(let page=1;;page++){const result=await list(table,{page,pageSize:100,sort:'created_at.asc,id.asc'});rows.push(...result.data);if(result.data.length<100)return rows;}
}
export async function shippingHandoffRows(){
  const shipments=(await allActiveRows('shipments')).filter(s=>!s.archived_at&&s.status!=='Draft');
  if(!shipments.length)return[];
  const ids=[...new Set(shipments.map(s=>s.collaboration_id))],collaborations=[],products=[],logs=[];
  for(let start=0;start<ids.length;start+=75){
    const chunk=ids.slice(start,start+75);
    if(demoMode){for(const id of chunk){const row=await getOne('collaborations',id);if(row&&!row.archived_at)collaborations.push(hydrateCollaboration(row));products.push(...await related('collaboration_products','collaboration_id',id));logs.push(...await related('activity_logs','collaboration_id',id));}}
    else{
      const predicate='collaboration_id=in.('+chunk.join(',')+')&archived_at=is.null';
      const c=await request('collaboration_directory?id=in.('+chunk.join(',')+')&archived_at=is.null&select=*&limit=1000');collaborations.push(...c.data);
      for(const [table,target,select]of [['collaboration_products',products,'*,product:products(id,sku,name,category)'],['activity_logs',logs,'id,collaboration_id,entity_id,entity_type,action,before_data,after_data,created_at']]){
        for(let offset=0;;offset+=500){const r=await request(table+'?'+predicate+'&select='+encodeURIComponent(select)+'&order=created_at.desc,id.desc&limit=500&offset='+offset);target.push(...r.data);if(r.data.length<500)break;}
      }
    }
  }
  const byId=new Map(collaborations.filter(c=>c.stage!=='Closed').map(c=>[c.id,c]));
  return shipments.filter(s=>byId.has(s.collaboration_id)).map(shipment=>({shipment,collaboration:byId.get(shipment.collaboration_id),products:products.filter(p=>p.collaboration_id===shipment.collaboration_id).map(p=>({...p,product:p.product||(demoMode?demo.products.find(x=>x.id===p.product_id):null)})),logs:logs.filter(l=>l.collaboration_id===shipment.collaboration_id)}));
}
export async function shippingHandoffContext(collaborationId,shipmentId=null){
  const [collaboration,shipments,products]=await Promise.all([getOne('collaborations',collaborationId),related('shipments','collaboration_id',collaborationId),related('collaboration_products','collaboration_id',collaborationId,'*,product:products(id,sku,name,category)')]);
  if(!collaboration||collaboration.archived_at||collaboration.stage==='Closed')throw Error('This collaboration is closed or unavailable.');
  const creator=await getOne('creators',collaboration.creator_id);
  const shipment=shipmentId?shipments.find(s=>s.id===shipmentId):latestShipment(shipments);
  if(shipmentId&&!shipment)throw Error('HANDOFF_CONFLICT');
  return{collaboration:{...collaboration,creator_name:creator?.display_name||creator?.nickname||'Creator'},shipment,products};
}
export async function saveShippingHandoff({collaborationId,shipmentId=null,mode,values={},expected}){
  const context=await shippingHandoffContext(collaborationId,shipmentId),{collaboration:c,shipment:s,products}=context;
  if(handoffSnapshot(context)!==expected)throw Error('HANDOFF_CONFLICT');
  if(mode==='shipping-owner'&&values.owner_id&&values.owner_id!==s?.owner_id&&!s?.tracking_number){
    const siblings=(await related('collaborations','creator_id',c.creator_id)).filter(row=>row.id!==c.id);
    for(const row of siblings){
      if(!(await related('shipments','collaboration_id',row.id)).some(parcel=>String(parcel.tracking_number||'').trim()))continue;
      if(!window.confirm('This creator already has tracking on '+(row.collaboration_code||row.id)+'. Assign shipping on this separate order '+(c.collaboration_code||c.id)+'?'))return{unchanged:true};
      break;
    }
  }
  let saved,before,entityType,summary;
  const insertFirst=patch=>insertFirstShipment({...patch,collaboration_id:c.id});
  if(mode==='outreach-owner'){
    if((values.owner_id||null)===(c.owner_id||null))return{unchanged:true};
    saved=await saveIfUnchanged('collaborations',c,{owner_id:values.owner_id||null});before=c;entityType='collaboration';summary='Outreach owner: '+(values.owner_name||'Unassigned');
  }else if(mode==='submit'){
    if(s&&s.status!=='Draft')throw Error('This collaboration already has a submitted shipment.');
    requirePackingDetails(products,values.address_snapshot,values.owner_id);
    const patch={collaboration_id:c.id,status:'Ready',owner_id:values.owner_id,address_id:values.address_id||null,address_snapshot:values.address_snapshot};
    if(s)saved=await saveIfUnchanged('shipments',s,patch);
    else saved=await insertFirst(patch);
    before=s;entityType='shipments';summary='Submitted for shipping · '+values.owner_name;
  }else if(mode==='address'){
    if(s&&['Shipped','Delivered'].includes(s.status)&&!shippingAddressText(values.address_snapshot).trim())throw Error('Keep the recipient details for an existing shipment.');
    const patch={address_snapshot:values.address_snapshot,address_id:null};
    saved=s?await saveIfUnchanged('shipments',s,patch):await insertFirst({...patch,collaboration_id:c.id,status:'Draft',owner_id:null});
    before=s;entityType='shipments';summary='Recipient details updated';
  }else if(mode==='direct-status'){
    const patch=directShippingPatch(s,values);
    let snapshot=s?.address_snapshot;
    if(!shippingAddressText(snapshot).trim()){const addresses=await related('creator_addresses','creator_id',c.creator_id),address=addresses.find(a=>a.is_default)||addresses[0];snapshot=creatorAddressSnapshot(address||{});if(shippingAddressText(snapshot).trim())patch.address_snapshot=snapshot;}
    if(['Shipped','Delivered'].includes(patch.status))requirePackingDetails(products,snapshot,s?.owner_id);
    if(s&&Object.entries(patch).every(([key,value])=>JSON.stringify(s[key]??null)===JSON.stringify(value??null)))return{unchanged:true};
    saved=s?await saveIfUnchanged('shipments',s,patch):await insertFirst({...patch,collaboration_id:c.id,address_snapshot:snapshot||{}});
    before=s;entityType='shipments';summary='Shipping status: '+values.status;
  }else if(mode==='tracking'){
    const patch={};for(const key of ['carrier','tracking_number'])if(Object.hasOwn(values,key))patch[key]=String(values[key]||'').trim()||null;
    if(patch.tracking_number&&['Draft','Ready'].includes(s?.status||'Draft')){let snapshot=s?.address_snapshot;if(!shippingAddressText(snapshot).trim()){const addresses=await related('creator_addresses','creator_id',c.creator_id);snapshot=creatorAddressSnapshot(addresses.find(a=>a.is_default)||addresses[0]||{});}requirePackingDetails(products,snapshot,s?.owner_id);Object.assign(patch,{status:'Shipped',shipped_at:s?.shipped_at||new Date().toISOString(),address_snapshot:snapshot});}
    if(!Object.keys(patch).length||Object.entries(patch).every(([key,value])=>(s?.[key]??null)===value))return{unchanged:true};
    saved=s?await saveIfUnchanged('shipments',s,patch):await insertFirst({status:'Draft',...patch,collaboration_id:c.id,address_snapshot:{}});
    before=s;entityType='shipments';summary='Tracking updated';
  }else if(mode==='shipping-owner'&&!s){
    if(!values.owner_id)throw Error('Choose a shipping owner.');
    saved=await insertFirst({collaboration_id:c.id,status:'Draft',owner_id:values.owner_id,address_snapshot:{}});
    before=null;entityType='shipments';summary='Shipping owner: Unassigned → '+values.owner_name;
  }else{
    if(!s)throw Error('Submit this collaboration for shipping first.');
    let patch;
    if(mode==='shipping-owner'){
      if(values.owner_id===s.owner_id)return{unchanged:true};
      if(!values.owner_id)throw Error('Choose a shipping owner.');
      patch={owner_id:values.owner_id};summary='Shipping owner: '+(values.previous_owner_name||s.owner_id||'Unassigned')+' → '+values.owner_name;
    }else if(mode==='status'){
      patch=shippingStatusPatch(s,values.status,values);if(!patch)return{unchanged:true};
      if(values.status==='Shipped'){requirePackingDetails(products,s.address_snapshot,s.owner_id);summary='Shipped · '+(values.owner_name||'Assigned owner');}else summary='Marked delivered';
    }else throw Error('Unknown handoff action.');
    saved=await saveIfUnchanged('shipments',s,patch);before=s;entityType='shipments';
  }
  let activityWarning=false,stageWarning=false;
  try{await logActivity({entityType,entityId:saved.id,creatorId:c.creator_id,collaborationId:c.id,action:'Handoff: '+summary,before,after:saved,note:''});}catch{activityWarning=true;}
  if(entityType==='shipments')try{await syncCollaborationStageForRecord('shipments',saved);}catch{stageWarning=true;}
  return{saved,activityWarning,stageWarning};
}
export async function remove(table,id){
  if(demoMode){const rows=demo[table]||[],index=rows.findIndex(row=>row.id===id);if(index>=0)rows.splice(index,1);return}
  await request(`${table}?id=eq.${encodeURIComponent(id)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}});
}
export async function count(table,filters={}){
  if(demoMode)return localRows(table,{pageSize:Number.MAX_SAFE_INTEGER,filters}).count;
  const q=new URLSearchParams({select:'id',limit:'1',archived_at:'is.null'});Object.entries(filters).forEach(([k,v])=>q.set(k,`eq.${v}`));const result=await request(`${table}?${q}`,{headers:{Prefer:'count=exact'}});return result.count||0;
}
export async function collaborationPage(options={}){
  if(demoMode){let rows=demo.collaborations.map(row=>hydrateCollaboration(row));if(options.selectedIds)rows=rows.filter(r=>options.selectedIds.includes(r.id));const{page=1,pageSize=50,search='',filters={},sort='updated_at.desc'}=options;if(search){const needle=search.toLowerCase();rows=rows.filter(row=>JSON.stringify(row).toLowerCase().includes(needle))}Object.entries(filters).filter(([,v])=>v!==''&&v!=null).forEach(([key,value])=>{rows=rows.filter(row=>key==='shipping_owner_id'?(value==='__unassigned__'?!latestShipment(row.shipments)?.owner_id:latestShipment(row.shipments)?.owner_id===value):key==='shipping_status'?(value==='Pending'?!['Shipped','Delivered'].includes(latestShipment(row.shipments)?.status):latestShipment(row.shipments)?.status===value):key==='product_id'?row.collaboration_products.some(item=>item.product_id===value):String(row[key]??'')===String(value))});const[field,direction]=sort.split('.');rows.sort((a,b)=>String(a[field]||'').localeCompare(String(b[field]||''))*(direction==='asc'?1:-1));return{data:rows.slice((page-1)*pageSize,page*pageSize),count:rows.length}}
  const {shipping_owner_id='',shipping_status='',...baseFilters}=options.filters||{};
  let shippingQuery='';
  if(shipping_owner_id||shipping_status){
    const shipments=await allActiveRows('shipments'),byCollaboration=new Map();
    for(const s of shipments){const group=byCollaboration.get(s.collaboration_id)||[];group.push(s);byCollaboration.set(s.collaboration_id,group);}
    const latest=[...byCollaboration.values()].map(latestShipment).filter(Boolean),matches=s=>(!shipping_owner_id||(shipping_owner_id==='__unassigned__'?!s.owner_id:s.owner_id===shipping_owner_id))&&(!shipping_status||(shipping_status==='Pending'?!['Shipped','Delivered'].includes(s.status):s.status===shipping_status));
    const includesMissing=(!shipping_owner_id||shipping_owner_id==='__unassigned__')&&(!shipping_status||shipping_status==='Pending');
    const ids=latest.filter(s=>includesMissing?!matches(s):matches(s)).map(s=>s.collaboration_id);
    if(!includesMissing&&!ids.length)return{data:[],count:0};
    if(ids.length)shippingQuery='&id='+(includesMissing?'not.in.':'in.')+'('+[...new Set(ids)].join(',')+')';
  }
  const query=encodeListQuery({...options,filters:baseFilters,searchFields:['collaboration_code','collaboration_name','creator_name','creator_handle','campaign_name','product_names']});
  const selectionQuery=options.selectedIds?'&id=in.('+options.selectedIds.join(',')+')':'';
  const result=await request(`collaboration_directory?${query}${shippingQuery}${selectionQuery}`,{headers:{Prefer:'count=exact'}});
  if(result.data?.length){
    const items=[];
    for(let start=0;start<result.data.length;start+=100){const ids=result.data.slice(start,start+100).map(row=>row.id),page=await request(`collaboration_products?collaboration_id=in.(${ids.join(',')})&archived_at=is.null&select=collaboration_id,product_id,quantity,product:products(id,sku,name,category)&order=created_at.asc,id.asc&limit=1000`);items.push(...(page.data||[]))}
    const shipments=[];
    for(let start=0;start<result.data.length;start+=100){const ids=result.data.slice(start,start+100).map(row=>row.id),page=await request(`shipments?collaboration_id=in.(${ids.join(',')})&archived_at=is.null&select=id,collaboration_id,status,owner_id,address_snapshot,carrier,tracking_number,tracking_url,created_at,updated_at&limit=1000`);shipments.push(...(page.data||[]));}
    const addresses=[],publications=[];
    for(let start=0;start<result.data.length;start+=75){
      const chunk=result.data.slice(start,start+75),ids=chunk.map(r=>r.id),creatorIds=[...new Set(chunk.map(r=>r.creator_id))];
      for(const [table,target,filter,select]of [
        ['creator_addresses',addresses,'creator_id=in.('+creatorIds.join(',')+')','id,creator_id,is_default,full_address,recipient_name,phone,country,created_at'],
        ['publications',publications,'collaboration_id=in.('+ids.join(',')+')','id,collaboration_id,url,status,published_at,created_at']]){
        for(let offset=0;;offset+=500){const r=await request(table+'?'+filter+'&archived_at=is.null&select='+select+'&order=created_at.desc,id.desc&limit=500&offset='+offset);target.push(...r.data);if(r.data.length<500)break;}
      }
    }
    result.data=result.data.map(row=>{const available=addresses.filter(a=>a.creator_id===row.creator_id),address=available.find(a=>a.is_default)||available[0];return{...row,collaboration_products:items.filter(item=>item.collaboration_id===row.id),shipments:shipments.filter(item=>item.collaboration_id===row.id),creator_shipping_address:creatorAddressSnapshot(address||{}),publications:publications.filter(item=>item.collaboration_id===row.id)};});
  }
  return result;
}
function hydrateCollaboration(row){const creator=demo.creators.find(c=>c.id===row.creator_id),creator_account=demo.creator_accounts.find(x=>x.creator_id===row.creator_id&&x.is_primary)||demo.creator_accounts.find(x=>x.creator_id===row.creator_id);return{...row,creator_shipping_address:creatorAddressSnapshot(demo.creator_addresses.find(a=>a.creator_id===row.creator_id&&a.is_default)||demo.creator_addresses.find(a=>a.creator_id===row.creator_id)||{}),publications:demo.publications.filter(p=>p.collaboration_id===row.id&&!p.archived_at),creator,creator_account,creator_name:creator?.display_name,creator_handle:creator_account?.handle,creator_profile_url:creator_account?.profile_url,campaign:demo.campaigns.find(c=>c.id===row.campaign_id),collaboration_products:demo.collaboration_products.filter(x=>x.collaboration_id===row.id&&!x.archived_at).map(x=>({...x,product:x.product||demo.products.find(p=>p.id===x.product_id)})),shipments:demo.shipments.filter(x=>x.collaboration_id===row.id),deliverables:demo.deliverables.filter(x=>x.collaboration_id===row.id)}}
export async function creatorPage(options={}){
  options={...options,search:creatorSearch(options.search)};
  if(demoMode){let rows=demo.creators.map(row=>hydrateCreator(row));const{page=1,pageSize=50,search='',filters={},sort='updated_at.desc'}=options;if(search){const needle=search.toLowerCase();rows=rows.filter(row=>JSON.stringify(row).toLowerCase().includes(needle))}const{created_from,created_to,owner_id,...exactFilters}=filters;Object.entries(exactFilters).filter(([,value])=>value!==''&&value!=null).forEach(([key,value])=>rows=rows.filter(row=>String(row[key]??'')===String(value)));if(owner_id==='__unassigned__')rows=rows.filter(row=>row.owner_id==null);else if(owner_id)rows=rows.filter(row=>String(row.owner_id??'')===String(owner_id));if(created_from)rows=rows.filter(row=>new Date(row.created_at)>=new Date(`${created_from}T00:00:00Z`));if(created_to){const end=new Date(`${created_to}T00:00:00Z`);end.setUTCDate(end.getUTCDate()+1);rows=rows.filter(row=>new Date(row.created_at)<end)}rows=sortCreatorRows(rows,sort);return{data:rows.slice((page-1)*pageSize,page*pageSize),count:rows.length}}
  const query=encodeListQuery({...options,select:'*',searchFields:['display_name','nickname','contact_email','creator_code','primary_handle','location']});
  const result=await request(`creator_directory?${query}`,{headers:{Prefer:'count=exact'}});
  if(options.includeFollowers&&result.data?.length)result.data=await attachPrimaryFollowers(result.data);
  return result;
}
async function attachPrimaryFollowers(rows){
  const accounts=[];
  for(let start=0;start<rows.length;start+=100){
    const ids=rows.slice(start,start+100).map(row=>row.id);
    for(let offset=0;;offset+=500){
      const result=await request(`creator_accounts?select=id,creator_id,handle,platform,followers&creator_id=in.(${ids.join(',')})&archived_at=is.null&order=id.asc&limit=500&offset=${offset}`);
      accounts.push(...(result.data||[]));if(!result.data||result.data.length<500)break;
    }
  }
  return rows.map(row=>({...row,primary_followers:accounts.find(account=>account.creator_id===row.id&&account.handle===row.primary_handle&&account.platform===row.primary_platform)?.followers??null}));
}
function sortCreatorRows(rows,sort){const[field,direction]=sort.split('.'),factor=direction==='asc'?1:-1;return rows.sort((a,b)=>{const left=a[field],right=b[field];if((left==null||left==='')&&(right==null||right===''))return 0;if(left==null||left==='')return 1;if(right==null||right==='')return-1;const compared=typeof left==='number'&&typeof right==='number'?left-right:String(left).localeCompare(String(right),undefined,{numeric:true,sensitivity:'base'});return compared*factor})}
function hydrateCreator(row){const creator_accounts=demo.creator_accounts.filter(x=>x.creator_id===row.id),outreach_records=demo.outreach_records.filter(x=>x.creator_id===row.id).slice(0,1),collaborations=demo.collaborations.filter(x=>x.creator_id===row.id),account=creator_accounts.find(x=>x.is_primary)||creator_accounts[0],outreach=outreach_records[0];return{...row,creator_accounts,outreach_records,collaborations,primary_followers:account?.followers??null,primary_handle:account?.handle||null,primary_platform:account?.platform||null,primary_profile_url:account?.profile_url||null,outreach_status:outreach?.status||'Not Contacted',last_contact_at:outreach?.last_contact_at||null,next_follow_up_at:outreach?.next_follow_up_at||null,collaboration_count:collaborations.length}}
export async function referenceData(){
  if(demoMode)return{owners:demo.owners,campaigns:demo.campaigns,products:demo.products.filter(isSingleProduct)};
  const[owners,campaigns,products]=await Promise.all([list('crm_users',{pageSize:100,sort:'display_name.asc'}),list('campaigns',{pageSize:100,sort:'name.asc'}),list('products',{pageSize:500,sort:'name.asc'})]);
  return{owners:owners.data.filter(x=>!x.archived_at).map(x=>({...x,name:x.display_name||x.email||'Team member'})),campaigns:campaigns.data,products:products.data.filter(isSingleProduct)};
}
function isSingleProduct(product){return product.category!=='Set'&&!/-SET$/i.test(product.sku||'')}
export async function creatorChoices(search=''){
  if(demoMode)return demo.creators.filter(row=>!search||JSON.stringify(row).toLowerCase().includes(search.toLowerCase())).slice(0,1000);
  return creatorPage({pageSize:1000,search,sort:'display_name.asc'}).then(result=>result.data);
}
export function normalizeCreatorHandle(value){return instagramHandle(value)}
function importKey(platform,handle){return accountKey({platform,handle})}
function nonEmpty(record){return Object.fromEntries(Object.entries(record||{}).filter(([,value])=>value!==''&&value!=null))}
export async function existingCreatorAccounts(){
  if(demoMode)return demo.creator_accounts.map(row=>({...row}));
  const rows=[];
  for(let offset=0;;offset+=500){const{data}=await request(`creator_accounts?select=id,creator_id,platform,handle,profile_url,followers,is_primary,link_status,archived_at&order=id.asc&limit=500&offset=${offset}`);rows.push(...(data||[]));if(!data||data.length<500)return rows}
}
export async function findCreatorDuplicates(value){
  const key=accountKey({handle:value});if(!key)return[];
  const accounts=(await existingCreatorAccounts()).filter(a=>accountKey(a)===key);
  const ids=[...new Set(accounts.map(a=>a.creator_id))];
  return Promise.all(ids.map(async id=>{const creator=await getOne('creators',id),outreach=(await related('outreach_records','creator_id',id))[0];const ownerId=creator?.owner_id||outreach?.owner_id;const owner=ownerId?await getOne('crm_users',ownerId):null;return{creator,owner:owner?.display_name||'Unassigned',status:outreach?.status||'Not Contacted',lastContact:outreach?.last_contact_at,archived:!!creator?.archived_at||accounts.some(a=>a.creator_id===id&&a.archived_at)}}));
}
export async function createCreatorWithPrimaryAccount({creator={},account={}}={}){
  const handle=validateInstagramAccount(account);
  if(!handle)throw new Error('Instagram Handle is required.');
  const existing=await existingCreatorAccounts();
  const duplicate=existing.find(item=>accountKey(item)===accountKey({handle}));
  if(duplicate)throw new Error(`@${handle} is already in Creator database.`);
  const ownerId=creator.owner_id||null;
  let savedCreator=null,savedAccount=null,savedOutreach=null;
  try{
    savedCreator=await save('creators',{...creator,handle,display_name:String(creator.display_name||'').trim()||handle,nickname:String(creator.nickname||'').trim()||handle,relationship_status:creator.relationship_status||'New',owner_id:ownerId});
    savedAccount=await save('creator_accounts',{creator_id:savedCreator.id,platform:'Instagram',handle,profile_url:String(account.profile_url||'').trim()||`https://www.instagram.com/${handle}/`,is_primary:true,link_status:'Not checked',owner_id:ownerId});
    savedOutreach=await save('outreach_records',{creator_id:savedCreator.id,status:'Not Contacted',channel:'Instagram DM',owner_id:ownerId});
    return savedCreator;
  }catch(error){
    if(savedOutreach?.id)try{await remove('outreach_records',savedOutreach.id)}catch{}
    if(savedAccount?.id)try{await remove('creator_accounts',savedAccount.id)}catch{}
    if(savedCreator?.id)try{await remove('creators',savedCreator.id)}catch{}
    throw error;
  }
}
export async function saveCreatorAccount(record={}){
  const handle=String(record.platform||'Instagram').toLowerCase()==='instagram'?validateInstagramAccount(record):String(record.handle||'').trim().replace(/^@/,'');
  if(!handle)throw new Error('Account Handle is required.');
  const key=accountKey({...record,handle});
  if((await existingCreatorAccounts()).some(a=>a.id!==record.id&&accountKey(a)===key))throw new Error(`@${handle} is already in Creator database.`);
  const previous=record.id?await getOne('creator_accounts',record.id):null;
  const saved=await save('creator_accounts',{...record,handle});
  if(!saved.is_primary)return saved;
  try{await save('creators',{id:saved.creator_id,handle});return saved}
  catch(error){
    try{if(previous)await save('creator_accounts',previous);else await remove('creator_accounts',saved.id)}
    catch(rollbackError){console.error('Creator account rollback failed after legacy handle sync failure',rollbackError);throw new Error('The account was saved, but the creator handle could not be synchronized and automatic rollback failed. Refresh before editing again.')}
    throw error;
  }
}
export async function importCreators(rows,mode='skip'){
  const existing=await existingCreatorAccounts(),byKey=new Map(existing.map(account=>[importKey(account.platform,account.handle),account]));
  const result={created:0,updated:0,skipped:0,errors:[]},seen=new Set();
  for(const row of rows){
    if(row.error){result.errors.push({row:row.row,message:row.error});continue}
    try{if(String(row.account.platform||'Instagram').toLowerCase()==='instagram')validateInstagramAccount(row.account)}catch(error){result.errors.push({row:row.row,message:error.message});continue}
    const handle=String(row.account.platform||'Instagram').toLowerCase()==='instagram'?normalizeCreatorHandle(row.account.handle||row.account.profile_url):String(row.account.handle||'').trim().replace(/^@/,''),key=importKey(row.account.platform,handle),match=byKey.get(key);
    if(!key){result.errors.push({row:row.row,message:'Enter a valid account handle or Instagram profile URL.'});continue}
    if(seen.has(key)||match?.archived_at){result.skipped++;continue}seen.add(key);
    if(match&&mode==='skip'){result.skipped++;continue}
    try{
      if(match){
        await save('creators',{id:match.creator_id,...nonEmpty(row.creator)});
        const account=await saveCreatorAccount({id:match.id,...nonEmpty(row.account),handle});byKey.set(key,account);result.updated++;continue;
      }
      let creator,account;
      try{
        creator=await save('creators',{...nonEmpty(row.creator),handle,display_name:row.creator.display_name||handle,nickname:row.creator.nickname||handle,relationship_status:'New'});
        account=await save('creator_accounts',{...nonEmpty(row.account),handle,creator_id:creator.id,is_primary:true,link_status:row.account.link_status||'Not checked'});
        await save('outreach_records',{creator_id:creator.id,status:'Not Contacted',channel:String(row.account.platform||'Instagram').toLowerCase()==='instagram'?'Instagram DM':row.account.platform});
        byKey.set(key,account);result.created++;
      }catch(error){if(account?.id)try{await remove('creator_accounts',account.id)}catch{}if(creator?.id)try{await remove('creators',creator.id)}catch{}throw error}
    }catch(error){result.errors.push({row:row.row,message:error.message||String(error)})}
  }
  return result;
}
export async function createOrderForCreator(creatorId,ownerId=null,details={}){
  if(!creatorId)throw new Error('Choose a creator before creating an order.');
  return save('collaborations',{type:'Seeding',stage:'Confirmed — Awaiting Details',rights_status:'Not Discussed',payment_status:'Gifted',owner_id:ownerId||null,start_date:new Date().toISOString().slice(0,10),is_repeat:false,...normalizeWritePayload(details,'collaborations'),id:undefined,creator_id:creatorId},orderCreationPermit);
}
export async function createCollaborationFromOutreach(){
  throw new Error('Use + Order to create an order. Changing outreach status does not create orders.');
}
export async function cancelCollaboration(record,reason){
  const cancelledOn=new Date().toISOString().slice(0,10),note=`Cancelled ${cancelledOn}: ${reason.trim()}`,notes=[record.notes,note].filter(Boolean).join('\n');
  const saved=await save('collaborations',{id:record.id,stage:'Closed',notes});
  let activityWarning=false;
  try{await logActivity({entityType:'collaboration',entityId:record.id,creatorId:record.creator_id,collaborationId:record.id,action:'Cancelled',before:record,after:saved,note:reason.trim()})}catch(error){activityWarning=true;console.error('Activity log failed after collaboration cancellation',error)}
  return{record:saved,activityWarning};
}
export async function deleteErroneousCollaboration(record,reason){
  const relatedRows=await Promise.all(['shipments','deliverables','publications','assets'].map(table=>related(table,'collaboration_id',record.id)));
  const labels=['shipment','deliverable','publication','asset'],blockers=relatedRows.flatMap((rows,index)=>rows.length?[`${rows.length} ${labels[index]}${rows.length===1?'':'s'}`]:[]);
  if(blockers.length)throw new Error(`Permanent deletion is blocked because this record has ${blockers.join(', ')}. Cancel it instead so its history stays intact.`);
  const outreachRows=await related('outreach_records','converted_collaboration_id',record.id);
  for(const row of outreachRows)await save('outreach_records',{id:row.id,converted_collaboration_id:null,status:row.status==='Converted'?'Awaiting Reply':row.status});
  await logActivity({entityType:'collaboration_deletion',entityId:record.id,creatorId:record.creator_id,action:'Erroneous record permanently deleted',before:record,note:reason.trim()});
  await remove('collaborations',record.id);
}
export async function bulkUpdateCreators(ids,patch){
  const{outreach_status,...creatorPatch}=patch;
  if(Object.keys(creatorPatch).length){if(demoMode){for(const id of ids)await save('creators',{id,...creatorPatch})}else for(let index=0;index<ids.length;index+=100){const chunk=ids.slice(index,index+100);await request(`creators?id=in.(${chunk.join(',')})`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify(creatorPatch)})}}
  if(outreach_status)for(const id of ids){const latest=(await related('outreach_records','creator_id',id))[0];await save('outreach_records',latest?{id:latest.id,status:outreach_status}:{creator_id:id,status:outreach_status,channel:'Instagram DM',owner_id:creatorPatch.owner_id||null})}
}
export async function logActivity({entityType,entityId,creatorId=null,collaborationId=null,action,before=null,after=null,note=''}){
  return save('activity_logs',{entity_type:entityType,entity_id:entityId,creator_id:creatorId,collaboration_id:collaborationId,action,before_data:before,after_data:after,note});
}
const WORKFLOW_STAGE_ORDER=['Confirmed — Awaiting Details','Ready to Fulfill','In Fulfillment','Delivered','Content in Progress','Published','Completed'];
function workflowTarget(table,record={}){
  if(table==='publications'&&record.url&&record.status==='Published')return'Published';
  if(table==='deliverables'&&record.status==='Published')return'Published';
  if(table==='deliverables'&&['Draft Received','Revision Requested','Approved'].includes(record.status))return'Content in Progress';
  if(table==='shipments'&&record.status==='Delivered')return'Delivered';
  if(table==='shipments'&&record.status==='Shipped')return'In Fulfillment';
  if(table==='shipments'&&record.status==='Ready')return'Ready to Fulfill';
  return null;
}
export async function syncCollaborationStageForRecord(table,record={}){
  const targetStage=workflowTarget(table,record),collaborationId=record.collaboration_id;
  if(!targetStage||!collaborationId)return{record:null,changed:false,targetStage:null};
  const current=await getOne('collaborations',collaborationId);
  if(!current||['Closed','Completed'].includes(current.stage))return{record:current,changed:false,targetStage};
  const currentRank=WORKFLOW_STAGE_ORDER.indexOf(current.stage),targetRank=WORKFLOW_STAGE_ORDER.indexOf(targetStage);
  if(currentRank>=targetRank)return{record:current,changed:false,targetStage};
  return{record:await saveIfUnchanged('collaborations',current,{stage:targetStage}),changed:true,targetStage};
}
export async function syncCollaborationProducts(collaborationId,productIds,ownerId=null){
  const quantities=new Map();
  for(const item of productIds||[]){
    const id=typeof item==='string'?item:item?.product_id;if(!id)continue;
    const quantity=typeof item==='string'?null:Number(item.quantity);
    if(quantity!==null&&(!Number.isSafeInteger(quantity)||quantity<1||quantity>2147483647))throw new Error('Quantity must be a whole number of at least 1.');
    if(quantities.has(id))throw new Error('Select each SKU only once and use its quantity.');
    quantities.set(id,quantity);
  }
  const selected=[...quantities.keys()];
  let rows;
  if(demoMode)rows=(demo.collaboration_products||[]).filter(row=>row.collaboration_id===collaborationId);
  else{const result=await request(`collaboration_products?collaboration_id=eq.${encodeURIComponent(collaborationId)}&select=*`);rows=result.data||[]}
  const byProduct=new Map(rows.map(row=>[row.product_id,row]));
  for(const row of rows){
    const active=selected.includes(row.product_id);
    const quantity=quantities.get(row.product_id)??row.quantity??1;
    if(active&&(row.archived_at||quantity!==row.quantity))await save('collaboration_products',{id:row.id,archived_at:null,quantity,owner_id:row.owner_id||ownerId});
    if(!active&&!row.archived_at)await archive('collaboration_products',row.id);
  }
  for(const productId of selected){
    if(byProduct.has(productId))continue;
    const payload={collaboration_id:collaborationId,product_id:productId,quantity:quantities.get(productId)??1,is_primary:false,owner_id:ownerId};
    if(demoMode)payload.product=demo.products.find(product=>product.id===productId)||null;
    await save('collaboration_products',payload);
  }
  return related('collaboration_products','collaboration_id',collaborationId,'*,product:products(id,sku,name,category)');
}
export async function dashboardCounts(){
  if(demoMode)return summarizeDashboard({totalCreators:demo.creators.length,outreach:demo.outreach_records,collaborations:demo.collaborations,shipments:demo.shipments,deliverables:demo.deliverables,publications:demo.publications,collaborationProducts:demo.collaboration_products});
  const[totalCreators,outreach,collaborations,shipments,deliverables,publications,collaborationProducts]=await Promise.all([
    count('creators'),
    dashboardRows('outreach_records','creator_id,status,last_contact_at,updated_at,created_at','updated_at.desc'),
    dashboardRows('collaborations','id,creator_id,stage,updated_at,created_at','updated_at.desc'),
    dashboardRows('shipments','id,collaboration_id,status,updated_at,created_at','updated_at.desc'),
    dashboardRows('deliverables','id,collaboration_id,status,due_at,updated_at,created_at','updated_at.desc'),
    dashboardRows('publications','id,collaboration_id,status,published_at,updated_at,created_at','updated_at.desc'),
    dashboardRows('collaboration_products','collaboration_id,product_id,product:products(id,name,sku,category)','created_at.desc')
  ]);
  return summarizeDashboard({totalCreators,outreach,collaborations,shipments,deliverables,publications,collaborationProducts});
}
async function dashboardRows(table,select,order){const{data}=await request(`${table}?select=${encodeURIComponent(select)}&archived_at=is.null&order=${order}&limit=5000`);return data||[]}
function summarizeDashboard({totalCreators,outreach=[],collaborations=[],shipments=[],deliverables=[],publications=[],collaborationProducts=[]}){
  const inactiveStages=new Set(['Cancelled','Closed']),activeCollaborations=collaborations.filter(row=>!inactiveStages.has(row.stage)),activeIds=new Set(activeCollaborations.map(row=>row.id));
  shipments=shipments.filter(row=>activeIds.has(row.collaboration_id));deliverables=deliverables.filter(row=>activeIds.has(row.collaboration_id));publications=publications.filter(row=>activeIds.has(row.collaboration_id));collaborationProducts=collaborationProducts.filter(row=>activeIds.has(row.collaboration_id));
  const latestOutreach=new Map();
  [...outreach].sort((a,b)=>stamp(b)-stamp(a)).forEach(row=>{if(!latestOutreach.has(row.creator_id))latestOutreach.set(row.creator_id,row)});
  const outreachRows=[...latestOutreach.values()],contacted=new Set(outreach.filter(row=>row.creator_id&&row.status&&row.status!=='Not Contacted').map(row=>row.creator_id));
  const repliedStatuses=new Set(['Replied','Negotiating','Converted']),replied=new Set(outreach.filter(row=>row.creator_id&&repliedStatuses.has(row.status)).map(row=>row.creator_id));
  const collaborationCreators=new Set(activeCollaborations.map(row=>row.creator_id).filter(Boolean)),collaborationIds=activeIds;
  // Funnel evidence is cumulative: confirmed collaboration implies reply and contact.
  // A later follow-up must not erase an earlier reply; repeat rounds count once.
  collaborationCreators.forEach(id=>replied.add(id));
  replied.forEach(id=>contacted.add(id));
  const latestShipment=new Map();
  [...shipments].sort((a,b)=>stamp(b)-stamp(a)).forEach(row=>{if(!latestShipment.has(row.collaboration_id))latestShipment.set(row.collaboration_id,row)});
  const shipmentRows=[...latestShipment.values()],shippedIds=new Set(shipmentRows.filter(row=>['Shipped','Delivered'].includes(row.status)).map(row=>row.collaboration_id)),deliveredIds=new Set(shipmentRows.filter(row=>row.status==='Delivered').map(row=>row.collaboration_id));
  const publishedIds=new Set(publications.filter(row=>row.status==='Published').map(row=>row.collaboration_id));
  activeCollaborations.filter(row=>['Published','Completed'].includes(row.stage)).forEach(row=>publishedIds.add(row.id));
  const productMix=new Map();
  collaborationProducts.forEach(row=>{const name=row.product?.name||row.product_id||'Unknown product';productMix.set(name,(productMix.get(name)||0)+1)});
  const pipeline=[
    ['Not Contacted',Math.max(0,totalCreators-contacted.size)],
    ['DM / Follow-up',outreachRows.filter(row=>['Contacted','Awaiting Reply','Follow-up Due','No Response'].includes(row.status)).length],
    ['Replied',outreachRows.filter(row=>row.status==='Replied').length],
    ['Negotiating',outreachRows.filter(row=>row.status==='Negotiating').length],
    ['Ready to fulfill',activeCollaborations.filter(row=>row.stage==='Ready to Fulfill').length],
    ['Shipped',shipmentRows.filter(row=>row.status==='Shipped').length],
    ['Delivered',deliveredIds.size],
    ['Published',publishedIds.size]
  ];
  const awaitingDetails=activeCollaborations.filter(row=>row.stage==='Confirmed — Awaiting Details').length;
  const readyIds=new Set([
    ...activeCollaborations.filter(row=>row.stage==='Ready to Fulfill').map(row=>row.id),
    ...shipmentRows.filter(row=>row.status==='Ready').map(row=>row.collaboration_id)
  ]),ready=readyIds.size;
  const deliveredPendingPost=[...deliveredIds].filter(id=>!publishedIds.has(id)).length;
  return{
    totalCreators,notContacted:pipeline[0][1],followUps:outreachRows.filter(row=>row.status==='Follow-up Due').length,negotiating:pipeline[3][1],ready,
    shipped:shipmentRows.filter(row=>row.status==='Shipped').length,delivered:deliveredIds.size,contentDue:deliverables.filter(row=>row.status==='Pending').length,published:publishedIds.size,
    awaitingDetails,deliveredPendingPost,pipeline,productMix:[...productMix.entries()].sort((a,b)=>b[1]-a[1]),
    rates:{
      reply:rate(replied.size,contacted.size),
      collaboration:rate(collaborationCreators.size,replied.size),
      shipping:rate(shippedIds.size,collaborationIds.size),
      post:rate(publishedIds.size,collaborationIds.size)
    }
  };
}
function stamp(row){return new Date(row.updated_at||row.last_contact_at||row.created_at||0).valueOf()||0}
function rate(numerator,denominator){return{numerator,denominator,percent:denominator?Math.round(numerator/denominator*100):0}}
export function exportRows(filename,rows){if(!rows.length)return;const keys=[...new Set(rows.flatMap(Object.keys))].filter(key=>!['creator_accounts','outreach_records','collaborations','creator','campaign','collaboration_products','shipments','deliverables','publications','creator_shipping_address'].includes(key));const csv=[keys.join(','),...rows.map(row=>keys.map(key=>`"${String(Array.isArray(row[key])?row[key].join('|'):row[key]??'').replaceAll('"','""')}"`).join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url)}
export async function exportCreatorResults(options={}){
 if(!Object.hasOwn(options,'selectedIds'))return exportPaged('matchmate-creators.csv',creatorPage,options);
 const ids=[...new Set(options.selectedIds||[])];if(!ids.length)throw Error('Select at least one creator.');
 if(!demoMode&&ids.some(id=>!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)))throw Error('Invalid creator selection. Clear the selection and try again.');
 const rows=[];
 if(demoMode){for(const id of ids){const row=demo.creators.find(c=>c.id===id&&!c.archived_at);if(row)rows.push(hydrateCreator(row));}}
 else for(let start=0;start<ids.length;start+=100){const chunk=ids.slice(start,start+100),query=new URLSearchParams({select:'*',id:'in.('+chunk.join(',')+')',limit:String(chunk.length)});const result=await request('creator_directory?'+query);rows.push(...(result.data||[]));}
 const byId=new Map(rows.filter(row=>ids.includes(row.id)).map(row=>[row.id,row]));
 if(ids.some(id=>!byId.has(id)))throw Error('Some selected creators are no longer available. Refresh and reselect; no file was downloaded.');
 const selected=ids.map(id=>byId.get(id)),complete=demoMode?selected:await attachPrimaryFollowers(selected);
 // CSV cells beginning with formula characters must remain text in spreadsheet apps.
 const safe=complete.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key,typeof value==='string'&&/^[\s]*[=+@-]/.test(value)?"'"+value:value])));
 exportRows('matchmate-selected-creators-'+ids.length+'.csv',safe);return ids.length;
}
export async function selectedCollaborationRows(selectedIds){
 const ids=[...new Set(selectedIds||[])];if(!ids.length)throw Error('Select at least one collaboration.');
 if(!demoMode&&ids.some(id=>!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)))throw Error('Invalid collaboration selection. Refresh and reselect.');
 const rows=[];for(let i=0;i<ids.length;i+=75){const result=await collaborationPage({selectedIds:ids.slice(i,i+75),page:1,pageSize:75});rows.push(...result.data)}
 const byId=new Map(rows.filter(r=>ids.includes(r.id)&&!r.archived_at).map(r=>[r.id,r]));
 if(ids.some(id=>!byId.has(id)))throw Error('Some selected collaborations are no longer available. Refresh and reselect; no file was downloaded.');
 return ids.map(id=>byId.get(id));
}
export async function exportCollaborationResults(options={}){
 const rows=[];for(let page=1;;page++){const result=await collaborationPage({...options,page,pageSize:250});rows.push(...result.data);if(rows.length>=result.count||result.data.length<250)break;}
 if(rows.length)downloadCollaborationCsv(rows,options.owners||[],'matchmate-collaborations.csv');return rows.length;
}
async function exportPaged(filename,loader,options){const pageSize=500,rows=[];for(let page=1;page<=20;page++){const result=await loader({...options,page,pageSize});rows.push(...result.data);if(rows.length>=result.count||result.data.length<pageSize)break}exportRows(filename,rows);return rows.length}
