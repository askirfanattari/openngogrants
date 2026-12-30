import unittest
from datetime import date
from scripts.daily_feed import extract,scan_source

class DailyFeedTests(unittest.TestCase):
    source={"id":"test","name":"Example official source","url":"https://example.org/notices","region":"Jammu and Kashmir","kind":"Grant / partnership source"}
    today=date(2026,12,30)
    def extract(self, html):
        return extract(html,self.source,self.source["url"],self.today)[0]
    def test_expired_dates_and_cancellation_never_reappear_as_generic_links(self):
        html="""<table><tr><th>Title</th><th>Last Date to Apply</th><th>Status</th></tr>
        <tr><td><a href='/expired'>Request for proposals for NGO education project</a></td><td>29/12/2026</td><td>Active</td></tr>
        <tr><td><a href='/cancel'>Invitation for NGO healthcare proposals</a></td><td>03-Jan-2027</td><td>Cancelled</td></tr>
        <tr><td><a href='/future'>Invitation for grants for rural healthcare</a></td><td>January 5, 2027</td><td>Active</td></tr></table>"""
        results=self.extract(html)
        self.assertEqual(len(results),1)
        self.assertEqual(results[0]["deadline"],"2027-01-05")
        self.assertEqual(results[0]["status"],"published-date-found")
        self.assertIn("Published column",results[0]["evidence"])
    def test_undated_title_never_confirms_open(self):
        items=self.extract("<a href='/ngo'>Expression of Interest for NGO health programme</a><a href='/grants'>Grants</a><a href='https://other.example/grant'>Call for nonprofit grants across India</a>")
        self.assertEqual(len(items),1)
        self.assertEqual(items[0]["status"],"unverified-lead")
        self.assertIsNone(items[0]["deadline"])
    def test_generic_tenders_are_not_ngo_leads(self):
        self.assertEqual(self.extract("<a href='/bid'>Tender for road repair and maintenance services</a>"),[])
    def test_not_started_and_missing_or_ambiguous_dates(self):
        html="""<table><tr><th>Title</th><th>Start Date</th><th>End Date</th></tr>
        <tr><td><a href='/later'>Invitation for NGO healthcare proposals in schools</a></td><td>05/01/2027</td><td>31/01/2027</td></tr>
        <tr><td>Call for grants for disability programmes</td><td></td><td>01/01/2027 or 03/01/2027</td></tr></table>"""
        r=self.extract(html)
        self.assertEqual(len(r),1)
        self.assertIsNone(r[0]["deadline"])
    def test_captcha_and_robots_limits(self):
        def fake(url):
            if url.endswith("robots.txt"):return "User-agent: *\nAllow: /",url,"text/plain"
            return "<input name='captcha'><p>Enter CAPTCHA</p>",url,"text/html"
        status,leads=scan_source(self.source,self.today,getter=fake,pause=lambda _:None)
        self.assertEqual(status["status"],"captcha-limited");self.assertEqual(leads,[])
        def blocked(url):return "User-agent: *\nDisallow: /",url,"text/plain"
        status,leads=scan_source(self.source,self.today,getter=blocked,pause=lambda _:None)
        self.assertEqual(status["status"],"robots-restricted-or-unavailable");self.assertEqual(leads,[])
if __name__=="__main__":unittest.main()
