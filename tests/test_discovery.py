import unittest
from scripts.discover import safe_link, extract_candidates, check_source
from urllib.error import HTTPError

class SourceDiscoveryTests(unittest.TestCase):
    BASE="https://example.org/notices"
    def test_safe_links(self):
        self.assertEqual(safe_link(self.BASE,"/funding#top"),"https://example.org/funding")
        for value in ("https://evil.example/funding","javascript:alert(1)","http://example.org/grants","https://u@example.org/grants","https://example.org:8080/grants"):
            self.assertIsNone(safe_link(self.BASE,value))
    def test_candidates_are_not_verified_and_deduped(self):
        html='<a href="/grant">New grant call</a><a href="/grant">Grant duplicate</a><a href="/about">About</a><a href="https://elsewhere.test/grants">Grant</a>'
        items=extract_candidates(html,self.BASE)
        self.assertEqual(len(items),1)
        self.assertEqual(items[0]["reviewStatus"],"unreviewed")
    def test_robot_denial_prevents_fetch(self):
        calls=[]
        def fake(url):
            calls.append(url)
            return "User-agent: *\nDisallow: /",url,"text/plain"
        out=check_source({"id":"x","sourceUrl":self.BASE},getter=fake,pause=lambda _:None)
        self.assertEqual(out["status"],"manual-review")
        self.assertEqual(calls,["https://example.org/robots.txt"])
    def test_digest_and_change(self):
        def fake(url):
            if url.endswith("robots.txt"):return "User-agent: *\nAllow: /",url,"text/plain"
            return '<a href="/grant">New grant call</a>',url,"text/html"
        r={"id":"x","sourceUrl":self.BASE}
        first=check_source(r,getter=fake,pause=lambda _:None)
        second=check_source(r,previous=first,getter=fake,pause=lambda _:None)
        self.assertEqual(first["status"],"checked");self.assertFalse(second["changed"])
if __name__=="__main__":unittest.main()
