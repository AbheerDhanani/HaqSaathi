// Private / CSR scholarships (added 2026-12-05). level: 'private' so the app labels them clearly.
// Private programmes change their rules every cycle and most details come from their own notices
// as reported by news and scholarship sites, so all are marked verification_status: 'partial'.
import { DOCS, makeStudentScheme } from './data-helpers.mjs';

const female = { field: 'gender', operator: 'equals', value: 'female', label: { en: 'Girl student', mr: 'विद्यार्थिनी', hi: 'छात्रा' } };
const pct = (v) => ({
  field: 'last_exam_percentage',
  operator: 'greater_than_or_equal',
  value: v,
  label: { en: `At least ${v}% in the last exam`, mr: `मागील परीक्षेत किमान ${v}%`, hi: `पिछली परीक्षा में कम से कम ${v}%` },
});
const levels = (value, en, mr, hi) => ({ field: 'education_level', operator: 'in', value, label: { en, mr, hi } });
const incomeProof = { en: 'Income proof: income certificate, Form 16 / salary slips or ITR (plain-paper self-declaration not accepted)', mr: 'उत्पन्नाचा पुरावा: उत्पन्न दाखला, फॉर्म १६ / पगार पावती किंवा ITR', hi: 'आय प्रमाण: आय प्रमाण पत्र, फॉर्म 16 / वेतन पर्ची या ITR' };
const privateDocs = [DOCS.aadhaar, DOCS.marksheet, incomeProof, DOCS.bonafide, DOCS.bank];
const priv = (cfg) =>
  makeStudentScheme({
    level: 'private',
    benefit_type: 'scholarship',
    verification_status: 'partial',
    documents_required: privateDocs,
    ...cfg,
  });

export const PRIVATE_SCHEMES = [
  priv({
    id: 'pvt-cybage-khushboo',
    name: { en: 'CybageKhushboo Annual Scholarship Program', mr: 'सायबेज खुशबू वार्षिक शिष्यवृत्ती', hi: 'साइबेज खुशबू वार्षिक छात्रवृत्ति' },
    state: ['Maharashtra', 'Gujarat', 'Telangana'],
    sub_categories: ['merit', 'income'],
    ministry: 'Cybage Khushboo Charitable Trust (private)',
    description: {
      en: 'For first-year professional-course students (engineering, medical, pharmacy, nursing, management) from low-income families in Pune, PCMC, Nashik, Ahilyanagar, Ahmedabad, Gandhinagar and Hyderabad.',
      mr: 'पुणे, पिंपरी-चिंचवड, नाशिक, अहिल्यानगर, अहमदाबाद, गांधीनगर, हैदराबाद येथील अल्प उत्पन्न कुटुंबातील व्यावसायिक अभ्यासक्रमाच्या पहिल्या वर्षातील विद्यार्थ्यांसाठी.',
      hi: 'पुणे, PCMC, नासिक, अहिल्यानगर, अहमदाबाद, गांधीनगर और हैदराबाद के कम आय वाले परिवारों के व्यावसायिक पाठ्यक्रम प्रथम वर्ष के छात्रों के लिए।',
    },
    max_annual_income: 500000,
    eligibility: { operator: 'AND', rules: [levels(['professional', 'ug'], 'First year of engineering, medical, pharmacy, nursing or management degree', 'अभियांत्रिकी/वैद्यकीय/औषधनिर्माण/नर्सिंग/व्यवस्थापन पहिले वर्ष', 'इंजीनियरिंग/मेडिकल/फार्मेसी/नर्सिंग/प्रबंधन प्रथम वर्ष'), pct(60)] },
    benefit: { amount: null, min: null, max: null, frequency: 'annual', calculation_method: 'Covers part of the college fees, renewed yearly on performance', notes: { en: 'Fee support decided after interview and home visit; 60%+ in Class 10 and 12 required. Only for listed cities.', mr: 'मुलाखत व गृहभेटीनंतर शुल्क सहाय्य.', hi: 'साक्षात्कार और गृह भेंट के बाद शुल्क सहायता।' } },
    how_to_apply: { en: 'Apply on the CybageKhushboo portal when the yearly program opens (usually July–August); shortlisted students are interviewed.', mr: 'वार्षिक कार्यक्रम सुरू झाल्यावर CybageKhushboo पोर्टलवर अर्ज करा.', hi: 'वार्षिक कार्यक्रम खुलने पर CybageKhushboo पोर्टल पर आवेदन करें।' },
    official_url: 'https://www.cybage.com/node/607',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually July – August' },
    source_urls: ['https://www.cybage.com/node/607', 'https://www.buddy4study.com/scholarship/cybagekhushboo-annual-scholarship-program'],
  }),

  priv({
    id: 'pvt-lila-poonawalla',
    name: { en: 'Lila Poonawalla Foundation Scholarship (Girls)', mr: 'लीला पूनावाला फाउंडेशन शिष्यवृत्ती (मुली)', hi: 'लीला पूनावाला फाउंडेशन छात्रवृत्ति (छात्राएँ)' },
    state: ['Maharashtra', 'Telangana', 'Karnataka'],
    sub_categories: ['merit', 'income', 'general'],
    ministry: 'Lila Poonawalla Foundation (private)',
    description: {
      en: 'Scholarships for girls starting graduation or post-graduation in Pune, Wardha, Amravati, Hyderabad or Bengaluru, from low-income families.',
      mr: 'पुणे, वर्धा, अमरावती, हैदराबाद, बेंगळुरू येथे पदवी/पदव्युत्तर प्रवेश घेणाऱ्या अल्प उत्पन्न कुटुंबातील मुलींसाठी.',
      hi: 'पुणे, वर्धा, अमरावती, हैदराबाद या बेंगलुरु में स्नातक/स्नातकोत्तर शुरू करने वाली कम आय परिवारों की छात्राओं के लिए।',
    },
    max_annual_income: 350000,
    eligibility: { operator: 'AND', rules: [female, levels(['ug', 'pg', 'professional'], 'First year of UG or PG in a college in the listed districts', 'सूचीतील जिल्ह्यात पदवी/पदव्युत्तर पहिले वर्ष', 'सूचीबद्ध जिलों में UG/PG प्रथम वर्ष'), pct(70)] },
    benefit: { amount: null, min: null, max: null, frequency: 'annual', calculation_method: 'Fee support plus mentoring, renewed yearly', notes: { en: 'Covers fees with mentoring and training. 70%+ in Class 10 and 12 for engineering track. ₹300 registration fee reported.', mr: 'शुल्क सहाय्य व मार्गदर्शन.', hi: 'शुल्क सहायता और मार्गदर्शन।' } },
    how_to_apply: { en: 'Register on lpfscholarship.com when the window opens (usually August), then attend the selection process.', mr: 'lpfscholarship.com वर नोंदणी करा.', hi: 'lpfscholarship.com पर पंजीकरण करें।' },
    official_url: 'https://www.lpfscholarship.com/',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually August – January' },
    source_urls: ['https://www.lpfscholarship.com/', 'https://www.coeptech.ac.in/wp-content/uploads/2026/08/ilovepdf_merged-1_compressed.pdf'],
  }),

  priv({
    id: 'pvt-reliance-foundation-ug',
    name: { en: 'Reliance Foundation Undergraduate Scholarship', mr: 'रिलायन्स फाउंडेशन पदवी शिष्यवृत्ती', hi: 'रिलायंस फाउंडेशन स्नातक छात्रवृत्ति' },
    sub_categories: ['merit', 'income'],
    ministry: 'Reliance Foundation (private)',
    description: {
      en: 'Up to ₹2 lakh over the degree for first-year UG students with 60%+ in Class 12 and household income under ₹15 lakh (priority under ₹2.5 lakh).',
      mr: '१२वीत ६०%+ व उत्पन्न ₹१५ लाखांपेक्षा कमी असलेल्या पदवी पहिल्या वर्षाच्या विद्यार्थ्यांना ₹२ लाखांपर्यंत.',
      hi: '12वीं में 60%+ और आय ₹15 लाख से कम वाले UG प्रथम वर्ष छात्रों को ₹2 लाख तक।',
    },
    max_annual_income: 1500000,
    eligibility: { operator: 'AND', rules: [levels(['ug', 'professional'], 'First year of a full-time UG degree', 'पूर्णवेळ पदवीचे पहिले वर्ष', 'पूर्णकालिक UG का प्रथम वर्ष'), pct(60)] },
    benefit: { amount: 200000, min: null, max: 200000, frequency: 'one-time', calculation_method: 'Up to ₹2 lakh over the whole degree', notes: { en: 'Up to ₹2 lakh across the degree; aptitude test required.', mr: 'संपूर्ण पदवीसाठी ₹२ लाखांपर्यंत; अभियोग्यता चाचणी.', hi: 'पूरी डिग्री के लिए ₹2 लाख तक; एप्टीट्यूड टेस्ट अनिवार्य।' } },
    how_to_apply: { en: 'Apply on scholarships.reliancefoundation.org and take the online aptitude test.', mr: 'scholarships.reliancefoundation.org वर अर्ज करा.', hi: 'scholarships.reliancefoundation.org पर आवेदन करें।' },
    official_url: 'https://scholarships.reliancefoundation.org/',
    application_window: { open_date: null, close_date: '2026-10-05', status: 'closed', typical_window: 'Usually August – October (2026-27 round closed 5 Oct 2026)' },
    source_urls: ['https://scholarships.reliancefoundation.org/', 'https://www.ipu.ac.in/Pubinfo2026/nt030920261118.pdf'],
  }),

  priv({
    id: 'pvt-hdfc-parivartan-ecss',
    name: { en: "HDFC Bank Parivartan's ECSS Programme", mr: 'HDFC बँक परिवर्तन ECSS शिष्यवृत्ती', hi: 'HDFC बैंक परिवर्तन ECSS छात्रवृत्ति' },
    sub_categories: ['income', 'general'],
    ministry: 'HDFC Bank Parivartan (CSR, private)',
    description: {
      en: 'For students from Class 1 to PG with 55%+ marks and family income up to ₹2.5 lakh, with priority for families in crisis.',
      mr: '५५%+ गुण व ₹२.५ लाख उत्पन्नापर्यंतच्या शालेय ते पदव्युत्तर विद्यार्थ्यांसाठी.',
      hi: '55%+ अंक और ₹2.5 लाख तक आय वाले कक्षा 1 से PG तक के छात्रों के लिए।',
    },
    max_annual_income: 250000,
    eligibility: { operator: 'AND', rules: [levels(['class_9_10', 'class_11_12', 'iti_diploma', 'ug', 'pg', 'professional'], 'Studying in school, diploma/ITI, UG or PG', 'शाळा, पदविका/ITI, पदवी किंवा पदव्युत्तर', 'स्कूल, डिप्लोमा/ITI, UG या PG'), pct(55)] },
    benefit: { amount: 30000, min: 15000, max: 75000, frequency: 'one-time', calculation_method: '₹15,000 (school) to ₹75,000 (professional PG) depending on level', notes: { en: '₹15,000–₹75,000 one-time depending on class/course.', mr: 'वर्गानुसार ₹१५,०००–₹७५,०००.', hi: 'कक्षा/पाठ्यक्रम अनुसार ₹15,000–₹75,000।' } },
    how_to_apply: { en: 'Apply through the official ECSS page (via Buddy4Study) during the yearly window.', mr: 'अधिकृत ECSS पृष्ठावर अर्ज करा.', hi: 'आधिकारिक ECSS पेज पर आवेदन करें।' },
    official_url: 'https://www.buddy4study.com/article/parivartan-ecss-programme',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: '2026-27 deadline reported as 15 – 31 Dec 2026; confirm on the official page' },
    source_urls: ['https://www.buddy4study.com/article/parivartan-ecss-programme', 'https://school.careers360.com/articles/hdfc-parivartan-ecss-programme-2026'],
  }),

  priv({
    id: 'pvt-tata-capital-pankh',
    name: { en: 'Tata Capital Pankh Scholarship', mr: 'टाटा कॅपिटल पंख शिष्यवृत्ती', hi: 'टाटा कैपिटल पंख छात्रवृत्ति' },
    sub_categories: ['income', 'merit'],
    ministry: 'Tata Capital (CSR, private)',
    description: {
      en: 'Up to 80% of tuition fees (max ₹1 lakh) for Class 11–12, diploma and UG students with 60%+ and family income up to ₹2.5 lakh.',
      mr: '६०%+ गुण व ₹२.५ लाख उत्पन्नापर्यंत ११–१२वी, पदविका व पदवी विद्यार्थ्यांना शुल्काच्या ८०% (कमाल ₹१ लाख).',
      hi: '60%+ अंक और ₹2.5 लाख तक आय वाले 11–12वीं, डिप्लोमा और UG छात्रों को ट्यूशन का 80% (अधिकतम ₹1 लाख)।',
    },
    max_annual_income: 250000,
    eligibility: { operator: 'AND', rules: [levels(['class_11_12', 'iti_diploma', 'ug', 'professional'], 'Studying Class 11–12, diploma/ITI or UG', '११–१२वी, पदविका/ITI किंवा पदवी', '11–12वीं, डिप्लोमा/ITI या UG'), pct(60)] },
    benefit: { amount: 20000, min: 10000, max: 100000, frequency: 'one-time', calculation_method: 'Up to 80% of tuition fees, capped at ₹1 lakh (professional UG); about ₹10,000–12,000 for Class 11–12', notes: { en: 'One-time grant; reapply each year. Some reports give a ₹4 lakh income limit for 2026-27.', mr: 'एकदाच अनुदान; दरवर्षी पुन्हा अर्ज.', hi: 'एकमुश्त अनुदान; हर वर्ष पुनः आवेदन।' } },
    how_to_apply: { en: 'Apply on the Tata Capital Pankh page (via Buddy4Study) during the yearly window.', mr: 'टाटा कॅपिटल पंख पृष्ठावर अर्ज करा.', hi: 'टाटा कैपिटल पंख पेज पर आवेदन करें।' },
    official_url: 'https://www.buddy4study.com/article/the-tata-capital-pankh-scholarship',
    application_window: { open_date: null, close_date: '2026-11-30', status: 'closed', typical_window: 'Usually August – November (2026-27 round closed 30 Nov 2026)' },
    source_urls: ['https://www.buddy4study.com/article/the-tata-capital-pankh-scholarship', 'https://school.careers360.com/articles/tata-capital-pankh-scholarship-program-2026-27'],
  }),

  priv({
    id: 'pvt-santoor-women',
    name: { en: "Santoor Women's Scholarship (Wipro Cares)", mr: 'संतूर महिला शिष्यवृत्ती (विप्रो केअर्स)', hi: 'संतूर महिला छात्रवृत्ति (विप्रो केयर्स)' },
    state: ['Andhra Pradesh', 'Maharashtra', 'Karnataka', 'Telangana', 'Chhattisgarh'],
    sub_categories: ['general'],
    ministry: 'Wipro Consumer Care & Wipro Cares (private)',
    description: {
      en: '₹30,000 a year for girls who studied Class 10 in a government school and are in the first year of UG. States covered change each cycle.',
      mr: 'सरकारी शाळेत १०वी झालेल्या व पदवी पहिल्या वर्षातील मुलींना दरवर्षी ₹३०,०००.',
      hi: 'सरकारी स्कूल से 10वीं पास और UG प्रथम वर्ष की छात्राओं को ₹30,000 प्रति वर्ष।',
    },
    eligibility: { operator: 'AND', rules: [female, levels(['ug', 'professional'], 'First year of UG; Class 10 from a government school', 'पदवी पहिले वर्ष; १०वी सरकारी शाळेतून', 'UG प्रथम वर्ष; 10वीं सरकारी स्कूल से')] },
    benefit: { amount: 30000, min: 30000, max: 30000, frequency: 'annual', calculation_method: '₹30,000 per year', notes: { en: '₹30,000/year. 2026-27 reported states: Andhra Pradesh and Maharashtra (earlier cycles also Karnataka, Telangana, Chhattisgarh).', mr: 'दरवर्षी ₹३०,०००.', hi: '₹30,000 प्रति वर्ष।' } },
    how_to_apply: { en: 'Apply on santoorscholarships.com during the yearly window.', mr: 'santoorscholarships.com वर अर्ज करा.', hi: 'santoorscholarships.com पर आवेदन करें।' },
    official_url: 'https://www.santoorscholarships.com/',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually August – October' },
    source_urls: ['https://www.santoorscholarships.com/', 'https://indiacsr.in/csr-santoor-scholarship-women-higher-education/'],
  }),

  priv({
    id: 'pvt-kotak-kanya',
    name: { en: 'Kotak Kanya Scholarship', mr: 'कोटक कन्या शिष्यवृत्ती', hi: 'कोटक कन्या छात्रवृत्ति' },
    sub_categories: ['merit', 'income'],
    ministry: 'Kotak Education Foundation (private)',
    description: {
      en: '₹1.5 lakh a year for girls with 75%+ in Class 12 joining professional degrees (engineering, MBBS, law, design, architecture, BS-MS) from families earning under ₹6 lakh.',
      mr: '१२वीत ७५%+ व ₹६ लाखांपेक्षा कमी उत्पन्न असलेल्या व्यावसायिक पदवी घेणाऱ्या मुलींना दरवर्षी ₹१.५ लाख.',
      hi: '12वीं में 75%+ और ₹6 लाख से कम आय वाली व्यावसायिक डिग्री की छात्राओं को ₹1.5 लाख प्रति वर्ष।',
    },
    max_annual_income: 600000,
    eligibility: { operator: 'AND', rules: [female, levels(['professional', 'ug'], 'First year of a professional degree at a NIRF/NAAC-accredited institute', 'व्यावसायिक पदवीचे पहिले वर्ष', 'व्यावसायिक डिग्री का प्रथम वर्ष'), pct(75)] },
    benefit: { amount: 150000, min: 150000, max: 150000, frequency: 'annual', calculation_method: '₹1.5 lakh per year till graduation', notes: { en: '₹1.5 lakh/year until the degree ends; 500 new scholars in 2026-27.', mr: 'पदवी पूर्ण होईपर्यंत दरवर्षी ₹१.५ लाख.', hi: 'डिग्री पूरी होने तक ₹1.5 लाख प्रति वर्ष।' } },
    how_to_apply: { en: 'Apply via kotakeducationfoundation.org (Kotak Kanya) during the yearly window.', mr: 'kotakeducationfoundation.org वर अर्ज करा.', hi: 'kotakeducationfoundation.org पर आवेदन करें।' },
    official_url: 'https://kotakeducationfoundation.org/',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually June – September' },
    source_urls: ['https://kotakeducationfoundation.org/', 'https://news.careers360.com/kotak-kanya-scholarship-2026-provide-rs-15-lakh-year-girl-scholars-from-low-income-families-financial-support-students-eligibility'],
  }),

  priv({
    id: 'pvt-aditya-birla-capital',
    name: { en: 'Aditya Birla Capital Scholarship', mr: 'आदित्य बिर्ला कॅपिटल शिष्यवृत्ती', hi: 'आदित्य बिड़ला कैपिटल छात्रवृत्ति' },
    sub_categories: ['income', 'general'],
    ministry: 'Aditya Birla Capital Foundation (CSR, private)',
    description: {
      en: 'For students from Class 9 to PG with 60%+ marks and family income up to ₹6 lakh; amount depends on the course.',
      mr: '६०%+ गुण व ₹६ लाख उत्पन्नापर्यंत ९वी ते पदव्युत्तर विद्यार्थ्यांसाठी.',
      hi: '60%+ अंक और ₹6 लाख तक आय वाले कक्षा 9 से PG तक के छात्रों के लिए।',
    },
    max_annual_income: 600000,
    eligibility: { operator: 'AND', rules: [levels(['class_9_10', 'class_11_12', 'iti_diploma', 'ug', 'pg', 'professional'], 'Studying Class 9 to PG', '९वी ते पदव्युत्तर', 'कक्षा 9 से PG'), pct(60)] },
    benefit: { amount: null, min: null, max: null, frequency: 'one-time', calculation_method: 'Fixed amount by course level (see the current notice)', notes: { en: 'Amount varies by class/course. Some 2026-27 listings say girls only; confirm on the official page.', mr: 'रक्कम अभ्यासक्रमानुसार.', hi: 'राशि पाठ्यक्रम अनुसार।' } },
    how_to_apply: { en: 'Apply via the Aditya Birla Capital Scholarship page (Buddy4Study) during the yearly window.', mr: 'आदित्य बिर्ला कॅपिटल शिष्यवृत्ती पृष्ठावर अर्ज करा.', hi: 'आदित्य बिड़ला कैपिटल छात्रवृत्ति पेज पर आवेदन करें।' },
    official_url: 'https://www.buddy4study.com/article/aditya-birla-capital-scholarship',
    application_window: { open_date: null, close_date: '2026-10-30', status: 'closed', typical_window: 'Usually August – October (2026-27 round reported closed 30 Oct 2026)' },
    source_urls: ['https://www.buddy4study.com/article/aditya-birla-capital-scholarship', 'https://internshala.com/competitions/aditya-birla-capital-scholarship-2026-27/'],
  }),
];
