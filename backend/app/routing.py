"""Haversine geodesy, compass bearing, and multi-bearer Dijkstra mesh router."""

from __future__ import annotations

import heapq
import math
from typing import Iterable

from sqlalchemy.orm import Session

from app.models import MeshLink, MeshNode
from app.schemas import LanguageCode, NavigationStepOut, RouteResultOut

EARTH_RADIUS_M = 6_371_000.0
WALKING_SPEED_M_PER_MIN = 75.0  # 4.5 km/h brisk emergency walking pace

BEARER_WEIGHTS: dict[str, float] = {
    "cell": 0.80,
    "ble": 1.05,
    "drone_rf": 1.35,
    "lora": 1.65,
}

CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]

CARDINAL_LABELS: dict[LanguageCode, dict[str, str]] = {
    "en": {
        "N": "north",
        "NE": "northeast",
        "E": "east",
        "SE": "southeast",
        "S": "south",
        "SW": "southwest",
        "W": "west",
        "NW": "northwest",
    },
    "hi": {
        "N": "उत्तर",
        "NE": "उत्तर-पूर्व",
        "E": "पूर्व",
        "SE": "दक्षिण-पूर्व",
        "S": "दक्षिण",
        "SW": "दक्षिण-पश्चिम",
        "W": "पश्चिम",
        "NW": "उत्तर-पश्चिम",
    },
    "kn": {
        "N": "ಉತ್ತರ",
        "NE": "ಈಶಾನ್ಯ",
        "E": "ಪೂರ್ವ",
        "SE": "ಆಗ್ನೇಯ",
        "S": "ದಕ್ಷಿಣ",
        "SW": "ನೈಋತ್ಯ",
        "W": "ಪಶ್ಚಿಮ",
        "NW": "ವಾಯವ್ಯ",
    },
}

BEARER_NAMES: dict[LanguageCode, dict[str, str]] = {
    "en": {
        "ble": "BLE 5.0 phone mesh",
        "lora": "915 MHz LoRa RF",
        "cell": "Cellular 4G/5G",
        "drone_rf": "Aerial Drone Relay",
        "walk": "Direct walk",
    },
    "hi": {
        "ble": "BLE 5.0 फ़ोन मेश",
        "lora": "915 MHz LoRa रेडियो",
        "cell": "सेलुलर 4G/5G",
        "drone_rf": "ड्रोन रिले लिंक",
        "walk": "सीधा पैदल मार्ग",
    },
    "kn": {
        "ble": "BLE 5.0 ಫೋನ್ ಮೆಶ್",
        "lora": "915 MHz LoRa ರೇಡಿಯೋ",
        "cell": "ಸೆಲ್ಯುಲರ್ 4G/5G",
        "drone_rf": "ಡ್ರೋನ್ ರಿಲೇ ಲಿಂಕ್",
        "walk": "ನೇರ ನಡಿಗೆ ಮಾರ್ಗ",
    },
}


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Return great-circle distance in meters between two WGS84 coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = math.sin(d_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return round(EARTH_RADIUS_M * c, 1)


def compass_bearing_deg(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Return initial forward compass bearing in degrees [0, 360)."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_lambda = math.radians(lng2 - lng1)
    y = math.sin(d_lambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(d_lambda)
    deg = (math.degrees(math.atan2(y, x)) + 360.0) % 360.0
    return round(deg, 1)


def bearing_to_cardinal(deg: float) -> str:
    """Map bearing degrees [0, 360) to 8-wind cardinal direction."""
    idx = int((deg + 22.5) // 45.0) % 8
    return CARDINALS[idx]


def walking_eta_minutes(distance_m: float) -> float:
    """Estimate emergency walking time in minutes at 4.5 km/h."""
    if distance_m <= 0:
        return 0.0
    return round(max(1.0, distance_m / WALKING_SPEED_M_PER_MIN), 1)


def edge_cost(link: MeshLink) -> float:
    """Compute multi-bearer Dijkstra cost for an active link."""
    weight = BEARER_WEIGHTS.get(link.bearer, 1.5)
    distance_term = (link.distance_m / 1000.0) * weight
    latency_term = link.latency_ms / 1000.0
    reliability_penalty = max(0.0, 1.0 - link.reliability) * 5.0
    hop_penalty = 0.15
    return distance_term + latency_term + reliability_penalty + hop_penalty


def _format_step_instruction(
    language: LanguageCode,
    to_name: str,
    distance_m: float,
    cardinal: str,
    bearer: str,
    eta_min: float,
) -> str:
    dir_word = CARDINAL_LABELS[language][cardinal]
    bearer_word = BEARER_NAMES[language].get(bearer, bearer)
    dist_int = int(round(distance_m))
    if language == "hi":
        return f"{dir_word} की ओर {dist_int} मी. चलकर {to_name} तक जाएं (~{eta_min:.0f} मि., {bearer_word})"
    if language == "kn":
        return f"{dir_word} ದಿಕ್ಕಿಗೆ {dist_int} ಮೀ. ನಡೆದು {to_name} ತಲುಪಿ (~{eta_min:.0f} ನಿ., {bearer_word})"
    return f"Head {dir_word} ({cardinal}) {dist_int} m toward {to_name} (~{eta_min:.0f} min walk, {bearer_word})"


def _classify_primary_bearer(bearers: list[str]) -> str:
    if not bearers:
        return "dtn_stored"
    if "drone_rf" in bearers:
        return "drone_relay"
    if "cell" in bearers and len(bearers) == 1:
        return "cell"
    if "lora" in bearers and "ble" not in bearers:
        return "lora_mesh"
    if "ble" in bearers and "lora" in bearers:
        return "ble_mesh"
    if "ble" in bearers:
        return "ble_mesh"
    return bearers[0]


def compute_route(
    nodes_by_id: dict[str, MeshNode],
    links: Iterable[MeshLink],
    source_id: str,
    target_id: str,
    language: LanguageCode = "en",
) -> RouteResultOut:
    """Run multi-bearer Dijkstra on active mesh links from source_id to target_id."""
    src_node = nodes_by_id[source_id]
    dst_node = nodes_by_id[target_id]

    direct_dist = haversine_m(src_node.lat, src_node.lng, dst_node.lat, dst_node.lng)
    direct_bearing = compass_bearing_deg(src_node.lat, src_node.lng, dst_node.lat, dst_node.lng)
    direct_cardinal = bearing_to_cardinal(direct_bearing)

    adjacency: dict[str, list[tuple[str, MeshLink, float]]] = {nid: [] for nid in nodes_by_id}
    for link in links:
        if not link.active:
            continue
        if link.source_id not in nodes_by_id or link.target_id not in nodes_by_id:
            continue
        if nodes_by_id[link.source_id].status == "offline" or nodes_by_id[link.target_id].status == "offline":
            continue
        cost = edge_cost(link)
        adjacency[link.source_id].append((link.target_id, link, cost))
        adjacency[link.target_id].append((link.source_id, link, cost))

    dist_map: dict[str, float] = {source_id: 0.0}
    prev_node: dict[str, str] = {}
    prev_link: dict[str, MeshLink] = {}
    heap: list[tuple[float, str]] = [(0.0, source_id)]

    while heap:
        curr_cost, curr_id = heapq.heappop(heap)
        if curr_id == target_id:
            break
        if curr_cost > dist_map.get(curr_id, float("inf")):
            continue
        for nxt_id, link, weight in adjacency.get(curr_id, []):
            cand = curr_cost + weight
            if cand < dist_map.get(nxt_id, float("inf")):
                dist_map[nxt_id] = cand
                prev_node[nxt_id] = curr_id
                prev_link[nxt_id] = link
                heapq.heappush(heap, (cand, nxt_id))

    if target_id not in dist_map:
        # Unreachable over radio/mesh (e.g., severe blackout partition): still give offline compass walk guidance!
        walk_eta = walking_eta_minutes(direct_dist)
        offline_step = NavigationStepOut(
            step_number=1,
            from_node_id=source_id,
            to_node_id=target_id,
            to_name=dst_node.name,
            bearer="walk",
            distance_m=direct_dist,
            bearing_deg=direct_bearing,
            cardinal=direct_cardinal,
            walk_eta_min=walk_eta,
            instruction=_format_step_instruction(
                language, dst_node.name, direct_dist, direct_cardinal, "walk", walk_eta
            ),
        )
        return RouteResultOut(
            reachable=False,
            source_id=source_id,
            target_id=target_id,
            path=[source_id, target_id],
            path_coords=[[src_node.lat, src_node.lng], [dst_node.lat, dst_node.lng]],
            bearers=[],
            primary_bearer="dtn_stored",
            total_distance_m=direct_dist,
            direct_distance_m=direct_dist,
            walking_eta_min=walk_eta,
            bearing_deg=direct_bearing,
            cardinal=direct_cardinal,
            estimated_latency_ms=0.0,
            hop_count=0,
            total_cost=0.0,
            steps=[offline_step],
        )

    # Reconstruct path
    path: list[str] = []
    used_links: list[MeshLink] = []
    cursor = target_id
    while cursor != source_id:
        path.append(cursor)
        used_links.append(prev_link[cursor])
        cursor = prev_node[cursor]
    path.append(source_id)
    path.reverse()
    used_links.reverse()

    path_coords = [[nodes_by_id[nid].lat, nodes_by_id[nid].lng] for nid in path]
    total_distance = round(sum(l.distance_m for l in used_links), 1)
    total_latency = round(sum(l.latency_ms for l in used_links), 1)
    bearers = [l.bearer for l in used_links]
    primary_bearer = _classify_primary_bearer(bearers)
    total_walk_eta = walking_eta_minutes(total_distance)

    steps: list[NavigationStepOut] = []
    for idx, link in enumerate(used_links, start=1):
        u_id = path[idx - 1]
        v_id = path[idx]
        u = nodes_by_id[u_id]
        v = nodes_by_id[v_id]
        seg_dist = haversine_m(u.lat, u.lng, v.lat, v.lng)
        seg_bearing = compass_bearing_deg(u.lat, u.lng, v.lat, v.lng)
        seg_cardinal = bearing_to_cardinal(seg_bearing)
        seg_eta = walking_eta_minutes(seg_dist)
        steps.append(
            NavigationStepOut(
                step_number=idx,
                from_node_id=u_id,
                to_node_id=v_id,
                to_name=v.name,
                bearer=link.bearer,
                distance_m=seg_dist,
                bearing_deg=seg_bearing,
                cardinal=seg_cardinal,
                walk_eta_min=seg_eta,
                instruction=_format_step_instruction(
                    language, v.name, seg_dist, seg_cardinal, link.bearer, seg_eta
                ),
            )
        )

    return RouteResultOut(
        reachable=True,
        source_id=source_id,
        target_id=target_id,
        path=path,
        path_coords=path_coords,
        bearers=bearers,
        primary_bearer=primary_bearer,
        total_distance_m=total_distance,
        direct_distance_m=direct_dist,
        walking_eta_min=total_walk_eta,
        bearing_deg=direct_bearing,
        cardinal=direct_cardinal,
        estimated_latency_ms=total_latency,
        hop_count=len(used_links),
        total_cost=round(dist_map[target_id], 3),
        steps=steps,
    )


def recompute_link_distances(db: Session) -> None:
    """Recalculate all link Haversine distances after a GPS coordinate update."""
    nodes = {n.id: n for n in db.query(MeshNode).all()}
    for link in db.query(MeshLink).all():
        src = nodes.get(link.source_id)
        dst = nodes.get(link.target_id)
        if src and dst:
            link.distance_m = haversine_m(src.lat, src.lng, dst.lat, dst.lng)
