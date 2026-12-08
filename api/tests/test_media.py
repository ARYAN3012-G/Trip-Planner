from app.tools import media


def test_wikipedia_article_far_from_place_is_rejected(monkeypatch):
    page = {"pageid": 1, "title": "Some Other Cafe", "extract": "x", "coordinates": [{"lat": 28.6, "lon": 77.2}]}
    monkeypatch.setattr(media, "_wiki_lookup", lambda q: page)
    assert media.place_info("Kashi Art Cafe", "Kochi", 9.96, 76.24) is None


def test_wikipedia_article_near_place_is_used(monkeypatch):
    page = {"pageid": 1, "title": "Mattancherry Palace", "extract": "Built in 1555.",
            "coordinates": [{"lat": 9.9584, "lon": 76.2592}], "thumbnail": {"source": "https://img/x.jpg"},
            "fullurl": "https://en.wikipedia.org/wiki/Mattancherry_Palace"}
    monkeypatch.setattr(media, "_wiki_lookup", lambda q: page)
    info = media.place_info("Mattancherry Palace", "Kochi", 9.958, 76.259)
    assert info.title == "Mattancherry Palace" and info.photo.url == "https://img/x.jpg"


def test_unlocated_place_skips_lookup(monkeypatch):
    monkeypatch.setattr(media, "_wiki_lookup", lambda q: (_ for _ in ()).throw(AssertionError("called")))
    assert media.place_info("Somewhere", "Kochi", None, None) is None
