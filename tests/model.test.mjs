import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateRecords, filterRecords, options, safeHttpsUrl } from "../src/model.mjs";

const records = JSON.parse(readFileSync(new URL("../data/grants.json",import.meta.url),"utf8"));
test("dataset is valid, unique and illustrative only", () => {
  assert.equal(validateRecords(records).length,8);
  assert.ok(records.every(r=>r.deadline===null && r.amountInr===null && r.applicationUrl===null));
});
test("multi-word case-insensitive search and combined filters", () => {
  assert.deepEqual(filterRecords(records,{search:"HOSPITAL equipment",sector:"Healthcare",type:"CSR"}).map(r=>r.id),["example-hospital-equipment"]);
  assert.equal(filterRecords(records,{search:"hospital",type:"Government"}).length,0);
});
test("regional selection includes nationwide records and excludes unrelated regions", () => {
  const results=filterRecords(records,{region:"Jammu and Kashmir"});
  assert.ok(results.some(r=>r.id==="example-winter-relief"));
  assert.ok(results.some(r=>r.id==="example-skills"));
  assert.ok(!results.some(r=>r.id==="example-education"));
});
test("organisation, saved and empty filtering", () => {
  assert.ok(!filterRecords(records,{org:"Trust"}).some(r=>r.id==="example-skills"));
  assert.deepEqual(filterRecords(records,{savedOnly:true},new Set(["example-winter-relief"])).map(r=>r.id),["example-winter-relief"]);
  assert.equal(filterRecords(records,{search:"zzzzzz"}).length,0);
});
test("sorted options and sort order", () => {
  assert.ok(options(records,"regions").includes("Ladakh"));
  const sorted=filterRecords(records,{sort:"sector"});
  assert.ok(sorted.every((r,i)=>i===0 || sorted[i-1].sector.localeCompare(r.sector)<=0));
  assert.equal(filterRecords(records)[0].title,"Community health screening");
});
test("rejects duplicate IDs, unverified availability and unsafe URLs", () => {
  assert.throws(()=>validateRecords([...records,records[0]]));
  assert.throws(()=>validateRecords([{...records[0],status:"open"}]));
  assert.throws(()=>validateRecords([{...records[0],deadline:"2027-01-01"}]));
  assert.throws(()=>validateRecords([{...records[0],officialSourceUrl:"javascript:alert(1)"}]));
  assert.equal(safeHttpsUrl("http://example.org"),null);
  assert.equal(safeHttpsUrl("https://user@example.org"),null);
  assert.equal(safeHttpsUrl("https://csrxchange.gov.in/"),"https://csrxchange.gov.in/");
});
