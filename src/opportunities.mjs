// Data model for reviewed opportunities. Illustrative v0.1 records stay separate.
import { safeHttpsUrl } from "./model.mjs";
export const MODES=["dated","rolling","application","directory"];
export const DOCUMENTS=["12A/12AB","80G","CSR-1","FCRA","NGO Darpan"];
export const REGIONS=["Andaman and Nicobar Islands","Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chandigarh","Chhattisgarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh","Jammu and Kashmir","Jharkhand","Karnataka","Kerala","Ladakh","Lakshadweep","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Puducherry","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal"];
export const ORGS=["Section 8 company","Society","Trust","Statutory institution","Other nonprofit","Hospital / research institution"];

function nonempty(s) {return typeof s==="string" && s.trim().length>0}
function dateOnly(s) {
  if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d=Date.parse(s+"T00:00:00Z");
  return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s;
}
function stamp(s) {return typeof s==="string"&&dateOnly(s.slice(0,10))&&/T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&Number.isFinite(Date.parse(s))}
export function validateReviewed(items, directory=false) {
  if(!Array.isArray(items)) throw Error("Expected record array");
  const ids=new Set();
  for(const r of items){
    if(!r||typeof r!=="object") throw Error("Invalid record");
    for(const k of ["id","title","funder","kind","summary","eligibility"]) if(!nonempty(r[k])) throw Error("Missing "+k);
    if(ids.has(r.id)) throw Error("Duplicate "+r.id); ids.add(r.id);
    if(!MODES.includes(r.mode)||(directory!== (r.mode==="directory"))) throw Error("Incorrect record mode");
    if(!safeHttpsUrl(r.sourceUrl)||!dateOnly(r.checkedOn)) throw Error("Missing official source or review date");
    for(const k of ["sectors","regions","requirements","orgTypes"]) if(!Array.isArray(r[k])||r[k].some(x=>!nonempty(x))) throw Error("Invalid "+k);
    if(!r.sectors.length||!r.regions.length||r.regions.some(x=>x!=="India-wide"&&!REGIONS.includes(x))) throw Error("Invalid scope");
    if(r.requirements.some(x=>!DOCUMENTS.includes(x))) throw Error("Unknown requirement");
    if(r.orgTypes.some(x=>!ORGS.includes(x))) throw Error("Unknown type");
    if(r.applicationUrl!==null&&!safeHttpsUrl(r.applicationUrl)) throw Error("Invalid application URL");
    if(r.contactUrl!==null&&!safeHttpsUrl(r.contactUrl)) throw Error("Invalid contact URL");
    if(r.mode==="directory"&&r.applicationUrl!==null) throw Error("Directory is not an application");
    if(r.mode!=="directory"&&!r.applicationUrl) throw Error("Missing application instructions");
    if(r.mode==="dated"){
      if(!stamp(r.deadline)||!stamp(r.opens)||Date.parse(r.opens)>=Date.parse(r.deadline)) throw Error("Invalid application window");
    }else if(r.deadline!==null||r.opens!==null) throw Error("Non-dated record must have null dates");
    if(r.amount!==null&&!nonempty(r.amount)) throw Error("Invalid amount");
    if(r.geographyNote!==null&&!nonempty(r.geographyNote)) throw Error("Invalid geography note");
  }
  return items;
}

export function classification(r, now=new Date()){
  const t=+now;
  if(r.mode==="directory")return "Research source";
  if(r.mode==="dated"&&Date.parse(r.deadline)<=t)return "Deadline passed";
  if(r.mode==="dated"&&Date.parse(r.opens)>t)return "Not started";
  const age=(t-Date.parse(r.checkedOn+"T00:00:00+05:30"))/86400000;
  if(age>30||age< -1)return "Needs recheck";
  return {dated:"Within published window",rolling:"Rolling intake",application:"Application route"}[r.mode];
}
export function daysRemaining(r,now=new Date()) {return r.deadline===null?null:Math.max(0,Math.ceil((Date.parse(r.deadline)-(+now))/86400000));}

export function assess(r,profile={}){
  const concerns=[],unknown=[],matched=[];
  if(profile.region){
    if(r.regions.includes("India-wide")||r.regions.includes(profile.region))matched.push("Geography tag matches");
    else concerns.push("Outside listed geography");
  }else unknown.push("Choose a project location");
  if(r.geographyNote)unknown.push(r.geographyNote);
  if(r.orgTypes.length){
    if(!profile.orgType)unknown.push("Organisation type not supplied");
    else if(r.orgTypes.includes(profile.orgType))matched.push("Organisation type listed");
    else concerns.push("Organisation type not listed");
  }else unknown.push("Applicant structure needs source review");
  for(const doc of r.requirements){
    const value=profile.docs?.[doc];
    if(value==="yes")matched.push(doc+" indicated");
    else if(value==="no")concerns.push(doc+" not indicated as held");
    else unknown.push(doc+" not answered");
  }
  if(profile.sector){
    if(r.sectors.includes(profile.sector))matched.push("Cause area overlaps");
    else concerns.push("Different stated focus area");
  }
  return {label:concerns.length?"Check mismatch":matched.length?"Potential fit":"Review required",matched,unknown,concerns};
}

export function filterReviewed(items,filters={},saved=new Set(),profile={},now=new Date()){
  const words=(filters.search||"").toLowerCase().trim().split(/\s+/).filter(Boolean);
  return items.filter(r=>{
    const hay=[r.title,r.funder,r.summary,r.kind,r.eligibility,...r.sectors,...r.regions].join(" ").toLowerCase();
    return words.every(w=>hay.includes(w))&&(!filters.sector||r.sectors.includes(filters.sector))
      &&(!filters.kind||r.kind===filters.kind)
      &&(!filters.region||r.regions.includes("India-wide")||r.regions.includes(filters.region))
      &&(!filters.status||classification(r,now)===filters.status)
      &&(!filters.savedOnly||saved.has(r.id))
      &&(!filters.fitOnly||assess(r,profile).label==="Potential fit");
  }).sort((a,b)=>{
    if(filters.sort==="title")return a.title.localeCompare(b.title);
    const rank=r=>classification(r,now)==="Deadline passed"?3:classification(r,now)==="Needs recheck"?2:r.deadline?0:1;
    return rank(a)-rank(b)||(Date.parse(a.deadline)||Infinity)-(Date.parse(b.deadline)||Infinity)||a.title.localeCompare(b.title);
  });
}

function icsEscape(s){return String(s).replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,")}
function icsStamp(d){return new Date(d).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"")}
export function calendarReminder(r,now=new Date()){
  if(r.mode!=="dated"||!stamp(r.deadline)||Date.parse(r.deadline)<=+now)throw Error("No future deadline");
  const due=icsStamp(r.deadline);
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Open NGO Grants India//Deadline reminder//EN","BEGIN:VEVENT","UID:"+icsEscape(r.id)+"@openngogrants","DTSTAMP:"+icsStamp(now),"DTSTART:"+due,"SUMMARY:"+icsEscape("Deadline: "+r.title),"DESCRIPTION:"+icsEscape("Review official notice before applying: "+r.sourceUrl),"BEGIN:VALARM","TRIGGER:-P1D","ACTION:DISPLAY","DESCRIPTION:Funding deadline tomorrow","END:VALARM","END:VEVENT","END:VCALENDAR",""].join("\r\n")
}
