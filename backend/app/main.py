"""FastAPI application entry point and emergency mesh API endpoints."""

from __future__ import annotations

import json
import uuid
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.chatbot import answer_rescue_query
from app.config import settings
from app.database import Base, SessionLocal, engine, get_db
from app.dtn import flush_dtn_queue
from app.models import EmergencyMessage, MeshLink, MeshNode, SimulationState, utcnow
from app.routing import (
    bearing_to_cardinal,
    compass_bearing_deg,
    compute_route,
    haversine_m,
    recompute_link_distances,
    walking_eta_minutes,
)
from app.schemas import (
    ChatRequest,
    ChatResponseOut,
    HubSummaryOut,
    LanguageCode,
    LinkOut,
    MessageOut,
    NodeOut,
    PagerRequest,
    RouteRequest,
    RouteResultOut,
    ScenarioMutationOut,
    SimulationStateOut,
    SosRequest,
    StateSnapshotOut,
    GpsSyncRequest,
)
from app.seed import ensure_seeded, reset_topology_to_baseline


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Create tables and ensure seed topology exists on startup."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_seeded(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Disaster-Resilient Emergency Communication & Offline Navigation Simulator API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _node_to_out(node: MeshNode) -> NodeOut:
    return NodeOut(
        id=node.id,
        name=node.name,
        role=node.role,
        hub_type=node.hub_type,
        lat=node.lat,
        lng=node.lng,
        status=node.status,
        battery_pct=node.battery_pct,
        bearers=[b.strip() for b in node.bearers.split(",") if b.strip()],
        lora_freq_mhz=node.lora_freq_mhz,
        phone=node.phone,
        address=node.address,
    )


def _link_to_out(link: MeshLink) -> LinkOut:
    return LinkOut(
        id=link.id,
        source_id=link.source_id,
        target_id=link.target_id,
        bearer=link.bearer,
        distance_m=link.distance_m,
        bandwidth_kbps=link.bandwidth_kbps,
        latency_ms=link.latency_ms,
        reliability=link.reliability,
        active=link.active,
    )


def _msg_to_out(msg: EmergencyMessage) -> MessageOut:
    try:
        route_path = json.loads(msg.route_path) if msg.route_path else []
    except json.JSONDecodeError:
        route_path = []
    return MessageOut(
        id=msg.id,
        sender_id=msg.sender_id,
        target_hub_id=msg.target_hub_id,
        category=msg.category,
        severity=msg.severity,
        body=msg.body,
        language=msg.language,
        bearer_used=msg.bearer_used,
        status=msg.status,
        route_path=route_path,
        route_distance_m=msg.route_distance_m,
        estimated_latency_ms=msg.estimated_latency_ms,
        hop_count=msg.hop_count,
        frequency_mhz=msg.frequency_mhz,
        created_at=msg.created_at,
        delivered_at=msg.delivered_at,
    )


def _sim_to_out(sim: SimulationState) -> SimulationStateOut:
    return SimulationStateOut(
        towers_online=sim.towers_online,
        blackout_active=sim.blackout_active,
        drone_deployed=sim.drone_deployed,
        map_mode=sim.map_mode,
        user_lat=sim.user_lat,
        user_lng=sim.user_lng,
        user_gps_live=sim.user_gps_live,
        updated_at=sim.updated_at,
    )


def _build_snapshot(db: Session, language: LanguageCode = "en") -> StateSnapshotOut:
    ensure_seeded(db)
    sim = db.get(SimulationState, 1)
    assert sim is not None
    nodes = db.query(MeshNode).order_by(MeshNode.id.asc()).all()
    links = db.query(MeshLink).order_by(MeshLink.id.asc()).all()
    messages = (
        db.query(EmergencyMessage)
        .order_by(EmergencyMessage.created_at.desc())
        .limit(100)
        .all()
    )

    nodes_by_id = {n.id: n for n in nodes}
    you = nodes_by_id["you"]

    hubs_summary: list[HubSummaryOut] = []
    for node in nodes:
        if node.role != "hub" or not node.hub_type:
            continue
        dist = haversine_m(you.lat, you.lng, node.lat, node.lng)
        bearing = compass_bearing_deg(you.lat, you.lng, node.lat, node.lng)
        cardinal = bearing_to_cardinal(bearing)
        route = compute_route(nodes_by_id, links, "you", node.id, language=language)
        hubs_summary.append(
            HubSummaryOut(
                id=node.id,
                name=node.name,
                hub_type=node.hub_type,
                lat=node.lat,
                lng=node.lng,
                status=node.status,
                distance_m=dist,
                walking_eta_min=walking_eta_minutes(dist),
                bearing_deg=bearing,
                cardinal=cardinal,
                reachable=route.reachable,
                primary_bearer=route.primary_bearer,
                phone=node.phone,
                address=node.address,
            )
        )

    dtn_queue_count = sum(1 for m in messages if m.status == "queued")
    return StateSnapshotOut(
        simulation=_sim_to_out(sim),
        nodes=[_node_to_out(n) for n in nodes],
        links=[_link_to_out(l) for l in links],
        hubs_summary=hubs_summary,
        messages=[_msg_to_out(m) for m in messages],
        dtn_queue_count=dtn_queue_count,
    )


@app.get("/api/health")
def health_check(db: Session = Depends(get_db)) -> dict[str, object]:
    ensure_seeded(db)
    sim = db.get(SimulationState, 1)
    return {
        "status": "ok",
        "database": "connected",
        "map_mode": sim.map_mode if sim else "normal",
    }


@app.get("/api/state", response_model=StateSnapshotOut)
def get_state(
    language: LanguageCode = Query(default="en"),
    db: Session = Depends(get_db),
) -> StateSnapshotOut:
    return _build_snapshot(db, language=language)


@app.post("/api/gps", response_model=StateSnapshotOut)
def sync_gps(payload: GpsSyncRequest, db: Session = Depends(get_db)) -> StateSnapshotOut:
    ensure_seeded(db)
    sim = db.get(SimulationState, 1)
    you = db.get(MeshNode, "you")
    assert sim is not None and you is not None

    sim.user_lat = payload.lat
    sim.user_lng = payload.lng
    sim.user_gps_live = payload.live
    sim.updated_at = utcnow()
    you.lat = payload.lat
    you.lng = payload.lng

    recompute_link_distances(db)
    db.commit()
    return _build_snapshot(db)


@app.post("/api/scenarios/cut-towers", response_model=ScenarioMutationOut)
def cut_towers(db: Session = Depends(get_db)) -> ScenarioMutationOut:
    ensure_seeded(db)
    sim = db.get(SimulationState, 1)
    assert sim is not None

    sim.towers_online = False
    if not sim.blackout_active:
        sim.map_mode = "drone_relay" if sim.drone_deployed else "towers_down"
    sim.updated_at = utcnow()

    for link in db.query(MeshLink).filter(MeshLink.bearer == "cell").all():
        link.active = False

    db.commit()
    flushed = flush_dtn_queue(db)
    db.refresh(sim)
    return ScenarioMutationOut(
        action="cut_towers",
        flushed_count=len(flushed),
        flushed_ids=flushed,
        simulation=_sim_to_out(sim),
    )


@app.post("/api/scenarios/blackout", response_model=ScenarioMutationOut)
def trigger_blackout(db: Session = Depends(get_db)) -> ScenarioMutationOut:
    ensure_seeded(db)
    sim = db.get(SimulationState, 1)
    assert sim is not None

    sim.towers_online = False
    sim.blackout_active = True
    sim.drone_deployed = False
    sim.map_mode = "blackout"
    sim.updated_at = utcnow()

    for node in db.query(MeshNode).all():
        if node.role in ("relay", "drone"):
            node.status = "offline"
        elif node.role == "hub":
            node.status = "degraded"
        else:
            node.status = "online"

    for link in db.query(MeshLink).all():
        link.active = False

    db.commit()
    db.refresh(sim)
    return ScenarioMutationOut(
        action="blackout",
        flushed_count=0,
        flushed_ids=[],
        simulation=_sim_to_out(sim),
    )


@app.post("/api/scenarios/drone", response_model=ScenarioMutationOut)
def deploy_drone(db: Session = Depends(get_db)) -> ScenarioMutationOut:
    ensure_seeded(db)
    sim = db.get(SimulationState, 1)
    assert sim is not None

    sim.drone_deployed = True
    sim.blackout_active = False
    sim.map_mode = "drone_relay"
    sim.updated_at = utcnow()

    drone = db.get(MeshNode, "drone-1")
    if drone is not None:
        drone.status = "deployed"

    for hub in db.query(MeshNode).filter(MeshNode.role == "hub").all():
        hub.status = "online"

    for link in db.query(MeshLink).filter(MeshLink.bearer == "drone_rf").all():
        link.active = True

    db.commit()
    flushed = flush_dtn_queue(db)
    db.refresh(sim)
    return ScenarioMutationOut(
        action="drone",
        flushed_count=len(flushed),
        flushed_ids=flushed,
        simulation=_sim_to_out(sim),
    )


@app.post("/api/scenarios/reset", response_model=ScenarioMutationOut)
def reset_simulation(db: Session = Depends(get_db)) -> ScenarioMutationOut:
    sim = reset_topology_to_baseline(db)
    flushed = flush_dtn_queue(db)
    db.refresh(sim)
    return ScenarioMutationOut(
        action="reset",
        flushed_count=len(flushed),
        flushed_ids=flushed,
        simulation=_sim_to_out(sim),
    )


@app.post("/api/route", response_model=RouteResultOut)
def calculate_route(payload: RouteRequest, db: Session = Depends(get_db)) -> RouteResultOut:
    ensure_seeded(db)
    if payload.source_id == payload.target_id:
        raise HTTPException(
            status_code=400,
            detail="source_id and target_id must be different nodes",
        )

    nodes_by_id = {n.id: n for n in db.query(MeshNode).all()}
    if payload.source_id not in nodes_by_id:
        raise HTTPException(status_code=400, detail=f"Unknown source_id: {payload.source_id}")
    if payload.target_id not in nodes_by_id:
        raise HTTPException(status_code=400, detail=f"Unknown target_id: {payload.target_id}")

    links = db.query(MeshLink).all()
    return compute_route(
        nodes_by_id,
        links,
        source_id=payload.source_id,
        target_id=payload.target_id,
        language=payload.language,
    )


@app.post("/api/sos", response_model=MessageOut, status_code=201)
def send_sos(payload: SosRequest, db: Session = Depends(get_db)) -> MessageOut:
    ensure_seeded(db)
    nodes_by_id = {n.id: n for n in db.query(MeshNode).all()}
    if payload.target_hub_id not in nodes_by_id or payload.target_hub_id == "you":
        raise HTTPException(status_code=400, detail=f"Invalid target_hub_id: {payload.target_hub_id}")

    links = db.query(MeshLink).all()
    route = compute_route(
        nodes_by_id,
        links,
        source_id="you",
        target_id=payload.target_hub_id,
        language=payload.language,
    )

    if route.reachable:
        status = "delivered" if route.primary_bearer in ("cell", "drone_relay") else "sent_mesh"
        bearer_used = route.primary_bearer
        delivered_at = utcnow()
        route_path = route.path
        route_distance_m = route.total_distance_m
        est_latency = route.estimated_latency_ms
        hop_count = route.hop_count
    else:
        status = "queued"
        bearer_used = "dtn_stored"
        delivered_at = None
        route_path = ["you"]
        route_distance_m = route.direct_distance_m
        est_latency = 0.0
        hop_count = 0

    msg = EmergencyMessage(
        id=str(uuid.uuid4()),
        sender_id="you",
        target_hub_id=payload.target_hub_id,
        category=payload.category,
        severity=payload.severity,
        body=payload.body,
        language=payload.language,
        bearer_used=bearer_used,
        status=status,
        route_path=json.dumps(route_path),
        route_distance_m=route_distance_m,
        estimated_latency_ms=est_latency,
        hop_count=hop_count,
        frequency_mhz=None,
        created_at=utcnow(),
        delivered_at=delivered_at,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return _msg_to_out(msg)


@app.post("/api/pager", response_model=MessageOut, status_code=201)
def send_pager_broadcast(payload: PagerRequest, db: Session = Depends(get_db)) -> MessageOut:
    ensure_seeded(db)
    nodes_by_id = {n.id: n for n in db.query(MeshNode).all()}
    if payload.target_hub_id not in nodes_by_id or payload.target_hub_id == "you":
        raise HTTPException(status_code=400, detail=f"Invalid target_hub_id: {payload.target_hub_id}")

    you = nodes_by_id["you"]
    target = nodes_by_id[payload.target_hub_id]
    dist = haversine_m(you.lat, you.lng, target.lat, target.lng)

    msg = EmergencyMessage(
        id=str(uuid.uuid4()),
        sender_id="you",
        target_hub_id=payload.target_hub_id,
        category="pager",
        severity="high",
        body=payload.body,
        language=payload.language,
        bearer_used="pager_rf",
        status="pager_sent",
        route_path=json.dumps(["you", payload.target_hub_id]),
        route_distance_m=dist,
        estimated_latency_ms=340.0,
        hop_count=1,
        frequency_mhz=round(payload.frequency_mhz, 2),
        created_at=utcnow(),
        delivered_at=utcnow(),
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return _msg_to_out(msg)


@app.post("/api/dtn/flush")
def flush_dtn_endpoint(db: Session = Depends(get_db)) -> dict[str, object]:
    ensure_seeded(db)
    flushed = flush_dtn_queue(db)
    return {"flushed_count": len(flushed), "flushed_ids": flushed}


@app.get("/api/messages", response_model=list[MessageOut])
def list_messages(db: Session = Depends(get_db)) -> list[MessageOut]:
    ensure_seeded(db)
    rows = db.query(EmergencyMessage).order_by(EmergencyMessage.created_at.desc()).limit(100).all()
    return [_msg_to_out(r) for r in rows]


@app.post("/api/chat", response_model=ChatResponseOut)
def chat_assistant(payload: ChatRequest, db: Session = Depends(get_db)) -> ChatResponseOut:
    ensure_seeded(db)
    sim = db.get(SimulationState, 1)
    assert sim is not None
    nodes_by_id = {n.id: n for n in db.query(MeshNode).all()}
    return answer_rescue_query(
        query=payload.message,
        language=payload.language,
        sim=sim,
        nodes_by_id=nodes_by_id,
        selected_hub_id=payload.selected_hub_id,
    )
