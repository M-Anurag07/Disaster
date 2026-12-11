import {
  Activity,
  Droplets,
  Flame,
  HeartPulse,
  Info,
  Mountain,
  Volume2,
  Waves,
} from "lucide-react";
import type { LanguageCode } from "../sim/types";
import { speakText } from "../utils/speech";

interface SurvivalCardSpec {
  id: string;
  color: string;
  title: Record<LanguageCode, string>;
  bullets: Record<LanguageCode, string[]>;
}

const SURVIVAL_CARDS: SurvivalCardSpec[] = [
  {
    id: "flood",
    color: "#38bdf8",
    title: {
      en: "Flood & Tsunami",
      hi: "बाढ़ और सुनामी",
      kn: "ಪ್ರವಾಹ ಮತ್ತು ಸುನಾಮಿ",
      ta: "வெள்ளம் & சுனாமி",
      ml: "വെള്ളപ്പൊക്കവും സുനാമിയും",
      te: "వరద & సునామీ",
    },
    bullets: {
      en: [
        "Move to higher ground immediately; avoid underpasses & bridges.",
        "Turn off main power & gas if safe to do so.",
        "Never walk or drive through moving floodwater.",
      ],
      hi: [
        "तुरंत ऊँचे स्थान पर जाएं; अंडरपास और पुलों से बचें।",
        "सुरक्षित हो तो मुख्य बिजली और गैस बंद करें।",
        "बहते पानी में पैदल या वाहन से कभी न जाएं।",
      ],
      kn: [
        "ತಕ್ಷಣ ಎತ್ತರದ ಪ್ರದೇಶಕ್ಕೆ ತೆರಳಿ; ಅಂಡರ್‌ಪಾಸ್ ಮತ್ತು ಸೇತುವೆಗಳನ್ನು ತಪ್ಪಿಸಿ.",
        "ಸುರಕ್ಷಿತವಾಗಿದ್ದರೆ ಮುಖ್ಯ ವಿದ್ಯುತ್ ಮತ್ತು ಗ್ಯಾಸ್ ಆಫ್ ಮಾಡಿ.",
        "ಹರಿಯುವ ನೀರಿನಲ್ಲಿ ನಡೆಯಬೇಡಿ ಅಥವಾ ವಾಹನ ಚಲಾಯಿಸಬೇಡಿ.",
      ],
      ta: [
        "உடனடியாக உயரமான இடத்திற்குச் செல்லுங்கள்; பாலங்களைத் தவிர்க்கவும்.",
        "பாதுகாப்பாக இருந்தால் மின்சாரம் & எரிவாயுவை அணைக்கவும்.",
        "ஓடும் வெள்ள நீரில் நடக்கவோ வாகனம் ஓட்டவோ வேண்டாம்.",
      ],
      ml: [
        "ഉടൻ ഉയർന്ന സ്ഥലത്തേക്ക് മാറുക; അടിപ്പാതകളും പാലങ്ങളും ഒഴിവാക്കുക.",
        "സുരക്ഷിതമാണെങ്കിൽ മെയിൻ പവറും ഗ്യാസും ഓഫ് ചെയ്യുക.",
        "ഒഴുകുന്ന വെള്ളത്തിലൂടെ നടക്കുകയോ വാഹനം ഓടിക്കുകയോ ചെയ്യരുത്.",
      ],
      te: [
        "వెంటనే ఎత్తైన ప్రదేశానికి వెళ్ళండి; అండర్‌పాస్‌లు, వంతెనలు వద్దు.",
        "సురక్షితమైతే మెయిన్ పవర్ & గ్యాస్ ఆఫ్ చేయండి.",
        "ప్రవహించే నీటిలో నడవకండి లేదా డ్రైవ్ చేయకండి.",
      ],
    },
  },
  {
    id: "quake",
    color: "#f59e0b",
    title: {
      en: "Earthquake & Landslide",
      hi: "भूकंप और भूस्खलन",
      kn: "ಭೂಕಂಪ ಮತ್ತು ಭೂಕುಸಿತ",
      ta: "நிலநடுக்கம் & நிலச்சரிவு",
      ml: "ഭൂകമ്പവും ഉരുൾപൊട്ടലും",
      te: "భూకంపం & కొండచరియలు",
    },
    bullets: {
      en: [
        "Drop, Cover, and Hold On under sturdy furniture away from glass.",
        "Exit slope-failure zones immediately after shaking stops.",
        "Watch for secondary debris and cracked roads.",
      ],
      hi: [
        "झुकें, ढकें और पकड़ें (Drop, Cover, Hold On); कांच से दूर रहें।",
        "कंपन रुकने पर ढलान वाले क्षेत्र से तुरंत बाहर निकलें।",
        "दरार वाली सड़कों और गिरते मलबे से सावधान रहें।",
      ],
      kn: [
        "ಕೆಳಗೆ ಬಾಗಿ, ತಲೆ ಮುಚ್ಚಿಕೊಳ್ಳಿ ಮತ್ತು ಗಟ್ಟಿಯಾದ ಪೀಠೋಪಕರಣ ಹಿಡಿದುಕೊಳ್ಳಿ.",
        "ಕಂಪನ ನಿಂತ ತಕ್ಷಣ ಭೂಕುಸಿತ ಪ್ರದೇಶದಿಂದ ಹೊರಬನ್ನಿ.",
        "ಬಿರುಕು ಬಿಟ್ಟ ರಸ್ತೆಗಳು ಮತ್ತು ಮರುಕುಸಿತದ ಬಗ್ಗೆ ಎಚ್ಚರವಿರಲಿ.",
      ],
      ta: [
        "கீழே குனிந்து, தலையை மூடி, உறுதியான மேசையைப் பிடித்துக் கொள்ளுங்கள்.",
        "அதிர்வு நின்றதும் சரிவுப் பகுதிகளிலிருந்து வெளியேறுங்கள்.",
        "விரிசல் விழுந்த சாலைகள் குறித்து கவனமாக இருங்கள்.",
      ],
      ml: [
        "താഴെ ഇരിക്കുക, തല മറയ്ക്കുക, ഉറപ്പുള്ള ഫർണിച്ചറിൽ പിടിക്കുക.",
        "കുലുക്കം നിന്നാലുടൻ ഉരുൾപൊട്ടൽ സാധ്യതയുള്ള ചരിവുകളിൽ നിന്ന് മാറുക.",
        "വിള്ളലുള്ള റോഡുകളും തുടർമണ്ണിടിച്ചിലും ശ്രദ്ധിക്കുക.",
      ],
      te: [
        "వంగి, తల కప్పుకొని, బలమైన ఫర్నిచర్‌ను గట్టిగా పట్టుకోండి.",
        "కంపనం ఆగిన వెంటనే కొండచరియల ప్రాంతం నుండి బయటకు రండి.",
        "పగుళ్లు ఉన్న రోడ్లు, మళ్లీ పడే రాళ్ల పట్ల జాగ్రత్త వಹించండి.",
      ],
    },
  },
  {
    id: "fire",
    color: "#ef4444",
    title: {
      en: "Fire & Smoke",
      hi: "आग और धुआं",
      kn: "ಬೆಂಕಿ ಮತ್ತು ಹೊಗೆ",
      ta: "தீ & புகை",
      ml: "തീയും പുകയും",
      te: "అగ్ని & పొగ",
    },
    bullets: {
      en: [
        "Stay low below smoke; cover nose and mouth with a damp cloth.",
        "Test closed doors with the back of your hand before opening.",
        "Never use elevators—use stairwells only.",
      ],
      hi: [
        "धुएं से नीचे झुककर चलें; नाक और मुंह पर गीला कपड़ा रखें।",
        "दरवाज़ा खोलने से पहले हाथ के पिछले हिस्से से गर्मी जांचें।",
        "लिफ्ट का उपयोग कभी न करें—केवल सीढ़ियों से उतरें।",
      ],
      kn: [
        "ಹೊಗೆಯ ಕೆಳಗೆ ಬಾಗಿ ನಡೆದು, ಮೂಗು-ಬಾಯಿಗೆ ಒದ್ದೆ ಬಟ್ಟೆ ಕಟ್ಟಿಕೊಳ್ಳಿ.",
        "ಬಾಗಿಲು ತೆರೆಯುವ ಮುನ್ನ ಕೈಯ ಹಿಂಭಾಗದಿಂದ ಬಿಸಿ ಪರೀಕ್ಷಿಸಿ.",
        "ಲಿಫ್ಟ್ ಬಳಸಬೇಡಿ—ಮೆಟ್ಟಿಲುಗಳನ್ನು ಮಾತ್ರ ಬಳಸಿ.",
      ],
      ta: [
        "புகைக்குக் கீழே தாழ்ந்து செல்லுங்கள்; ஈரத் துணியால் மூக்கு/வாயை மூடுங்கள்.",
        "கதவைத் திறக்கும் முன் கை பின்புறத்தால் வெப்பத்தைச் சோதிக்கவும்.",
        "லிஃப்ட் பயன்படுத்தாதீர்கள்—படிக்கட்டுகளை மட்டுமே பயன்படுத்துங்கள்.",
      ],
      ml: [
        "പുകയ്ക്ക് താഴെ കുനിഞ്ഞു നീങ്ങുക; നനഞ്ഞ തുണി കൊണ്ട് മൂക്കും വായും മൂടുക.",
        "വാതിൽ തുറക്കുന്നതിന് മുമ്പ് കൈയുടെ പിൻഭാഗം കൊണ്ട് ചൂട് പരിശോധിക്കുക.",
        "ലിഫ്റ്റ് ഉപയോഗിക്കരുത്—പടികൾ മാത്രം ഉപയോഗിക്കുക.",
      ],
      te: [
        "పొగకు క్రింద వంగి వెళ్ళండి; తడి గుడ్డతో ముక్కు, నోరు కప్పుకోండి.",
        "తలుపు తెరిచే ముందు చేతి వెనుక భాగంతో వేడిని పరీక్షించండి.",
        "లిఫ్ట్ వాడకండి—మెట్లు మాత్రమే వాడండి.",
      ],
    },
  },
  {
    id: "first_aid",
    color: "#10b981",
    title: {
      en: "First Aid & Triage",
      hi: "प्राथमिक उपचार",
      kn: "ಪ್ರಥಮ ಚಿಕಿತ್ಸೆ",
      ta: "முதலுதவி",
      ml: "പ്രഥമശുശ്രൂഷ",
      te: "ప్రథమ చికిత్స",
    },
    bullets: {
      en: [
        "Apply firm direct pressure with clean cloth for heavy bleeding.",
        "Place unconscious breathing patients in the side recovery position.",
        "Flush burns with clean cool water for 15–20 min; keep hypothermic patients dry.",
      ],
      hi: [
        "तेज़ रक्तस्राव पर साफ कपड़े से सीधा और मजबूत दबाव डालें।",
        "बेहोश लेकिन सांस ले रहे व्यक्ति को करवट (रिकवरी) स्थिति में लिटाएं।",
        "जलने पर 15–20 मिनट साफ ठंडा पानी डालें; ठंड से पीड़ित को सूखा रखें।",
      ],
      kn: [
        "ಹೆಚ್ಚಿನ ರಕ್ತಸ್ರಾವಕ್ಕೆ ಸ್ವಚ್ಛ ಬಟ್ಟೆಯಿಂದ ನೇರ ಒತ್ತಡ ನೀಡಿ.",
        "ಪ್ರಜ್ಞೆ ತಪ್ಪಿ ಉಸಿರಾಡುತ್ತಿದ್ದರೆ ಪಕ್ಕಕ್ಕೆ ತಿರುಗಿಸಿ ಮಲಗಿಸಿ.",
        "ಸುಟ್ಟ ಗಾಯಕ್ಕೆ 15–20 ನಿಮಿಷ ಶುದ್ಧ ತಣ್ಣೀರು ಹಾಕಿ; ದೇಹವನ್ನು ಒಣಗಿಡಿ.",
      ],
      ta: [
        "அதிக ரத்தப்போக்கிற்கு சுத்தமான துணியால் நேரடி அழுத்தம் கொடுங்கள்.",
        "மயக்கமடைந்து மூச்சுவிடும் நபரை பக்கவாட்டு நிலையில் படுக்க வைக்கவும்.",
        "தீக்காயத்திற்கு 15–20 நிமிடம் குளிர்ந்த நீரை ஊற்றவும்.",
      ],
      ml: [
        "കഠിനമായ രക്തസ്രാവത്തിന് വൃത്തിയുള്ള തുണി ഉപയോഗിച്ച് നേരിട്ട് അമർത്തുക.",
        "ബോധരഹിതനായതും ശ്വസിക്കുന്നതുമായ ആളെ വശത്തേക്ക് ചെരിച്ചു കിടത്തുക.",
        "പൊള്ളലേറ്റ ഭാഗത്ത് 15–20 മിനിറ്റ് തണുത്ത ശുദ്ധജലം ഒഴിക്കുക.",
      ],
      te: [
        "తీవ్ర రక్తస్రావానికి శుభ్రమైన గుడ్డతో గట్టిగా నొక్కి పట్టండి.",
        "స్పృహ కోల్పోయి శ్వాస తీసుకుంటున్న వారిని పక్కకు తిప్పి పడుకోబెట్టండి.",
        "కాలిన గాయాలపై 15–20 నిమిషాలు చల్లని నీరు పోయండి.",
      ],
    },
  },
  {
    id: "hygiene",
    color: "#a855f7",
    title: {
      en: "Water, Power & Radio Hygiene",
      hi: "पानी, बिजली और रेडियो",
      kn: "ನೀರು, ವಿದ್ಯುತ್ ಮತ್ತು ರೇಡಿಯೋ",
      ta: "நீர், மின்சாரம் & ரேடியோ",
      ml: "വെള്ളം, പവർ & റേഡിയോ",
      te: "నీరు, పవర్ & రేడియో",
    },
    bullets: {
      en: [
        "Boil or purify drinking water before use; avoid flood-contaminated food.",
        "Enable low-power mode; keep BLE/LoRa mesh active for SOS relays.",
        "Tune emergency radios to published local disaster frequencies.",
      ],
      hi: [
        "पीने से पहले पानी उबालें या शुद्ध करें; बाढ़ से दूषित भोजन न खाएं।",
        "लो-पावर मोड चालू करें; SOS के लिए BLE/LoRa मेश ऑन रखें।",
        "स्थानीय आपातकालीन रेडियो फ्रीक्वेंसी पर समाचार सुनें।",
      ],
      kn: [
        "ಕುಡಿಯುವ ನೀರನ್ನು ಕುದಿಸಿ ಅಥವಾ ಶುದ್ಧೀಕರಿಸಿ; ಪ್ರವಾಹದ ಆಹಾರ ಸೇವಿಸಬೇಡಿ.",
        "ಲೋ-ಪವರ್ ಮೋಡ್ ಬಳಸಿ; SOS ಗಾಗಿ BLE/LoRa ಮೆಶ್ ಆನ್ ಇಡಿ.",
        "ತುರ್ತು ರೇಡಿಯೋವನ್ನು ಅಧಿಕೃತ ಸ್ಥಳೀಯ ತರಂಗಾಂತರಕ್ಕೆ ಟ್ಯೂನ್ ಮಾಡಿ.",
      ],
      ta: [
        "குடிநீரை கொதிக்க வைத்து சுத்திகரிக்கவும்.",
        "பேட்டரி சேமிப்பு முறையில் BLE/LoRa மெஷ் மட்டும் இயக்கத்தில் வைக்கவும்.",
        "அவசர ரேடியோவை அதிகாரப்பூர்வ அலைவரிசையில் கேளுங்கள்.",
      ],
      ml: [
        "കുടിവെള്ളം തിളപ്പിച്ചോ ശുദ്ധീകരിച്ചോ മാത്രം ഉപയോഗിക്കുക.",
        "ലോ-പവർ മോഡ് ഓണാക്കി BLE/LoRa മെഷ് സജീവമായി സൂക്ഷിക്കുക.",
        "അടിയന്തര റേഡിയോ പ്രാദേശിക ഫ്രീക്വൻസിയിൽ ട്യൂൺ ചെയ്യുക.",
      ],
      te: [
        "తాగునీటిని మరిగించి లేదా శుభ్రపరచి మాత్రమే తాగండి.",
        "లో-పవర్ మోడ్ ఆన్ చేసి SOS కోసం BLE/LoRa మెష్ ఉంచండి.",
        "అత్యవసర రేడియోను స్థానిక ఫ్రీక్వెన్సీకి ట్యూన్ చేయండి.",
      ],
    },
  },
];

const DISCLAIMER: Record<LanguageCode, string> = {
  en: "General preparedness guidance only — not a substitute for emergency responders or medical professionals.",
  hi: "केवल सामान्य तैयारी मार्गदर्शन — यह आपातकालीन या चिकित्सा विशेषज्ञों का विकल्प नहीं है।",
  kn: "ಸಾಮಾನ್ಯ ಸಿದ್ಧತೆ ಮಾರ್ಗದರ್ಶನ ಮಾತ್ರ — ತುರ್ತು ಸಿಬ್ಬಂದಿ ಅಥವಾ ವೈದ್ಯರ ಬದಲಿ ಅಲ್ಲ.",
  ta: "பொதுவான முன்னெச்சரிக்கை வழிகாட்டல் மட்டுமே — மருத்துவ/மீட்பு நிபுணர்களுக்கு மாற்றல்ல.",
  ml: "പൊതുവായ തയ്യാറെടുപ്പ് മാർഗ്ഗനിർദ്ദേശം മാത്രം — അടിയന്തര/വൈദ്യ സഹായത്തിന് പകരമല്ല.",
  te: "సాధారణ ముందస్తు సూచనలు మాత్రమే — అత్యవసర సిబ్బంది లేదా వైద్యులకు ప్రత్యామ్నాయం కాదు.",
};

interface SurvivalGuideProps {
  language: LanguageCode;
}

export function SurvivalGuide({ language }: SurvivalGuideProps) {
  const renderIcon = (id: string, color: string) => {
    if (id === "flood") return <Waves size={16} color={color} />;
    if (id === "quake") return <Mountain size={16} color={color} />;
    if (id === "fire") return <Flame size={16} color={color} />;
    if (id === "first_aid") return <HeartPulse size={16} color={color} />;
    return <Droplets size={16} color={color} />;
  };

  return (
    <section className="section-card" aria-label="General Survival Instructions">
      <div className="section-head">
        <div>
          <h2 className="section-title">
            <Activity size={15} color="#10b981" />
            <span>General Survival Instructions</span>
          </h2>
          <p className="section-sub" style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Info size={12} color="#fbbf24" />
            <span>{DISCLAIMER[language]}</span>
          </p>
        </div>
      </div>

      <div className="survival-grid">
        {SURVIVAL_CARDS.map((card) => {
          const title = card.title[language];
          const bullets = card.bullets[language];
          return (
            <div key={card.id} className="survival-card">
              <div className="survival-card-head">
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {renderIcon(card.id, card.color)}
                  <strong style={{ fontSize: "0.8rem" }}>{title}</strong>
                </div>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: "3px 7px", fontSize: "0.69rem" }}
                  onClick={() => speakText(`${title}. ${bullets.join(". ")}`, language)}
                  title="Listen"
                >
                  <Volume2 size={12} />
                  <span>Listen</span>
                </button>
              </div>
              <ul className="survival-list">
                {bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
