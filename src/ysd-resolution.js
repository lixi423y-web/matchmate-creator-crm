import {parseAddress,prepareAddress,enrichAddress,iso,postal} from './ysd-address.js?v=20261208-address1';
import {phoneNumber} from './ysd.js?v=20261208-address1';
export const addressFields=['name','country','state','city','street','zip','phone'];
// Bounded local resolution; never uploads contact data or changes a CRM record.
export async function resolveAddress(row,overrides={}){
 const text=prepareAddress(row.raw||''),provided=row.provided||{};
 const result=parseAddress(text,provided),sources={};
 for(const k of addressFields)if(result[k])sources[k]=provided[k]?'saved field':'recipient text';
 for(const k of addressFields)if(Object.hasOwn(overrides,k)){result[k]=String(overrides[k]).trim();result.issues=result.issues.filter(f=>f!==k);delete result.candidates[k];sources[k]='reviewed value';}
 const conflicts=new Set(result.issues),candidates={...result.candidates};
 for(let pass=0;pass<2;pass++){
   const before={...result};await enrichAddress(result);
   for(const k of addressFields)if(!before[k]&&result[k])sources[k]='postal locality index';
   if(!result.country)break;
   const retry=parseAddress(text,{country:result.country});
   for(const k of addressFields)if(!result[k]&&retry[k]&&!conflicts.has(k)&&!Object.hasOwn(overrides,k)){result[k]=retry[k];sources[k]='country-aware recipient text';}
   for(const k of retry.issues)if(!Object.hasOwn(overrides,k)){conflicts.add(k);candidates[k]=[...new Set([...(candidates[k]||[]),...(retry.candidates[k]||[])])];}
 }
 for(const k of addressFields)row[k]=result[k]||'';
 Object.assign(row,{issues:[...conflicts],candidates,sources,lookupUnavailable:!!result.lookupUnavailable});
 row.resolution=addressProblems(row);return row;
}
export function addressProblems(row){
 const problems=[];
 for(const field of addressFields){
   if(row.issues?.includes(field)){problems.push({field,kind:'conflict',values:row.candidates?.[field]||[],reason:'Different values were found. Choose the correct one.'});continue;}
   if(!String(row[field]||'').trim()){problems.push({field,kind:'missing',reason:row.lookupUnavailable&&['city','state','zip'].includes(field)?'Locality lookup is unavailable. Retry before entering this yourself.':'Not found in recipient details or locality data.'});continue;}
   try{if(field==='country'&&!iso(row.country))throw Error('Unrecognized country');if(field==='zip')postal(iso(row.country),row.zip);if(field==='phone')phoneNumber(iso(row.country),row.phone);if(['name','city','state'].includes(field)&&!/[\p{L}]/u.test(row[field]))throw Error('Not a valid '+field);if(field==='street'&&(/@|https?:\/\//i.test(row.street)||row.street.length<3))throw Error('Non-address text is present');}
   catch(error){problems.push({field,kind:'invalid',reason:error.message});}
 }
 return problems;
}
