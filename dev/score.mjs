import { tokenize, detectIntent, scoreResult } from '../api/rank.js';
const q='how to renew a ugandan passport';
const toks=tokenize(q), intent=detectIntent(q), phrase=q;
console.log('tokens',toks,'intent',JSON.stringify(intent));
const cands=[
 {title:'How to Renew a Ugandan Passport Online-quickly and easily.',url:'https://www.youtube.com/watch?v=woUK5uYiexA',content:'Renewing a Ugandan passport online step by step. Apply through the Directorate of Citizenship and Immigration Control portal, pay the fee, book an appointment and collect.',engine:'startpage',_pos:1},
 {title:'Renewal/Replacement of Passport - Kampala - Immigration.go.ug',url:'https://immigration.go.ug/passports/renewal-replacement',content:'Renew or replace a Ugandan passport at the Directorate of Citizenship and Immigration Control. Requirements, fees and appointment booking.',engine:'startpage',_pos:4}
];
for (const c of cands) console.log(scoreResult(c,toks,phrase,intent), c.title.slice(0,40));
