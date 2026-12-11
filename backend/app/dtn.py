"""Delay-Tolerant Networking (DTN) store-and-forward queue flusher."""

from __future__ import annotations

import json

from sqlalchemy.orm import Session

from app.models import EmergencyMessage, MeshLink, MeshNode, utcnow
from app.routing import compute_route
from app.schemas import LanguageCode


def flush_dtn_queue(db: Session) -> list[str]:
    """Re-evaluate all queued DTN messages and deliver any that now have a valid path."""
    queued_messages = (
        db.query(EmergencyMessage)
        .filter(EmergencyMessage.status == "queued")
        .order_by(EmergencyMessage.created_at.asc())
        .all()
    )
    if not queued_messages:
        return []

    nodes_by_id = {n.id: n for n in db.query(MeshNode).all()}
    links = db.query(MeshLink).all()
    flushed_ids: list[str] = []

    for msg in queued_messages:
        if msg.sender_id not in nodes_by_id or msg.target_hub_id not in nodes_by_id:
            continue
        lang: LanguageCode = msg.language if msg.language in ("en", "hi", "kn") else "en"
        route = compute_route(nodes_by_id, links, msg.sender_id, msg.target_hub_id, language=lang)
        if not route.reachable:
            continue

        msg.bearer_used = route.primary_bearer
        msg.status = "delivered" if route.primary_bearer in ("cell", "drone_relay") else "sent_mesh"
        msg.route_path = json.dumps(route.path)
        msg.route_distance_m = route.total_distance_m
        msg.estimated_latency_ms = route.estimated_latency_ms
        msg.hop_count = route.hop_count
        msg.delivered_at = utcnow()
        flushed_ids.append(msg.id)

    if flushed_ids:
        db.commit()

    return flushed_ids
