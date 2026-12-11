"""Pydantic request and response schemas for PulseMesh API."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


LanguageCode = Literal["en", "hi", "kn"]
SeverityLevel = Literal["critical", "high", "medium", "info"]
MessageCategory = Literal["medical", "fire", "police", "rescue", "custom", "pager"]


class GpsSyncRequest(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0, description="User latitude in decimal degrees")
    lng: float = Field(..., ge=-180.0, le=180.0, description="User longitude in decimal degrees")
    live: bool = Field(default=True, description="Whether GPS comes from live device geolocation")


class RouteRequest(BaseModel):
    source_id: str = Field(default="you", min_length=1, max_length=64)
    target_id: str = Field(..., min_length=1, max_length=64)
    language: LanguageCode = "en"

    @field_validator("source_id", "target_id")
    @classmethod
    def strip_ids(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Node ID must not be blank")
        return cleaned


class SosRequest(BaseModel):
    target_hub_id: str = Field(..., min_length=1, max_length=64)
    category: MessageCategory = "rescue"
    severity: SeverityLevel = "critical"
    body: str = Field(..., min_length=1, max_length=500)
    language: LanguageCode = "en"

    @field_validator("target_hub_id", "body")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field must not be blank")
        return cleaned


class PagerRequest(BaseModel):
    target_hub_id: str = Field(..., min_length=1, max_length=64)
    frequency_mhz: float = Field(default=915.0, ge=902.0, le=928.0)
    body: str = Field(..., min_length=1, max_length=240)
    language: LanguageCode = "en"

    @field_validator("target_hub_id", "body")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field must not be blank")
        return cleaned


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=600)
    language: LanguageCode = "en"
    selected_hub_id: str | None = Field(default=None, max_length=64)

    @field_validator("message")
    @classmethod
    def strip_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message must not be blank")
        return cleaned


class SimulationStateOut(BaseModel):
    towers_online: bool
    blackout_active: bool
    drone_deployed: bool
    map_mode: str
    user_lat: float
    user_lng: float
    user_gps_live: bool
    updated_at: datetime


class NodeOut(BaseModel):
    id: str
    name: str
    role: str
    hub_type: str | None
    lat: float
    lng: float
    status: str
    battery_pct: int
    bearers: list[str]
    lora_freq_mhz: float
    phone: str | None
    address: str | None


class LinkOut(BaseModel):
    id: str
    source_id: str
    target_id: str
    bearer: str
    distance_m: float
    bandwidth_kbps: float
    latency_ms: float
    reliability: float
    active: bool


class NavigationStepOut(BaseModel):
    step_number: int
    from_node_id: str
    to_node_id: str
    to_name: str
    bearer: str
    distance_m: float
    bearing_deg: float
    cardinal: str
    walk_eta_min: float
    instruction: str


class RouteResultOut(BaseModel):
    reachable: bool
    source_id: str
    target_id: str
    path: list[str]
    path_coords: list[list[float]]
    bearers: list[str]
    primary_bearer: str
    total_distance_m: float
    direct_distance_m: float
    walking_eta_min: float
    bearing_deg: float
    cardinal: str
    estimated_latency_ms: float
    hop_count: int
    total_cost: float
    steps: list[NavigationStepOut]


class HubSummaryOut(BaseModel):
    id: str
    name: str
    hub_type: str
    lat: float
    lng: float
    status: str
    distance_m: float
    walking_eta_min: float
    bearing_deg: float
    cardinal: str
    reachable: bool
    primary_bearer: str
    phone: str | None
    address: str | None


class MessageOut(BaseModel):
    id: str
    sender_id: str
    target_hub_id: str
    category: str
    severity: str
    body: str
    language: str
    bearer_used: str
    status: str
    route_path: list[str]
    route_distance_m: float
    estimated_latency_ms: float
    hop_count: int
    frequency_mhz: float | None
    created_at: datetime
    delivered_at: datetime | None


class ScenarioMutationOut(BaseModel):
    action: str
    flushed_count: int = 0
    flushed_ids: list[str] = Field(default_factory=list)
    simulation: SimulationStateOut


class StateSnapshotOut(BaseModel):
    simulation: SimulationStateOut
    nodes: list[NodeOut]
    links: list[LinkOut]
    hubs_summary: list[HubSummaryOut]
    messages: list[MessageOut]
    dtn_queue_count: int


class ChatResponseOut(BaseModel):
    reply: str
    language: LanguageCode
    mode: str  # offline_rulebook | llm
    recommended_hub_id: str | None = None
    suggested_action: str | None = None  # route_hub | send_sos | deploy_drone | send_pager | None
