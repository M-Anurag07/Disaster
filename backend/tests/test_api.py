"""Backend API and routing/DTN/persistence test suite for PulseMesh."""

from __future__ import annotations


def test_health_and_initial_seed(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["map_mode"] == "normal"

    state_res = client.get("/api/state")
    assert state_res.status_code == 200
    snap = state_res.json()
    assert snap["simulation"]["towers_online"] is True
    assert snap["simulation"]["blackout_active"] is False
    assert snap["simulation"]["drone_deployed"] is False
    assert len(snap["hubs_summary"]) == 4
    hub_ids = {h["id"] for h in snap["hubs_summary"]}
    assert hub_ids == {"hospital", "police", "fire", "helpline"}

    # Ensure seeded hubs are cleanly separated from YOU (> 400 m)
    for hub in snap["hubs_summary"]:
        assert hub["distance_m"] > 400.0


def test_route_isolation_for_every_hub(client):
    for hub_id in ("hospital", "police", "fire", "helpline"):
        res = client.post("/api/route", json={"source_id": "you", "target_id": hub_id, "language": "en"})
        assert res.status_code == 200
        route = res.json()
        assert route["reachable"] is True
        assert route["target_id"] == hub_id
        assert route["path"][0] == "you"
        assert route["path"][-1] == hub_id
        assert route["total_distance_m"] > 0
        assert route["walking_eta_min"] >= 1.0
        assert len(route["steps"]) >= 1


def test_invalid_and_same_node_routes_return_400(client):
    same_res = client.post("/api/route", json={"source_id": "you", "target_id": "you"})
    assert same_res.status_code == 400

    unknown_res = client.post("/api/route", json={"source_id": "you", "target_id": "nonexistent_hub"})
    assert unknown_res.status_code == 400


def test_gps_sync_updates_positions_and_persists(client):
    new_lat, new_lng = 12.9275, 77.5495
    res = client.post("/api/gps", json={"lat": new_lat, "lng": new_lng, "live": True})
    assert res.status_code == 200
    snap = res.json()
    assert snap["simulation"]["user_lat"] == new_lat
    assert snap["simulation"]["user_lng"] == new_lng
    assert snap["simulation"]["user_gps_live"] is True

    # Confirm persisted on fresh GET /api/state
    refetched = client.get("/api/state").json()
    assert refetched["simulation"]["user_lat"] == new_lat
    assert refetched["simulation"]["user_gps_live"] is True


def test_scenario_transitions_dtn_queue_and_drone_flush(client):
    # 1. Cut Towers -> cell down, mesh still delivers to Fire Station
    cut_res = client.post("/api/scenarios/cut-towers")
    assert cut_res.status_code == 200
    assert cut_res.json()["simulation"]["towers_online"] is False
    assert cut_res.json()["simulation"]["map_mode"] == "towers_down"

    route_fire = client.post("/api/route", json={"source_id": "you", "target_id": "fire"}).json()
    assert route_fire["reachable"] is True
    assert route_fire["primary_bearer"] in ("ble_mesh", "lora_mesh")
    assert route_fire["path"][-1] == "fire"

    # 2. Blackout -> network partitioned, SOS gets queued in DTN
    blk_res = client.post("/api/scenarios/blackout")
    assert blk_res.status_code == 200
    assert blk_res.json()["simulation"]["blackout_active"] is True
    assert blk_res.json()["simulation"]["map_mode"] == "blackout"

    sos_res = client.post(
        "/api/sos",
        json={
            "target_hub_id": "fire",
            "category": "fire",
            "severity": "critical",
            "body": "Transformer fire near Kathriguppe Cross",
            "language": "en",
        },
    )
    assert sos_res.status_code == 201
    queued_msg = sos_res.json()
    assert queued_msg["status"] == "queued"
    assert queued_msg["bearer_used"] == "dtn_stored"
    assert queued_msg["target_hub_id"] == "fire"

    # 3. Deploy Drone -> restores bridge and flushes DTN queue automatically
    drone_res = client.post("/api/scenarios/drone")
    assert drone_res.status_code == 200
    drone_data = drone_res.json()
    assert drone_data["simulation"]["drone_deployed"] is True
    assert drone_data["simulation"]["map_mode"] == "drone_relay"
    assert drone_data["flushed_count"] == 1
    assert queued_msg["id"] in drone_data["flushed_ids"]

    msgs = client.get("/api/messages").json()
    flushed_record = next(m for m in msgs if m["id"] == queued_msg["id"])
    assert flushed_record["status"] == "delivered"
    assert flushed_record["bearer_used"] == "drone_relay"

    # 4. Reset -> restores normal state
    reset_res = client.post("/api/scenarios/reset")
    assert reset_res.status_code == 200
    reset_sim = reset_res.json()["simulation"]
    assert reset_sim["towers_online"] is True
    assert reset_sim["blackout_active"] is False
    assert reset_sim["drone_deployed"] is False
    assert reset_sim["map_mode"] == "normal"


def test_pager_broadcast_and_validation(client):
    res = client.post(
        "/api/pager",
        json={
            "target_hub_id": "helpline",
            "frequency_mhz": 915.4,
            "body": "Need insulin & water at 2nd Stage",
            "language": "en",
        },
    )
    assert res.status_code == 201
    msg = res.json()
    assert msg["status"] == "pager_sent"
    assert msg["bearer_used"] == "pager_rf"
    assert msg["frequency_mhz"] == 915.4

    bad_freq = client.post(
        "/api/pager",
        json={
            "target_hub_id": "helpline",
            "frequency_mhz": 433.0,
            "body": "Out of band test",
            "language": "en",
        },
    )
    assert bad_freq.status_code == 422


def test_multilingual_offline_chatbot(client):
    for lang, prompt in [
        ("en", "Where do I go for fire emergency?"),
        ("hi", "अस्पताल कहाँ है?"),
        ("kn", "ಆಫ್‌ಲೈನ್ SOS ಹೇಗೆ ಕಳುಹಿಸುವುದು?"),
    ]:
        res = client.post("/api/chat", json={"message": prompt, "language": lang})
        assert res.status_code == 200
        data = res.json()
        assert data["language"] == lang
        assert data["mode"] == "offline_rulebook"
        assert len(data["reply"]) > 10
