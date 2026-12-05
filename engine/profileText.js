/**
 * Deterministic free-text -> profile parser (English, Hinglish, Hindi, Marathi).
 * Used by "Speak to Fill" and as the fallback for Quick Fill when Gemini is unavailable.
 * Note: JS \b does not work next to Devanagari letters, so Devanagari words are matched without \b.
 */
export const PROFILE_ENUMS = {
  gender: ['male', 'female', 'other'],
  occupation: ['student', 'farmer', 'both'],
  caste: ['General', 'OBC', 'SC', 'ST', 'EWS', 'VJNT', 'SBC', 'EBC', 'DNT'],
  education_level: ['class_9_10', 'class_11_12', 'iti_diploma', 'ug', 'pg', 'phd', 'professional'],
  course_stream: ['general', 'science', 'engineering', 'medical', 'agriculture', 'other'],
  institution_type: ['government', 'recognized_private', 'premier_notified', 'unrecognized'],
  hostel_status: ['day_scholar', 'hosteller'],
  irrigation_status: ['rainfed', 'canal_well', 'micro'],
  disability_status: ['no', 'yes', 'prefer_not_to_say'],
  preferred_language: ['en', 'hi', 'mr'],
};

const DEVANAGARI_DIGITS = '०१२३४५६७८९';
function normalizeDigits(text) {
  return text.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

const NAME_STOP = /\b(and|i|im|i'm|age|aged|my|from|live|living|years?|yrs?|old|a|am|student|farmer|studying|with|income|caste|prefer|in|at|,)\b/i;

function titleCase(s) {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/^[a-z]/i.test(w) ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(' ');
}

function extractName(original) {
  const patterns = [
    /\bmy name is\s+([^,.;\n\d]+)/i,
    /\bname\s*[:\-]?\s*is\s+([^,.;\n\d]+)/i,
    /\bname\s*[:\-]\s*([^,.;\n\d]+)/i,
    /\bthis is\s+([^,.;\n\d]+)/i,
    /\bmera naam\s+([^,.;\n\d]+?)\s+(?:hai|he)\b/i,
    /\bmaza nav\s+([^,.;\n\d]+?)\s+(?:ahe|aahe)\b/i,
    /(?:मेरा नाम|माझे नाव|माझं नाव)\s+([^,.;\n\d।]+?)\s*(?:है|आहे)/,
  ];
  for (const re of patterns) {
    const m = original.match(re);
    if (!m) continue;
    // Cut the captured text at the first word that is clearly not part of a name.
    const words = m[1].trim().split(/\s+/);
    const kept = [];
    for (const w of words) {
      if (NAME_STOP.test(w) || kept.length >= 4) break;
      kept.push(w.replace(/[^\p{L}\p{M}.'-]/gu, ''));
    }
    const name = kept.filter(Boolean).join(' ');
    if (name.length >= 2) return /[a-z]/i.test(name) ? titleCase(name) : name;
  }
  return null;
}

function extractAge(text) {
  const patterns = [
    /\b(?:age|aged|vay|umar|umra)\s*(?:is|:|-|hai|ahe)?\s*(\d{1,3})\b/i,
    /(?:वय|उम्र|उमर)\s*[:\-]?\s*(\d{1,3})/,
    /\b(\d{1,3})\s*(?:years?|yrs?|yr|y\/o|saal|sal|varsh)\b/i,
    /(\d{1,3})\s*(?:वर्ष|साल|वर्षे|वर्षांचा|वर्षांची|वर्षाचा|वर्षाची)/,
    /\b(?:i am|i'm|im|iam)\s+(\d{1,3})\b(?!\s*(?:%|percent|lakh|acre|hectare))/i,
    /\bmain\s+(\d{1,3})\s+(?:ka|ki)\b/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const n = Number(m[1]);
      if (n >= 5 && n <= 100) return n;
    }
  }
  return null;
}

export function parseProfileText(input) {
  const original = normalizeDigits(String(input || '')).slice(0, 1000);
  const text = original.toLowerCase();
  const patch = {};

  const name = extractName(original);
  if (name) patch.full_name = name;

  const age = extractAge(text);
  if (age) patch.age = age;

  const incomeLakh = text.match(/(?:income|utpanna|उत्पन्न|aay|आय|kamai|कमाई)[^\d]{0,20}(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|लाख)/i)
    || text.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|लाख)[^\d]{0,20}(?:income|utpanna|उत्पन्न|aay|आय|per year|yearly|annual)/i);
  const incomeNum = text.match(/(?:income|utpanna|उत्पन्न|aay|आय|kamai|कमाई)[^\d]{0,20}(\d[\d,]{3,9})/i);
  if (incomeLakh) patch.annual_income = Math.round(Number(incomeLakh[1]) * 100000);
  else if (incomeNum) patch.annual_income = Number(incomeNum[1].replace(/,/g, ''));

  const pct = text.match(/(\d{2}(?:\.\d+)?)\s*(?:%|percent|per cent|टक्के|प्रतिशत)/i);
  if (pct && Number(pct[1]) <= 100) patch.last_exam_percentage = Number(pct[1]);

  if (/\b(female|woman|girl|lady|mahila|ladki|mulgi)\b|महिला|मुलगी|लड़की|स्त्री/i.test(text)) patch.gender = 'female';
  else if (/\b(male|man|boy|purush|ladka|mulga)\b|पुरुष|मुलगा|लड़का/i.test(text)) patch.gender = 'male';
  else if (/\b(transgender|trans)\b|ट्रांसजेंडर|तृतीयपंथी/i.test(text)) patch.gender = 'other';

  if (/\b(sc|scheduled caste)\b|अनुसूचित जात|अनुसूचित जाति/i.test(text)) patch.caste = 'SC';
  else if (/\b(st|scheduled tribe)\b|अनुसूचित जमात|अनुसूचित जनजाति|आदिवासी/i.test(text)) patch.caste = 'ST';
  else if (/\bobc\b|ओबीसी/i.test(text)) patch.caste = 'OBC';
  else if (/\bews\b|ईडब्ल्यूएस/i.test(text)) patch.caste = 'EWS';
  else if (/\b(vjnt|vj|nt|dt)\b/i.test(text)) patch.caste = 'VJNT';
  else if (/\bsbc\b/i.test(text)) patch.caste = 'SBC';
  else if (/\bebc\b/i.test(text)) patch.caste = 'EBC';
  else if (/\b(general|open category)\b|खुला|सामान्य/i.test(text)) patch.caste = 'General';

  const isStudent = /\b(student|studying|college|school|vidyarthi|chhatra)\b|विद्यार्थी|छात्र/i.test(text);
  const isFarmer = /\b(farmer|farming|kisan|kisaan|shetkari|agriculture land)\b|शेतकरी|किसान|खेती|शेती/i.test(text);
  if (isStudent && isFarmer) patch.occupation = 'both';
  else if (isFarmer) patch.occupation = 'farmer';
  else if (isStudent) patch.occupation = 'student';

  if (/\b(phd|ph\.d|doctorate)\b/i.test(text)) patch.education_level = 'phd';
  else if (/\b(pg|post ?graduat\w*|masters?|m\.?sc|m\.?tech|mba|m\.?a\.?|m\.?com)\b/i.test(text)) patch.education_level = 'pg';
  else if (/\b(iti|diploma|polytechnic)\b/i.test(text)) patch.education_level = 'iti_diploma';
  else if (/\b(11th|12th|class 11|class 12|hsc|junior college)\b/i.test(text)) patch.education_level = 'class_11_12';
  else if (/\b(9th|10th|class 9|class 10|ssc)\b/i.test(text)) patch.education_level = 'class_9_10';
  else if (/\b(ug|graduation|undergrad\w*|degree|b\.?sc|b\.?tech|b\.?e|b\.?com|b\.?a|bba|bca|mbbs)\b/i.test(text)) patch.education_level = 'ug';

  if (/\b(engineering|b\.?tech|b\.?e)\b/i.test(text)) patch.course_stream = 'engineering';
  else if (/\b(mbbs|medical|nursing|pharmacy|bams|bhms)\b/i.test(text)) patch.course_stream = 'medical';
  else if (/\b(agri\w*)\b/i.test(text) && isStudent) patch.course_stream = 'agriculture';
  else if (/\b(science|b\.?sc)\b/i.test(text)) patch.course_stream = 'science';

  if (/\b(hostel|hosteller)\b|वसतिगृह|छात्रावास/i.test(text)) patch.hostel_status = 'hosteller';

  const acres = text.match(/(\d+(?:\.\d+)?)\s*(?:acres?|acre|एकर)/i);
  const hectares = text.match(/(\d+(?:\.\d+)?)\s*(?:hectares?|ha\b|हेक्टर|हेक्टेयर)/i);
  if (hectares) patch.land_size_hectares = Number(hectares[1]);
  else if (acres) patch.land_size_hectares = Math.round(Number(acres[1]) * 0.4047 * 100) / 100;

  if (/\b(disabled|disability|handicap\w*|divyang|pwd)\b|दिव्यांग|विकलांग|अपंग/i.test(text)) patch.disability_status = 'yes';

  if (/\b(prefer|in|speak|language)\s+hindi\b|हिंदी में/i.test(text)) patch.preferred_language = 'hi';
  else if (/\b(prefer|in|speak|language)\s+marathi\b|मराठीत/i.test(text)) patch.preferred_language = 'mr';
  else if (/\b(prefer|in|speak|language)\s+english\b/i.test(text)) patch.preferred_language = 'en';

  return patch;
}

/** Keeps only known fields with allowed values (used to sanitize AI output). */
export function sanitizeProfilePatch(raw, states = []) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.full_name === 'string') {
    const n = raw.full_name.replace(/[^\p{L}\p{M} .'-]/gu, '').trim().slice(0, 80);
    if (n.length >= 2) out.full_name = n;
  }
  const num = (v, min, max) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
  };
  const age = num(raw.age, 5, 100);
  if (age !== undefined) out.age = Math.round(age);
  const income = num(raw.annual_income, 0, 100_000_000);
  if (income !== undefined) out.annual_income = Math.round(income);
  const pct = num(raw.last_exam_percentage, 0, 100);
  if (pct !== undefined) out.last_exam_percentage = pct;
  const land = num(raw.land_size_hectares, 0, 10_000);
  if (land !== undefined) out.land_size_hectares = land;
  for (const [field, allowed] of Object.entries(PROFILE_ENUMS)) {
    if (allowed.includes(raw[field])) out[field] = raw[field];
  }
  if (typeof raw.state === 'string') {
    const match = states.find((s) => s.toLowerCase() === raw.state.trim().toLowerCase());
    if (match) out.state = match;
  }
  if (typeof raw.district === 'string' && raw.district.trim()) out.district = raw.district.replace(/[^\p{L}\p{M} .-]/gu, '').trim().slice(0, 60);
  return out;
}
