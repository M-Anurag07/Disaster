import type { LanguageCode } from "./sim/types";

export interface TourStep {
  title: string;
  body: string;
  target: string;
}

export interface TranslationDict {
  appTagline: string;
  replaySplash: string;
  tourGuide: string;
  syncGps: string;
  liveGpsPill: string;
  offlineMeshPill: string;
  modeLabels: {
    normal: string;
    towers_down: string;
    blackout: string;
    drone_relay: string;
  };
  scenariosTitle: string;
  scenariosSubtitle: string;
  cutTowers: string;
  blackout: string;
  droneLink: string;
  reset: string;
  hubsTitle: string;
  hubsSubtitle: string;
  directionsBtn: string;
  clearRouteBtn: string;
  walkMin: string;
  sosTitle: string;
  sosSubtitle: string;
  targetHubLabel: string;
  customSosPlaceholder: string;
  sendSosBtn: string;
  voiceSosBtn: string;
  readAloudBtn: string;
  presets: {
    medical: { label: string; text: string };
    fire: { label: string; text: string };
    police: { label: string; text: string };
    rescue: { label: string; text: string };
  };
  pagerTitle: string;
  pagerSubtitle: string;
  pagerFreqLabel: string;
  pagerPlaceholder: string;
  sendPagerBtn: string;
  pagerPresets: string[];
  feedTitle: string;
  feedEmpty: string;
  dtnBadge: string;
  flushNow: string;
  statusPlain: {
    queued: string;
    sent_mesh: string;
    delivered: string;
    pager_sent: string;
  };
  mapLayers: {
    ble: string;
    lora: string;
    cell: string;
    drone: string;
    fitAll: string;
  };
  directionsPanel: {
    title: string;
    offlineWalkNote: string;
    hops: string;
    bearing: string;
  };
  splash: {
    subtitle: string;
    enter: string;
    skip: string;
  };
  tour: {
    mascotName: string;
    stepOf: string;
    prev: string;
    next: string;
    finish: string;
    skip: string;
    steps: TourStep[];
  };
  chat: {
    title: string;
    subtitle: string;
    offlineBadge: string;
    llmBadge: string;
    placeholder: string;
    send: string;
    welcome: string;
    quickPrompts: string[];
    actions: {
      route_hub: string;
      send_sos: string;
      deploy_drone: string;
      send_pager: string;
    };
  };
  toasts: {
    gpsLive: string;
    gpsFallback: string;
    towersCut: string;
    blackoutActive: string;
    droneDeployed: string;
    resetComplete: string;
    sosQueued: string;
    sosSent: string;
    pagerSent: string;
    flushedSuffix: string;
  };
  hubShortNames: Record<string, string>;
  hubFullNames: Record<string, string>;
}

const EN_DICT: TranslationDict = {
  appTagline: "LIFELINE • Banashankari Offline Mesh & Rescue Navigator",
  replaySplash: "Replay Intro",
  tourGuide: "Tour Guide",
  syncGps: "Sync GPS",
  liveGpsPill: "LIVE GPS",
  offlineMeshPill: "OFFLINE MESH",
  modeLabels: {
    normal: "CELL + MESH OK",
    towers_down: "TOWERS DOWN • MESH",
    blackout: "BLACKOUT • DTN QUEUE",
    drone_relay: "DRONE RELAY BRIDGE",
  },
  scenariosTitle: "Network Scenarios",
  scenariosSubtitle: "Simulate disaster outages & recovery",
  cutTowers: "Cut Towers",
  blackout: "Blackout",
  droneLink: "Drone Link",
  reset: "Reset",
  hubsTitle: "Priority Rescue Hubs",
  hubsSubtitle: "Ranked by P0–P2 urgency & live distance • Tap for directions",
  directionsBtn: "Directions",
  clearRouteBtn: "Clear Route",
  walkMin: "min walk",
  sosTitle: "Quick SOS",
  sosSubtitle: "1-tap emergency alert (auto-queues in blackout)",
  targetHubLabel: "Destination Hub",
  customSosPlaceholder: "Type urgent details or use Voice SOS...",
  sendSosBtn: "Send SOS",
  voiceSosBtn: "Voice SOS",
  readAloudBtn: "Read Aloud",
  presets: {
    medical: { label: "Medical", text: "Medical emergency: injured person needs ambulance & first aid." },
    fire: { label: "Fire", text: "Fire emergency: smoke/fire spotted, need fire brigade immediately." },
    police: { label: "Police", text: "Safety alert: urgent police assistance required at location." },
    rescue: { label: "Rescue", text: "Stranded without power/water, requesting evacuation assistance." },
  },
  pagerTitle: "915 MHz Radio Pager",
  pagerSubtitle: "One-way long-range RF broadcast without towers",
  pagerFreqLabel: "RF Channel",
  pagerPlaceholder: "Short RF pager alert (max 240 chars)...",
  sendPagerBtn: "Broadcast Pager",
  pagerPresets: [
    "Need drinking water & insulin",
    "Road blocked, sending people to hub",
    "Safe shelter check-in OK",
  ],
  feedTitle: "Persisted Message Feed",
  feedEmpty: "No SOS or pager broadcasts yet. Send a Quick SOS or test Blackout + DTN!",
  dtnBadge: "Saved in Phone (DTN)",
  flushNow: "Retry Send",
  statusPlain: {
    queued: "Saved in phone",
    sent_mesh: "Sent via mesh",
    delivered: "Delivered",
    pager_sent: "Pager sent",
  },
  mapLayers: {
    ble: "BLE 5.0 Mesh",
    lora: "915 MHz LoRa",
    cell: "Cell Towers",
    drone: "Drone RF",
    fitAll: "Fit Map",
  },
  directionsPanel: {
    title: "Offline Directions",
    offlineWalkNote: "Radio partitioned — follow offline compass bearing on foot.",
    hops: "hops",
    bearing: "Bearing",
  },
  splash: {
    subtitle: "9-rung fallback ladder, BLE 5.0 spider-web mesh, 915 MHz LoRa pager, Drone DTN & Google Maps offline fallback.",
    enter: "Open Rescue Map",
    skip: "Skip",
  },
  tour: {
    mascotName: "PulseBot Guide",
    stepOf: "Step {current} of {total}",
    prev: "Back",
    next: "Next",
    finish: "Got it!",
    skip: "Skip Tour",
    steps: [
      {
        title: "1. Dual-Mode Map & Offline Directions",
        body: "Tap Hospital, Fire, Police, or Helpline on the map or sidebar to draw turn-by-turn routes. Drag YOU or any node to test live rerouting!",
        target: "map",
      },
      {
        title: "2. One-Tap Quick SOS & Voice SOS",
        body: "Tap Medical, Fire, Police, or Rescue—or speak your emergency! Photo attachments auto-adapt for LoRa/Morse when bandwidth drops.",
        target: "sos",
      },
      {
        title: "3. 915 MHz Radio Pager & Morse",
        body: "Broadcast one-way 915 MHz LoRa alerts or play Acoustic Morse tones even when all cellular towers are destroyed.",
        target: "pager",
      },
      {
        title: "4. Offline Mesh Controls & Judge Mode",
        body: "Test Cut Towers, Blackout, Drone Link, Chaos, Heal, and the 3-minute scripted Judge Demo with live Explainability!",
        target: "scenarios",
      },
      {
        title: "5. 6-Language AI Helper",
        body: "Switch across English, Hindi, Kannada, Tamil, Malayalam, and Telugu anytime—PulseBot works 100% offline.",
        target: "chat",
      },
      {
        title: "6. Persisted Feed & Command Center",
        body: "Switch roles between Civilian, Rescuer, and Command Center to inspect resilience score (0–100), Compare Mode, and JSON reports.",
        target: "feed",
      },
    ],
  },
  chat: {
    title: "PulseBot AI Rescue",
    subtitle: "6 Languages • 100% Offline Rulebook",
    offlineBadge: "Offline Rulebook",
    llmBadge: "Cloud AI",
    placeholder: "Ask 'Where is nearest hospital?' or 'Battery tips'...",
    send: "Ask",
    welcome: "Hi! I'm PulseBot. Ask me where the nearest hospital/police is, or how to send SOS offline.",
    quickPrompts: [
      "Where is nearest hospital?",
      "How do I send SOS offline?",
      "Nearest Fire Station",
      "Battery saver tips",
    ],
    actions: {
      route_hub: "Show Directions",
      send_sos: "Send Quick SOS",
      deploy_drone: "Deploy Drone Link",
      send_pager: "Use Radio Pager",
    },
  },
  toasts: {
    gpsLive: "Live device GPS synced to Banashankari mesh.",
    gpsFallback: "GPS unavailable — using offline Banashankari position.",
    towersCut: "Cell towers cut! Traffic rerouted via BLE 5.0 & 915 MHz LoRa mesh.",
    blackoutActive: "Blackout active! New SOS alerts are saved in phone (DTN).",
    droneDeployed: "SkyRelay Drone-01 deployed! Partition bridged.",
    resetComplete: "Simulation reset to normal cellular + mesh baseline.",
    sosQueued: "No radio path — SOS saved in phone (DTN queue).",
    sosSent: "SOS transmitted to hub!",
    pagerSent: "915 MHz Pager broadcast sent!",
    flushedSuffix: "queued DTN alert(s) delivered!",
  },
  hubShortNames: {
    hospital: "Hospital",
    police: "Police",
    fire: "Fire Station",
    helpline: "Helpline",
  },
  hubFullNames: {
    hospital: "Banashankari Emergency Hospital",
    police: "Banashankari Police Station",
    fire: "Banashankari Fire & Rescue",
    helpline: "South Bengaluru Helpline Hub",
  },
};

const HI_DICT: TranslationDict = {
  ...EN_DICT,
  appTagline: "LIFELINE • बनशंकरी ऑफ़लाइन मेश और रेस्क्यू नेविगेटर",
  replaySplash: "इंट्रो देखें",
  tourGuide: "गाइड टूर",
  syncGps: "GPS सिंक",
  liveGpsPill: "लाइव GPS",
  offlineMeshPill: "ऑफ़लाइन मेश",
  modeLabels: {
    normal: "सेल + मेश चालू",
    towers_down: "टावर बंद • मेश सक्रिय",
    blackout: "ब्लैकआउट • DTN कतार",
    drone_relay: "ड्रोन रिले ब्रिज",
  },
  scenariosTitle: "नेटवर्क परिदृश्य",
  scenariosSubtitle: "आपातकालीन नेटवर्क विफलता और रिकवरी जांचें",
  cutTowers: "टावर काटें",
  blackout: "ब्लैकआउट",
  droneLink: "ड्रोन लिंक",
  reset: "रीसेट",
  hubsTitle: "प्राथमिकता बचाव केंद्र",
  hubsSubtitle: "P0–P2 प्राथमिकता व दूरी के अनुसार • रास्ते के लिए टैप करें",
  directionsBtn: "रास्ता दिखाएं",
  clearRouteBtn: "रास्ता हटाएं",
  walkMin: "मि. पैदल",
  sosTitle: "त्वरित SOS",
  sosSubtitle: "1-टैप आपातकालीन अलर्ट (ब्लैकआउट में फ़ोन में सहेजा जाता है)",
  targetHubLabel: "लक्ष्य केंद्र",
  customSosPlaceholder: "संदेश लिखें या वॉइस SOS बोलें...",
  sendSosBtn: "SOS भेजें",
  voiceSosBtn: "वॉइस SOS",
  readAloudBtn: "सुनें",
  presets: {
    medical: { label: "अस्पताल", text: "चिकित्सा आपातकाल: घायल व्यक्ति को तुरंत एम्बुलेंस चाहिए।" },
    fire: { label: "आग", text: "आग आपातकाल: धुआं/आग देखी गई है, तुरंत फायर ब्रिगेड भेजें।" },
    police: { label: "पुलिस", text: "सुरक्षा चेतावनी: स्थान पर तत्काल पुलिस सहायता आवश्यक है।" },
    rescue: { label: "बचाव", text: "बिजली/पानी के बिना फंसे हैं, बचाव सहायता भेजें।" },
  },
  pagerTitle: "915 MHz रेडियो पेजर",
  pagerSubtitle: "बिना टावर के एकतरफ़ा लंबी दूरी का रेडियो प्रसारण",
  pagerFreqLabel: "RF चैनल",
  pagerPlaceholder: "संक्षिप्त पेजर संदेश...",
  sendPagerBtn: "पेजर भेजें",
  pagerPresets: [
    "पीने का पानी और दवा चाहिए",
    "सड़क बंद है, लोगों को हब भेज रहे हैं",
    "सुरक्षित आश्रय चेक-इन ठीक है",
  ],
  feedTitle: "सहेजे गए संदेश फ़ीड",
  feedEmpty: "अभी कोई SOS या पेजर संदेश नहीं है।",
  dtnBadge: "फ़ोन में सहेजा गया (DTN)",
  flushNow: "पुनः भेजें",
  statusPlain: {
    queued: "फ़ोन में सहेजा गया",
    sent_mesh: "मेश से भेजा गया",
    delivered: "पहुँचाया गया",
    pager_sent: "पेजर भेजा गया",
  },
  mapLayers: {
    ble: "BLE 5.0 मेश",
    lora: "915 MHz LoRa",
    cell: "सेल टावर",
    drone: "ड्रोन RF",
    fitAll: "मैप फ़िट",
  },
  directionsPanel: {
    title: "ऑफ़लाइन दिशा-निर्देश",
    offlineWalkNote: "रेडियो संपर्क टूटा है — कम्पास दिशा के अनुसार पैदल चलें।",
    hops: "हॉप्स",
    bearing: "दिशा कोण",
  },
  splash: {
    subtitle: "9-स्तरीय फ़ॉलबैक, BLE 5.0 मेश, 915 MHz LoRa पेजर और ड्रोन रिले।",
    enter: "रेस्क्यू मैप खोलें",
    skip: "छोड़ें",
  },
  chat: {
    ...EN_DICT.chat,
    title: "PulseBot AI सहायक",
    subtitle: "6 भाषाएं • 100% ऑफ़लाइन",
    offlineBadge: "ऑफ़लाइन नियमबुक",
    placeholder: "पूछें 'नज़दीकी अस्पताल कहाँ है?'...",
    send: "पूछें",
    welcome: "नमस्ते! पूछें कि सबसे नज़दीकी अस्पताल/पुलिस कहाँ है या ऑफ़लाइन SOS कैसे भेजें।",
    quickPrompts: ["नज़दीकी अस्पताल कहाँ है?", "ऑफ़लाइन SOS कैसे भेजें?", "नज़दीकी फायर स्टेशन", "बैटरी बचत"],
    actions: {
      route_hub: "रास्ता दिखाएं",
      send_sos: "त्वरित SOS भेजें",
      deploy_drone: "ड्रोन लिंक चालू करें",
      send_pager: "रेडियो पेजर खोलें",
    },
  },
  toasts: {
    gpsLive: "लाइव GPS बनशंकरी मेश से जुड़ गया।",
    gpsFallback: "GPS उपलब्ध नहीं — ऑफ़लाइन बनशंकरी स्थान उपयोग हो रहा है।",
    towersCut: "सेल टावर बंद! संदेश BLE 5.0 और 915 MHz LoRa मेश से जा रहे हैं।",
    blackoutActive: "ब्लैकआउट सक्रिय! नए SOS फ़ोन में सहेजे (DTN) जाएंगे।",
    droneDeployed: "SkyRelay ड्रोन-01 तैनात! संपर्क बहाल हुआ।",
    resetComplete: "सिमुलेशन सामान्य स्थिति में रीसेट हो गया।",
    sosQueued: "कोई रेडियो पथ नहीं — SOS फ़ोन में सहेजा गया (DTN)।",
    sosSent: "SOS केंद्र को भेजा गया!",
    pagerSent: "915 MHz पेजर प्रसारण भेजा गया!",
    flushedSuffix: "रुके हुए DTN संदेश भेजे गए!",
  },
  hubShortNames: {
    hospital: "अस्पताल",
    police: "पुलिस",
    fire: "फायर स्टेशन",
    helpline: "हेल्पलाइन",
  },
  hubFullNames: {
    hospital: "बनशंकरी आपातकालीन अस्पताल",
    police: "बनशंकरी पुलिस स्टेशन",
    fire: "बनशंकरी फायर और बचाव केंद्र",
    helpline: "दक्षिण बेंगलुरु हेल्पलाइन हब",
  },
};

const KN_DICT: TranslationDict = {
  ...EN_DICT,
  appTagline: "LIFELINE • ಬನಶಂಕರಿ ಆಫ್‌ಲೈನ್ ಮೆಶ್ ಮತ್ತು ರಕ್ಷಣಾ ನ್ಯಾವಿಗೇಟರ್",
  replaySplash: "ಪರಿಚಯ ನೋಡಿ",
  tourGuide: "ಮಾರ್ಗದರ್ಶಿ",
  syncGps: "GPS ಸಿಂಕ್",
  liveGpsPill: "ಲೈವ್ GPS",
  offlineMeshPill: "ಆಫ್‌ಲೈನ್ ಮೆಶ್",
  modeLabels: {
    normal: "ಸೆಲ್ + ಮೆಶ್ ಸಕ್ರಿಯ",
    towers_down: "ಟವರ್‌ಗಳಿಲ್ಲ • ಮೆಶ್ ಸಕ್ರಿಯ",
    blackout: "ಬ್ಲ್ಯಾಕ್‌ಔಟ್ • DTN ಕ್ಯೂ",
    drone_relay: "ಡ್ರೋನ್ ರಿಲೇ ಸೇತುವೆ",
  },
  scenariosTitle: "ನೆಟ್‌ವರ್ಕ್ ಸನ್ನಿವೇಶಗಳು",
  scenariosSubtitle: "ವಿಪತ್ತು ನೆಟ್‌ವರ್ಕ್ ಸ್ಥಗಿತ ಮತ್ತು ಮರುಸ್ಥಾಪನೆ ಪರೀಕ್ಷಿಸಿ",
  cutTowers: "ಟವರ್ ಕಡಿತ",
  blackout: "ಬ್ಲ್ಯಾಕ್‌ಔಟ್",
  droneLink: "ಡ್ರೋನ್ ಲಿಂಕ್",
  reset: "ರೀಸೆಟ್",
  hubsTitle: "ಪ್ರಾಧಾನ್ಯತೆಯ ರಕ್ಷಣಾ ಕೇಂದ್ರಗಳು",
  hubsSubtitle: "P0–P2 ಆದ್ಯತೆ ಮತ್ತು ದೂರದ ಪ್ರಕಾರ • ದಾರಿ ನೋಡಲು ಒತ್ತಿ",
  directionsBtn: "ದಾರಿ ತೋರಿಸಿ",
  clearRouteBtn: "ದಾರಿ ಅಳಿಸಿ",
  walkMin: "ನಿ. ನಡಿಗೆ",
  sosTitle: "ತ್ವರಿತ SOS",
  sosSubtitle: "1-ಟ್ಯಾಪ್ ತುರ್ತು ಎಚ್ಚರಿಕೆ (ಬ್ಲ್ಯಾಕ್‌ಔಟ್‌ನಲ್ಲಿ ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತದೆ)",
  targetHubLabel: "ಗುರಿ ಕೇಂದ್ರ",
  customSosPlaceholder: "ತುರ್ತು ವಿವರ ಬರೆಯಿರಿ ಅಥವಾ ಧ್ವನಿ SOS ಬಳಸಿ...",
  sendSosBtn: "SOS ಕಳುಹಿಸಿ",
  voiceSosBtn: "ಧ್ವನಿ SOS",
  readAloudBtn: "ಕೇಳಿ",
  presets: {
    medical: { label: "ಆಸ್ಪತ್ರೆ", text: "ವೈದ್ಯಕೀಯ ತುರ್ತು: ಗಾಯಗೊಂಡವರಿಗೆ ತಕ್ಷಣ ಆಂಬ್ಯುಲೆನ್ಸ್ ಬೇಕಾಗಿದೆ." },
    fire: { label: "ಬೆಂಕಿ", text: "ಬೆಂಕಿ ತುರ್ತು: ಬೆಂಕಿ/ಹೊಗೆ ಕಂಡುಬಂದಿದೆ, ತಕ್ಷಣ ಅಗ್ನಿಶಾಮಕ ದಳ ಕಳುಹಿಸಿ." },
    police: { label: "ಪೊಲೀಸ್", text: "ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ: ತಕ್ಷಣ ಪೊಲೀಸ್ ನೆರವು ಅಗತ್ಯವಿದೆ." },
    rescue: { label: "ರಕ್ಷಣೆ", text: "ವಿದ್ಯುತ್/ನೀರು ಇಲ್ಲದೆ ಸಿಲುಕಿದ್ದೇವೆ, ರಕ್ಷಣಾ ನೆರವು ಬೇಕು." },
  },
  pagerTitle: "915 MHz ರೇಡಿಯೋ ಪೇಜರ್",
  pagerSubtitle: "ಟವರ್‌ಗಳಿಲ್ಲದಿದ್ದರೂ ದೂರದ ಏಕಮುಖ ರೇಡಿಯೋ ಪ್ರಸಾರ",
  pagerFreqLabel: "RF ಚಾನೆಲ್",
  pagerPlaceholder: "ಚಿಕ್ಕ ಪೇಜರ್ ಸಂದೇಶ...",
  sendPagerBtn: "ಪೇಜರ್ ಕಳುಹಿಸಿ",
  pagerPresets: [
    "ಕುಡಿಯುವ ನೀರು ಮತ್ತು ಔಷಧಿ ಬೇಕು",
    "ರಸ್ತೆ ಬಂದ್ ಆಗಿದೆ, ಜನರನ್ನು ಹಬ್‌ಗೆ ಕಳುಹಿಸುತ್ತಿದ್ದೇವೆ",
    "ಸುರಕ್ಷಿತ ಆಶ್ರಯ ಚೆಕ್-ಇನ್ ಸರಿ ಇದೆ",
  ],
  feedTitle: "ಉಳಿಸಿದ ಸಂದೇಶ ಪಟ್ಟಿ",
  feedEmpty: "ಇನ್ನೂ ಯಾವುದೇ SOS ಅಥವಾ ಪೇಜರ್ ಸಂದೇಶವಿಲ್ಲ.",
  dtnBadge: "ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ (DTN)",
  flushNow: "ಮರುಕಳುಹಿಸಿ",
  statusPlain: {
    queued: "ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ",
    sent_mesh: "ಮೆಶ್ ಮೂಲಕ ಕಳುಹಿಸಲಾಗಿದೆ",
    delivered: "ತಲುಪಿದೆ",
    pager_sent: "ಪೇಜರ್ ಕಳುಹಿಸಲಾಗಿದೆ",
  },
  mapLayers: {
    ble: "BLE 5.0 ಮೆಶ್",
    lora: "915 MHz LoRa",
    cell: "ಸೆಲ್ ಟವರ್",
    drone: "ಡ್ರೋನ್ RF",
    fitAll: "ನಕ್ಷೆ ಹೊಂದಿಸಿ",
  },
  directionsPanel: {
    title: "ಆಫ್‌ಲೈನ್ ಮಾರ್ಗದರ್ಶಿ",
    offlineWalkNote: "ರೇಡಿಯೋ ಸಂಪರ್ಕ ಕಡಿತವಾಗಿದೆ — ದಿಕ್ಸೂಚಿ ದಿಕ್ಕಿನಲ್ಲಿ ನಡೆದು ಹೋಗಿ.",
    hops: "ಹಾಪ್ಸ್",
    bearing: "ದಿಕ್ಕು",
  },
  splash: {
    subtitle: "9-ಹಂತದ ಫಾಲ್‌ಬ್ಯಾಕ್, BLE 5.0 ಮೆಶ್, 915 MHz LoRa ಪೇಜರ್ ಮತ್ತು ಡ್ರೋನ್ ರಿಲೇ.",
    enter: "ರಕ್ಷಣಾ ನಕ್ಷೆ ತೆರೆಯಿರಿ",
    skip: "ಸ್ಕಿಪ್",
  },
  chat: {
    ...EN_DICT.chat,
    title: "PulseBot AI ಸಹಾಯಕ",
    subtitle: "6 ಭಾಷೆಗಳು • 100% ಆಫ್‌ಲೈನ್",
    offlineBadge: "ಆಫ್‌ಲೈನ್ ನಿಯಮಪುಸ್ತಕ",
    placeholder: "'ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ ಎಲ್ಲಿದೆ?' ಕೇಳಿ...",
    send: "ಕೇಳಿ",
    welcome: "ನಮಸ್ಕಾರ! ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ/ಪೊಲೀಸ್ ಎಲ್ಲಿದೆ ಅಥವಾ ಆಫ್‌ಲೈನ್ SOS ಹೇಗೆ ಕಳುಹಿಸುವುದು ಎಂದು ಕೇಳಿ.",
    quickPrompts: ["ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ ಎಲ್ಲಿದೆ?", "ಆಫ್‌ಲೈನ್ SOS ಹೇಗೆ ಕಳುಹಿಸುವುದು?", "ಹತ್ತಿರದ ಅಗ್ನಿಶಾಮಕ ಕೇಂದ್ರ", "ಬ್ಯಾಟರಿ ಉಳಿತಾಯ"],
    actions: {
      route_hub: "ದಾರಿ ತೋರಿಸಿ",
      send_sos: "ತ್ವರಿತ SOS ಕಳುಹಿಸಿ",
      deploy_drone: "ಡ್ರೋನ್ ಲಿಂಕ್ ಚಾಲೂ ಮಾಡಿ",
      send_pager: "ರೇಡಿಯೋ ಪೇಜರ್ ಬಳಸಿ",
    },
  },
  toasts: {
    gpsLive: "ಲೈವ್ GPS ಬನಶಂಕರಿ ಮೆಶ್‌ಗೆ ಸಿಂಕ್ ಆಗಿದೆ.",
    gpsFallback: "GPS ಲಭ್ಯವಿಲ್ಲ — ಆಫ್‌ಲೈನ್ ಬನಶಂಕರಿ ಸ್ಥಳ ಬಳಸಲಾಗುತ್ತಿದೆ.",
    towersCut: "ಸೆಲ್ ಟವರ್‌ಗಳು ಕಡಿತವಾಗಿವೆ! BLE 5.0 ಮತ್ತು 915 MHz LoRa ಮೆಶ್ ಮೂಲಕ ದಾರಿ ಬದಲಾಗಿದೆ.",
    blackoutActive: "ಬ್ಲ್ಯಾಕ್‌ಔಟ್ ಸಕ್ರಿಯ! ಹೊಸ SOS ಸಂದೇಶಗಳು ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ (DTN).",
    droneDeployed: "SkyRelay ಡ್ರೋನ್-01 ಹಾರಿಸಲಾಗಿದೆ! ಸಂಪರ್ಕ ಮರುಸ್ಥಾಪನೆಯಾಗಿದೆ.",
    resetComplete: "ಸಿಮ್ಯುಲೇಶನ್ ಸಾಮಾನ್ಯ ಸ್ಥಿತಿಗೆ ಮರಳಿದೆ.",
    sosQueued: "ರೇಡಿಯೋ ದಾರಿ ಇಲ್ಲ — SOS ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ (DTN).",
    sosSent: "SOS ಕೇಂದ್ರಕ್ಕೆ ತಲುಪಿಸಲಾಗಿದೆ!",
    pagerSent: "915 MHz ಪೇಜರ್ ಪ್ರಸಾರ ಕಳುಹಿಸಲಾಗಿದೆ!",
    flushedSuffix: "DTN ಸಂದೇಶಗಳನ್ನು ತಲುಪಿಸಲಾಗಿದೆ!",
  },
  hubShortNames: {
    hospital: "ಆಸ್ಪತ್ರೆ",
    police: "ಪೊಲೀಸ್",
    fire: "ಅಗ್ನಿಶಾಮಕ",
    helpline: "ಸಹಾಯವಾಣಿ",
  },
  hubFullNames: {
    hospital: "ಬನಶಂಕರಿ ತುರ್ತು ಆಸ್ಪತ್ರೆ",
    police: "ಬನಶಂಕರಿ ಪೊಲೀಸ್ ಠಾಣೆ",
    fire: "ಬನಶಂಕರಿ ಅಗ್ನಿಶಾಮಕ ಮತ್ತು ರಕ್ಷಣಾ ಕೇಂದ್ರ",
    helpline: "ದಕ್ಷಿಣ ಬೆಂಗಳೂರು ಸಹಾಯವಾಣಿ ಕೇಂದ್ರ",
  },
};

const TA_DICT: TranslationDict = {
  ...EN_DICT,
  appTagline: "LIFELINE • பனசங்கரி ஆஃப்லைன் மெஷ் & மீட்பு வழிகாட்டி",
  replaySplash: "அறிமுகம்",
  tourGuide: "வழிகாட்டி",
  syncGps: "GPS ஒத்திசை",
  liveGpsPill: "நேரடி GPS",
  offlineMeshPill: "ஆஃப்லைன் மெஷ்",
  cutTowers: "டவர் துண்டிப்பு",
  blackout: "மின் தடை",
  droneLink: "டிரோன் இணைப்பு",
  reset: "மீட்டமை",
  hubsTitle: "முன்னுரிமை மீட்பு மையங்கள்",
  directionsBtn: "வழி காட்டு",
  clearRouteBtn: "வழி நீக்கு",
  walkMin: "நி. நடை",
  sosTitle: "விரைவு SOS",
  sendSosBtn: "SOS அனுப்பு",
  voiceSosBtn: "குரல் SOS",
  readAloudBtn: "படி",
  presets: {
    medical: { label: "மருத்துவம்", text: "மருத்துவ அவசரம்: காயமடைந்தவருக்கு ஆம்புலன்ஸ் தேவை." },
    fire: { label: "தீ", text: "தீ விபத்து: உடனடியாக தீயணைப்பு படை தேவை." },
    police: { label: "காவல்", text: "பாதுகாப்பு அவசரம்: உடனடி காவல் உதவி தேவை." },
    rescue: { label: "மீட்பு", text: "மின்சாரம்/தண்ணீர் இன்றி சிக்கியுள்ளோம், மீட்பு உதவி தேவை." },
  },
  pagerTitle: "915 MHz ரேடியோ பேஜர்",
  sendPagerBtn: "பேஜர் அனுப்பு",
  feedTitle: "சேமிக்கப்பட்ட செய்திகள்",
  statusPlain: {
    queued: "போனில் சேமிக்கப்பட்டது",
    sent_mesh: "மெஷ் வழியாக அனுப்பப்பட்டது",
    delivered: "சேர்ந்தது",
    pager_sent: "பேஜர் அனுப்பப்பட்டது",
  },
  hubShortNames: {
    hospital: "மருத்துவமனை",
    police: "காவல்",
    fire: "தீயணைப்பு",
    helpline: "உதவி மையம்",
  },
  hubFullNames: {
    hospital: "பனசங்கரி அவசர மருத்துவமனை",
    police: "பனசங்கரி காவல் நிலையம்",
    fire: "பனசங்கரி தீயணைப்பு & மீட்பு மையம்",
    helpline: "தென் பெங்களூரு உதவி மையம்",
  },
};

const ML_DICT: TranslationDict = {
  ...EN_DICT,
  appTagline: "LIFELINE • ബനശങ്കരി ഓഫ്‌ലൈൻ മെഷ് & റെസ്ക്യൂ നാവിഗേറ്റർ",
  replaySplash: "ആമുഖം",
  tourGuide: "ഗൈഡ്",
  syncGps: "GPS സിങ്ക്",
  liveGpsPill: "ലൈവ് GPS",
  offlineMeshPill: "ഓഫ്‌ലൈൻ മെഷ്",
  cutTowers: "ടവർ കട്ട്",
  blackout: "ബ്ലാക്ക്ഔട്ട്",
  droneLink: "ഡ്രോൺ ലിങ്ക്",
  reset: "റീസെറ്റ്",
  hubsTitle: "മുൻഗണനാ രക്ഷാകേന്ദ്രങ്ങൾ",
  directionsBtn: "വഴി കാണിക്കുക",
  clearRouteBtn: "വഴി മാറ്റുക",
  walkMin: "മി. നടത്തം",
  sosTitle: "ക്വിക്ക് SOS",
  sendSosBtn: "SOS അയയ്ക്കുക",
  voiceSosBtn: "വോയ്‌സ് SOS",
  readAloudBtn: "വായിക്കുക",
  presets: {
    medical: { label: "ആശുപത്രി", text: "മെഡിക്കൽ എമർജൻസി: പരിക്കേറ്റയാൾക്ക് ആംബുലൻസ് ആവശ്യമാണ്." },
    fire: { label: "തീപിടുത്തം", text: "തീപിടുത്തം: ഉടൻ ഫയർഫോഴ്സ് സഹായം ആവശ്യമാണ്." },
    police: { label: "പോലീസ്", text: "സുരക്ഷാ അടിയന്തരാവസ്ഥ: ഉടൻ പോലീസ് സഹായം ആവശ്യമാണ്." },
    rescue: { label: "രക്ഷാപ്രവർത്തനം", text: "വൈദ്യുതിയും വെള്ളവും ഇല്ലാതെ കുടുങ്ങി, രക്ഷാപ്രവർത്തനം ആവശ്യമാണ്." },
  },
  pagerTitle: "915 MHz റേഡിയോ പേജർ",
  sendPagerBtn: "പേജർ അയയ്ക്കുക",
  feedTitle: "സൂക്ഷിച്ച സന്ദേശങ്ങൾ",
  statusPlain: {
    queued: "ഫോണിൽ സൂക്ഷിച്ചു",
    sent_mesh: "മെഷ് വഴി അയച്ചു",
    delivered: "എത്തിച്ചേർന്നു",
    pager_sent: "പേജർ അയച്ചു",
  },
  hubShortNames: {
    hospital: "ആശുപത്രി",
    police: "പോലീസ്",
    fire: "ഫയർ സ്റ്റേഷൻ",
    helpline: "ഹെൽപ്പ്‌ലൈൻ",
  },
  hubFullNames: {
    hospital: "ബനശങ്കരി എമർജൻസി ആശുപത്രി",
    police: "ബനശങ്കരി പോലീസ് സ്റ്റേഷൻ",
    fire: "ബനശങ്കരി ഫയർ & റെസ്ക്യൂ",
    helpline: "സൗത്ത് ബെംഗളൂരു ഹെൽപ്പ്‌ലൈൻ ഹബ്",
  },
};

const TE_DICT: TranslationDict = {
  ...EN_DICT,
  appTagline: "LIFELINE • బనశంకరి ఆఫ్‌లైన్ మెష్ & రెస్క్యూ నావిగేటర్",
  replaySplash: "పరిచయం",
  tourGuide: "గైడ్",
  syncGps: "GPS సింక్",
  liveGpsPill: "లైవ్ GPS",
  offlineMeshPill: "ఆఫ్‌లైన్ మెష్",
  cutTowers: "టవర్ కట్",
  blackout: "బ్లాక్‌అవుట్",
  droneLink: "డ్రోన్ లింక్",
  reset: "రీసెట్",
  hubsTitle: "ప్రాధాన్యత సహాయ కేంద్రాలు",
  directionsBtn: "దారి చూపు",
  clearRouteBtn: "దారి తీసివేయి",
  walkMin: "ని. నడక",
  sosTitle: "క్విక్ SOS",
  sendSosBtn: "SOS పంపు",
  voiceSosBtn: "వాయిస్ SOS",
  readAloudBtn: "వినండి",
  presets: {
    medical: { label: "ఆసుపత్రి", text: "వైద్య అత్యవసరం: గాయపడిన వారికి వెంటనే అంబులెన్స్ కావాలి." },
    fire: { label: "అగ్ని", text: "అగ్నిప్రమాదం: వెంటనే ఫైర్ ఇంజిన్ సహాయం కావాలి." },
    police: { label: "పోలీసు", text: "భద్రతా హెచ్చరిక: వెంటనే పోలీసు సహాయం కావాలి." },
    rescue: { label: "రక్షణ", text: "విద్యుత్/నీరు లేకుండా చిక్కుకున్నాము, రక్షణ సహాయం కావాలి." },
  },
  pagerTitle: "915 MHz రేడియో పేజర్",
  sendPagerBtn: "పేజర్ పంపు",
  feedTitle: "సేవ్ చేసిన సందేశాలు",
  statusPlain: {
    queued: "ఫోన్‌లో సేవ్ అయింది",
    sent_mesh: "మెష్ ద్వారా పంపబడింది",
    delivered: "చేరింది",
    pager_sent: "పేజర్ పంపబడింది",
  },
  hubShortNames: {
    hospital: "ఆసుపత్రి",
    police: "పోలీసు",
    fire: "ఫైర్ స్టేషన్",
    helpline: "హెల్ప్‌లైన్",
  },
  hubFullNames: {
    hospital: "బనశంకరి అత్యవసర ఆసుపత్రి",
    police: "బనశంకరి పోలీస్ స్టేషన్",
    fire: "బనశంకరి ఫైర్ & రెస్క్యూ",
    helpline: "సౌత్ బెంగళూరు హెల్ప్‌లైన్ హబ్",
  },
};

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  en: EN_DICT,
  hi: HI_DICT,
  kn: KN_DICT,
  ta: TA_DICT,
  ml: ML_DICT,
  te: TE_DICT,
};
