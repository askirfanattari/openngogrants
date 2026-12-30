#!/usr/bin/env python3
"""Conservative public-source link discovery. No grant is published automatically."""
import argparse
from datetime import datetime, timezone
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import time
from urllib.error import HTTPError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.robotparser import RobotFileParser

AGENT = "OpenNGOGrantsResearch/0.2"
MAX_BYTES = 1_500_000
KEYWORDS = re.compile(r"\b(grants?|funding|tenders?|rfps?|eo[iq]s?|proposal[s]?|procurement|application[s]?|corrigendum|empanelment|partnership|donations?|notices?)\b", re.I)
ROOT = Path(__file__).resolve().parents[1]

def safe_link(base, raw):
    """Only same-host HTTPS links, never credentials or non-web schemes."""
    try:
        parsed = urlsplit(urljoin(base, raw.strip()))
        original = urlsplit(base)
        if parsed.scheme != "https" or parsed.hostname != original.hostname or parsed.username or parsed.password:
            return None
        if parsed.port not in (None, 443):
            return None
        return parsed._replace(fragment="").geturl()
    except (ValueError, AttributeError):
        return None

class SameOriginRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not safe_link(req.full_url, newurl):
            raise ValueError("cross-host or unsafe redirect excluded")
        return super().redirect_request(req, fp, code, msg, headers, newurl)

class Links(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.current = None
    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.current = [dict(attrs).get("href", ""), []]
    def handle_data(self, data):
        if self.current:
            self.current[1].append(data)
    def handle_endtag(self, tag):
        if tag == "a" and self.current:
            href, parts = self.current
            self.links.append((href, " ".join(" ".join(parts).split())))
            self.current = None

def extract_candidates(html, base):
    parser = Links()
    parser.feed(html)
    unique = {}
    for href, text in parser.links:
        url = safe_link(base, href)
        if url and url != base and len(text) >= 5 and KEYWORDS.search(text+" "+urlsplit(url).path):
            unique.setdefault(url, {"url":url, "title":text[:240], "reviewStatus":"unreviewed"})
        if len(unique) >= 30:
            break
    return list(unique.values())

def fetch(url, timeout=15):
    opener = build_opener(SameOriginRedirect())
    with opener.open(Request(url, headers={"User-Agent":AGENT,"Accept":"text/html,text/plain;q=0.9"}), timeout=timeout) as response:
        raw = response.read(MAX_BYTES+1)
        if len(raw)>MAX_BYTES:
            raise ValueError("source exceeds size limit")
        charset = response.headers.get_content_charset() or "utf-8"
        return raw.decode(charset,errors="replace"),response.geturl(),response.headers.get_content_type()

def permitted(url, getter=fetch):
    target = urlsplit(url)
    if target.scheme!="https" or not target.hostname or target.username or target.password:
        return False
    robots_url = target._replace(path="/robots.txt",query="",fragment="").geturl()
    try:
        text,_,_ = getter(robots_url)
    except HTTPError as error:
        return error.code in (404,410)
    except Exception:
        return False
    parser=RobotFileParser();parser.parse(text.splitlines())
    # Do not ignore longer crawl delays: defer the source for manual review.
    delay=parser.crawl_delay(AGENT) or parser.crawl_delay("*") or 0
    return parser.can_fetch(AGENT,url) and delay<=2

def check_source(record, previous=None, getter=fetch, pause=time.sleep):
    url=record["sourceUrl"]
    output={"id":record["id"],"source":url,"reviewStatus":"unreviewed","candidates":[]}
    if not permitted(url,getter):
        return {**output,"status":"manual-review","reason":"robots unavailable, disallowed or crawl delay exceeds limit"}
    try:
        pause(2)
        html,final_url,content_type=getter(url)
        if content_type not in ("text/html","application/xhtml+xml"):
            return {**output,"status":"manual-review","reason":"not a supported HTML page"}
        candidates=extract_candidates(html,final_url)
        digest=hashlib.sha256(json.dumps(candidates,sort_keys=True).encode()).hexdigest()
        return {**output,"status":"checked","candidateFingerprint":digest,"changed":None if not previous else previous.get("candidateFingerprint")!=digest,"candidates":candidates}
    except Exception as error:
        return {**output,"status":"manual-review","reason":str(error)[:180]}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,default=ROOT/"research-report.json")
    parser.add_argument("--previous",type=Path)
    args=parser.parse_args()
    previous={}
    if args.previous:
        previous={r["id"]:r for r in json.loads(args.previous.read_text())["sources"]}
    # Only public, curated directory URLs. No login, CAPTCHA solving, form submission or PDF downloads.
    records=json.loads((ROOT/"data/sources.json").read_text())
    results=[check_source(r,previous.get(r["id"])) for r in records]
    report={"checkedAt":datetime.now(timezone.utc).isoformat(),"notice":"Candidate links only; grant status, deadlines, fees and eligibility require manual verification. Nothing is published.","sources":results}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    print(f"Sources: {len(results)}; reviewed automatically: {sum(r['status']=='checked' for r in results)}; candidate links: {sum(len(r['candidates']) for r in results)}")
if __name__=="__main__":
    main()
