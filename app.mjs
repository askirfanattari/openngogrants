import { filterRecords, options, safeHttpsUrl, validateRecords } from "./model.mjs";

const $ = id => document.getElementById(id);
const storageKey = "openngogrants.saved.v1";
let records = [];
let saved = new Set();
try {
  const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(value)) saved = new Set(value.filter(x => typeof x === "string"));
} catch { /* Availability of browser storage is optional. */ }

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function addOptions(id, field) {
  for (const v of options(records, field)) {
    if (id === "region" && v === "India-wide") continue;
    const opt = element("option", v);
    opt.value = v;
    $(id).append(opt);
  }
}

function card(record) {
  const node = element("article", undefined, "card");
  const top = element("div", undefined, "card-top");
  top.append(element("span", "Illustrative example", "badge"));
  const save = element("button", saved.has(record.id) ? "Saved" : "Save", "save");
  save.type = "button";
  save.setAttribute("aria-label", "Save " + record.title);
  save.setAttribute("aria-pressed", String(saved.has(record.id)));
  save.addEventListener("click", () => {
    if (saved.has(record.id)) saved.delete(record.id);
    else saved.add(record.id);
    try { localStorage.setItem(storageKey, JSON.stringify([...saved])); } catch { /* session-only */ }
    if ($("saved-only").checked && !saved.has(record.id)) {
      render();
      $("saved-only").focus();
    } else {
      save.textContent = saved.has(record.id) ? "Saved" : "Save";
      save.setAttribute("aria-pressed", String(saved.has(record.id)));
    }
  });
  top.append(save);
  const tags = element("div", undefined, "tags");
  for (const tag of [record.sector,record.fundingType,...record.regions]) tags.append(element("span",tag,"tag"));
  node.append(top,element("h3",record.title),tags,element("p",record.description));
  const details = element("div",undefined,"details");
  const dl = element("dl");
  for (const [label,value] of [["Deadline","Not verified"],["Amount","Not verified"]]) {
    const group = element("div");
    group.append(element("dt",label),element("dd",value));
    dl.append(group);
  }
  const eligibility = element("p",record.eligibilityNotes);
  const orgs = element("p","Example organisation tags: " + record.organisationTypes.join(", "));
  details.append(dl,orgs,eligibility);
  const url = safeHttpsUrl(record.officialSourceUrl);
  if (url) {
    const link = element("a",record.officialSourceName + " ↗","source-link");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    details.append(link,element("p","Official reference only — not an application link."));
  } else details.append(element("p","Official funding source: not identified."));
  node.append(details);
  return node;
}

function render() {
  const matches = filterRecords(records,{
    search:$("search").value,sector:$("sector").value,type:$("type").value,
    region:$("region").value,org:$("org").value,savedOnly:$("saved-only").checked,
    sort:$("sort").value
  },saved);
  $("cards").replaceChildren(...matches.map(card));
  $("count").textContent = matches.length + " of " + records.length + " illustrative records";
  $("empty").hidden = matches.length !== 0;
}
function reset() {
  $("filters").reset();
  $("sort").value = "title";
  render();
}

async function init() {
  try {
    const response = await fetch("./data/grants.json");
    if (!response.ok) throw new Error("Unable to load data");
    records = validateRecords(await response.json());
    for (const [id,field] of [["sector","sector"],["type","fundingType"],["region","regions"],["org","organisationTypes"]]) addOptions(id,field);
    $("filters").addEventListener("input",render);
    $("filters").addEventListener("submit", event => event.preventDefault());
    $("sort").addEventListener("change",render);
    $("reset").addEventListener("click",reset);
    $("empty-reset").addEventListener("click",() => { reset(); $("search").focus(); });
    render();
  } catch {
    $("count").textContent = "Directory unavailable";
    $("error").textContent = "The example dataset could not be loaded. Start a local HTTP server from the project directory or retry after checking the dataset.";
    $("error").hidden = false;
  }
}
init();
