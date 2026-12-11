"""SQLAlchemy ORM models for PulseMesh persistence."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SimulationState(Base):
    """Singleton row tracking global disaster & connectivity state."""

    __tablename__ = "simulation_state"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    towers_online: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    blackout_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    drone_deployed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    map_mode: Mapped[str] = mapped_column(String(32), nullable=False, default="normal")
    user_lat: Mapped[float] = mapped_column(Float, nullable=False, default=12.9255)
    user_lng: Mapped[float] = mapped_column(Float, nullable=False, default=77.5468)
    user_gps_live: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )


class MeshNode(Base):
    """A node in the Banashankari emergency mesh topology."""

    __tablename__ = "mesh_nodes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)  # user | relay | hub | drone
    hub_type: Mapped[str | None] = mapped_column(String(32), nullable=True)  # hospital | police | fire | helpline
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="online")
    battery_pct: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    bearers: Mapped[str] = mapped_column(String(128), nullable=False, default="ble,lora")
    lora_freq_mhz: Mapped[float] = mapped_column(Float, nullable=False, default=915.0)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    address: Mapped[str | None] = mapped_column(String(256), nullable=True)


class MeshLink(Base):
    """Bidirectional wireless link between two mesh nodes."""

    __tablename__ = "mesh_links"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    source_id: Mapped[str] = mapped_column(String(64), ForeignKey("mesh_nodes.id"), nullable=False)
    target_id: Mapped[str] = mapped_column(String(64), ForeignKey("mesh_nodes.id"), nullable=False)
    bearer: Mapped[str] = mapped_column(String(32), nullable=False)  # ble | lora | cell | drone_rf
    distance_m: Mapped[float] = mapped_column(Float, nullable=False)
    bandwidth_kbps: Mapped[float] = mapped_column(Float, nullable=False)
    latency_ms: Mapped[float] = mapped_column(Float, nullable=False)
    reliability: Mapped[float] = mapped_column(Float, nullable=False, default=0.95)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class EmergencyMessage(Base):
    """Persisted SOS, mesh-routed, DTN-queued, or RF pager message."""

    __tablename__ = "emergency_messages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    sender_id: Mapped[str] = mapped_column(String(64), nullable=False, default="you")
    target_hub_id: Mapped[str] = mapped_column(String(64), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    severity: Mapped[str] = mapped_column(String(32), nullable=False, default="high")
    body: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str] = mapped_column(String(8), nullable=False, default="en")
    bearer_used: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)  # queued | sent_mesh | delivered | pager_sent
    route_path: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    route_distance_m: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    estimated_latency_ms: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    hop_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    frequency_mhz: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
