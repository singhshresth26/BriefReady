import { answerKind, languageCodes, type ReplyLanguage } from "./reply-language";

export const answerLabels = {
  English: {
    title: "Client questions",
    one: "question",
    many: "questions",
    heading: "Let’s confirm the details",
    instructions:
      "Answer what you can. You can send this form once. Leave out passwords and private information.",
    unknown: "Not sure yet",
    placeholder: "Write your answer…",
    send: "Send answers",
    sending: "Sending answers",
    sent: "Answers sent",
    thanks: "Thank you. The person who shared this link can now see your answers.",
    yes: "Include it",
    no: "Leave it out",
    date: "Flexible deadline",
    budget: "Flexible budget",
  },
  Hinglish: {
    title: "Aapke liye sawaal",
    one: "sawaal",
    many: "sawaal",
    heading: "Details confirm kar lete hain",
    instructions:
      "Jo pata hai uska jawab dein. Ye form ek hi baar bhej sakte hain. Password ya private details na likhein.",
    unknown: "Abhi nahi pata",
    placeholder: "Apna jawab likhein…",
    send: "Jawab bhejein",
    sending: "Jawab bhej rahe hain",
    sent: "Jawab bhej diye",
    thanks: "Shukriya! Jisne link bheja tha, woh ab aapke jawab dekh sakte hain.",
    yes: "Haan, include karein",
    no: "Nahi, chhod dein",
    date: "Deadline flexible hai",
    budget: "Budget flexible hai",
  },
  Hindi: {
    title: "आपके लिए सवाल",
    one: "सवाल",
    many: "सवाल",
    heading: "आइए, विवरण तय करें",
    instructions: "जितना पता है उतना बताएं। जवाब केवल एक बार भेज सकते हैं। पासवर्ड या निजी जानकारी न लिखें।",
    unknown: "अभी तय नहीं",
    placeholder: "अपना जवाब लिखें…",
    send: "जवाब भेजें",
    sending: "जवाब भेज रहे हैं",
    sent: "जवाब भेज दिए गए",
    thanks: "धन्यवाद। लिंक भेजने वाले व्यक्ति को आपके जवाब मिल गए हैं।",
    yes: "हाँ, शामिल करें",
    no: "नहीं, छोड़ दें",
    date: "तारीख बदल सकती है",
    budget: "बजट बदल सकता है",
  },
  Tamil: {
    title: "உங்களுக்கான கேள்விகள்",
    one: "கேள்வி",
    many: "கேள்விகள்",
    heading: "விவரங்களை உறுதிப்படுத்தலாம்",
    instructions:
      "தெரிந்தவற்றுக்குப் பதிலளிக்கவும். ஒருமுறை மட்டுமே அனுப்ப முடியும். கடவுச்சொல் அல்லது தனிப்பட்ட தகவல்களை எழுத வேண்டாம்.",
    unknown: "தெரியவில்லை",
    placeholder: "பதிலை எழுதவும்…",
    send: "பதில்களை அனுப்பவும்",
    sending: "அனுப்பப்படுகிறது",
    sent: "பதில்கள் அனுப்பப்பட்டன",
    thanks: "நன்றி. இணைப்பை அனுப்பியவர் உங்கள் பதில்களைப் பார்க்கலாம்.",
    yes: "ஆம், சேர்க்கவும்",
    no: "வேண்டாம்",
    date: "தேதியை மாற்றலாம்",
    budget: "பட்ஜெட்டை மாற்றலாம்",
  },
  Telugu: {
    title: "మీ కోసం ప్రశ్నలు",
    one: "ప్రశ్న",
    many: "ప్రశ్నలు",
    heading: "వివరాలు నిర్ధారించుకుందాం",
    instructions: "తెలిసిన వాటికి జవాబివ్వండి. ఒక్కసారి మాత్రమే పంపగలరు. పాస్‌వర్డ్ లేదా వ్యక్తిగత వివరాలు రాయవద్దు.",
    unknown: "తెలియదు",
    placeholder: "మీ జవాబు రాయండి…",
    send: "జవాబులు పంపండి",
    sending: "పంపుతున్నాం",
    sent: "జవాబులు పంపాం",
    thanks: "ధన్యవాదాలు. లింక్ పంపినవారు ఇప్పుడు మీ జవాబులు చూడగలరు.",
    yes: "అవును, చేర్చండి",
    no: "వద్దు",
    date: "తేదీ మార్చవచ్చు",
    budget: "బడ్జెట్ మార్చవచ్చు",
  },
  Marathi: {
    title: "तुमच्यासाठी प्रश्न",
    one: "प्रश्न",
    many: "प्रश्न",
    heading: "तपशील निश्चित करूया",
    instructions: "जे माहीत आहे तेवढे सांगा. उत्तरे एकदाच पाठवता येतील. पासवर्ड किंवा खासगी माहिती लिहू नका.",
    unknown: "माहित नाही",
    placeholder: "तुमचे उत्तर लिहा…",
    send: "उत्तरे पाठवा",
    sending: "उत्तरे पाठवत आहोत",
    sent: "उत्तरे पाठवली",
    thanks: "धन्यवाद. लिंक पाठवणाऱ्या व्यक्तीला आता तुमची उत्तरे पाहता येतील.",
    yes: "होय, समाविष्ट करा",
    no: "नको, वगळा",
    date: "तारीख बदलू शकते",
    budget: "बजेट बदलू शकते",
  },
  Bengali: {
    title: "আপনার জন্য প্রশ্ন",
    one: "টি প্রশ্ন",
    many: "টি প্রশ্ন",
    heading: "বিস্তারিত ঠিক করে নিই",
    instructions: "যতটুকু জানেন উত্তর দিন। একবারই পাঠাতে পারবেন। পাসওয়ার্ড বা ব্যক্তিগত তথ্য লিখবেন না।",
    unknown: "জানি না",
    placeholder: "আপনার উত্তর লিখুন…",
    send: "উত্তর পাঠান",
    sending: "পাঠানো হচ্ছে",
    sent: "উত্তর পাঠানো হয়েছে",
    thanks: "ধন্যবাদ। যিনি লিঙ্ক পাঠিয়েছেন তিনি এখন আপনার উত্তর দেখতে পারবেন।",
    yes: "হ্যাঁ, অন্তর্ভুক্ত করুন",
    no: "না বাদ দিন",
    date: "তারিখ বদলানো যাবে",
    budget: "বাজেট বদলানো যাবে",
  },
} satisfies Record<ReplyLanguage, Record<string, string>>;

export function answerLanguage(locale: string | null): ReplyLanguage {
  return (
    (Object.keys(languageCodes) as ReplyLanguage[]).find((l) => languageCodes[l] === locale) ?? "English"
  );
}

export function answerSuggestions(question: string, language: ReplyLanguage) {
  const labels = answerLabels[language];
  const kind = answerKind(question, language);
  if (kind === "choice" || /should we include|included at launch/i.test(question))
    return [labels.yes, labels.no];
  if (kind === "date") return [labels.date];
  if (kind === "budget") return [labels.budget];
  if (language !== "English") return [];
  if (/who .*provide|who .*supply|who .*set up/i.test(question))
    return ["I’ll provide it", "Please include this in your quote"];
  if (/date|deadline|go live/i.test(question)) return [labels.date];
  if (/revision rounds/i.test(question)) return ["One round", "Two rounds", "Three rounds"];
  if (/budget|spending/i.test(question)) return [labels.budget, "Please suggest options"];
  return [];
}
