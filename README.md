# Haq Saathi

**Know the schemes you qualify for. Check your papers before you apply.**

Haq Saathi is a voice-first AI application that tells citizens which government schemes and scholarships they are eligible for, estimates the benefit they could receive, and identifies document errors that commonly cause rejection. It is built with Google AI Studio and the Gemini API.

| | |
|---|---|
| **Theme** | Civic and Community Tools |
| **Live application** | [add link] |
| **Source code** | [add link] |
| **Demonstration video** | [add link] |

---

## 1. Problem Statement

Many eligible citizens do not receive government benefits for two reasons. First, they are unaware of the schemes they qualify for, because information is scattered across portals and written in complex language. Second, their applications are rejected for avoidable document errors, such as an Aadhaar number not linked to a bank account, name mismatches between documents, expired certificates, or missing fields.

Portal rejection messages are generally vague and in English. As a result, farmers, first-generation students, and elderly citizens often depend on intermediaries to understand their entitlements.

## 2. Solution

Haq Saathi is a single application that:

1. Collects basic personal details through a spoken or typed conversation.
2. Identifies the schemes and scholarships the user is most likely eligible for.
3. Estimates the benefit amount for each scheme and ranks the results.
4. Lists the required documents, the place of application, and the common errors that cause rejection.
5. Reads photographs of the user's documents and flags errors before submission.

The application communicates in Marathi, Hindi, and English.

## 3. Key Features

- **Eligibility matching:** Identifies applicable schemes from the user's profile.
- **Benefit estimation:** Shows the estimated amount and frequency (one-time, yearly, or monthly), with the official source for each figure.
- **Multilingual voice interface:** Voice and text input and output in Marathi, Hindi, and English.
- **Document verification:** Detects name mismatches, expired dates, missing fields, and unreadable scans.
- **Rejection explainer:** Converts a portal rejection message into a plain-language explanation and the corrective action.
- **Privacy by design:** No personal data or documents are stored, and Aadhaar numbers are masked.

## 4. Supported Schemes (Version 1)

| Category | Scheme |
|---|---|
| Farmers | PM-Kisan, [add others] |
| Students | [state scholarship], [add others] |
| Senior citizens | [pension scheme], [add others] |

## 5. System Overview

```
User input (voice, text, document photo)
        │
        ▼
Gemini: conversational intake and document reading → structured JSON profile
        │
        ▼
Rule engine: eligibility check and benefit calculation (verified rule files)
        │
        ▼
Gemini: plain-language explanation in the user's language, with voice output
        │
        ▼
Ranked schemes, estimated benefits, documents required, and corrective steps
```

Eligibility decisions and benefit amounts are produced by the rule engine, not by the language model. This keeps the figures consistent and auditable.

## 6. Use of the Gemini API

Haq Saathi uses the Gemini API in five ways:

1. **Conversational intake:** The user speaks or types their details in Marathi, Hindi, or English. Gemini requests any missing information and converts the answers into a structured JSON profile (age, state, occupation, income, category, and so on) using structured output.
2. **Scheme matching:** A rule engine, not Gemini, checks eligibility and calculates benefit amounts from verified rule files. This keeps the figures accurate and consistent.
3. **Plain-language explanation:** Gemini presents the results in the user's language: the schemes they qualify for, the estimated benefit, the documents required, and where to apply.
4. **Document reading (vision):** Gemini reads photographs of documents such as Aadhaar, passbooks, and certificates, and flags errors such as name mismatches or expired dates before the user applies.
5. **Search grounding:** Gemini checks official government pages so that scheme details remain current, and every result displays its source.

## 7. Technology Stack

| Component | Technology |
|---|---|
| AI model | Gemini API (vision, structured output, multilingual generation, search grounding) |
| Development platform | Google AI Studio |
| Voice | Browser speech recognition and text-to-speech |
| Eligibility logic | Rule engine with one JSON rule file per scheme |
| Frontend | [add framework] |
| Hosting | [add platform] |

## 8. Project Structure

```
haq-saathi/
├── app/              # Application code
├── rules/            # One JSON rule file per scheme
├── prompts/          # System prompts for Gemini
├── docs/             # Architecture diagram and screenshots
└── README.md
```

## 9. Adding a New Scheme

Each scheme is defined in a single file in `rules/`. No application code changes are required.

```json
{
  "scheme_id": "example-scheme",
  "name": "Example Scheme",
  "category": "farmers",
  "eligibility": [
    { "field": "occupation", "operator": "equals", "value": "farmer" },
    { "field": "annual_family_income", "operator": "less_than", "value": 800000 }
  ],
  "benefit": { "amount": 6000, "frequency": "yearly" },
  "documents_required": ["Aadhaar", "Land record", "Bank passbook"],
  "common_errors": ["Aadhaar not linked to bank account", "Name mismatch"],
  "apply_at": "Official portal or CSC centre",
  "source_url": "[official scheme link]"
}
```

The values above are illustrative. Each rule file must be verified against the official scheme guidelines before use.

## 10. Privacy and Security

- Aadhaar numbers are masked after extraction.
- Documents and personal details are processed within the session and are not stored.
- The application does not submit any application on the user's behalf.
- Each result displays its official source so the user can verify it.

## 11. Limitations

- Estimated benefits are indicative. The official portal and issuing authority are the final authority on eligibility and amounts.
- Scheme rules vary by state and change over time. Version 1 covers a limited set of schemes and states.
- Document extraction depends on image quality, and the application requests a clearer photograph when a field is unreadable.

## 12. Roadmap

- Additional schemes, states, and regional languages
- Offline-friendly mode
- Dashboard for CSC operators and scholarship cells
- WhatsApp interface

## 13. Getting Started

1. Clone the repository: `git clone [repository link]`
2. Configure the Gemini API key: `[describe, for example a .env file]`
3. Run the application: `[add command]`

## 14. Team

[Name, role]

## 15. License

[Add license, for example MIT]
