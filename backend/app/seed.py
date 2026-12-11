"""Seed data and topology builders for Banashankari, Bengaluru South."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import MeshLink, MeshNode, SimulationState, utcnow
from app.routing import haversine_m

DEFAULT_USER_LAT = 12.9255
DEFAULT_USER_LNG = 77.5468

SEED_NODES: list[dict] = [
    {
        "id": "you",
        "name": "YOU (Handheld Node)",
        "role": "user",
        "hub_type": None,
        "lat": DEFAULT_USER_LAT,
        "lng": DEFAULT_USER_LNG,
        "status": "online",
        "battery_pct": 86,
        "bearers": "ble,lora,cell",
        "lora_freq_mhz": 915.0,
        "phone": None,
        "address": "Banashankari 2nd Stage, Bengaluru South",
    },
    {
        "id": "hospital",
        "name": "Banashankari Emergency Hospital",
        "role": "hub",
        "hub_type": "hospital",
        "lat": 12.9182,
        "lng": 77.5554,
        "status": "online",
        "battery_pct": 100,
        "bearers": "ble,lora,cell,drone_rf",
        "lora_freq_mhz": 915.0,
        "phone": "108",
        "address": "Outer Ring Rd, Banashankari 2nd Stage",
    },
    {
        "id": "police",
        "name": "Banashankari Police Station",
        "role": "hub",
        "hub_type": "police",
        "lat": 12.9332,
        "lng": 77.5542,
        "status": "online",
        "battery_pct": 100,
        "bearers": "ble,lora,cell,drone_rf",
        "lora_freq_mhz": 915.0,
        "phone": "112",
        "address": "24th Main Rd, Banashankari 2nd Stage",
    },
    {
        "id": "fire",
        "name": "Banashankari Fire & Rescue",
        "role": "hub",
        "hub_type": "fire",
        "lat": 12.9192,
        "lng": 77.5368,
        "status": "online",
        "battery_pct": 100,
        "bearers": "ble,lora,cell,drone_rf",
        "lora_freq_mhz": 915.0,
        "phone": "101",
        "address": "Kathriguppe Main Rd, Banashankari 3rd Stage",
    },
    {
        "id": "helpline",
        "name": "South Bengaluru Helpline Hub",
        "role": "hub",
        "hub_type": "helpline",
        "lat": 12.9325,
        "lng": 77.5375,
        "status": "online",
        "battery_pct": 100,
        "bearers": "ble,lora,cell,drone_rf",
        "lora_freq_mhz": 915.0,
        "phone": "1077",
        "address": "BDA Complex Relief Desk, Banashankari",
    },
    {
        "id": "relay-1",
        "name": "Relay Alpha (Kadirenahalli)",
        "role": "relay",
        "hub_type": None,
        "lat": 12.9220,
        "lng": 77.5512,
        "status": "online",
        "battery_pct": 92,
        "bearers": "ble,lora",
        "lora_freq_mhz": 915.0,
        "phone": None,
        "address": "Kadirenahalli Cross Peer Relay",
    },
    {
        "id": "relay-2",
        "name": "Relay Bravo (Kathriguppe)",
        "role": "relay",
        "hub_type": None,
        "lat": 12.9292,
        "lng": 77.5420,
        "status": "online",
        "battery_pct": 89,
        "bearers": "ble,lora",
        "lora_freq_mhz": 915.0,
        "phone": None,
        "address": "Kathriguppe Circle Peer Relay",
    },
    {
        "id": "relay-3",
        "name": "Relay Charlie (Padmanabhanagar)",
        "role": "relay",
        "hub_type": None,
        "lat": 12.9222,
        "lng": 77.5416,
        "status": "online",
        "battery_pct": 94,
        "bearers": "ble,lora",
        "lora_freq_mhz": 915.0,
        "phone": None,
        "address": "Padmanabhanagar Peer Relay",
    },
    {
        "id": "relay-4",
        "name": "Relay Delta (Jayanagar West)",
        "role": "relay",
        "hub_type": None,
        "lat": 12.9296,
        "lng": 77.5508,
        "status": "online",
        "battery_pct": 91,
        "bearers": "ble,lora",
        "lora_freq_mhz": 915.0,
        "phone": None,
        "address": "Yediyur / Jayanagar Peer Relay",
    },
    {
        "id": "drone-1",
        "name": "SkyRelay Drone-01",
        "role": "drone",
        "hub_type": None,
        "lat": 12.9272,
        "lng": 77.5482,
        "status": "offline",
        "battery_pct": 98,
        "bearers": "drone_rf,lora",
        "lora_freq_mhz": 915.0,
        "phone": None,
        "address": "Autonomous Aerial Mesh Node (120m AGL)",
    },
]

# (id, source, target, bearer, bandwidth_kbps, latency_ms, reliability, default_active)
SEED_LINKS: list[tuple[str, str, str, str, float, float, float, bool]] = [
    # Cellular 4G/5G direct links
    ("cell-you-hospital", "you", "hospital", "cell", 48000.0, 22.0, 0.98, True),
    ("cell-you-police", "you", "police", "cell", 48000.0, 20.0, 0.98, True),
    ("cell-you-fire", "you", "fire", "cell", 48000.0, 24.0, 0.98, True),
    ("cell-you-helpline", "you", "helpline", "cell", 48000.0, 21.0, 0.98, True),
    # BLE 5.0 spider-web phone-to-phone mesh (short range, high relative mesh bandwidth)
    ("ble-you-r1", "you", "relay-1", "ble", 1400.0, 26.0, 0.95, True),
    ("ble-you-r2", "you", "relay-2", "ble", 1400.0, 25.0, 0.95, True),
    ("ble-you-r3", "you", "relay-3", "ble", 1400.0, 27.0, 0.94, True),
    ("ble-you-r4", "you", "relay-4", "ble", 1400.0, 24.0, 0.95, True),
    ("ble-r1-r3", "relay-1", "relay-3", "ble", 1250.0, 32.0, 0.93, True),
    ("ble-r1-r4", "relay-1", "relay-4", "ble", 1250.0, 31.0, 0.93, True),
    ("ble-r2-r3", "relay-2", "relay-3", "ble", 1250.0, 30.0, 0.93, True),
    ("ble-r2-r4", "relay-2", "relay-4", "ble", 1250.0, 30.0, 0.93, True),
    ("ble-r1-hospital", "relay-1", "hospital", "ble", 1350.0, 28.0, 0.94, True),
    ("ble-r4-police", "relay-4", "police", "ble", 1350.0, 28.0, 0.94, True),
    ("ble-r3-fire", "relay-3", "fire", "ble", 1350.0, 29.0, 0.94, True),
    ("ble-r2-helpline", "relay-2", "helpline", "ble", 1350.0, 28.0, 0.94, True),
    # 915 MHz LoRa long-range low-bandwidth RF links
    ("lora-r1-hospital", "relay-1", "hospital", "lora", 5.4, 310.0, 0.91, True),
    ("lora-r1-police", "relay-1", "police", "lora", 5.4, 340.0, 0.89, True),
    ("lora-r2-helpline", "relay-2", "helpline", "lora", 5.4, 305.0, 0.91, True),
    ("lora-r2-fire", "relay-2", "fire", "lora", 5.4, 335.0, 0.89, True),
    ("lora-r3-fire", "relay-3", "fire", "lora", 5.4, 300.0, 0.91, True),
    ("lora-r4-police", "relay-4", "police", "lora", 5.4, 300.0, 0.91, True),
    ("lora-you-r1", "you", "relay-1", "lora", 5.4, 290.0, 0.90, True),
    ("lora-you-r2", "you", "relay-2", "lora", 5.4, 290.0, 0.90, True),
    # Aerial Drone Relay links (active only when SkyRelay Drone-01 is deployed)
    ("drone-you", "you", "drone-1", "drone_rf", 8500.0, 38.0, 0.97, False),
    ("drone-hospital", "drone-1", "hospital", "drone_rf", 8500.0, 44.0, 0.97, False),
    ("drone-police", "drone-1", "police", "drone_rf", 8500.0, 44.0, 0.97, False),
    ("drone-fire", "drone-1", "fire", "drone_rf", 8500.0, 46.0, 0.97, False),
    ("drone-helpline", "drone-1", "helpline", "drone_rf", 8500.0, 45.0, 0.97, False),
]


def ensure_seeded(db: Session) -> None:
    """Seed initial simulation state, nodes, and links if the database is empty."""
    sim = db.get(SimulationState, 1)
    if sim is None:
        sim = SimulationState(
            id=1,
            towers_online=True,
            blackout_active=False,
            drone_deployed=False,
            map_mode="normal",
            user_lat=DEFAULT_USER_LAT,
            user_lng=DEFAULT_USER_LNG,
            user_gps_live=False,
            updated_at=utcnow(),
        )
        db.add(sim)

    existing_nodes = {n.id: n for n in db.query(MeshNode).all()}
    for spec in SEED_NODES:
        if spec["id"] not in existing_nodes:
            node = MeshNode(**spec)
            db.add(node)
            existing_nodes[spec["id"]] = node

    db.flush()

    existing_links = {l.id for l in db.query(MeshLink).all()}
    for lid, src, dst, bearer, bw, lat_ms, rel, active in SEED_LINKS:
        if lid not in existing_links:
            u = existing_nodes[src]
            v = existing_nodes[dst]
            db.add(
                MeshLink(
                    id=lid,
                    source_id=src,
                    target_id=dst,
                    bearer=bearer,
                    distance_m=haversine_m(u.lat, u.lng, v.lat, v.lng),
                    bandwidth_kbps=bw,
                    latency_ms=lat_ms,
                    reliability=rel,
                    active=active,
                )
            )

    db.commit()


def reset_topology_to_baseline(db: Session) -> SimulationState:
    """Restore nodes, links, and simulation state to clean Banashankari defaults."""
    ensure_seeded(db)

    sim = db.get(SimulationState, 1)
    assert sim is not None
    sim.towers_online = True
    sim.blackout_active = False
    sim.drone_deployed = False
    sim.map_mode = "normal"
    sim.user_lat = DEFAULT_USER_LAT
    sim.user_lng = DEFAULT_USER_LNG
    sim.user_gps_live = False
    sim.updated_at = utcnow()

    nodes = {n.id: n for n in db.query(MeshNode).all()}
    for spec in SEED_NODES:
        node = nodes[spec["id"]]
        node.lat = spec["lat"]
        node.lng = spec["lng"]
        node.status = spec["status"]
        node.battery_pct = spec["battery_pct"]

    links = {l.id: l for l in db.query(MeshLink).all()}
    for lid, src, dst, _bearer, _bw, _lat, _rel, default_active in SEED_LINKS:
        link = links[lid]
        u = nodes[src]
        v = nodes[dst]
        link.distance_m = haversine_m(u.lat, u.lng, v.lat, v.lng)
        link.active = default_active

    db.commit()
    db.refresh(sim)
    return sim
