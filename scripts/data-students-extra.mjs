// Additional scholarships (added 2026-12-05). Each entry cites its official portal.
// Figures that only secondary sources confirmed are marked verification_status: 'partial'.
import { DOCS, makeStudentScheme } from './data-helpers.mjs';

const female = { field: 'gender', operator: 'equals', value: 'female', label: { en: 'Girl student', mr: 'विद्यार्थिनी', hi: 'छात्रा' } };

export const EXTRA_STUDENT_SCHEMES = [
  // CBSE Single Girl Child Merit Scholarship
  makeStudentScheme({
    id: 'cbse-single-girl-child',
    name: {
      en: 'CBSE Merit Scholarship for Single Girl Child (Class 11–12)',
      mr: 'CBSE एकुलत्या मुलीसाठी गुणवत्ता शिष्यवृत्ती (इ. ११–१२)',
      hi: 'CBSE इकलौती बालिका मेरिट छात्रवृत्ति (कक्षा 11–12)',
    },
    sub_categories: ['merit', 'general'],
    ministry: 'Central Board of Secondary Education (CBSE)',
    description: {
      en: 'For a single girl child who passed Class 10 from CBSE with 60% or more and is studying Class 11–12 in a CBSE school.',
      mr: 'CBSE मधून १०वी ६०%+ गुणांनी उत्तीर्ण आणि CBSE शाळेत ११–१२वीत शिकणाऱ्या एकुलत्या मुलीसाठी.',
      hi: 'CBSE से 10वीं 60%+ अंकों से पास और CBSE स्कूल में 11–12वीं पढ़ रही इकलौती बालिका के लिए।',
    },
    eligibility: {
      operator: 'AND',
      rules: [
        female,
        { field: 'education_level', operator: 'in', value: ['class_11_12'], label: { en: 'Studying Class 11 or 12 in a CBSE school', mr: 'CBSE शाळेत ११वी/१२वी', hi: 'CBSE स्कूल में कक्षा 11/12' } },
        { field: 'is_single_girl_child', operator: 'boolean', value: true, label: { en: 'Only child of your parents', mr: 'आई-वडिलांची एकुलती एक मुलगी', hi: 'माता-पिता की इकलौती संतान' } },
        { field: 'last_exam_percentage', operator: 'greater_than_or_equal', value: 60, label: { en: 'At least 60% in CBSE Class 10', mr: 'CBSE १०वीत किमान ६०%', hi: 'CBSE 10वीं में कम से कम 60%' } },
      ],
    },
    benefit: {
      amount: 12000, min: 12000, max: 12000, frequency: 'annual',
      calculation_method: '₹1,000 per month (amount per last notified round; confirm in the current CBSE notice)',
      notes: { en: 'About ₹1,000/month for up to 2 years (Class 11–12). Tuition fee must not exceed the CBSE cap.', mr: '२ वर्षांपर्यंत सुमारे ₹१,०००/महिना.', hi: '2 वर्षों तक लगभग ₹1,000/माह।' },
    },
    ranking_data: { annual_beneficiaries_approx: null, uptake_tier: 'medium', dataset_source: 'https://www.cbse.gov.in/' },
    documents_required: [DOCS.aadhaar, DOCS.marksheet, DOCS.bonafide, DOCS.bank, { en: 'Single girl child affidavit (on stamp paper, attested)', mr: 'एकुलती मुलगी असल्याचे प्रतिज्ञापत्र', hi: 'इकलौती बालिका शपथ पत्र' }],
    how_to_apply: { en: 'Apply online on cbse.gov.in (Scholarship section) when the round opens, then get it verified by your school.', mr: 'cbse.gov.in वर ऑनलाइन अर्ज करा व शाळेकडून पडताळणी करा.', hi: 'cbse.gov.in पर ऑनलाइन आवेदन करें और स्कूल से सत्यापन कराएं।' },
    official_url: 'https://www.cbse.gov.in/cbsenew/scholarship.html',
    guidelines_url: 'https://www.cbse.gov.in/cbsenew/scholar/Guidelines_SGC_2025.pdf',
    verification_status: 'partial',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually opens around November; check cbse.gov.in' },
    source_urls: ['https://www.cbse.gov.in/cbsenew/scholar/Guidelines_SGC_2025.pdf', 'https://www.myscheme.gov.in/schemes/msssgc'],
  }),

  // AICTE PG (GATE/GPAT/CEED) Scholarship
  makeStudentScheme({
    id: 'aicte-pg-gate-gpat',
    name: {
      en: 'AICTE PG Scholarship for GATE/GPAT/CEED Qualified Students',
      mr: 'GATE/GPAT/CEED उत्तीर्ण विद्यार्थ्यांसाठी AICTE पदव्युत्तर शिष्यवृत्ती',
      hi: 'GATE/GPAT/CEED उत्तीर्ण छात्रों हेतु AICTE स्नातकोत्तर छात्रवृत्ति',
    },
    sub_categories: ['merit', 'general'],
    ministry: 'All India Council for Technical Education (AICTE)',
    description: {
      en: '₹12,400 per month for students admitted to AICTE-approved M.E./M.Tech/M.Pharm/M.Arch with a valid GATE, GPAT or CEED score.',
      mr: 'वैध GATE/GPAT/CEED गुणांसह AICTE मान्य M.E./M.Tech/M.Pharm प्रवेशासाठी ₹१२,४०० दरमहा.',
      hi: 'वैध GATE/GPAT/CEED स्कोर के साथ AICTE-मान्य M.E./M.Tech/M.Pharm में प्रवेश पर ₹12,400 प्रति माह।',
    },
    eligibility: {
      operator: 'AND',
      rules: [
        { field: 'education_level', operator: 'in', value: ['pg'], label: { en: 'Admitted to an AICTE-approved PG (M.E./M.Tech/M.Pharm/M.Arch) course with a valid GATE/GPAT/CEED score', mr: 'वैध GATE/GPAT/CEED सह AICTE मान्य पदव्युत्तर प्रवेश', hi: 'वैध GATE/GPAT/CEED के साथ AICTE-मान्य PG प्रवेश' } },
        { field: 'course_stream', operator: 'in', value: ['engineering', 'pharmacy', 'architecture', 'science'], label: { en: 'Engineering / Pharmacy / Architecture / Design stream', mr: 'अभियांत्रिकी / औषधनिर्माण / वास्तुकला शाखा', hi: 'इंजीनियरिंग / फार्मेसी / आर्किटेक्चर शाखा' } },
      ],
    },
    benefit: {
      amount: 148800, min: 148800, max: 148800, frequency: 'annual',
      calculation_method: '₹12,400 per month for up to 24 months',
      notes: { en: '₹12,400/month for up to 24 months. Not for management-quota or sponsored candidates.', mr: '२४ महिन्यांपर्यंत ₹१२,४००/महिना.', hi: '24 महीनों तक ₹12,400/माह।' },
    },
    ranking_data: { annual_beneficiaries_approx: null, uptake_tier: 'medium', dataset_source: 'https://pgscholarship.aicte-india.org/' },
    documents_required: [DOCS.aadhaar, DOCS.marksheet, DOCS.bonafide, DOCS.bank, { en: 'GATE / GPAT / CEED scorecard', mr: 'GATE / GPAT / CEED गुणपत्रक', hi: 'GATE / GPAT / CEED स्कोरकार्ड' }],
    how_to_apply: { en: 'Register on pgscholarship.aicte-india.org; your institute verifies and forwards the application.', mr: 'pgscholarship.aicte-india.org वर नोंदणी करा; संस्था पडताळणी करते.', hi: 'pgscholarship.aicte-india.org पर पंजीकरण करें; संस्थान सत्यापन करता है।' },
    official_url: 'https://pgscholarship.aicte-india.org/',
    verification_status: 'partial',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually September – December; check pgscholarship.aicte-india.org' },
    source_urls: ['https://pgscholarship.aicte-india.org/', 'https://myscheme.gov.in/schemes/pgssgategpatqsaicte'],
  }),

  // PM Special Scholarship Scheme (J&K and Ladakh)
  makeStudentScheme({
    id: 'pmsss-jk-ladakh',
    name: {
      en: "Prime Minister's Special Scholarship Scheme (PMSSS) for J&K and Ladakh",
      mr: 'जम्मू-काश्मीर व लडाखसाठी पंतप्रधान विशेष शिष्यवृत्ती (PMSSS)',
      hi: 'जम्मू-कश्मीर और लद्दाख हेतु प्रधानमंत्री विशेष छात्रवृत्ति योजना (PMSSS)',
    },
    level: 'central',
    state: ['Jammu and Kashmir', 'Ladakh'],
    sub_categories: ['general'],
    ministry: 'Ministry of Education (via AICTE)',
    description: {
      en: 'Pays academic fees and a ₹1 lakh/year maintenance allowance for J&K and Ladakh students studying outside the UTs.',
      mr: 'जम्मू-काश्मीर/लडाखबाहेर शिकणाऱ्या विद्यार्थ्यांना शुल्क व ₹१ लाख वार्षिक देखभाल भत्ता.',
      hi: 'J&K/लद्दाख के बाहर पढ़ने वाले छात्रों को शैक्षणिक शुल्क और ₹1 लाख वार्षिक भरण-पोषण भत्ता।',
    },
    max_annual_income: 800000,
    eligibility: {
      operator: 'AND',
      rules: [
        { field: 'education_level', operator: 'in', value: ['ug', 'professional'], label: { en: 'Class 12 passed (JKBOSE/CBSE in J&K or Ladakh) and starting a UG course outside the UTs via AICTE counselling', mr: '१२वी उत्तीर्ण व AICTE समुपदेशनाद्वारे बाहेरील पदवी प्रवेश', hi: '12वीं पास और AICTE काउंसलिंग से बाहर UG प्रवेश' } },
      ],
    },
    benefit: {
      amount: 225000, min: 100000, max: 400000, frequency: 'annual',
      calculation_method: 'Academic fee up to ₹1.25 lakh (general/engineering) or ₹3 lakh (medical) + ₹1 lakh maintenance',
      notes: { en: 'Academic fee paid to the college (caps by course) plus ₹1 lakh/year maintenance via DBT.', mr: 'शुल्क थेट महाविद्यालयाला + ₹१ लाख देखभाल भत्ता.', hi: 'शुल्क सीधे कॉलेज को + ₹1 लाख भरण-पोषण भत्ता।' },
    },
    ranking_data: { annual_beneficiaries_approx: 5000, uptake_tier: 'medium', dataset_source: 'https://www.aicte.gov.in/' },
    documents_required: [DOCS.aadhaar, DOCS.domicile, DOCS.income, DOCS.marksheet, DOCS.bonafide, DOCS.bank],
    how_to_apply: { en: 'Register on the AICTE PMSSS portal (aicte.gov.in → PMSSS) and take part in the online counselling.', mr: 'AICTE PMSSS पोर्टलवर नोंदणी करून समुपदेशनात सहभागी व्हा.', hi: 'AICTE PMSSS पोर्टल पर पंजीकरण करें और काउंसलिंग में भाग लें।' },
    official_url: 'https://www.aicte.gov.in/schemes/students-development-schemes/PMSSS/General-Instruction',
    guidelines_url: 'https://www.education.gov.in/sites/upload_files/mhrd/files/upload_document/PM-USP-Guidelines.pdf',
    verification_status: 'partial',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually June – August; check the AICTE PMSSS portal' },
    source_urls: ['https://aicte.gov.in/sites/default/files/FAQs PMSSS 2023-24.pdf', 'https://myscheme.gov.in/schemes/pmsss'],
  }),

  // Gujarat MYSY
  makeStudentScheme({
    id: 'gj-mysy',
    name: {
      en: 'Mukhyamantri Yuva Swavalamban Yojana (MYSY), Gujarat',
      mr: 'मुख्यमंत्री युवा स्वावलंबन योजना (MYSY), गुजरात',
      hi: 'मुख्यमंत्री युवा स्वावलंबन योजना (MYSY), गुजरात',
    },
    level: 'state',
    state: 'Gujarat',
    sub_categories: ['merit', 'general'],
    ministry: 'Education Department, Government of Gujarat',
    description: {
      en: 'Tuition fee, hostel and book assistance for Gujarat students with 80+ percentile in Class 10/12 joining diploma, degree or professional courses.',
      mr: '१०वी/१२वीत ८०+ पर्सेंटाइल असलेल्या गुजरातच्या विद्यार्थ्यांना शुल्क, वसतिगृह व पुस्तक सहाय्य.',
      hi: 'कक्षा 10/12 में 80+ पर्सेंटाइल वाले गुजरात के छात्रों को शुल्क, छात्रावास और पुस्तक सहायता।',
    },
    max_annual_income: 600000,
    eligibility: {
      operator: 'AND',
      rules: [
        { field: 'education_level', operator: 'in', value: ['iti_diploma', 'ug', 'professional'], label: { en: 'Joining diploma, degree or professional course', mr: 'पदविका, पदवी किंवा व्यावसायिक अभ्यासक्रम', hi: 'डिप्लोमा, डिग्री या व्यावसायिक पाठ्यक्रम' } },
        { field: 'last_exam_percentage', operator: 'greater_than_or_equal', value: 80, label: { en: '80 percentile or more in Class 10/12 (approx. 80%; check MYSY rules)', mr: '१०वी/१२वीत ८० पर्सेंटाइल किंवा अधिक', hi: '10वीं/12वीं में 80 पर्सेंटाइल या अधिक' } },
      ],
    },
    benefit: {
      amount: 50000, min: 25000, max: 200000, frequency: 'annual',
      calculation_method: 'Tuition fee assistance (50% of fees up to course caps: ~₹25,000 diploma, ₹50,000 degree, ₹2 lakh medical) + hostel and book grants',
      notes: { en: 'Covers part of tuition fees (caps by course) plus hostel and book grants. Renew every year.', mr: 'शुल्काचा काही भाग + वसतिगृह व पुस्तक अनुदान. दरवर्षी नूतनीकरण.', hi: 'शुल्क का भाग + छात्रावास और पुस्तक अनुदान। हर वर्ष नवीनीकरण।' },
    },
    ranking_data: { annual_beneficiaries_approx: null, uptake_tier: 'high', dataset_source: 'https://mysy.guj.nic.in/' },
    documents_required: [DOCS.aadhaar, DOCS.domicile, DOCS.income, DOCS.marksheet, DOCS.bonafide, DOCS.bank],
    how_to_apply: { en: 'Apply on mysy.guj.nic.in and get documents verified at a MYSY help centre.', mr: 'mysy.guj.nic.in वर अर्ज करा.', hi: 'mysy.guj.nic.in पर आवेदन करें।' },
    official_url: 'https://mysy.guj.nic.in/',
    verification_status: 'partial',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually August – November; check mysy.guj.nic.in' },
    source_urls: ['https://mysy.guj.nic.in/', 'https://myscheme.gov.in/schemes/mysy'],
  }),

  // Madhya Pradesh MMVY
  makeStudentScheme({
    id: 'mp-mmvy',
    name: {
      en: 'Mukhyamantri Medhavi Vidyarthi Yojana (MMVY), Madhya Pradesh',
      mr: 'मुख्यमंत्री मेधावी विद्यार्थी योजना (MMVY), मध्य प्रदेश',
      hi: 'मुख्यमंत्री मेधावी विद्यार्थी योजना (MMVY), मध्य प्रदेश',
    },
    level: 'state',
    state: 'Madhya Pradesh',
    sub_categories: ['merit', 'general'],
    ministry: 'Department of Technical Education, Government of Madhya Pradesh',
    description: {
      en: 'Pays admission and tuition fees for MP students with 70% (MP Board) or 85% (CBSE/ICSE) in Class 12 joining engineering, medical, law, degree or diploma courses.',
      mr: '१२वीत ७०% (MP बोर्ड) / ८५% (CBSE) असलेल्या मध्य प्रदेशच्या विद्यार्थ्यांचे प्रवेश व शिक्षण शुल्क.',
      hi: '12वीं में 70% (MP बोर्ड) या 85% (CBSE/ICSE) वाले MP छात्रों की प्रवेश व ट्यूशन फीस।',
    },
    max_annual_income: 600000,
    eligibility: {
      operator: 'AND',
      rules: [
        { field: 'education_level', operator: 'in', value: ['iti_diploma', 'ug', 'professional'], label: { en: 'Joining degree, professional or polytechnic diploma course', mr: 'पदवी, व्यावसायिक किंवा पॉलिटेक्निक प्रवेश', hi: 'डिग्री, व्यावसायिक या पॉलिटेक्निक प्रवेश' } },
        { field: 'last_exam_percentage', operator: 'greater_than_or_equal', value: 70, label: { en: 'Class 12: 70%+ (MP Board) or 85%+ (CBSE/ICSE)', mr: '१२वी: ७०%+ (MP बोर्ड) किंवा ८५%+ (CBSE)', hi: '12वीं: 70%+ (MP बोर्ड) या 85%+ (CBSE/ICSE)' } },
      ],
    },
    benefit: {
      amount: 100000, min: null, max: null, frequency: 'annual',
      calculation_method: 'Actual admission and tuition fee (caps apply for private colleges)',
      notes: { en: 'Full admission and tuition fee for eligible courses. Income limit ₹6 lakh (₹8 lakh reported for SC/ST from 2023-24).', mr: 'प्रवेश व शिक्षण शुल्क. उत्पन्न मर्यादा ₹६ लाख.', hi: 'प्रवेश व ट्यूशन फीस। आय सीमा ₹6 लाख।' },
    },
    ranking_data: { annual_beneficiaries_approx: null, uptake_tier: 'high', dataset_source: 'https://scholarshipportal.mp.nic.in/' },
    documents_required: [DOCS.aadhaar, DOCS.domicile, DOCS.income, DOCS.marksheet, DOCS.bonafide, DOCS.bank, { en: 'Samagra ID', mr: 'समग्र आयडी', hi: 'समग्र आईडी' }],
    how_to_apply: { en: 'Apply on scholarshipportal.mp.nic.in (MMVY) with your Samagra ID.', mr: 'समग्र आयडीसह scholarshipportal.mp.nic.in वर अर्ज करा.', hi: 'समग्र आईडी के साथ scholarshipportal.mp.nic.in पर आवेदन करें।' },
    official_url: 'https://scholarshipportal.mp.nic.in/MedhaviChhatra/',
    verification_status: 'partial',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually after admissions (August – December); check the MP scholarship portal' },
    source_urls: ['https://scholarshipportal.mp.nic.in/', 'https://www.myscheme.gov.in/schemes/mmvy'],
  }),

  // Tamil Nadu Pudhumai Penn
  makeStudentScheme({
    id: 'tn-pudhumai-penn',
    name: {
      en: 'Pudhumai Penn Scheme (Moovalur Ramamirtham Ammaiyar Higher Education Assurance), Tamil Nadu',
      mr: 'पुदुमई पेण योजना, तमिळनाडू',
      hi: 'पुदुमई पेण योजना, तमिलनाडु',
    },
    level: 'state',
    state: 'Tamil Nadu',
    sub_categories: ['general'],
    ministry: 'Social Welfare and Women Empowerment Department, Government of Tamil Nadu',
    description: {
      en: '₹1,000 per month to girls who studied Class 6–12 in government schools, until they finish UG, diploma or ITI.',
      mr: 'सरकारी शाळेत ६वी–१२वी शिकलेल्या मुलींना पदवी/पदविका पूर्ण होईपर्यंत ₹१,००० दरमहा.',
      hi: 'सरकारी स्कूल में 6–12वीं पढ़ी छात्राओं को UG/डिप्लोमा/ITI पूरा होने तक ₹1,000 प्रति माह।',
    },
    eligibility: {
      operator: 'AND',
      rules: [
        female,
        { field: 'education_level', operator: 'in', value: ['iti_diploma', 'ug', 'professional'], label: { en: 'Studied Class 6–12 in a Tamil Nadu government school and now in UG/diploma/ITI', mr: 'TN सरकारी शाळेत ६–१२वी व आता पदवी/पदविका/ITI', hi: 'TN सरकारी स्कूल में 6–12वीं और अब UG/डिप्लोमा/ITI' } },
      ],
    },
    benefit: {
      amount: 12000, min: 12000, max: 12000, frequency: 'annual',
      calculation_method: '₹1,000 per month by DBT',
      notes: { en: '₹1,000/month paid to the student’s bank account until the course ends.', mr: 'अभ्यासक्रम संपेपर्यंत ₹१,०००/महिना.', hi: 'पाठ्यक्रम पूरा होने तक ₹1,000/माह।' },
    },
    ranking_data: { annual_beneficiaries_approx: 300000, uptake_tier: 'high', dataset_source: 'https://www.myscheme.gov.in/schemes/pudhumai-penn-scheme' },
    documents_required: [DOCS.aadhaar, DOCS.marksheet, DOCS.bonafide, DOCS.bank, { en: 'Transfer certificates showing Class 6–12 in government schools', mr: 'सरकारी शाळेचे दाखले (६–१२वी)', hi: 'सरकारी स्कूल के स्थानांतरण प्रमाण पत्र (6–12)' }],
    how_to_apply: { en: 'Apply through your college’s nodal officer on pudhumaipenn.tn.gov.in (students cannot apply directly).', mr: 'महाविद्यालयामार्फत pudhumaipenn.tn.gov.in वर अर्ज.', hi: 'कॉलेज के माध्यम से pudhumaipenn.tn.gov.in पर आवेदन।' },
    official_url: 'https://www.pudhumaipenn.tn.gov.in/',
    verification_status: 'partial',
    application_window: { open_date: null, close_date: null, status: 'ongoing', typical_window: 'Through your college after admission' },
    source_urls: ['https://dte.tn.gov.in/pudhumai-penn-schemes', 'https://myscheme.gov.in/schemes/pudhumai-penn-scheme'],
  }),

  // Bihar Mukhyamantri Kanya Utthan (Graduation)
  makeStudentScheme({
    id: 'br-kanya-utthan-graduate',
    name: {
      en: 'Mukhyamantri Kanya Utthan Yojana (Graduation Incentive), Bihar',
      mr: 'मुख्यमंत्री कन्या उत्थान योजना (पदवी प्रोत्साहन), बिहार',
      hi: 'मुख्यमंत्री कन्या उत्थान योजना (स्नातक प्रोत्साहन), बिहार',
    },
    level: 'state',
    state: 'Bihar',
    sub_categories: ['general'],
    benefit_type: 'incentive',
    ministry: 'Education Department, Government of Bihar',
    description: {
      en: 'One-time ₹50,000 to Bihar girls who complete graduation from a recognised university.',
      mr: 'मान्यताप्राप्त विद्यापीठातून पदवी पूर्ण करणाऱ्या बिहारच्या मुलींना एकदाच ₹५०,०००.',
      hi: 'मान्यता प्राप्त विश्वविद्यालय से स्नातक पूरा करने वाली बिहार की छात्राओं को एकमुश्त ₹50,000।',
    },
    eligibility: {
      operator: 'AND',
      rules: [
        female,
        { field: 'education_level', operator: 'in', value: ['ug', 'pg', 'professional'], label: { en: 'Completed (or completing) graduation from a recognised university', mr: 'मान्यताप्राप्त विद्यापीठातून पदवी पूर्ण', hi: 'मान्यता प्राप्त विश्वविद्यालय से स्नातक पूर्ण' } },
      ],
    },
    benefit: {
      amount: 50000, min: 50000, max: 50000, frequency: 'one-time',
      calculation_method: 'One-time ₹50,000 after graduation result',
      notes: { en: 'One-time ₹50,000 by DBT after graduation. Check the current Medhasoft notice for marital-status rules.', mr: 'पदवीनंतर एकदाच ₹५०,०००.', hi: 'स्नातक के बाद एकमुश्त ₹50,000।' },
    },
    ranking_data: { annual_beneficiaries_approx: 150000, uptake_tier: 'high', dataset_source: 'https://medhasoft.bihar.gov.in/' },
    documents_required: [DOCS.aadhaar, DOCS.domicile, DOCS.marksheet, DOCS.bank, { en: 'Graduation marksheet / provisional certificate', mr: 'पदवी गुणपत्रिका / तात्पुरते प्रमाणपत्र', hi: 'स्नातक अंकपत्र / प्रोविजनल प्रमाण पत्र' }],
    how_to_apply: { en: 'Apply on medhasoft.bihar.gov.in when the graduation incentive window opens.', mr: 'medhasoft.bihar.gov.in वर अर्ज करा.', hi: 'medhasoft.bihar.gov.in पर आवेदन करें।' },
    official_url: 'https://medhasoft.bihar.gov.in/',
    verification_status: 'partial',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Windows open after university results; check medhasoft.bihar.gov.in' },
    source_urls: ['https://medhasoft.bihar.gov.in/', 'https://www.myscheme.gov.in/schemes/mbspy'],
  }),

  // National Overseas Scholarship (SC)
  makeStudentScheme({
    id: 'nos-sc-overseas',
    name: {
      en: 'National Overseas Scholarship for SC Students (NOS)',
      mr: 'अनुसूचित जाती विद्यार्थ्यांसाठी राष्ट्रीय परदेशी शिष्यवृत्ती (NOS)',
      hi: 'अनुसूचित जाति छात्रों हेतु राष्ट्रीय विदेश छात्रवृत्ति (NOS)',
    },
    sub_categories: ['caste', 'merit'],
    ministry: 'Ministry of Social Justice and Empowerment',
    description: {
      en: 'Full tuition, maintenance, visa and airfare for SC students admitted to a Master’s or PhD at a top-ranked foreign university.',
      mr: 'परदेशी नामांकित विद्यापीठात पदव्युत्तर/PhD प्रवेश मिळालेल्या SC विद्यार्थ्यांना शुल्क, निर्वाह, व्हिसा व विमान भाडे.',
      hi: 'विदेशी शीर्ष विश्वविद्यालय में मास्टर्स/PhD प्रवेश पाने वाले SC छात्रों को ट्यूशन, भरण-पोषण, वीज़ा और हवाई किराया।',
    },
    eligible_castes: ['SC'],
    age_limit: { min: null, max: 35 },
    max_annual_income: 800000,
    eligibility: {
      operator: 'AND',
      rules: [
        { field: 'education_level', operator: 'in', value: ['pg', 'phd'], label: { en: 'Admitted to Master’s or PhD at a QS top-500 foreign university', mr: 'परदेशी विद्यापीठात पदव्युत्तर/PhD प्रवेश', hi: 'विदेशी विश्वविद्यालय में मास्टर्स/PhD प्रवेश' } },
        { field: 'last_exam_percentage', operator: 'greater_than_or_equal', value: 60, label: { en: 'At least 60% in the qualifying exam', mr: 'पात्रता परीक्षेत किमान ६०%', hi: 'योग्यता परीक्षा में कम से कम 60%' } },
      ],
    },
    benefit: {
      amount: null, min: null, max: null, frequency: 'annual',
      calculation_method: 'Actual tuition fee + annual maintenance allowance (by country) + visa, medical insurance and economy airfare',
      notes: { en: 'Full tuition plus maintenance allowance, visa fee, insurance and airfare, for the course duration.', mr: 'पूर्ण शुल्क + निर्वाह भत्ता + व्हिसा व विमान भाडे.', hi: 'पूरी ट्यूशन + भरण-पोषण भत्ता + वीज़ा और हवाई किराया।' },
    },
    ranking_data: { annual_beneficiaries_approx: 125, uptake_tier: 'low', dataset_source: 'https://nosmsje.gov.in/' },
    documents_required: [DOCS.aadhaar, DOCS.caste, DOCS.income, DOCS.marksheet, { en: 'Unconditional admission offer from the foreign university', mr: 'परदेशी विद्यापीठाचे बिनशर्त प्रवेश पत्र', hi: 'विदेशी विश्वविद्यालय का बिना शर्त प्रवेश पत्र' }, { en: 'Passport', mr: 'पासपोर्ट', hi: 'पासपोर्ट' }],
    how_to_apply: { en: 'Apply on nosmsje.gov.in during the yearly call for applications.', mr: 'nosmsje.gov.in वर अर्ज करा.', hi: 'nosmsje.gov.in पर आवेदन करें।' },
    official_url: 'https://nosmsje.gov.in/',
    guidelines_url: 'https://nosmsje.gov.in/nosmsje/public/images/Scheme-guidelines-2025-26.pdf',
    application_window: { open_date: null, close_date: null, status: 'expected', typical_window: 'Usually February – March; check nosmsje.gov.in' },
    source_urls: ['https://nosmsje.gov.in/nosmsje/public/images/Scheme-guidelines-2025-26.pdf', 'https://socialjustice.gov.in/schemes/28'],
  }),
];
