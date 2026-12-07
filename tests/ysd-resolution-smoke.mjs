import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolveAddress,addressProblems} from '../src/ysd-resolution.js';
globalThis.fetch=async url=>new Response(await readFile(url));
const person='Example Recipient',street='25 Rue Exemple',city='Condat sur Vienne',zip='87920',phone='+33612345678';
const arrangements=[
 `${person}\n${street}\n${zip} ${city}\nFrance\n${phone}`,
 `${street}, ${zip} ${city}, France, ${person}, ${phone}`,
 `Phone: ${phone} | Name: ${person} | Address: ${street} | Postal code: ${zip} | City: ${city} | Country: France`,
 `Nom complet: ${person}\nAdresse: ${street}\nCode postal: ${zip}\nVille: ${city}\nPays: France\nTéléphone: ${phone}`,
 `姓名：${person}\n地址：${street}\n邮编：${zip}\n城市：${city}\n国家：法国\n电话：${phone}`,
 `${person}\n${street}\n${zip} ${city}\nMy phone:\n${phone}\nI will share on @synthetic.account`
];
for(const raw of arrangements){const row={raw,provided:{}};await resolveAddress(row);assert.deepEqual(addressProblems(row),[],raw);assert.equal(row.name,person);assert.equal(row.street,street);assert.equal(row.state,'Nouvelle-Aquitaine');assert.equal(row.raw,raw);}
const raw='Example Recipient 100 Example Ave North Hollywood CA 91601\n1-818-555-0123';const inline={raw,provided:{}};await resolveAddress(inline);assert.deepEqual(addressProblems(inline),[]);assert.equal(inline.city,'North Hollywood');assert.equal(inline.street,'100 Example Ave');
const missing={raw:'25 Rue Exemple\n87920 Condat sur Vienne\nFrance',provided:{}};await resolveAddress(missing);assert.deepEqual(addressProblems(missing).map(p=>p.field),['name','phone']);
await resolveAddress(missing,{name:person,phone});assert.deepEqual(addressProblems(missing),[]);assert.equal(missing.sources.name,'reviewed value');
const conflict={raw:arrangements[0]+'\nPhone: +33687654321',provided:{}};await resolveAddress(conflict);assert.deepEqual(conflict.issues,['phone']);assert.equal(conflict.candidates.phone.length,2);await resolveAddress(conflict,{phone});assert.deepEqual(addressProblems(conflict),[]);
const ambiguous={raw:'Name: Example Recipient\nAddress: Via Esempio 12\nCountry: Italy\nPostal code: 16030\nPhone: +393401234567',provided:{}};await resolveAddress(ambiguous);assert.ok(!ambiguous.city);assert.ok(addressProblems(ambiguous).some(p=>p.field==='city'));
const reverse={raw:`Name: ${person}\nAddress: ${street}\nCity: Condat-sur-Vienne\nCountry: France\nPhone: ${phone}`,provided:{}};await resolveAddress(reverse);assert.equal(reverse.zip,'87920');assert.deepEqual(addressProblems(reverse),[]);
console.log('PASS: reordered and inline text, multilingual labels, same-batch missing-field completion, independent conflicts, ambiguous locality, reverse locality lookup and source preservation');
const localFetch=globalThis.fetch;globalThis.fetch=async()=>{throw Error('offline')};
const offline={raw:'Name: Example Recipient\nAddress: 12 Beispielstrasse\nPostal code: 10115\nCity: Berlin\nCountry: Germany\nPhone: +493012345678',provided:{}};await resolveAddress(offline);assert.equal(offline.lookupUnavailable,true);assert.ok(addressProblems(offline).find(p=>p.field==='state').reason.includes('unavailable'));globalThis.fetch=localFetch;await resolveAddress(offline);assert.ok(offline.state);assert.deepEqual(addressProblems(offline),[]);
console.log('PASS: failed lookup is explicit and retryable, never cached as a successful empty result');
