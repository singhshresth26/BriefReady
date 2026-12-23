import type { Question, Tone } from "./draft";
import type { Revision } from "./progress";

export const languages = [
  "Auto",
  "English",
  "Hinglish",
  "Hindi",
  "Tamil",
  "Telugu",
  "Marathi",
  "Bengali",
] as const;
export type Language = (typeof languages)[number];
export type ReplyLanguage = Exclude<Language, "Auto">;
export const languageCodes = {
  English: "en",
  Hinglish: "hi-Latn",
  Hindi: "hi",
  Tamil: "ta",
  Telugu: "te",
  Marathi: "mr",
  Bengali: "bn",
} as const satisfies Record<ReplyLanguage, string>;

export function detectLanguage(text: string): ReplyLanguage {
  if (/[\u0b80-\u0bff]|\b(?:venum|vendum|vendam|venaam|adutha vaaram|naalaikku)\b/i.test(text))
    return "Tamil";
  if (/[\u0c00-\u0c7f]|\b(?:kaavali|kavali|vaddu|vaddhu|vachche vaaram|repu)\b/i.test(text))
    return "Telugu";
  if (/[\u0980-\u09ff]|\b(?:chai na|lagbe|dorkar|agami soptaho|lagbena)\b/i.test(text)) return "Bengali";
  if (/पाहिजे|हवे|हवी|नको|आहे|आम्हाला|उद्या|करायच|नाही|बजेट|\b(?:pahije|nako|ahe|udya|amhala)\b/i.test(text))
    return "Marathi";
  if (/[\u0900-\u097f]/.test(text)) return "Hindi";
  if (
    /\b(?:bhai|chaa?h?[iy]+[eai]|nahin?|nhi|karna|banao|hain?|hoga|jaldi|agle hafte|next haft[ae]|mujhe|humein|hamko|bhi|karo|kya|shayad|aaj|parso|kal tak)\b/i.test(
      text,
    )
  )
    return "Hinglish";
  return "English";
}

export function resolveLanguage(
  choice: Language | undefined,
  message: string,
  history: Revision[] = [],
): ReplyLanguage {
  if (choice && choice !== "Auto") return choice;
  for (let i = history.length - 1; i >= 0; i--) {
    const r = history[i];
    if (r.type === "Replaced request") break;
    // Client answer snapshots contain our own question wording. Avoid learning from that.
    if (r.type === "Pasted reply" && r.text.trim()) {
      const lang = detectLanguage(r.text);
      if (lang !== "English" || r.text.trim().split(/\s+/).length >= 5) return lang;
    }
  }
  return detectLanguage(message);
}

// The six columns follow the language selector, starting with Hinglish.
// Localize question intent, preserving client-specific terms and edits.
type Variants = [string, string, string, string, string, string];
const wording = {
  chat: [
    "Namaste! Estimate banane se pehle kuch details confirm kar sakte hain?",
    "नमस्ते! अनुमान देने से पहले क्या आप कुछ बातें स्पष्ट कर सकते हैं?",
    "வணக்கம்! செலவை மதிப்பிடுவதற்கு முன் சில விவரங்களை உறுதிப்படுத்த முடியுமா?",
    "నమస్కారం! అంచనా ఇచ్చే ముందు కొన్ని వివరాలు నిర్ధారించగలరా?",
    "नमस्कार! अंदाज देण्यापूर्वी काही तपशील स्पष्ट कराल का?",
    "নমস্কার! খরচের হিসাব দেওয়ার আগে কয়েকটি বিষয় নিশ্চিত করবেন?",
  ],
  email: [
    "Namaste, aapki details ke liye shukriya. Estimate banane se pehle ye baatein confirm kar dijiye.",
    "नमस्ते, जानकारी के लिए धन्यवाद। कृपया अनुमान से पहले ये बातें स्पष्ट करें।",
    "வணக்கம், தகவலுக்கு நன்றி. மதிப்பீட்டுக்கு முன் இந்த விவரங்களை உறுதிப்படுத்தவும்.",
    "నమస్కారం, వివరాలకు ధన్యవాదాలు. అంచనా ఇచ్చే ముందు ఈ విషయాలు నిర్ధారించండి.",
    "नमस्कार, माहितीबद्दल धन्यवाद. अंदाज देण्यापूर्वी हे तपशील स्पष्ट कराल का?",
    "নমস্কার, তথ্যের জন্য ধন্যবাদ। হিসাব দেওয়ার আগে এই বিষয়গুলি নিশ্চিত করুন।",
  ],
  subject: [
    "Project ki details aur agle steps",
    "परियोजना के विवरण और अगले कदम",
    "திட்ட விவரங்களும் அடுத்த படிகளும்",
    "ప్రాజెక్ట్ వివరాలు, తదుపరి చర్యలు",
    "प्रकल्पाचे तपशील आणि पुढील पावले",
    "প্রকল্পের বিবরণ ও পরবর্তী পদক্ষেপ",
  ],
  thanks: ["Shukriya!", "धन्यवाद!", "நன்றி!", "ధన్యవాదాలు!", "धन्यवाद!", "ধন্যবাদ!"],
  link: [
    "Yahan jawab dein",
    "यहाँ जवाब दें",
    "இங்கே பதிலளிக்கவும்",
    "ఇక్కడ సమాధానం ఇవ్వండి",
    "इथे उत्तर द्या",
    "এখানে উত্তর দিন",
  ],
  firm: [
    "Update ke liye shukriya. Pehle se tay kaam jaari rahega. Extra kaam shuru karne se pehle uski cost aur timeline likh kar confirm kar lete hain.",
    "तय काम जारी रहेगा। अतिरिक्त काम शुरू करने से पहले उसकी लागत और समय लिखित में तय कर लें।",
    "ஒப்புக்கொண்ட வேலை தொடரும். கூடுதல் பணியைத் தொடங்கும் முன் செலவையும் காலத்தையும் எழுத்தில் உறுதி செய்வோம்.",
    "ఒప్పుకున్న పని కొనసాగుతుంది. అదనపు పని మొదలుపెట్టే ముందు ఖర్చు, సమయం రాతపూర్వకంగా నిర్ధారించుకుందాం.",
    "ठरलेले काम सुरू राहील. जास्तीचे काम सुरू करण्याआधी त्याचा खर्च आणि वेळ लेखी ठरवूया.",
    "ঠিক করা কাজ চলবে। বাড়তি কাজ শুরুর আগে খরচ ও সময় লিখিতভাবে ঠিক করে নিই।",
  ],
  what: [
    "Aapko kya banwana ya badalwana hai, aur usse kya hona chahiye?",
    "आप क्या बनवाना या बदलवाना चाहते हैं और उसका उद्देश्य क्या है?",
    "எதை உருவாக்க அல்லது மாற்ற வேண்டும்? அதன் நோக்கம் என்ன?",
    "ఏం తయారు చేయాలి లేదా మార్చాలి? దాని లక్ష్యం ఏమిటి?",
    "काय तयार करायचे किंवा बदलायचे आहे? त्याचा उद्देश काय?",
    "কী তৈরি বা পরিবর্তন করতে হবে? এর উদ্দেশ্য কী?",
  ],
  scope: [
    "Kaun se pages chahiye aur visitors kya kar paayenge?",
    "कौन से पेज चाहिए और लोग उन पर क्या कर सकेंगे?",
    "எந்தப் பக்கங்கள் வேண்டும்? பயனர்கள் என்ன செய்ய வேண்டும்?",
    "ఏ పేజీలు కావాలి? వినియోగదారులు ఏం చేయగలగాలి?",
    "कोणती पाने हवीत आणि वापरकर्ते काय करू शकतील?",
    "কোন পেজগুলি লাগবে এবং ব্যবহারকারীরা কী করতে পারবেন?",
  ],
  pages: [
    "Kaun se pages chahiye?",
    "कौन से पेज चाहिए?",
    "எந்தப் பக்கங்கள் வேண்டும்?",
    "ఏ పేజీలు కావాలి?",
    "कोणती पाने हवीत?",
    "কোন পেজগুলি লাগবে?",
  ],
  actions: [
    "Visitors kya kar paayenge?",
    "लोग साइट पर क्या कर सकेंगे?",
    "பயனர்கள் தளத்தில் என்ன செய்ய வேண்டும்?",
    "సైట్‌లో వినియోగదారులు ఏం చేయగలగాలి?",
    "वापरकर्ते साइटवर काय करू शकतील?",
    "ব্যবহারকারীরা সাইটে কী করতে পারবেন?",
  ],
  form: [
    "Form mein kaun si details leni hain?",
    "फ़ॉर्म में क्या जानकारी लेनी है?",
    "படிவத்தில் என்ன தகவல்கள் கேட்க வேண்டும்?",
    "ఫారమ్‌లో ఏ వివరాలు అడగాలి?",
    "फॉर्ममध्ये कोणती माहिती घ्यायची?",
    "ফর্মে কোন তথ্য নিতে হবে?",
  ],
  submit: [
    "Form submit hone ke baad kya hona chahiye?",
    "फ़ॉर्म जमा होने के बाद क्या होना चाहिए?",
    "படிவம் அனுப்பிய பின் என்ன நடக்க வேண்டும்?",
    "ఫారమ్ పంపాక ఏం జరగాలి?",
    "फॉर्म भरल्यावर काय व्हावे?",
    "ফর্ম জমা হলে কী হওয়া উচিত?",
  ],
  format: [
    "Logo ke liye kaun se file formats aur sizes chahiye?",
    "लोगो किस फ़ाइल प्रकार और आकार में चाहिए?",
    "லோகோ எந்தக் கோப்பு வடிவம் மற்றும் அளவில் வேண்டும்?",
    "లోగో ఏ ఫైల్ రకం, పరిమాణంలో కావాలి?",
    "लोगो कोणत्या फाइल प्रकारात आणि आकारात हवा?",
    "লোগোর ফাইলের ধরন ও মাপ কী হবে?",
  ],
  owner: [
    "Content aur zaroori files kaun dega?",
    "सामग्री और ज़रूरी फ़ाइलें कौन देगा?",
    "உள்ளடக்கத்தையும் தேவையான கோப்புகளையும் யார் தருவார்கள்?",
    "కంటెంట్, అవసరమైన ఫైళ్లు ఎవరు ఇస్తారు?",
    "मजकूर आणि लागणाऱ्या फाइल्स कोण देईल?",
    "লেখা ও প্রয়োজনীয় ফাইলগুলি কে দেবেন?",
  ],
  date: [
    "Kaam kis date tak ready chahiye? Kya deadline fixed hai?",
    "काम किस तारीख तक चाहिए? क्या अंतिम तारीख तय है?",
    "எந்தத் தேதிக்குள் வேலை முடிய வேண்டும்? அது உறுதியான தேதியா?",
    "ఏ తేదీలోపు పని పూర్తవ్వాలి? ఆ తేదీ ఖరారైందా?",
    "काम कोणत्या तारखेपर्यंत हवे? अंतिम तारीख ठरली आहे का?",
    "কোন তারিখের মধ্যে কাজ শেষ করতে হবে? তারিখটি কি চূড়ান্ত?",
  ],
  budget: [
    "Aapka budget kitna hai?",
    "आपका बजट कितना है?",
    "உங்கள் பட்ஜெட் எவ்வளவு?",
    "మీ బడ్జెట్ ఎంత?",
    "तुमचे बजेट किती आहे?",
    "আপনার বাজেট কত?",
  ],
  constraints: [
    "Koi budget limit ya specific tool hai jo use karna hai?",
    "क्या खर्च की कोई सीमा है या कोई खास टूल इस्तेमाल करना है?",
    "செலவு வரம்பு அல்லது குறிப்பிட்ட கருவி ஏதும் உள்ளதா?",
    "బడ్జెట్ పరిమితి లేదా తప్పనిసరిగా వాడాల్సిన సాధనం ఏదైనా ఉందా?",
    "खर्चाची मर्यादा किंवा ठरावीक साधन आहे का?",
    "বাজেটের সীমা বা নির্দিষ্ট কোনও টুল আছে কি?",
  ],
  approval: [
    "Final approval se pehle aap kya check karna chahenge?",
    "मंज़ूरी से पहले आप क्या जाँचना चाहेंगे?",
    "ஒப்புதல் தருவதற்கு முன் எதைச் சரிபார்க்க விரும்புகிறீர்கள்?",
    "ఆమోదించే ముందు ఏం తనిఖీ చేయాలనుకుంటున్నారు?",
    "मंजुरीपूर्वी तुम्हाला काय तपासायचे आहे?",
    "অনুমোদনের আগে কী যাচাই করতে চান?",
  ],
  style: [
    "“%” ke liye koi reference share kar sakte hain?",
    "“%” का कोई उदाहरण भेज सकते हैं?",
    "“%” என்பதற்கு ஓர் உதாரணம் தர முடியுமா?",
    "“%”కి ఉదాహరణ ఇవ్వగలరా?",
    "“%” चे उदाहरण पाठवाल का?",
    "“%” এর উদাহরণ দিতে পারবেন?",
  ],
  include: [
    "Kya “%” ko scope mein rakhein ya chhod dein?",
    "क्या “%” को शामिल करें या छोड़ दें?",
    "“%” சேர்க்க வேண்டுமா அல்லது தவிர்க்கலாமா?",
    "“%” చేర్చాలా లేక వదిలేయాలా?",
    "“%” समाविष्ट करायचे की वगळायचे?",
    "“%” রাখব নাকি বাদ দেব?",
  ],
  extra: [
    "Kya “%” ko revised price par include karein?",
    "क्या नई कीमत पर “%” जोड़ें?",
    "திருத்திய விலையில் “%” சேர்க்கலாமா?",
    "మార్చిన ధరకు “%” చేర్చాలా?",
    "सुधारित दराने “%” जोडायचे का?",
    "নতুন দামে “%” যোগ করব কি?",
  ],
  service: [
    "Service account kaun banayega, access dega aur fees pay karega?",
    "खाता कौन बनाएगा, ऐक्सेस देगा और शुल्क भरेगा?",
    "கணக்கை உருவாக்கி அணுகல் கொடுத்து கட்டணம் செலுத்துவது யார்?",
    "ఖాతా తెరిచి, యాక్సెస్ ఇచ్చి, ఫీజు చెల్లించేది ఎవరు?",
    "खाते उघडून प्रवेश कोण देईल आणि शुल्क कोण भरेल?",
    "অ্যাকাউন্ট খুলে অ্যাক্সেস দেবেন এবং ফি মেটাবেন কে?",
  ],
  revisions: [
    "Kya revision rounds fix karke extra changes alag se charge karein?",
    "क्या संशोधन के दौर तय करके अतिरिक्त बदलावों का शुल्क अलग रखें?",
    "திருத்தங்களின் எண்ணிக்கையை முடிவு செய்து கூடுதல் மாற்றங்களுக்குத் தனிக் கட்டணம் வைக்கலாமா?",
    "సవరణల సంఖ్య నిర్ణయించి అదనపు మార్పులకు విడిగా చార్జ్ చేద్దామా?",
    "बदलांच्या फेऱ्या ठरवून जास्तीच्या बदलांचे शुल्क वेगळे ठेवूया का?",
    "সংশোধনের সংখ্যা ঠিক করে বাড়তি পরিবর্তনের খরচ আলাদা রাখব কি?",
  ],
  delayed: [
    "Final content kab milega? Der hui toh launch date badal sakte hain?",
    "अंतिम सामग्री कब मिलेगी? देर हुई तो लॉन्च की तारीख बदल सकते हैं?",
    "உள்ளடக்கம் எப்போது கிடைக்கும்? தாமதமானால் வெளியீட்டை மாற்றலாமா?",
    "కంటెంట్ ఎప్పుడు వస్తుంది? ఆలస్యమైతే విడుదల తేదీ మార్చవచ్చా?",
    "मजकूर कधी मिळेल? उशीर झाल्यास तारीख बदलू शकतो का?",
    "চূড়ান্ত কনটেন্ট কবে পাব? দেরি হলে প্রকাশের তারিখ বদলানো যাবে কি?",
  ],
  changes: [
    "Time estimate ke liye saare changes list kar sakte hain?",
    "समय का अनुमान लगाने के लिए सभी बदलाव बता सकते हैं?",
    "நேரம் கணிக்க மாற்றங்களைப் பட்டியலிட முடியுமா?",
    "సమయం అంచనా కోసం మార్పుల జాబితా ఇస్తారా?",
    "वेळेच्या अंदाजासाठी बदलांची यादी द्याल का?",
    "সময় বোঝার জন্য পরিবর্তনের তালিকা দেবেন?",
  ],
  clone: [
    "Reference ke kaun se features chahiye aur kaun se nahi?",
    "उदाहरण में से कौन सी सुविधाएँ चाहिए और कौन सी नहीं?",
    "எடுத்துக்காட்டில் எந்த வசதிகள் வேண்டும், எவை வேண்டாம்?",
    "ఉదాహరణలో ఏ ఫీచర్లు కావాలి, ఏవి వద్దు?",
    "उदाहरणातील कोणती वैशिष्ट्ये हवीत आणि कोणती नकोत?",
    "উদাহরণ থেকে কোন সুবিধাগুলি লাগবে আর কোনগুলি বাদ দেব?",
  ],
  count: [
    "Total kitne pages chahiye?",
    "कुल कितने पेज चाहिए?",
    "மொத்தம் எத்தனை பக்கங்கள் வேண்டும்?",
    "మొత్తం ఎన్ని పేజీలు కావాలి?",
    "एकूण किती पाने हवीत?",
    "মোট কত পেজ লাগবে?",
  ],
} satisfies Record<string, Variants>;

function translate(key: keyof typeof wording, lang: ReplyLanguage) {
  return wording[key][languages.indexOf(lang) - 2];
}
export function answerKind(prompt: string, lang: ReplyLanguage) {
  if (lang === "English") return;
  for (const key of ["include", "extra"] as const) {
    const [start, end] = translate(key, lang).split("%");
    if (prompt.startsWith(start) && prompt.endsWith(end)) return "choice";
  }
  for (const key of ["date", "budget"] as const) if (prompt === translate(key, lang)) return key;
}
export function replyParts(lang: ReplyLanguage, tone: Tone) {
  if (lang === "English") return null;
  return {
    intro: translate(tone === "Chat" ? "chat" : tone === "Email" ? "email" : "firm", lang),
    subject: translate("subject", lang),
    thanks: translate("thanks", lang),
    link: translate("link", lang),
  };
}
const intents = new Map<string, keyof typeof wording>([
  ["scope", "scope"],
  ["owner", "owner"],
  ["date", "date"],
  ["what", "what"],
  ["budget", "budget"],
  ["form", "form"],
  ["actions", "actions"],
  ["approval", "approval"],
  ["constraints", "constraints"],
  ["format", "format"],
  ["conflict-Page count", "count"],
  ["risk-Outside service", "service"],
  ["risk-Unlimited revisions", "revisions"],
  ["risk-Content arriving later", "delayed"],
  ["risk-Unestimated changes", "changes"],
  ["risk-Unspecified features", "clone"],
  ["risk-Rush request", "date"],
  ["risk-Unclear price limit", "budget"],
]);
export function questionText(q: Question, lang: ReplyLanguage) {
  if (q.edited !== undefined) return q.edited;
  if (lang === "English" || q.added) return q.prompt;
  const quoted = q.prompt.match(/“(.+?)”/)?.[1];
  const choice = q.prompt.match(
    /^Should (.+) be included at launch|^Should we include (.+) or leave it out|^Should we include (.+) in this phase/,
  );
  if (choice) return translate("include", lang).replace("%", () => choice[1] || choice[2] || choice[3]);
  if (quoted && (q.key === "style" || q.prompt.endsWith("for a revised price?")))
    return translate(q.key === "style" ? "style" : "extra", lang).replace("%", () => quoted);
  if (q.key === "scope" && !q.prompt.includes("visitors")) return translate("pages", lang);
  if (q.key === "scope" && !q.prompt.includes("pages")) return translate("actions", lang);
  if (q.key === "approval" && q.prompt.includes("form")) return translate("submit", lang);
  const key = intents.get(q.key);
  return key ? translate(key, lang) : q.prompt;
}
