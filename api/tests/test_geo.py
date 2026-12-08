import httpx
import pytest

from app.tools import geo
from app.tools.geo import haversine_km, name_variants
from app.tools.routing import estimate_minutes


def test_name_variants_strip_brackets_and_prefixes():
    v = name_variants("Kumarakom Houseboat Cruise (Vembanad Lake)", "Kochi")
    assert v[:2] == ["Kumarakom Houseboat Cruise (Vembanad Lake), Kochi", "Kumarakom Houseboat Cruise (Vembanad Lake)"]
    assert "Kumarakom Houseboat Cruise" in v and "Vembanad Lake" in v
    assert name_variants("Kashi Art Cafe, Fort Kochi", "Kochi")[-1] == "Kashi Art Cafe"


def test_distance_and_fallback_time():
    assert round(haversine_km(9.93, 76.26, 10.0, 76.26)) == 8
    assert estimate_minutes(0) == 5 and estimate_minutes(10) == 34


@pytest.fixture
def reset_geo(monkeypatch):
    monkeypatch.setattr(geo, "_photon_down_until", 0.0)
    monkeypatch.setattr(geo, "_nominatim_last", 0.0)


def test_falls_back_to_nominatim_and_skips_photon_after(reset_geo, monkeypatch):
    photon_calls = []

    def photon_down(q, near):
        photon_calls.append(q)
        raise httpx.ConnectTimeout("timeout")

    monkeypatch.setattr(geo, "_photon", photon_down)
    monkeypatch.setattr(geo, "_nominatim", lambda q, near: geo.GeoResult(q, 9.96, 76.26, "IN", "attraction"))
    assert geo.geocode("Mattancherry Palace").lat == 9.96
    assert geo.geocode("St Francis Church").lat == 9.96
    assert photon_calls == ["Mattancherry Palace"]  # skipped during cooldown


def test_find_place_raises_when_no_service_answers(reset_geo, monkeypatch):
    def down(q, near):
        raise httpx.ConnectTimeout("timeout")

    monkeypatch.setattr(geo, "_photon", down)
    monkeypatch.setattr(geo, "_nominatim", down)
    with pytest.raises(geo.GeoServiceError):
        geo.find_place("Mattancherry Palace", "Kochi", (9.93, 76.26), 250)


def test_find_place_none_when_far_away(reset_geo, monkeypatch):
    monkeypatch.setattr(geo, "_photon", lambda q, near: geo.GeoResult(q, 28.6, 77.2, "IN", "city"))  # Delhi
    assert geo.find_place("Some Fort", "Kochi", (9.93, 76.26), 250) is None
