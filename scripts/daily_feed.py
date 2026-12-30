#!/usr/bin/env python3
"""Publish source-linked NGO lead snapshots; never assert funding eligibility or availability."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, date, timedelta, timezone
from html.parser import HTMLParser
import hashlib
import json
from pathlib import Path
import re
import time
from urllib.parse import urlsplit
try:
    from .discover import fetch, permitted, safe_link, ROOT
except ImportError:
    from discover import fetch, permitted, safe_link, ROOT

IST = timezone(timedelta(hours=5, minutes=30))
CALL = re.compile(r"\b(?:grants?|grant.in.aid|requests? for proposals?|rfp|eoi|expressions? of interest|invitation|inviting|call for|empanelment|onboarding|selection of|tender|proposals?)\b", re.I)
RELEVANT = re.compile(r"\b(?:ngo[s]?|non.?profit[s]?|non.governmental|charitab\w+|voluntary organi[sz]ation[s]?|civil society|social welfare|social impact|child protection|women empowerment|skill development|training partner|livelihood[s]?|healthcare|public health|medical equipment|hospital equipment|mental health|disability|disabilities|tribal welfare|research grant[s]?|grant.in.aid|grant[s]?|csr|education|implementing partner[s]?|implementation partner[s]?|capacity building)\b",re.I)
EXCLUDE = re.compile(r"\b(?:archive[d]?|cancelled|canceled|withdrawn|award[s]?|awarded|closed|expired|result[s]?|shortlist(?:ed)?|corrigendum|extension of|guidelines?|faq[s]?|manual|registration form|policy|privacy|login|sign.in|register|annual report|list of grantees|active tenders|tenders by|tender search|all tenders)\b", re.I)
GENERIC = re.compile(r"^(?:grants?|funding|tenders?|notices?|request for proposals?|rfps?|call for proposals?|apply for a grant|apply now|application form|invitation for proposal[s]?|download|view|read more|click here)$",re.I)
SECTORS = {"Healthcare":r"health|hospital|medical|mental health|cancer|disabilit", "Hospital equipment":r"medical equipment|hospital equipment|diagnostic equipment", "Education":r"education|school|literacy", "Skill development":r"skill|training|livelihood|entrepreneur", "Social welfare":r"ngo|social welfare|child protection|women|tribal|disabilit", "Environment":r"environment|climate|water|sanitation"}
DATE_HEADERS = {"last date","last date to apply","last date for submission","last date of submission","bid submission date","bid submission closing date","bid submission end date","submission deadline","application deadline","closing date","end date","closing date and time","deadline"}
TITLE_HEADERS = {"title","tender title","tender title english","description","tender description","name of work","work description","subject","notice title","project title"}
START_HEADERS = {"start date","bid start date","opening date for applications","application start date"}
DATE_TEXT = re.compile(r"\b(\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}[- ](?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[- ,]+\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4})\b",re.I)
LABEL_DATE = re.compile(r"(?:last date (?:to apply|for submission)|application deadline|submission deadline|closing date)\s*[:–-]\s*",re.I)

def tidy(s): return " ".join(str(s).split())
def header(s): return re.sub(r"[^a-z0-9]+"," ",s.lower()).strip()
def parse_date(text):
    matches=DATE_TEXT.findall(text)
    if len(matches)!=1:return None
    value=matches[0]
    for fmt in ("%d-%m-%Y","%d/%m/%Y","%d.%m.%Y","%Y-%m-%d","%d-%b-%Y","%d-%B-%Y","%d %b %Y","%d %B %Y","%b %d %Y","%B %d %Y","%b %d, %Y","%B %d, %Y"):
        try:return datetime.strptime(value,fmt).date()
        except ValueError:pass
    return None

class PublicHTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables=[]; self.stack=[]; self.links=[]; self.a=None; self.skip=0; self.captcha=False
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag in ("script","style"):self.skip+=1
        if self.skip:return
        if tag=="input" and "captcha" in str(attrs).lower():self.captcha=True
        if tag=="table":self.stack.append({"rows":[],"row":None,"cell":None})
        if tag=="tr" and self.stack:self.stack[-1]["row"]=[]
        if tag in ("td","th") and self.stack:
            self.stack[-1]["cell"]={"text":[],"links":[],"header":tag=="th"}
        if tag=="a":self.a={"url":attrs.get("href",""),"text":[]}
    def handle_data(self,data):
        if self.skip:return
        if self.a is not None:self.a["text"].append(data)
        if self.stack and self.stack[-1]["cell"] is not None:self.stack[-1]["cell"]["text"].append(data)
    def handle_endtag(self,tag):
        if tag in ("script","style"):
            self.skip=max(0,self.skip-1);return
        if self.skip:return
        if tag=="a" and self.a is not None:
            a=(self.a["url"],tidy(" ".join(self.a["text"])))
            self.links.append(a)
            if self.stack and self.stack[-1]["cell"] is not None:self.stack[-1]["cell"]["links"].append(a)
            self.a=None
        if tag in ("td","th") and self.stack:
            t=self.stack[-1]
            if t["cell"] is not None and t["row"] is not None:
                t["cell"]["text"]=tidy(" ".join(t["cell"]["text"]))
                t["row"].append(t["cell"])
            t["cell"]=None
        if tag=="tr" and self.stack:
            t=self.stack[-1]
            if t["row"]:t["rows"].append(t["row"])
            t["row"]=None;t["cell"]=None
        if tag=="table" and self.stack:
            t=self.stack.pop();self.tables.append(t["rows"])

def is_notice(title):
    return 25<=len(title)<=600 and CALL.search(title) and RELEVANT.search(title) and not EXCLUDE.search(title) and not GENERIC.fullmatch(title)

def extract(html, source, base, today):
    doc=PublicHTML();doc.feed(html)
    found={}; handled=set(); rejected=set()
    def put(title,url,deadline=None,start=None,evidence=None):
        # Never describe a public lead with a past or not-yet-started deadline as current.
        title=tidy(title)
        if not is_notice(title) or (deadline and deadline<today) or (start and start>today):return
        key=title.casefold()
        if key in found and found[key]["deadline"]:return
        record={"id":hashlib.sha256((source["id"]+"|"+key).encode()).hexdigest()[:24],"sourceId":source["id"],"title":title[:600],"url":url or base,"sourceUrl":base,"sourceName":source["name"],"region":source["region"],"kind":source["kind"],"sectors":[k for k,v in SECTORS.items() if re.search(v,title,re.I)] or ["Other"],"deadline":deadline.isoformat() if deadline else None,"opens":start.isoformat() if start else None,"evidence":evidence,"status":"published-date-found" if deadline else "unverified-lead"}
        found[key]=record
    for table in doc.tables:
        cols={}
        for row in table:
            labels=[header(c["text"]) for c in row]
            if any(x in DATE_HEADERS for x in labels) and any(x in TITLE_HEADERS for x in labels):
                cols={x:i for i,x in enumerate(labels)};continue
            if not cols:continue
            ti=next((i for k,i in cols.items() if k in TITLE_HEADERS),None)
            di=next((i for k,i in cols.items() if k in DATE_HEADERS),None)
            si=next((i for k,i in cols.items() if k in START_HEADERS),None)
            if max(ti,di)>=len(row):continue
            title=row[ti]["text"]
            if not is_notice(title):continue
            handled.add(title.casefold())
            for c in row:
                handled.update(t.casefold() for _,t in c["links"] if is_notice(t))
            statuses=[row[i]["text"].lower() for k,i in cols.items() if k=="status" and i<len(row)]
            if any(re.search(r"\b(closed|cancelled|canceled|withdrawn|expired|awarded|inactive)\b",s) for s in statuses):
                rejected.add(title.casefold());continue
            d=parse_date(row[di]["text"])
            start=parse_date(row[si]["text"]) if si is not None and si<len(row) else None
            if (d and d<today) or (start and start>today):rejected.add(title.casefold());continue
            urls=[safe_link(base,h) for h,_ in row[ti]["links"]]
            if not any(urls):
                urls=[safe_link(base,h) for c in row for h,t in c["links"] if re.search(r"view|download|notice|document|pdf",t,re.I) or ".pdf" in h.lower()]
            put(title,next((u for u in urls if u),base),d,start,("Published column: "+row[di]["text"][:100]) if d else None)
    for href,title in doc.links:
        if title.casefold() in handled or title.casefold() in rejected:continue
        url=safe_link(base,href)
        if not url or url==base or not is_notice(title):continue
        match=LABEL_DATE.search(title)
        d=parse_date(title[match.end():]) if match else None
        put(title,url,d,None,("Link text: "+title[match.start():][:120]) if d else None)
    return sorted(found.values(),key=lambda r:(r["deadline"] is None,r["deadline"] or "",r["title"]))[:50], doc.captcha

def scan_source(source,today,getter=fetch,pause=time.sleep):
    base=source["url"]
    result={"id":source["id"],"name":source["name"],"region":source["region"],"url":base,"status":"unavailable","count":0}
    try:
        if not permitted(base,getter):
            result["status"]="robots-restricted-or-unavailable";return result,[]
        pause(2)
        html,final,ctype=getter(base)
        if ctype not in ("text/html","application/xhtml+xml"):result["status"]="unsupported-format";return result,[]
        leads,captcha=extract(html,source,final,today)
        result["status"]="public-page-checked" if not captcha else "captcha-limited"
        result["count"]=len(leads)
        return result,leads
    except Exception:
        return result,[]

def scan_group(sources,today):
    return [scan_source(s,today) for s in sources]

def run(sources,now):
    today=now.astimezone(IST).date()
    groups={}
    for s in sources:groups.setdefault(urlsplit(s["url"]).hostname,[]).append(s)
    with ThreadPoolExecutor(max_workers=6) as pool:
        output=[item for group in pool.map(lambda g:scan_group(g,today),groups.values()) for item in group]
    results,leads=[],{}
    for result,items in output:
        results.append(result)
        for item in items:
            # Deduplicate by normalized title, source host and geographic scope; prefer dated evidence.
            key=(urlsplit(item["url"]).hostname,item["region"],item["title"].casefold())
            if key not in leads or (item["deadline"] and not leads[key]["deadline"]):leads[key]=item
    return {"schema":1,"checkedAt":now.isoformat(),"sources":results,"leads":sorted(leads.values(),key=lambda r:(r["deadline"] is None,r["deadline"] or "",r["title"])),"note":"Automated public-page snapshot. A date is not confirmation of availability or NGO eligibility. Unverified leads may be old or non-funding procurement."}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--output",type=Path,default=ROOT/"data/daily-feed.json")
    p.add_argument("--allow-empty-scan",action="store_true",help="Allow initial publication even if all sources inaccessible")
    args=p.parse_args()
    sources=json.loads((ROOT/"data/monitor-sources.json").read_text())
    report=run(sources,datetime.now(timezone.utc))
    successes=sum(r["status"] in ("public-page-checked","captcha-limited") for r in report["sources"])
    if not successes and not args.allow_empty_scan:raise SystemExit("All source checks failed; preserve the last successful deployment.")
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    print(f"Checked {successes}/{len(sources)} public pages; {len(report['leads'])} leads.")
if __name__=="__main__":main()
