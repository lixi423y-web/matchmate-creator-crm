import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseAddress,enrichAddress} from '../src/ysd-address.js';
import {phoneNumber} from '../src/ysd.js';
globalThis.fetch=async url=>new Response(await readFile(url));
const cases=[
 ['100 Example Road, Grafton OH 44044, Test Person 440-555-0123',['Test Person','100 Example Road','Grafton','OH','US','44044','+14405550123']],
 ['Sample Recipient\n100 Example Ave North Hollywood CA 91601\n1-818-555-0123',['Sample Recipient','100 Example Ave','North Hollywood','CA','US','91601','+18185550123']],
 ['Full name: Sample Recipient\nAddress: 25 Rue Exemple\nPostal code: 87920\nCity: Condat sur Vienne\nCountry: France 🇫🇷\nnumber: +33 6 12 34 56 78',['Sample Recipient','25 Rue Exemple','Condat sur Vienne','Nouvelle-Aquitaine','FR','87920','+33612345678']],
 ['Sample Recipient\n1 rue Exemple\n75009 Paris\n\nMy phone :\n+33612345678\n\nI will share it on @synthetic.account and my account',['Sample Recipient','1 rue Exemple','Paris','Île-de-France','FR','75009','+33612345678']]
];
for(const [raw,expected] of cases){const r=parseAddress(raw);await enrichAddress(r);assert.deepEqual([r.name,r.street,r.city,r.state,r.country,r.zip,phoneNumber(r.country,r.phone)],expected);assert.deepEqual(r.issues,[]);assert.ok(!/share|@|phone|number:/i.test(r.street));}
const missing=parseAddress('25 Rue Exemple\n87920 Condat sur Vienne\nFrance');await enrichAddress(missing);assert.ok(!missing.name&&!missing.phone);
const ambiguous={country:'IT',zip:'16030'};await enrichAddress(ambiguous);assert.ok(!ambiguous.city);
assert.ok(parseAddress('number: +33612345678\nMy phone: +33687654321').issues.includes('phone'));
console.log('PASS: four mixed contact layouts, unique locality completion, no invented names/phones, ambiguous locality retained and conflicting numbers flagged');
