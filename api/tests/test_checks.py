from datetime import date

from app.agent.checks import run_checks, score, to_minutes
from app.schemas import Activity, Day, DayWeather, Itinerary, Place, TripRequest


def req(**kw) -> TripRequest:
    base = {"destination": "Kochi", "start_date": date(2027, 1, 10), "days": 2, "budget": 20000,
            "pace": "relaxed"}
    return TripRequest(**{**base, **kw})


def act(start, end, title="Stop", outdoor=False, cost=0, cat="sight", lat=9.96, travel=None) -> Activity:
    return Activity(start=start, end=end, title=title, place=Place(name=title, lat=lat, lon=76.24 if lat else None,
                                                                 status="found" if lat else "not_found"),
                    category=cat, outdoor=outdoor, est_cost=cost, travel_from_prev_min=travel)


def full(n, **kw) -> Day:
    """A day with one ordinary stop, so it is not flagged as empty."""
    return Day(day=n, activities=[act("09:00", "10:00", title=f"Stop {n}")], **kw)


def itin(days, stay=0, transport=0) -> Itinerary:
    return Itinerary(title="T", days=days, accommodation_per_night=stay, transport_estimate=transport)


def kinds(issues):
    return sorted(i.kind for i in issues)


def test_good_plan_has_no_issues():
    it = itin([Day(day=1, activities=[act("09:00", "10:00"), act("10:30", "12:00", travel=20)]),
               Day(day=2, activities=[act("09:00", "11:00")])], stay=3000, transport=2000)
    issues = run_checks(it, req())
    assert issues == []
    assert score(issues) == 100


def test_budget_counts_nights_not_days():
    it = itin([Day(day=1, activities=[act("09:00", "10:00", cost=5000)]), full(2)], stay=10000, transport=5000)
    assert it.total_cost() == 5000 + 10000 * 1 + 5000
    assert kinds(run_checks(it, req(budget=19999))) == ["budget"]
    assert run_checks(it, req(budget=20000)) == []


def test_wrong_number_of_days():
    assert kinds(run_checks(itin([full(1)]), req(days=2))) == ["timing"]


def test_bad_times_and_overlap():
    it = itin([Day(day=1, activities=[act("9am", "10:00"), act("11:00", "10:00")]),
               Day(day=2, activities=[act("09:00", "11:00"), act("10:30", "12:00")])])
    msgs = [i.message for i in run_checks(it, req())]
    assert any("invalid time" in m for m in msgs)
    assert any("ends" in m for m in msgs)
    assert any("before the previous stop ends" in m for m in msgs)


def test_rain_flags_only_outdoor_days():
    wet = DayWeather(rain_prob=80, summary="Rain")
    it = itin([Day(day=1, weather=wet, activities=[act("09:00", "10:00", title="Beach", outdoor=True)]),
               Day(day=2, weather=wet, activities=[act("09:00", "10:00", title="Museum")])])
    issues = run_checks(it, req())
    assert kinds(issues) == ["weather"] and issues[0].day == 1 and "Beach" in issues[0].message


def test_pace_ignores_meals():
    stops = [act(f"{h:02d}:00", f"{h:02d}:30") for h in range(8, 12)]  # 4 sights
    meals = [act("13:00", "14:00", cat="food"), act("19:00", "20:00", cat="food")]
    it = itin([Day(day=1, activities=stops + meals), full(2)])
    assert kinds(run_checks(it, req(pace="relaxed"))) == ["pace"]
    assert [i for i in run_checks(it, req(pace="balanced")) if i.day == 1] == []


def test_missing_place_is_flagged_but_transport_is_not():
    it = itin([Day(day=1, activities=[act("09:00", "10:00", title="Made Up Palace", lat=None),
                                      act("11:00", "12:00", title="Taxi", cat="transport", lat=None)]), full(2)])
    issues = run_checks(it, req())
    assert kinds(issues) == ["place_not_found"] and "Made Up Palace" in issues[0].message


def test_travel_time_too_long_for_gap():
    it = itin([Day(day=1, activities=[act("09:00", "10:00", title="A"), act("10:15", "11:00", title="B", travel=60)]),
               full(2)])
    issues = run_checks(it, req())
    assert kinds(issues) == ["travel_time"]


def test_holiday_is_info_and_does_not_lower_score():
    it = itin([full(1, date=date(2027, 1, 10)), full(2, date=date(2027, 1, 11))])
    issues = run_checks(it, req(), {date(2027, 1, 11): "Test Day"})
    assert kinds(issues) == ["holiday"] and issues[0].severity == "info"
    assert score(issues) == 100


def test_to_minutes():
    assert to_minutes("00:00") == 0 and to_minutes("23:59") == 1439
    assert to_minutes("24:00") is None and to_minutes("9:00") is None


def test_nearly_empty_day_is_flagged():
    it = itin([Day(day=1, activities=[act("09:00", "10:00", cat="food")]), Day(day=2, activities=[act("09:00", "10:00")])])
    issues = run_checks(it, req(pace="balanced"))
    assert [i.day for i in issues if i.kind == "pace"] == [1, 2]
    assert "nearly empty" in issues[0].message


def test_unchecked_place_is_not_called_fake():
    a = act("09:00", "10:00", title="Real Palace", lat=None)
    a.place.status = "unchecked"  # map service was down
    assert run_checks(itin([Day(day=1, activities=[a]), full(2)]), req()) == []


def test_missing_restaurant_is_only_a_note():
    it = itin([Day(day=1, activities=[act("09:00", "10:00"), act("12:00", "13:00", title="Tiny Cafe", cat="food", lat=None)]),
               full(2)])
    issues = run_checks(it, req())
    assert [(i.kind, i.severity) for i in issues] == [("place_not_found", "info")]
