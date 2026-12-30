import {safeHttpsUrl} from "./model.mjs";
export function istToday(now=new Date()){
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now).map(p=>[p.type,p.value]));
  return parts.year+"-"+parts.month+"-"+parts.day;
}
function validDate(value){
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const ms=Date.parse(value+"T00:00:00Z");return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value;
}
export function validateFeed(f){
  if(!f||f.schema!==1||!Array.isArray(f.sources)||!Array.isArray(f.leads)||(f.checkedAt!==null&&!Number.isFinite(Date.parse(f.checkedAt))))throw Error("Invalid daily feed");
  const sourceIds=new Set(f.sources.map(s=>s.id));
  return {...f,leads:f.leads.filter(r=>r&&typeof r.id==="string"&&typeof r.title==="string"&&typeof r.sourceName==="string"&&typeof r.region==="string"&&typeof r.kind==="string"&&sourceIds.has(r.sourceId)&&safeHttpsUrl(r.url)&&safeHttpsUrl(r.sourceUrl)&&Array.isArray(r.sectors)&&r.sectors.every(s=>typeof s==="string")&&(r.deadline===null||validDate(r.deadline))&&(r.opens===null||validDate(r.opens))&&(r.status==="published-date-found"||r.status==="unverified-lead"))};
}
export function freshFeed(f,now=new Date()){
  const age=+now-Date.parse(f.checkedAt);return f.checkedAt!==null&&age>=-300000&&age<=48*3600000;
}
export function filterDaily(f,filters={},now=new Date()){
  const today=istToday(now),fresh=freshFeed(f,now);
  return f.leads.filter(r=>{
    if(r.deadline&&r.deadline<today||r.opens&&r.opens>today)return false;
    const words=(filters.search||"").toLowerCase().trim().split(/\s+/).filter(Boolean);
    const hay=[r.title,r.sourceName,r.region,r.kind,...r.sectors].join(" ").toLowerCase();
    return words.every(w=>hay.includes(w))&&(!filters.region||r.region===filters.region||r.region==="National / multi-state")&&(!filters.kind||r.kind===filters.kind)&&(!filters.sector||r.sectors.includes(filters.sector))&&(!filters.dated||fresh&&Boolean(r.deadline));
  });
}
