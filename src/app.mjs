import {validateFeed,filterDaily,freshFeed} from "./daily-feed.mjs";
import {safeHttpsUrl,validateRecords} from "./model.mjs";
import {validateReviewed,classification,daysRemaining,assess,filterReviewed,calendarReminder,REGIONS,ORGS,DOCUMENTS} from "./opportunities.mjs";
const $=id=>document.getElementById(id);
const KEY="openngogrants.v2";
function readStorage(k,fallback){try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}}
function writeStorage(k,value){try{localStorage.setItem(k,JSON.stringify(value));return true}catch{return false}}
let opportunities=[],sources=[],current="opportunities";
let daily={schema:1,checkedAt:null,sources:[],leads:[]};
const rawSaved=readStorage(KEY+".saved",[]);
let saved=new Set(Array.isArray(rawSaved)?rawSaved.filter(x=>typeof x==="string"):[]);
let profile=readStorage(KEY+".profile",{});if(!profile||typeof profile!=="object"||Array.isArray(profile))profile={};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const link=(text,url,cls)=>{const a=el("a",text,cls);const valid=safeHttpsUrl(url);if(!valid)return el("span",text);a.href=valid;a.target="_blank";a.rel="noopener noreferrer";return a};
const button=(text,handler,cls="outline")=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",handler);return b};
function fillSelect(id,values,initial){const node=$(id);node.replaceChildren();const first=el("option",initial);first.value="";node.append(first);for(const value of values){const option=el("option",value);option.value=value;node.append(option)}}
const unique=(records,field)=>[...new Set(records.flatMap(r=>r[field]))].sort((a,b)=>a.localeCompare(b));
function formatDate(s){return new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}).format(new Date(s))+" IST"}
function saveCalendar(r){
  const blob=new Blob([calendarReminder(r)],{type:"text/calendar;charset=utf-8"});const url=URL.createObjectURL(blob);const a=el("a");a.href=url;a.download=r.id+"-deadline.ics";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function card(r){
  const node=el("article",undefined,"card");
  const status=classification(r);const head=el("div",undefined,"card-top");
  const state=el("span",status,"badge "+(status==="Within published window"||status==="Rolling intake"?"good":status==="Deadline passed"||status==="Needs recheck"?"caution":"neutral"));
  const save=button(saved.has(r.id)?"Saved":"Save",()=>{
    if(saved.has(r.id))saved.delete(r.id);else saved.add(r.id);
    const persisted=writeStorage(KEY+".saved",[...saved]);render();if(!persisted)$("data-notice").textContent="Browser storage is unavailable; saved records are limited to this session.";
    const replacement=[...document.querySelectorAll("button[data-save]")].find(b=>b.dataset.save===r.id);if(replacement)replacement.focus();
  },"save");
  save.dataset.save=r.id;save.setAttribute("aria-label","Save "+r.title);save.setAttribute("aria-pressed",String(saved.has(r.id)));head.append(state,save);
  const tags=el("div",undefined,"tags");for(const t of [r.kind,...r.sectors])tags.append(el("span",t,"tag"));
  node.append(head,el("p",r.funder,"funder"),el("h3",r.title),tags,el("p",r.summary));
  const facts=el("dl",undefined,"facts");
  const values=[["Funding amount",r.amount||"Not specified"],["Deadline",r.deadline?formatDate(r.deadline):r.mode==="rolling"?"Rolling; no fixed date":"Not specified"],["Geography",r.regions.includes("India-wide")?"India-wide · check scope":r.regions.join(", ")],["Source reviewed",r.checkedOn]];
  if(r.mode==="directory")values.splice(0,2);
  for(const [name,value] of values){const group=el("div");group.append(el("dt",name),el("dd",value));facts.append(group)}
  node.append(facts);
  if(r.deadline&&Date.parse(r.deadline)>Date.now())node.append(el("p",daysRemaining(r)+" day(s) until published deadline","deadline"));
  const detail=el("details",undefined,"eligibility");detail.append(el("summary","Eligibility and fit"),el("p",r.eligibility));
  if(r.geographyNote)detail.append(el("p",r.geographyNote));
  if(current==="dashboard"||Object.keys(profile).length){
    const fit=assess(r,profile);detail.open=true;detail.append(el("strong",fit.label,"fit"),el("p","Screening only; never a determination of eligibility."));
    const lines=[...fit.matched.map(x=>"Match: "+x),...fit.concerns.map(x=>"Check: "+x),...fit.unknown.map(x=>"Review: "+x)];
    if(lines.length){const list=el("ul");for(const statement of lines)list.append(el("li",statement));detail.append(list)}
  }
  node.append(detail);
  const actions=el("div",undefined,"card-actions");actions.append(link("Official source ↗",r.sourceUrl,"source-link"));
  if(r.applicationUrl&&status!=="Deadline passed"&&status!=="Not started")actions.append(link("Application instructions ↗",r.applicationUrl,"source-link"));
  if(r.contactUrl)actions.append(link("Official contact ↗",r.contactUrl,"source-link"));
  if(r.deadline&&Date.parse(r.deadline)>Date.now())actions.append(button("Calendar reminder",()=>saveCalendar(r),"text-button"));
  node.append(actions);
  return node;
}
function resetFilters(){ $("filters").reset();$("sort").value="deadline"; }
function configureBrowse(){
  const dataset=current==="sources"?sources:opportunities;
  fillSelect("kind",unique(dataset,"kind"),"All types");
  fillSelect("sector",unique(dataset,"sectors"),"All causes");
  $("status").disabled=current==="sources";
}
function setView(view,keep=false){
  current=view;
  for(const b of document.querySelectorAll("[data-view]")){if(b.dataset.view===view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")}
  $("browse-view").hidden=view==="dashboard"||view==="daily";$("dashboard-view").hidden=view!=="dashboard";$("daily-view").hidden=view!=="daily";
  if(view!=="dashboard"&&view!=="daily"){
    configureBrowse();if(!keep)resetFilters();
    $("view-title").textContent=view==="sources"?"CSR, donor and government sources":"Funding opportunities";
  }
  else if(view==="dashboard") syncProfileForm();
  render();
}
function render(){
  $("stat-routes").textContent=String(opportunities.length);
  $("stat-dated").textContent=String(opportunities.filter(x=>classification(x)==="Within published window").length);
  $("stat-sources").textContent=String(sources.length);
  const all=[...opportunities,...sources];
  $("stat-saved").textContent=String(all.filter(r=>saved.has(r.id)).length);
  $("stat-daily").textContent=daily.checkedAt?String(filterDaily(daily).length):"—";
  if(current==="daily"){renderDaily();return;}
  if(current==="dashboard"){
    const matches=all.filter(r=>saved.has(r.id));
    $("saved-count").textContent=matches.length+" saved record(s)";
    $("saved-cards").replaceChildren(...matches.map(card));$("saved-empty").hidden=matches.length>0;
    const deadlines=matches.filter(r=>r.deadline&&Date.parse(r.deadline)>Date.now()).sort((a,b)=>Date.parse(a.deadline)-Date.parse(b.deadline));
    $("deadlines").replaceChildren();
    if(!deadlines.length)$("deadlines").append(el("p","No saved future deadlines.","hint"));
    for(const r of deadlines){const row=el("div",undefined,"deadline-row");const body=el("div");body.append(el("strong",r.title),el("p",formatDate(r.deadline)));row.append(body,button("Download calendar event",()=>saveCalendar(r)));$("deadlines").append(row)}
    return;
  }
  const dataset=current==="sources"?sources:opportunities;
  const results=filterReviewed(dataset,{search:$("search").value,sector:$("sector").value,kind:$("kind").value,region:$("region").value,status:current==="sources"?"":$("status").value,savedOnly:$("saved-only").checked,fitOnly:$("fit-only").checked,sort:$("sort").value},saved,profile);
  $("count").textContent=results.length+" of "+dataset.length+" records";
  $("cards").replaceChildren(...results.map(card));
  $("empty").hidden=results.length>0;
}
function syncProfileForm(){
  $("p-org").value=profile.orgType||"";$("p-region").value=profile.region||"";$("p-sector").value=profile.sector||"";
  for(const s of $("doc-fields").querySelectorAll("select"))s.value=profile.docs?.[s.dataset.doc]||"unknown";
}
function setupProfile(){
  fillSelect("p-org",ORGS,"Not specified");fillSelect("p-region",REGIONS,"Not specified");fillSelect("p-sector",unique([...opportunities,...sources],"sectors"),"Not specified");
  DOCUMENTS.forEach((name,i)=>{const box=el("div");const label=el("label",name);label.htmlFor="doc-"+i;const select=el("select");select.id=label.htmlFor;select.dataset.doc=name;for(const [v,t] of [["unknown","Not specified"],["yes","Held"],["no","Not held"]]){const o=el("option",t);o.value=v;select.append(o)}box.append(label,select);$("doc-fields").append(box)});
  $("profile-form").addEventListener("submit",e=>{e.preventDefault();const docs={};for(const s of $("doc-fields").querySelectorAll("select"))docs[s.dataset.doc]=s.value;profile={orgType:$("p-org").value,region:$("p-region").value,sector:$("p-sector").value,docs};const persisted=writeStorage(KEY+".profile",profile);$("profile-message").textContent=persisted?"Profile saved in this browser.":"Browser storage unavailable; session only.";render()});
  $("clear-profile").addEventListener("click",()=>{profile={};writeStorage(KEY+".profile",{});syncProfileForm();$("profile-message").textContent="Profile cleared.";render()});
}
function renderDaily(){
  const results=filterDaily(daily,{search:$("daily-search").value,region:$("daily-region").value,sector:$("daily-sector").value,kind:$("daily-kind").value,dated:$("daily-dated").checked});
  const fresh=freshFeed(daily),checked=daily.sources.filter(s=>s.status==="public-page-checked"||s.status==="captcha-limited").length;
  $("daily-meta").textContent=daily.checkedAt?results.length+" matching leads · "+checked+" of "+daily.sources.length+" source pages accessible · last scan "+formatDate(daily.checkedAt)+(fresh?"":" · scan stale, recheck source"):"No automated scan has been published yet.";
  $("daily-results").replaceChildren(...results.map(r=>{
    const node=el("article",undefined,"card");
    node.append(el("span",!fresh?"Stale snapshot — recheck":r.deadline?"Published date found — verify":"Unverified lead","badge caution"),el("p",r.sourceName,"funder"),el("h3",r.title));
    const tags=el("div",undefined,"tags");for(const t of [r.region,r.kind,...r.sectors])tags.append(el("span",t,"tag"));node.append(tags);
    node.append(el("p",r.deadline?"Published date: "+r.deadline+" (confirm time and amendments)":"No closing date established."),el("p","Funding amount and NGO eligibility not established by this scan."));
    if(r.evidence)node.append(el("p",r.evidence,"hint"));
    const actions=el("div",undefined,"card-actions");actions.append(link("Official notice / page ↗",r.url,"source-link"));if(r.url!==r.sourceUrl)actions.append(link("Source listing ↗",r.sourceUrl,"source-link"));node.append(actions);return node;
  }));
  $("daily-empty").hidden=results.length>0;
  $("daily-coverage").replaceChildren(...daily.sources.map(s=>el("li",s.name+" — "+s.status+" ("+s.count+" leads)")));
}
async function load(path){const response=await fetch(path);if(!response.ok)throw Error(path);return response.json()}
async function init(){
  try{
    const result=await Promise.all([load("data/opportunities.json"),load("data/sources.json"),load("data/grants.json")]);
    opportunities=validateReviewed(result[0]);sources=validateReviewed(result[1],true);const examples=validateRecords(result[2]);
    if(new Set([...opportunities,...sources].map(x=>x.id)).size!==opportunities.length+sources.length)throw Error("Duplicate ID across sources");
    for(const r of examples)$("examples").append(el("li",r.title+" — illustrative only"));
    fillSelect("region",REGIONS,"All regions");setupProfile();
    try{daily=validateFeed(await load("data/daily-feed.json"));}catch(err){console.warn("Daily feed unavailable",err)}
    fillSelect("daily-region",REGIONS,"All locations");
    fillSelect("daily-sector",unique(daily.leads,"sectors"),"All causes");
    fillSelect("daily-kind",unique(daily.leads,"kind"),"All categories");
    for(const id of ["daily-search","daily-region","daily-sector","daily-kind","daily-dated"])$(id).addEventListener("input",renderDaily);
    for(const b of document.querySelectorAll("[data-view]"))b.addEventListener("click",()=>setView(b.dataset.view));
    for(const b of document.querySelectorAll("[data-quick]"))b.addEventListener("click",()=>{let q=b.dataset.quick;setView(q==="tenders"?"sources":"opportunities");if(q==="tenders")$("kind").value="Tender / EOI portal";else if(q==="Jammu and Kashmir")$("region").value=q;else $("sector").value=q;render();$("results").focus()});
    $("filters").addEventListener("input",render);$("filters").addEventListener("submit",e=>e.preventDefault());$("sort").addEventListener("change",render);
    for(const id of ["reset","empty-reset"])$(id).addEventListener("click",()=>{resetFilters();render();$("search").focus()});
    $("edit-profile").addEventListener("click",()=>setView("dashboard"));$("show-matches").addEventListener("click",()=>{setView("opportunities");$("fit-only").checked=true;render()});
    setView("daily");
  }catch(err){console.error(err);$("error").hidden=false;$("error").textContent="Directory unavailable. Start a local HTTP server from the project folder and verify the JSON files; do not open index.html directly.";$("count").textContent="Unable to load records."}
}
init();
