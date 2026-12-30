import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateReviewed,classification,daysRemaining,assess,filterReviewed,calendarReminder} from "../src/opportunities.mjs";
const read=p=>JSON.parse(readFileSync(new URL("../data/"+p,import.meta.url),"utf8"));
const grants=read("opportunities.json"),sources=read("sources.json");
const date=new Date("2026-12-30T17:00:00+05:30");
const icmr=grants.find(x=>x.id==="icmr-anveshan-2027"),phf=grants.find(x=>x.id==="phf-micro");
test("validates source-reviewed routes and directory separately",()=>{
  assert.equal(validateReviewed(grants).length,8);assert.equal(validateReviewed(sources,true).length,11);
  assert.equal(new Set([...grants,...sources].map(x=>x.id)).size,19);
  assert.throws(()=>validateReviewed(sources));assert.throws(()=>validateReviewed([...grants,grants[0]]));
});
test("rejects unsafe URL and invented dates on directory/rolling pathways",()=>{
  assert.throws(()=>validateReviewed([{...icmr,sourceUrl:"javascript:alert(1)"}]));
  assert.throws(()=>validateReviewed([{...icmr,deadline:"2027-02-30T17:00:00+05:30"}]));
  assert.throws(()=>validateReviewed([{...phf,deadline:"2027-01-20T17:00:00+05:30"}]));
  assert.throws(()=>validateReviewed([{...sources[0],applicationUrl:"https://example.org"}],true));
});
test("published window respects the exact IST cutoff, stale and future records",()=>{
  assert.equal(classification(icmr,date),"Within published window");
  assert.equal(classification(icmr,new Date("2027-01-20T17:00:00+05:30")),"Deadline passed");
  assert.equal(classification(icmr,new Date("2026-11-19T23:59:00+05:30")),"Not started");
  assert.equal(classification(phf,new Date("2027-03-01T00:00:00+05:30")),"Needs recheck");
  assert.equal(classification(grants[0],date),"Application route");
  assert.equal(classification(sources[0],date),"Research source");
  assert.equal(daysRemaining(phf,date),null);assert.equal(daysRemaining(icmr,date),21);
});
test("profile flags FCRA and location constraints without guaranteeing eligibility",()=>{
  const no=assess(phf,{region:"Jammu and Kashmir",docs:{FCRA:"no"}});
  assert.equal(no.label,"Check mismatch");assert.equal(no.concerns.length,2);
  const yes=assess(phf,{region:"Madhya Pradesh",docs:{FCRA:"yes"}});
  assert.equal(yes.label,"Potential fit");assert.ok(yes.unknown.length>0);
  assert.equal(assess(phf,{}).label,"Review required");
});
test("combines filters and includes broad India-wide sources",()=>{
  const matches=filterReviewed(grants,{sector:"Hospital equipment",region:"Jammu and Kashmir"},new Set(),{},date);
  assert.equal(matches.length,2);
  assert.equal(filterReviewed(grants,{savedOnly:true},new Set([icmr.id]),{},date)[0].id,icmr.id);
  assert.equal(filterReviewed(grants,{search:"does-not-exist"},new Set(),{},date).length,0);
  assert.equal(filterReviewed(sources,{kind:"Tender / EOI portal",region:"Jammu and Kashmir"},new Set(),{},date).length,2);
});
test("calendar download uses correct IST-to-UTC conversion and refuses past deadline",()=>{
  const ics=calendarReminder(icmr,date);
  assert.match(ics,/DTSTART:20270120T113000Z/);assert.match(ics,/TRIGGER:-P1D/);
  assert.throws(()=>calendarReminder(phf,date));assert.throws(()=>calendarReminder(icmr,new Date("2027-01-21")));
});
