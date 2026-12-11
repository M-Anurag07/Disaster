import type { LanguageCode, RankedHub } from "../sim/types";
import type { ChatResponse } from "../types";

function detectIntent(text: string): string {
  const q = text.toLowerCase();
  if (/flood|water|tsunami|बाढ़|ಪ್ರವಾಹ|வெள்ளம்|വെള്ളപ്പൊക്കം|వరద/.test(q)) return "flood_safety";
  if (/bleed|first aid|burn|injur|प्राथमिक|ಪ್ರಥಮ|முதலுதவி|പ്രഥമശുശ്രൂഷ|ప్రథమ/.test(q))
    return "first_aid";
  if (/call|dial|phone|auto-call/.test(q)) return "call_nearest";
  if (/fire|smoke|burn|आग|धुआं|ಬೆಂಕಿ|தீ|തീ|అగ్ని/.test(q)) return "fire";
  if (/hospital|medical|doctor|अस्पताल|चोट|ಆಸ್ಪತ್ರೆ|ಮದ್ದು|மருத்துவமனை|ആശുപത്രി|ఆసుపత్రి/.test(q))
    return "hospital";
  if (/police|safe|crime|पुलिस|थाना|ಪೊಲೀಸ್|காவல்|പോലീസ്|పోలీసు/.test(q)) return "police";
  if (/helpline|shelter|food|हेल्पलाइन|राहत|ಸಹಾಯವಾಣಿ|உதவி|സഹായ|హెల్ప్/.test(q))
    return "helpline";
  if (/battery|power|charge|बैटरी|ಬ್ಯಾಟರಿ|பேட்டரி|ബാറ്ററി|బ్యాటరీ/.test(q)) return "battery";
  if (/offline|sos|blackout|mesh|how|कैसे|ऑफ़लाइन|ಹೇಗೆ|எப்படி|എങ്ങനെ|ఎలా/.test(q))
    return "offline";
  return "where";
}

export function answerOfflineQuery(
  query: string,
  language: LanguageCode,
  hubs: RankedHub[],
  blackoutActive: boolean,
  selectedHubId: string
): ChatResponse {
  const intent = detectIntent(query);
  const nearest = hubs[0];
  const byId = new Map(hubs.map((h) => [h.id, h]));

  const targetHub =
    intent === "fire" || intent === "hospital" || intent === "police" || intent === "helpline"
      ? byId.get(intent) ?? nearest
      : byId.get(selectedHubId) ?? nearest;

  const distM = Math.round(targetHub?.distanceM ?? 1000);
  const eta = Math.round(targetHub?.walkingEtaMin ?? 14);
  const card = targetHub?.cardinal ?? "SE";
  const name = targetHub?.name ?? "Emergency Hub";

  if (intent === "flood_safety") {
    return {
      reply:
        language === "hi"
          ? "बाढ़ सुरक्षा: तुरंत ऊँचे स्थान पर जाएं, अंडरपास से बचें, सुरक्षित हो तो मुख्य बिजली बंद करें और बहते पानी में न चलें।"
          : language === "kn"
          ? "ಪ್ರವಾಹ ಸುರಕ್ಷತೆ: ತಕ್ಷಣ ಎತ್ತರದ ಸ್ಥಳಕ್ಕೆ ಹೋಗಿ, ಅಂಡರ್‌ಪಾಸ್ ತಪ್ಪಿಸಿ ಮತ್ತು ಹರಿಯುವ ನೀರಿನಲ್ಲಿ ನಡೆಯಬೇಡಿ."
          : "Flood safety: Move to higher ground immediately, avoid underpasses/bridges, turn off mains if safe, and never walk or drive through moving water.",
      language: "en",
      mode: "offline_rulebook",
      recommended_hub_id: "helpline",
      suggested_action: "route_hub",
    };
  }

  if (intent === "first_aid") {
    return {
      reply:
        language === "hi"
          ? "प्राथमिक उपचार: रक्तस्राव पर साफ कपड़े से सीधा दबाव डालें, बेहोश सांस लेने वाले व्यक्ति को करवट लिटाएं, और जलने पर 15-20 मिनट ठंडा पानी डालें।"
          : language === "kn"
          ? "ಪ್ರಥಮ ಚಿಕಿತ್ಸೆ: ರಕ್ತಸ್ರಾವಕ್ಕೆ ಸ್ವಚ್ಛ ಬಟ್ಟೆಯಿಂದ ಒತ್ತಡ ನೀಡಿ, ಸುಟ್ಟ ಗಾಯಕ್ಕೆ 15-20 ನಿಮಿಷ ತಣ್ಣೀರು ಹಾಕಿ."
          : "First aid: Apply firm direct pressure for bleeding, place unconscious breathing patients in the recovery position, and flush burns with clean cool water.",
      language: "en",
      mode: "offline_rulebook",
      recommended_hub_id: "hospital",
      suggested_action: "route_hub",
    };
  }

  if (intent === "call_nearest") {
    const phone = nearest?.phone ?? "112";
    return {
      reply: `Nearest priority hub is ${nearest?.name ?? "Emergency Hospital"} (${Math.round(nearest?.distanceM ?? 1000)} m). Emergency dial: ${phone}.`,
      language: "en",
      mode: "offline_rulebook",
      recommended_hub_id: nearest?.id ?? "hospital",
      suggested_action: "send_sos",
    };
  }

  if (intent === "battery") {
    const replies: Record<LanguageCode, string> = {
      en: "Battery Saver tip: Switch to Battery-Aware (<15% sleep) routing, drop photo attachments, and use 915 MHz LoRa or Morse tones.",
      hi: "बैटरी बचत: बैटरी-अवेयर (<15% स्लीप) मोड चुनें, फ़ोटो हटाएं और 915 MHz LoRa या मोर्स टोन का उपयोग करें।",
      kn: "ಬ್ಯಾಟರಿ ಉಳಿತಾಯ: ಬ್ಯಾಟರಿ-ಅವೇರ್ (<15% ಸ್ಲೀಪ್) ಮೋಡ್ ಬಳಸಿ, ಫೋಟೋ ಕೈಬಿಡಿ ಮತ್ತು 915 MHz LoRa ಬಳಸಿ.",
      ta: "பேட்டரி சேமிப்பு: Battery-Aware (<15% sleep) முறையைத் தேர்ந்தெடுத்து LoRa அல்லது Morse ஒலியைப் பயன்படுத்தவும்.",
      ml: "ബാറ്ററി ലാഭിക്കാൻ: Battery-Aware (<15%) മോഡ് തിരഞ്ഞെടുക്കുക, ഫോട്ടോ ഒഴിവാക്കി LoRa ഉപയോഗിക്കുക.",
      te: "బ్యాటరీ ఆదా: Battery-Aware (<15%) మోడ్ ఎంచుకోండి, ఫోటో వదిలి 915 MHz LoRa వాడండి.",
    };
    return {
      reply: replies[language],
      language: "en",
      mode: "offline_rulebook",
      recommended_hub_id: targetHub?.id ?? "hospital",
      suggested_action: "route_hub",
    };
  }

  if (intent === "offline") {
    if (blackoutActive) {
      const replies: Record<LanguageCode, string> = {
        en: "Blackout is active. Tap any Quick SOS preset—your alert is saved in your phone's DTN vault and auto-flushes when Drone Link is deployed.",
        hi: "ब्लैकआउट सक्रिय है। त्वरित SOS दबाएं—संदेश फ़ोन के DTN वॉल्ट में सहेजा जाएगा और ड्रोन लिंक पर स्वतः भेजा जाएगा।",
        kn: "ಬ್ಲ್ಯಾಕ್‌ಔಟ್ ಸಕ್ರಿಯವಾಗಿದೆ. ತ್ವರಿತ SOS ಒತ್ತಿ—ಸಂದೇಶ ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತದೆ ಮತ್ತು ಡ್ರೋನ್ ಲಿಂಕ್‌ನಿಂದ ತಲುಪುತ್ತದೆ.",
        ta: "பிளாக்அவுட் செயலில் உள்ளது. Quick SOS அழுத்தவும்—உங்கள் தகவல் DTN-இல் சேமிக்கப்பட்டு Drone Link மூலம் அனுப்பப்படும்.",
        ml: "ബ്ലാക്ക്ഔട്ട് സജീവമാണ്. Quick SOS അമർത്തുക—സന്ദേശം DTN-ൽ സൂക്ഷിച്ച് Drone Link വഴി അയക്കും.",
        te: "బ్లాక్‌అవుట్ ఉంది. Quick SOS నొక్కండి—సందేశం ఫోన్ DTN లో సేవ్ అయి డ్రోన్ లింక్‌తో వెళ్తుంది.",
      };
      return {
        reply: replies[language],
        language: "en",
        mode: "offline_rulebook",
        recommended_hub_id: targetHub?.id ?? "hospital",
        suggested_action: "deploy_drone",
      };
    }

    const replies: Record<LanguageCode, string> = {
      en: "Tap any Quick SOS preset (Medical, Fire, Police, Rescue). PulseMesh routes automatically via Cellular, BLE 5.0 Mesh, 915 MHz LoRa, or DTN.",
      hi: "त्वरित SOS बटन दबाएं। PulseMesh स्वतः सेलुलर, BLE 5.0 मेश, 915 MHz LoRa या DTN से संदेश भेजता है।",
      kn: "ಯಾವುದೇ ತ್ವರಿತ SOS ಬಟನ್ ಒತ್ತಿ. PulseMesh ತಾನಾಗಿಯೇ ಸೆಲ್ಯುಲರ್, BLE 5.0 ಮೆಶ್ ಅಥವಾ LoRa ಮೂಲಕ ಕಳುಹಿಸುತ್ತದೆ.",
      ta: "Quick SOS பொத்தானை அழுத்தவும். Cellular, BLE 5.0 Mesh, அல்லது 915 MHz LoRa வழியாக தகவல் செல்லும்.",
      ml: "Quick SOS ബട്ടൺ അമർത്തുക. Cellular, BLE 5.0 Mesh അല്ലെങ്കിൽ 915 MHz LoRa വഴി സന്ദേശം പോകും.",
      te: "Quick SOS బటన్ నొక్కండి. Cellular, BLE 5.0 Mesh లేదా 915 MHz LoRa ద్వారా సందేశం వెళ్తుంది.",
    };
    return {
      reply: replies[language],
      language: "en",
      mode: "offline_rulebook",
      recommended_hub_id: targetHub?.id ?? "hospital",
      suggested_action: "send_sos",
    };
  }

  const replies: Record<LanguageCode, string> = {
    en: `${name} is ${distM} m ${card} (~${eta} min walk). Tap Show Directions to plot the offline route.`,
    hi: `${name} आपसे ${distM} मी. ${card} दिशा में (~${eta} मिनट पैदल) है। ऑफ़लाइन रास्ता देखने के लिए 'रास्ता दिखाएं' दबाएं।`,
    kn: `${name} ನಿಮ್ಮಿಂದ ${distM} ಮೀ. ${card} ದಿಕ್ಕಿನಲ್ಲಿ (~${eta} ನಿಮಿಷ ನಡಿಗೆ) ಇದೆ. ದಾರಿ ನೋಡಲು ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ.`,
    ta: `${name} உங்களிடமிருந்து ${distM} மீ. ${card} திசையில் (~${eta} நிமிடம் நடை) உள்ளது. வழியைப் பார்க்க கீழே அழுத்தவும்.`,
    ml: `${name} നിങ്ങളിൽ നിന്ന് ${distM} മീ. ${card} ദിശയിൽ (~${eta} മിനിറ്റ് നടത്തം) ആണ്. വഴി കാണാൻ താഴെ അമർത്തുക.`,
    te: `${name} మీ నుండి ${distM} మీ. ${card} దిశలో (~${eta} నిమిషాల నడక) ఉంది. దారి చూడటానికి క్రింద నొక్కండి.`,
  };

  return {
    reply: replies[language],
    language: "en",
    mode: "offline_rulebook",
    recommended_hub_id: targetHub?.id ?? "hospital",
    suggested_action: "route_hub",
  };
}
