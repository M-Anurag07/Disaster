"""Multilingual AI rescue chatbot with optional LLM and deterministic offline fallback."""

from __future__ import annotations

import httpx

from app.config import settings
from app.models import MeshNode, SimulationState
from app.routing import bearing_to_cardinal, compass_bearing_deg, haversine_m, walking_eta_minutes
from app.schemas import ChatResponseOut, LanguageCode


def _detect_intent(text: str) -> str:
    q = text.lower()

    fire_kw = ["fire", "smoke", "burn", "flame", "आग", "धुआं", "दमकल", "अग्नि", "ಬೆಂಕಿ", "ಅಗ್ನಿ", "ಹೊಗೆ"]
    med_kw = ["hospital", "medical", "doctor", "injur", "bleed", "hurt", "ambulance", "अस्पताल", "डॉक्टर", "चोट", "खून", "एम्बुलेंस", "ಆಸ್ಪತ್ರೆ", "ವೈದ್ಯ", "ಗಾಯ", "ರಕ್ತ"]
    pol_kw = ["police", "crime", "theft", "safe", "law", "पुलिस", "थाना", "सुरक्षा", "ಪೊಲೀಸ್", "ಠಾಣೆ", "ರಕ್ಷಣೆ"]
    help_kw = ["helpline", "shelter", "food", "water", "relief", "camp", "हेल्पलाइन", "राहत", "शिविर", "पानी", "ಸಹಾಯವಾಣಿ", "ಆಶ್ರಯ", "ನೀರು", "ಪರಿಹಾರ"]
    pager_kw = ["pager", "radio", "lora", "915", "mhz", "frequency", "पेजर", "रेडियो", "लोरा", "ಪೇಜರ್", "ರೇಡಿಯೋ"]
    offline_kw = ["offline", "sos", "blackout", "no signal", "mesh", "dtn", "how", "send", "कैसे", "ऑफलाइन", "नेटवर्क", "ब्लैकआउट", "ಹೇಗೆ", "ಆಫ್‌ಲೈನ್", "ಸಿಗ್ನಲ್"]
    where_kw = ["where", "go", "nearest", "direction", "map", "route", "कहां", "कहाँ", "जाऊं", "दिशा", "रास्ता", "ಎಲ್ಲಿ", "ಹೋಗಬೇಕು", "ದಾರಿ", "ಹತ್ತಿರ"]

    if any(k in q for k in fire_kw):
        return "fire"
    if any(k in q for k in med_kw):
        return "hospital"
    if any(k in q for k in pol_kw):
        return "police"
    if any(k in q for k in help_kw):
        return "helpline"
    if any(k in q for k in pager_kw):
        return "pager"
    if any(k in q for k in offline_kw):
        return "offline_sos"
    if any(k in q for k in where_kw):
        return "where_to_go"
    return "general"


def _hub_metrics(you: MeshNode, hub: MeshNode) -> tuple[float, float, str]:
    dist = haversine_m(you.lat, you.lng, hub.lat, hub.lng)
    eta = walking_eta_minutes(dist)
    cardinal = bearing_to_cardinal(compass_bearing_deg(you.lat, you.lng, hub.lat, hub.lng))
    return dist, eta, cardinal


def _offline_reply(
    query: str,
    language: LanguageCode,
    sim: SimulationState,
    nodes_by_id: dict[str, MeshNode],
    selected_hub_id: str | None,
) -> ChatResponseOut:
    intent = _detect_intent(query)
    you = nodes_by_id["you"]
    hubs = [n for n in nodes_by_id.values() if n.role == "hub"]
    hubs_sorted = sorted(hubs, key=lambda h: haversine_m(you.lat, you.lng, h.lat, h.lng))
    nearest = hubs_sorted[0] if hubs_sorted else nodes_by_id["hospital"]

    if intent in ("hospital", "police", "fire", "helpline"):
        hub = nodes_by_id.get(intent, nearest)
        dist, eta, cardinal = _hub_metrics(you, hub)
        if language == "hi":
            reply = (
                f"{hub.name} आपसे {int(dist)} मी. ({cardinal}, ~{eta:.0f} मिनट पैदल) दूरी पर है। "
                f"मैंने इस हब को चुनने और रास्ता दिखाने का सुझाव दिया है। आप सीधे 'SOS भेजें' भी दबा सकते हैं।"
            )
        elif language == "kn":
            reply = (
                f"{hub.name} ನಿಮ್ಮಿಂದ {int(dist)} ಮೀ. ({cardinal}, ~{eta:.0f} ನಿಮಿಷ ನಡಿಗೆ) ದೂರದಲ್ಲಿದೆ. "
                f"ದಾರಿ ತೋರಿಸಲು ಮತ್ತು SOS ಕಳುಹಿಸಲು ಈ ಹಬ್ ಅನ್ನು ಆಯ್ಕೆಮಾಡಿ."
            )
        else:
            reply = (
                f"{hub.name} is {int(dist)} m {cardinal} (~{eta:.0f} min brisk walk). "
                f"Tap the action below to plot offline directions on the map or send a one-tap SOS."
            )
        return ChatResponseOut(
            reply=reply,
            language=language,
            mode="offline_rulebook",
            recommended_hub_id=hub.id,
            suggested_action="route_hub",
        )

    if intent == "pager":
        target = selected_hub_id if selected_hub_id in nodes_by_id else "helpline"
        if language == "hi":
            reply = (
                "रेडियो पेजर 915 MHz LoRa बैंड पर एकतरफ़ा अलर्ट भेजता है — सेल टावर बंद होने पर भी। "
                "नीचे रेडियो पेजर टैब खोलें और एक टैप में प्रसारण करें।"
            )
        elif language == "kn":
            reply = (
                "ರೇಡಿಯೋ ಪೇಜರ್ 915 MHz LoRa ಬ್ಯಾಂಡ್‌ನಲ್ಲಿ ಏಕಮುಖ ಎಚ್ಚರಿಕೆಯನ್ನು ಕಳುಹಿಸುತ್ತದೆ — ಟವರ್‌ಗಳು ಇಲ್ಲದಿದ್ದರೂ ಕೆಲಸ ಮಾಡುತ್ತದೆ. "
                "ಕೆಳಗಿನ ಪೇಜರ್ ಕ್ರಿಯೆಯನ್ನು ಒತ್ತಿ."
            )
        else:
            reply = (
                "Radio Pager sends a one-way 915 MHz LoRa broadcast (~2.5 km range) even when cell towers are down. "
                "Use the Radio Pager button below to transmit immediately."
            )
        return ChatResponseOut(
            reply=reply,
            language=language,
            mode="offline_rulebook",
            recommended_hub_id=target,
            suggested_action="send_pager",
        )

    if intent == "offline_sos":
        target = selected_hub_id if selected_hub_id in nodes_by_id else nearest.id
        if sim.blackout_active:
            if language == "hi":
                reply = (
                    "अभी ब्लैकआउट मोड सक्रिय है। आपका SOS फ़ोन में सुरक्षित सहेजा (DTN Queue) जाएगा और "
                    "'ड्रोन लिंक' चालू होते ही या किसी हब के पास जाने पर स्वतः डिलीवर हो जाएगा।"
                )
            elif language == "kn":
                reply = (
                    "ಪ್ರಸ್ತುತ ಬ್ಲ್ಯಾಕ್‌ಔಟ್ ಸಕ್ರಿಯವಾಗಿದೆ. ನಿಮ್ಮ SOS ಫೋನ್‌ನಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಉಳಿಯುತ್ತದೆ (DTN ಕ್ಯೂ) ಮತ್ತು "
                    "'ಡ್ರೋನ್ ಲಿಂಕ್' ಚಾಲೂ ಆದ ತಕ್ಷಣ ತಲುಪುತ್ತದೆ."
                )
            else:
                reply = (
                    "Blackout partition is active: sending an SOS saves it safely in your phone's DTN store-and-forward queue. "
                    "Deploy 'Drone Link' to bridge the partition and flush queued alerts automatically."
                )
            return ChatResponseOut(
                reply=reply,
                language=language,
                mode="offline_rulebook",
                recommended_hub_id=target,
                suggested_action="deploy_drone",
            )

        if language == "hi":
            reply = (
                "ऑफ़लाइन SOS भेजने के लिए किसी भी त्वरित SOS बटन (अस्पताल, आग, पुलिस, या सहायता) को दबाएं। "
                "PulseMesh स्वतः BLE 5.0 फ़ोन-मेश या 915 MHz LoRa से संदेश भेजता है।"
            )
        elif language == "kn":
            reply = (
                "ಆಫ್‌ಲೈನ್ SOS ಕಳುಹಿಸಲು ಯಾವುದೇ ಕ್ವಿಕ್ SOS ಬಟನ್ ಒತ್ತಿ. "
                "PulseMesh ಸ್ವಯಂಚಾಲಿತವಾಗಿ BLE 5.0 ಫೋನ್-ಮೆಶ್ ಅಥವಾ 915 MHz LoRa ಮೂಲಕ ಸಂದೇಶ ಕಳುಹಿಸುತ್ತದೆ."
            )
        else:
            reply = (
                "To send an SOS offline, tap any Quick SOS preset (Medical, Fire, Police, Rescue). "
                "PulseMesh automatically routes via BLE 5.0 phone-to-phone mesh, 915 MHz LoRa, or stores it in DTN until a link appears."
            )
        return ChatResponseOut(
            reply=reply,
            language=language,
            mode="offline_rulebook",
            recommended_hub_id=target,
            suggested_action="send_sos",
        )

    if intent == "where_to_go":
        dist, eta, cardinal = _hub_metrics(you, nearest)
        if language == "hi":
            reply = (
                f"सबसे नज़दीकी सुरक्षित केंद्र {nearest.name} है — {int(dist)} मी. {cardinal} दिशा में (~{eta:.0f} मिनट पैदल)। "
                f"नक्शे पर पूरा रास्ता देखने के लिए नीचे 'रास्ता दिखाएं' दबाएं।"
            )
        elif language == "kn":
            reply = (
                f"ಹತ್ತಿರದ ಸುರಕ್ಷಿತ ಕೇಂದ್ರ {nearest.name} — {int(dist)} ಮೀ. {cardinal} ದಿಕ್ಕಿನಲ್ಲಿ (~{eta:.0f} ನಿಮಿಷ ನಡಿಗೆ). "
                f"ನಕ್ಷೆಯಲ್ಲಿ ಮಾರ್ಗ ನೋಡಲು ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ."
            )
        else:
            reply = (
                f"Your nearest emergency hub is {nearest.name}, {int(dist)} m {cardinal} (~{eta:.0f} min walk). "
                f"Tap below to draw turn-by-turn offline directions on the map."
            )
        return ChatResponseOut(
            reply=reply,
            language=language,
            mode="offline_rulebook",
            recommended_hub_id=nearest.id,
            suggested_action="route_hub",
        )

    # General status summary
    dist, eta, cardinal = _hub_metrics(you, nearest)
    if language == "hi":
        reply = (
            f"PulseMesh तैयार है (मोड: {sim.map_mode})। सबसे नज़दीकी केंद्र {nearest.name} ({int(dist)} मी., {cardinal}, ~{eta:.0f} मि.) है। "
            f"आप 'अस्पताल', 'आग', 'पुलिस', 'पेजर' या 'ऑफ़लाइन SOS कैसे भेजें' पूछ सकते हैं।"
        )
    elif language == "kn":
        reply = (
            f"PulseMesh ಸಿದ್ಧವಾಗಿದೆ (ಸ್ಥಿತಿ: {sim.map_mode}). ಹತ್ತಿರದ ಕೇಂದ್ರ {nearest.name} ({int(dist)} ಮೀ., {cardinal}, ~{eta:.0f} ನಿ.). "
            f"ನೀವು 'ಆಸ್ಪತ್ರೆ', 'ಬೆಂಕಿ', 'ಪೊಲೀಸ್', ಅಥವಾ 'ಆಫ್‌ಲೈನ್ SOS' ಬಗ್ಗೆ ಕೇಳಬಹುದು."
        )
    else:
        reply = (
            f"PulseMesh is active (mode: {sim.map_mode}). Nearest hub is {nearest.name} ({int(dist)} m {cardinal}, ~{eta:.0f} min walk). "
            f"Ask me 'Where do I go?', 'How do I send SOS offline?', or tap a hub for instant directions."
        )
    return ChatResponseOut(
        reply=reply,
        language=language,
        mode="offline_rulebook",
        recommended_hub_id=nearest.id,
        suggested_action="route_hub",
    )


def answer_rescue_query(
    query: str,
    language: LanguageCode,
    sim: SimulationState,
    nodes_by_id: dict[str, MeshNode],
    selected_hub_id: str | None = None,
) -> ChatResponseOut:
    """Answer user rescue query via configured LLM, falling back deterministically offline."""
    fallback = _offline_reply(query, language, sim, nodes_by_id, selected_hub_id)
    if not settings.llm_api_key:
        return fallback

    you = nodes_by_id["you"]
    hubs_context = []
    for n in nodes_by_id.values():
        if n.role == "hub":
            dist, eta, cardinal = _hub_metrics(you, n)
            hubs_context.append(f"{n.id}: {n.name} ({int(dist)}m {cardinal}, ~{eta:.0f}m walk, status={n.status})")

    lang_name = {"en": "English", "hi": "Hindi", "kn": "Kannada"}[language]
    system_prompt = (
        f"You are PulseMesh AI, an emergency offline rescue assistant in Banashankari, Bengaluru. "
        f"Respond concisely (2-3 short sentences) in {lang_name}. "
        f"Current simulation mode: {sim.map_mode}, towers_online={sim.towers_online}, "
        f"blackout_active={sim.blackout_active}, drone_deployed={sim.drone_deployed}. "
        f"Nearby hubs: {'; '.join(hubs_context)}."
    )

    try:
        with httpx.Client(timeout=settings.llm_timeout_seconds) as client:
            resp = client.post(
                f"{settings.llm_base_url}/chat/completions",
                headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                json={
                    "model": settings.llm_model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": query},
                    ],
                    "temperature": 0.2,
                    "max_tokens": 180,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            content = data["choices"][0]["message"]["content"].strip()
            if content:
                return ChatResponseOut(
                    reply=content,
                    language=language,
                    mode="llm",
                    recommended_hub_id=fallback.recommended_hub_id,
                    suggested_action=fallback.suggested_action,
                )
    except Exception:
        # Offline / rate-limited / unreachable -> deterministic fallback
        pass

    return fallback
