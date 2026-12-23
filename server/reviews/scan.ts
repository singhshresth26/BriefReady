import { unsafeInstruction as unsafe } from "../../lib/intake";
import { flagRisks } from "./risks";
import {
  type Field,
  type Finding,
  type Span,
  type Issue,
  type Suggestion,
  validate,
  span,
  unknownValue,
} from "../../lib/model";

type Hit = { quote: Span; clause: Span; mode: "yes" | "no" | "maybe" };
type Rule = [RegExp, string, string];
const products: Rule[] = [
  [
    /वेबसाइट|वेबसाईट|संकेतस्थळ|இணையதளம்|வலைத்தளம்|வெப்சைட்|వెబ్[\s\u200c\u200d]*సైట్|ওয়েবসাইট|ওয়েবসাইট/gu,
    "Website",
    "Build the website",
  ],
  [/ब्लॉग|வலைப்பதிவு|பிளாக்|బ్లాగ్|ব্লগ/gu, "Blog", "Add a blog"],
  [/ऐप|अॅप|செயலி|ஆப்|యాప్|অ্যাপ/gu, "App", "Build the app"],
  [/लोगो(?!ं)|லோகோ|లోగో|লোগো/gu, "Logo", "Design the logo"],
  [
    /\b(?:landing (?:website|page|site)|web\s?site|site|portfolio|online store|web shop|e-?commerce (?:store|site|website))\b/gi,
    "Website",
    "Build the website",
  ],
  [/\bblog(?: page)?\b/gi, "Blog", "Add a blog"],
  [/\blogo(?: design)?\b/gi, "Logo", "Design the logo"],
  [/\b(?:mobile |web |android |ios )?app(?:lication)?\b/gi, "App", "Build the app"],
  [
    /\b(?:brochure|flyer|poster|presentation|pitch deck|brand identity|business card|newsletter(?! sign)|illustration|video|banner|infographic|article|report|dashboard)\b/gi,
    "Deliverable",
    "Create",
  ],
];
const features: Rule[] = [
  [
    /\b(?:member |user |customer )?(?:log[ -]?in|sign[ -]?in|authentication|user accounts?)\b/gi,
    "Login",
    "Add login",
  ],
  [
    /\b(?:(?:appointment|booking)(?: request)?|contact|enquiry|inquiry|registration|signup|request|feedback|order)?(?: )?forms?\b/gi,
    "Form",
    "Add",
  ],
  [/\btrack (?:daily )?workouts|workout tracking\b/gi, "Workout tracking", "Add workout tracking"],
  [
    /\b(?:pay (?:for )?)?(?:monthly|recurring|annual) (?:subscriptions?|payments?|billing)\b/gi,
    "Subscriptions",
    "Support",
  ],
  [
    /\b(?:online )?(?:payment gateway|payments?|billing|checkout|stripe|paypal|razorpay)\b/gi,
    "Payments",
    "Add",
  ],
  [
    /\b(?:online |automatic |appointment )?bookings?\b(?! (?:request |)form)|\bcalendar sync\b/gi,
    "Booking",
    "Add",
  ],
  [
    /\b(?:search engine optimi[sz]ation|seo|search|shopping cart|product catalog(?:ue)?|catalog(?:ue)?|analytics|gallery|live chat|maps?|newsletter signup|social media integration|filtering|dark mode|notifications?|registration|sign[ -]?up|reviews|wishlist|CMS|inventory management|multilingual support)\b/gi,
    "Feature",
    "Add",
  ],
  [/लॉग\s*इन|लॉगिन|உள்நுழைவு|லாகின்|లాగిన్|লগইন/gu, "Login", "Add login"],
  [/भुगतान|पेमेंट|கட்டணம் செலுத்த|பேமெண்ட்|చెల్లింపు|పేమెంట్|পেমেন্ট/gu, "Payments", "Add online payments"],
  [/बुकिंग|முன்பதிவு|బుకింగ్|বুকিং/gu, "Booking", "Add booking"],
  [/संपर्क फॉर्म|संपर्क फ़ॉर्म|தொடர்பு படிவம்|సంప్రదింపు ఫారం|যোগাযোগ ফর্ম/gu, "Contact form", "Add contact form"],
];
const pages =
  /\b(?:home(?:page)?|about(?: us)?|services|pricing|team|contact(?: us)?(?! form)|faq|shop|products|testimonials|portfolio|gallery|blog)\b/gi;
const count =
  /\b(?:(?:a )?single|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)[ -]pages?\b/gi;
const amounts =
  /\b\d+(?:\.\d+)?\s?(?:k|lakhs?|lac)(?=\s*(?:budget|ka budget|hai|rupees|rs)\b)|(?<=budget\s{1,5})\d+(?:\.\d+)?\s?(?:k|lakhs?|lac)\b|(?:[₹$€£]|(?:INR|USD|EUR|Rs\.?|GBP)\s*)\s?\d[\d,]*(?:\.\d+)?(?:k| lakh)?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:rupees|dollars|INR|USD|EUR|GBP)\b/gi;
const dates =
  /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s+\d{4})?)\b/gi;
const unclearTime =
  /\b(?:(?:by|this|next|on) )?(?:jaldi|kal|next haft[ae]|agle hafte|agla hafta|parso|aaj|asap|as soon as possible|quickly|quick|fast|urgent(?:ly)?|soon|tomorrow|today|tonight|next week|this week|next month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi;
const styles =
  /\b(?:modern|clean|simple|stylish|better|nice|sleek|minimal(?:ist)?|professional|beautiful|user[- ]friendly|eye[- ]catching|premium|elegant|attractive|cool|fresh)\b/gi;
const negative =
  /\b(?:no|without|exclude|excluding|excluded|omit|skip|never|avoid|remove|not|don't|won't|isn't|isn’t|don’t|won’t|doesn't|doesn’t)\b/i;
const conditional =
  /\b(?:if|unless|maybe|might|optional(?:ly)?|shayad|baad me(?:in)?|possibly|could add|later|eventually|consider(?:ing)?|depending on|once (?:we|funding)|should we|can we)\b/i;
const supplied =
  /\b(?:we|i|client|customer|our team)\b[^.!?]{0,35}\b(?:provide|supply|send|have|share|give|own|write|prepare|deliver|handle|provides|supplies)\b/i;
const assigned =
  /\b(?:you|freelancer|developer|designer|your team)\b[^.!?]{0,28}\b(?:provide|supply|send|write|create|source|prepare|handle|will|to)\b/i;
const clean = (s: string) => s.replace(/[.!?;]+$/, "").trim();
const distinct = <T>(list: T[]) => [...new Set(list)];
const title = (text: string) => text[0].toUpperCase() + text.slice(1);

function clauses(source: string) {
  return [...source.matchAll(/(?:[^\n.!?;।]|\.(?=\d))+[.!?;।]*/g)].flatMap(([raw], index, all) => {
    const line = raw.trim();
    if (!line || unsafe.test(line)) return [];
    return [span(source, all[index].index! + raw.indexOf(line), line)];
  });
}

function classify(clause: string, index: number, end: number): Hit["mode"] {
  const before = clause
    .slice(0, index)
    .split(
      /\bbut\b|\bhowever\b|,\s*(?=(?:we|please|add|include|with|you)\b)|\band (?=(?:add|include|we|you|please)\b)/i,
    )
    .pop()!;
  const after = clause.slice(end);
  if (
    negative.test(before) ||
    /^\s*(?:नहीं|नही|नको|नाही|வேண்டாம்|தேவையில்லை|వద్దు|అక్కర్లేదు|লাগবে না|চাই না|দরকার নেই|\b(?:vendam|venaam|vadd?hu|vaddu|nako|lagbe na|chai na|lagbena)\b)/i.test(
      after,
    ) ||
    /^\s+(?:bilkul )?(?:nahi|nahin|nhi|mat)\b/i.test(after) ||
    /^\s+(?:(?:is|are|will be) )?(?:not (?:needed|required|included|wanted|necessary|in scope)|excluded|out of scope|unnecessary|isn’t|isn't|won't|won’t)\b/i.test(
      after,
    )
  )
    return "no";
  // Scope a condition to the work it modifies, without losing a leading "if …,".
  const segment =
    clause
      .slice(0, index)
      .split(/,\s+(?:but |and )?(?=add|include|we need|please)/i)
      .pop()! + clause.slice(index).split(/,\s+(?:but |and )?(?=add|include|we need|please)/i)[0];
  if (
    conditional.test(segment) ||
    /शायद|कदाचित|बाद में|नंतर|பிறகு|ஒருவேளை|తర్వాత|బహుశా|পরে|হয়তো/.test(segment) ||
    /^\s*if\b/i.test(clause) ||
    /[?]$/.test(clause)
  )
    return "maybe";
  return "yes";
}

function issue(key: string, priority: number, prompt: string, reason: string): Issue {
  return { key, priority, prompt, reason };
}

export function scan(source: string, suggestions: Suggestion[] = []) {
  const error = validate(source);
  if (error) throw new Error(error);
  const lines = clauses(source);
  const output: Finding[] = [];
  const hits = (regex: RegExp, from = lines): Hit[] =>
    from.flatMap((clause) =>
      [...clause.text.matchAll(regex)].map((match) => {
        const text = match[0].trim();
        const i = match.index! + match[0].indexOf(text);
        return {
          quote: span(source, clause.start + i, text),
          clause,
          mode: classify(clause.text, i, i + text.length),
        };
      }),
    );
  function add(field: Field, name: string, value: string, quotes: Span[], extra: Partial<Finding> = {}) {
    const status = extra.issue ? (quotes.length ? "Unclear" : "Missing") : "Confirmed";
    output.push({
      field,
      name,
      value,
      quotes: distinct(quotes),
      status,
      id: "item-" + output.length,
      ...extra,
    });
  }
  const gap = (field: Field, name: string, problem: Issue, quotes: Span[] = []) =>
    add(field, name, unknownValue, quotes, { issue: problem });
  const conflict = (field: Field, name: string, group: Hit[], ask: string) =>
    gap(
      field,
      name,
      issue("conflict-" + name, 0, ask, "These instructions conflict. Resolve them before quoting."),
      group.map((h) => h.clause),
    );
  const tracks: { field: Field; name: string; value: string; hits: Hit[] }[] = [];
  const recurring = hits(features[3][0]);
  for (const [regex, label, action] of [...products, ...features]) {
    const field = products.some((r) => r[0] === regex) ? "Deliverables" : "Features";
    const matches = hits(regex).filter(({ quote, clause }) => {
      const earlier = clause.text.slice(0, quote.start - clause.start);
      const later = clause.text.slice(quote.end - clause.start);
      if (
        field === "Deliverables" &&
        /\b(?:for|about|link to|promoting|advertising|our existing|from|like|match|use|using) (?:our |my |the |an? )?(?:existing |new )?$/i.test(
          earlier,
        )
      )
        return false;
      if (
        label === "Logo" &&
        /^(?:\s+(?:will be )?(?:provided|supplied|attached|ready)|\s+by (?:client|us))\b/i.test(later)
      )
        return false;
      if (label === "Feature" && /^(?:signup|registration)$/i.test(quote.text) && /^ form/i.test(later))
        return false;
      if (
        label === "Payments" &&
        recurring.some((r) => r.quote.start <= quote.start && r.quote.end >= quote.end)
      )
        return false;
      if (
        field === "Deliverables" &&
        supplied.test(clause.text) &&
        !/\b(?:build|make|need|design|want|create|develop)\b/i.test(clause.text)
      )
        return false;
      if (label === "Logo" && supplied.test(clause.text.slice(0, quote.start - clause.start)))
        return false;
      if (
        /^(?:portfolio|blog|gallery)$/i.test(quote.text) &&
        /[,(]/.test(clause.text) &&
        /\b(?:home|about|services|contact)\b/i.test(clause.text)
      )
        return false;
      return true;
    });
    for (const hit of matches) {
      const literal = hit.quote.text;
      const name =
        /^[a-z]/i.test(literal) &&
        ["Deliverable", "Feature", "Form", "Payments", "Booking"].includes(label)
          ? title(literal.toLowerCase())
          : label;
      const existing = tracks.find((t) => t.name === name);
      if (existing) existing.hits.push(hit);
      else {
        const request = hit.clause.text.slice(0, hit.quote.start - hit.clause.start);
        const purpose = request.match(
          /\b(redesign|update|fix|refresh|revamp|migrate|improve|maintain|optimise|optimize)\s+(?:(?:the|my|our|an?|existing|current|old|company|business)\s+)*$/i,
        );
        const value =
          purpose && field === "Deliverables"
            ? title(purpose[1].toLowerCase()) + " the " + literal.toLowerCase()
            : label === "Subscriptions"
              ? "Support " + literal.replace(/^pay (for )?/i, "")
              : action === "Add" || action === "Create"
                ? action + " " + literal
                : label === "Website" &&
                    /^[a-z]/i.test(literal) &&
                    !/^(?:website|site|web site)$/i.test(literal)
                  ? "Build the " + literal.toLowerCase()
                  : action;
        tracks.push({ field, name, value, hits: [hit] });
      }
    }
  }
  for (const { field, name, value, hits: group } of tracks) {
    const yes = group.filter((h) => h.mode === "yes");
    const no = group.filter((h) => h.mode === "no");
    const maybe = group.filter((h) => h.mode === "maybe");
    const topic = name.toLowerCase();
    if (yes.length && no.length) {
      conflict(field, name, group, "Should " + topic + " be included at launch or left out?");
      continue;
    }
    if (no.length)
      add(
        field,
        name,
        no.map((h) => clean(h.clause.text)).join(" / "),
        no.map((h) => h.clause),
        { excluded: true },
      );
    if (yes.length)
      add(
        field,
        name,
        value,
        yes.map((h) => h.quote),
        { task: true },
      );
    if (maybe.length)
      gap(
        field,
        name,
        issue(
          "condition-" + name,
          1,
          "Should we include " + topic + " in this phase, and has any condition for it been met?",
          "This work depends on a decision.",
        ),
        maybe.map((h) => h.clause),
      );
  }

  const counts = hits(count).filter((h) => h.mode === "yes");
  const nums = distinct(
    counts.map((h) => {
      const n = h.quote.text.toLowerCase().replace(/^a /, "").split(/[ -]/)[0];
      return (
        Number(n) ||
        [
          "single",
          "one",
          "two",
          "three",
          "four",
          "five",
          "six",
          "seven",
          "eight",
          "nine",
          "ten",
          "eleven",
          "twelve",
        ].indexOf(n) ||
        1
      );
    }),
  );
  const named = hits(pages)
    .filter(({ quote, clause }) => {
      const before = clause.text.slice(0, quote.start - clause.start);
      const after = clause.text.slice(quote.end - clause.start);
      // Page names also occur as common nouns, pronouns and prepositions in enquiries.
      if (
        /\b(?:our|their|my|your|about|show|list|for|with|sell|at|to|by|display|provides?|offer|of)\s+$/i.test(
          before,
        ) &&
        !/^\s+page\b/i.test(after)
      )
        return false;
      if (/^about$/i.test(quote.text) && /^\s+\w/i.test(after) && !/^\s+(?:page|and|us)\b/i.test(after))
        return false;
      if (
        /^(?:team|shop|services|products|testimonials|gallery|blog|pricing|portfolio)$/i.test(
          quote.text,
        ) &&
        !/\b(?:pages?|home|about|contact)\b/i.test(clause.text)
      )
        return false;
      return true;
    })
    .filter(
      (h) =>
        h.mode === "yes" &&
        (/\b(?:pages?|site|website)\b|[,:&]|\band\b/i.test(h.clause.text) ||
          /^home(page)?$/i.test(h.quote.text)),
    )
    .filter(
      (h) => !/^(?:blog|portfolio)$/i.test(h.quote.text) || /home|about|contact/i.test(h.clause.text),
    );
  const names = [...new Map(named.map((h) => [h.quote.text.toLowerCase(), h.quote.text])).values()];
  const web =
    tracks.some((t) => t.name === "Website" && t.hits.some((h) => h.mode === "yes")) ||
    counts.length > 0 ||
    names.length > 1;
  const logo = output.some((f) => f.name === "Logo" && f.task);
  const form = output.find((f) => /form$/i.test(f.name) && f.task);
  const known = output.filter((f) => f.field === "Features" && f.task);
  const hasActions =
    known.length > 0 ||
    lines.some((c) =>
      /\b(?:static|informational|no (?:other |additional )?(?:features|functionality|interactions)|read[- ]only|display only|just (?:show|display)|view only)\b/i.test(
        c.text,
      ),
    );
  const one =
    (nums.length === 1 && nums[0] === 1) ||
    (/\blanding (page|website|site)\b/i.test(source) && !nums.length);
  const pageConflict = nums.length > 1 || (nums.length > 0 && names.length > nums[0]);
  if (pageConflict) {
    conflict(
      "Deliverables",
      "Page count",
      [...counts, ...named],
      "How many pages should the final site have?",
    );
  } else if (counts.length) {
    add(
      "Deliverables",
      "Page count",
      counts[0].quote.text,
      counts.map((h) => h.quote),
    );
  }
  if (names.length && !pageConflict)
    add(
      "Deliverables",
      "Pages",
      "Create " + names.join(", ") + (names.length === 1 ? " page" : " pages"),
      named.map((h) => h.quote),
      { task: true },
    );
  const needsPages = web && !pageConflict && !one && (!names.length || names.length < nums[0]);
  if (web && (needsPages || !hasActions)) {
    const scope = needsPages
      ? names.length
        ? "Which other pages are needed?"
        : "Which pages do you need" + (hasActions ? "?" : ", and what should visitors be able to do?")
      : "What should visitors be able to do when the site goes live?";
    const question = issue(
      "scope",
      1,
      scope,
      "The pages and features you agree on decide how much work to include.",
    );
    if (needsPages) gap("Deliverables", "Page list", question);
    if (!hasActions)
      gap(
        "Features",
        "Visitor actions",
        names.length && needsPages
          ? issue("actions", 1, "What should visitors be able to do?", question.reason)
          : question,
      );
  }
  if (form && !/\b(?:fields?|name (?:and|&) email|name, email)\b/i.test(source)) {
    gap(
      "Features",
      "Form fields",
      issue(
        "form",
        1,
        "What information should people enter on the form?",
        "Form fields affect the work involved.",
      ),
    );
  }

  const formats = hits(
    /\b(?:pdf|docx?|word|png|jpe?g|svg|eps|ai files?|psd|figma|webp|pptx?)\b/gi,
  ).filter((h) => h.mode === "yes");
  const exclusive = distinct(
    formats.filter((h) => /\bonly\b/i.test(h.clause.text)).map((h) => h.clause),
  );
  if (exclusive.length > 1 && distinct(formats.map((h) => h.quote.text.toLowerCase())).length > 1)
    conflict("Deliverables", "File formats", formats, "Which final file format should I deliver?");
  else if (formats.length)
    add(
      "Deliverables",
      "File formats",
      "Supply " + distinct(formats.map((h) => h.quote.text)).join(" and ") + " files",
      formats.map((h) => h.quote),
      { task: true },
    );
  else if (logo)
    gap(
      "Deliverables",
      "File formats",
      issue(
        "format",
        1,
        "Which file formats and sizes do you need for the logo?",
        "Preparing different file types can take extra time.",
      ),
    );

  const defined = web || logo || tracks.length > 0 || formats.length > 0;
  if (!defined)
    gap(
      "Deliverables",
      "What to make",
      issue(
        "what",
        1,
        "What would you like me to create or change, and what should the result do?",
        "You need to know what the client wants you to make.",
      ),
    );

  const ownerRules: [string, RegExp][] = [
    ["Copy", /\b(?:copy|copywriting|text|(?:written )?content|words)\b/gi],
    ["Images", /\b(?:photos?|images?|photography|pictures?|visuals?)\b/gi],
    ["Logo files", /\blogo(?:s)?\b/gi],
  ];
  const owners = new Set<string>();
  const allAssets = hits(
    /\b(?:all (?:the )?(?:content|assets|materials)|all website content|all site content)\b/gi,
  );
  for (const [name, regex] of ownerRules) {
    if (name === "Logo files" && logo) continue;
    const candidates = [...hits(regex), ...(name === "Logo files" ? [] : allAssets)];
    const groups = { client: [] as Hit[], builder: [] as Hit[] };
    for (const h of candidates) {
      if (h.mode !== "yes") continue;
      const before = h.clause.text
        .slice(0, h.quote.start - h.clause.start)
        .split(/(?:,|and)\s*(?=you\b|we\b|i\b|client\b)/i)
        .pop()!;
      const after = h.clause.text.slice(h.quote.end - h.clause.start);
      if (
        supplied.test(before) ||
        /^\s+(?:(?:hum|main|mai) )?(?:bhej|de|provide kar|share kar)\s*(?:dunga|dungi|denge|doonga|dege|deta|deti)\b/i.test(
          after,
        ) ||
        /^(?:\s+(?:will be |is |are )?(?:provided |supplied |written )?by (?:us|client|me)|\s+from (?:us|client|me))/i.test(
          after,
        )
      )
        groups.client.push(h);
      else if (
        /^\s+(?:aap|tum)\s+(?:likh|bana|kar|provide|dena)/i.test(after) ||
        assigned.test(before) ||
        /^\s+(?:by|from) you\b/i.test(after)
      )
        groups.builder.push(h);
    }
    if (groups.client.length || groups.builder.length) {
      owners.add(name);
      if (groups.client.length && groups.builder.length)
        conflict(
          "Content",
          name,
          [...groups.client, ...groups.builder],
          "Who will provide the " + name.toLowerCase() + ", your team or me?",
        );
      else {
        const builder = groups.builder.length > 0;
        const citations = (builder ? groups.builder : groups.client).map((h) => h.clause);
        add(
          "Content",
          name,
          (builder ? "Freelancer to supply " : "Client to supply ") + name.toLowerCase(),
          citations,
          { task: builder },
        );
      }
    }
  }
  if (
    web &&
    owners.has("Copy") &&
    !owners.has("Images") &&
    !/\b(?:no (?:photos?|images?|visuals?)|text[- ]only|without (?:images?|photos?))\b/i.test(source)
  ) {
    gap(
      "Content",
      "Image owner",
      issue(
        "owner",
        3,
        "Will the pages need images, and who will provide them?",
        "You know who will write the text. Check who will supply the images.",
      ),
    );
  }
  if (
    web &&
    !owners.has("Copy") &&
    !/\b(no (?:text|copy|content)|without (?:text|copy)|text[- ]free)\b/i.test(source)
  ) {
    const assets = owners.has("Images")
      ? "the page text"
      : owners.has("Logo files")
        ? "the text and photos"
        : "the text, logo and photos";
    gap(
      "Content",
      "Content owner",
      issue(
        "owner",
        3,
        "Who will provide " + assets + "?",
        "Writing text or finding images can take extra time.",
      ),
    );
  }

  const urgency = [
    ...hits(unclearTime),
    ...hits(
      /कल|अगले हफ्ते|पुढच्या आठवड्यात|उद्या|நாளை|அடுத்த வாரம்|రేపు|వచ్చే వారం|কালকে|আগামী সপ্তাহ|\b(?:naalaikku|adutha vaaram|repu|vachche vaaram|udya|agami soptaho)\b/giu,
    ),
  ];
  const calendar = hits(dates).filter((h) => /\d/.test(h.quote.text));
  const precise = calendar.filter(
    (h) => /\d{4}/.test(h.quote.text) && /\d{1,2}/.test(h.quote.text.replace(/\d{4}/, "")),
  );
  const duration = hits(
    /\b(?:within|in|by)\s+\d+\s+(?:days?|weeks?|months?)\b|\b(?:no (?:fixed )?deadline|flexible (?:timeline|deadline)|no rush)\b/gi,
  );
  const firm = [...precise, ...duration];
  if (firm.length) {
    const cited = firm.map((h) => {
      const prefix =
        h.clause.text
          .slice(0, h.quote.start - h.clause.start)
          .match(/\b(?:before|by|on|after|until|from|due|no later than)\s+$/i)?.[0] ?? "";
      return span(source, h.quote.start - prefix.length, prefix + h.quote.text);
    });
    add("Timeline", "Timing", distinct(cited.map((q) => q.text)).join(" / "), cited);
  } else if (defined || urgency.length || calendar.length) {
    const complex = one && known.length >= 2;
    const question = complex
      ? "What is the exact launch date, and should " +
        known
          .map((k) => k.name.toLowerCase())
          .join(", ")
          .replace(/, ([^,]*)$/, " and $1") +
        " all work by then?"
      : calendar.length
        ? "What is the latest acceptable delivery date, including the year?"
        : web
          ? "When would you like to go live? Is there a firm deadline?"
          : "When do you need the finished work? Is there a firm deadline?";
    gap(
      "Timeline",
      "Deadline",
      issue("date", 2, question, "A date helps you decide whether you can finish in time."),
      [...calendar.map((h) => h.clause), ...urgency.map((h) => h.quote)],
    );
  }

  const amountsFound = hits(amounts);
  const budget = [
    ...amountsFound,
    ...hits(
      /(?:बजट|बजेट|பட்ஜெட்|బడ్జెట్|বাজেট)\s*[:=-]?\s*[\d०-९০-৯௦-௯౦-౯][\d०-९০-৯௦-௯౦-౯,]*(?:\.\d+)?\s*(?:k|हजार|हज़ार|लाख|ஆயிரம்|லட்சம்|వేలు|లక్షలు|হাজার|লাখ)?|₹\s*[०-९০-৯௦-௯౦-౯][०-९০-৯௦-௯౦-౯,]*/giu,
    ).filter(
      (h) => !amountsFound.some((b) => b.quote.start < h.quote.end && b.quote.end > h.quote.start),
    ),
  ];
  const vagueBudget = hits(
    /\b(cheap|affordable|low cost|low budget|budget[- ]friendly|inexpensive|reasonable price)\b/gi,
  );
  const constraints = lines.filter((l) =>
    /\b(?:no (?:other )?(?:constraints|restrictions|budget limit)|unlimited budget|budget (?:is )?flexible|wordpress|webflow|shopify|react|mobile[- ]friendly|responsive|wcag|hosting|must use|must run|next\.?js|tailwind)\b/i.test(
      l.text,
    ),
  );
  if (budget.length)
    add(
      "Constraints",
      "Budget",
      budget.map((h) => h.quote.text).join(" / "),
      budget.map((h) => h.quote),
    );
  if (constraints.length)
    add("Constraints", "Requirements", constraints.map((q) => clean(q.text)).join(" / "), constraints);
  if (vagueBudget.length && !budget.length)
    gap(
      "Constraints",
      "Budget limit",
      issue(
        "budget",
        3,
        "Is there a spending limit I should work within?",
        "Ask what the client can spend so you can plan the work.",
      ),
      vagueBudget.map((h) => h.quote),
    );
  else if (defined && !constraints.length && !budget.length)
    gap(
      "Constraints",
      "Budget and tools",
      issue(
        "constraints",
        6,
        "Is there a spending limit or a specific tool I should use?",
        "A budget or a required tool can change how you do the work.",
      ),
    );

  const acceptance = lines.filter(
    (l) =>
      !/\b(?:unlimited (?:edits|changes|revisions)|revisions unlimited)\b/i.test(l.text) &&
      /\b(?:sign[ -]?off|approv(?:e|al|es|ed)|acceptance|accepted|accept when|success criteria|done when|consider(?:ed)? (?:it )?(?:complete|done)|final review|passes? (?:all |the )?tests?|revisions?)\b/i.test(
        l.text,
      ),
  );
  if (acceptance.length)
    add("Approval", "Final approval", acceptance.map((q) => clean(q.text)).join(" / "), acceptance);
  else if (defined)
    gap(
      "Approval",
      "Final approval",
      issue(
        "approval",
        4,
        form
          ? "What should happen after someone submits the form?"
          : "What would you like to check before approving the work?",
        "Agree on what counts as finished.",
      ),
    );
  const reference = lines.filter((l) =>
    /\b(?:brand guide(?:lines)?|style guide|reference (?:site|design)|match (?:our|the)|use our branding|brand colou?rs)\b/i.test(
      l.text,
    ),
  );
  const vague = hits(styles).filter((h) => h.mode !== "no");
  if (reference.length) add("Style", "Design reference", clean(reference[0].text), reference);
  else if (vague.length)
    gap(
      "Style",
      "Style direction",
      issue(
        "style",
        5,
        "Could you share a reference that shows what you mean by “" + vague[0].quote.text + "”?",
        "A visual example helps set expectations.",
      ),
      vague.map((h) => h.quote),
    );

  // The model can draw attention to missed source clauses. It never writes task text.
  for (const hint of suggestions) {
    const matching = lines.filter((line) => line.text.includes(hint.quote));
    if (matching.length !== 1 || source.indexOf(hint.quote) !== source.lastIndexOf(hint.quote)) continue;
    const line = matching[0];
    if (
      output.some((f) =>
        f.quotes.some(
          (q) =>
            q.start >= line.start &&
            q.end <= line.end &&
            (f.field === hint.field || q.text === line.text),
        ),
      )
    )
      continue;
    gap(
      hint.field,
      "Check wording",
      issue(
        "extra-" + hint.field,
        4,
        "Could you clarify the " + hint.field.toLowerCase() + " requirements for this project?",
        "Check this additional phrase suggested by AI.",
      ),
      [line],
    );
  }
  flagRisks(source, lines, output);
  return output;
}
