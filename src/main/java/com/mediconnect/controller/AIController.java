package com.mediconnect.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.*;

@RestController
@RequestMapping("/api/ai")
public class AIController {

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.model:gemini-2.0-flash}")
    private String geminiModel;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private boolean isGeminiConfigured() {
        return apiKey != null
                && !apiKey.isBlank()
                && !apiKey.equals("YOUR_GEMINI_API_KEY_HERE")
                && !apiKey.equals("your_actual_gemini_key_here");
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> status() {
        boolean configured = isGeminiConfigured();
        return ResponseEntity.ok(Map.of(
                "geminiConfigured", configured,
                "engine", configured ? "Gemini AI (" + geminiModel + ")" : "Clinical Triage Engine (Offline Fallback)"
        ));
    }

    @PostMapping("/analyze")
    public ResponseEntity<?> analyze(@RequestBody Map<String, String> body) {
        String prompt = body.getOrDefault("prompt", "");
        String rawSymptoms = body.getOrDefault("symptoms", prompt);

        if (prompt.isBlank() && rawSymptoms.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Symptoms description is required",
                    "message", "Symptoms description is required"
            ));
        }

        if (isGeminiConfigured()) {
            try {
                RestTemplate restTemplate = new RestTemplate();
                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(MediaType.APPLICATION_JSON);

                Map<String, Object> request = Map.of(
                        "contents", List.of(
                                Map.of("parts", List.of(
                                        Map.of("text", prompt)
                                ))
                        )
                );

                HttpEntity<Map<String, Object>> entity = new HttpEntity<>(request, headers);
                String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                        + geminiModel + ":generateContent?key=" + apiKey;

                @SuppressWarnings("rawtypes")
                ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.POST, entity, Map.class);
                Map<?, ?> responseBody = response.getBody();
                if (responseBody != null && responseBody.get("candidates") instanceof List<?> candidates && !candidates.isEmpty()) {
                    Map<?, ?> firstCandidate = (Map<?, ?>) candidates.get(0);
                    Map<?, ?> content = (Map<?, ?>) firstCandidate.get("content");
                    List<?> parts = (List<?>) content.get("parts");
                    Map<?, ?> firstPart = (Map<?, ?>) parts.get(0);
                    String text = (String) firstPart.get("text");

                    return ResponseEntity.ok(Map.of(
                            "engine", "gemini-ai",
                            "content", List.of(Map.of("text", text))
                    ));
                }
            } catch (Exception ignored) {
                // Fall back cleanly to built-in clinical triage engine
            }
        }

        try {
            Map<String, Object> fallbackAnalysis = buildClinicalFallback(rawSymptoms);
            String json = objectMapper.writeValueAsString(fallbackAnalysis);
            return ResponseEntity.ok(Map.of(
                    "engine", "clinical-fallback",
                    "content", List.of(Map.of("text", json))
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "error", "Symptom analysis failed: " + e.getMessage(),
                    "message", "Symptom analysis failed"
            ));
        }
    }

    private Map<String, Object> buildClinicalFallback(String input) {
        String s = input.toLowerCase(Locale.ROOT);

        List<Map<String, String>> diagnoses = new ArrayList<>();
        List<String> tests = new ArrayList<>();
        List<String> actions = new ArrayList<>();
        String severity = "Moderate";
        String severityReason = "Symptoms warrant timely outpatient clinical evaluation and baseline diagnostics.";
        String specialist = "Internal Medicine / General Physician";

        if (containsAny(s, "chest pain", "shortness of breath", "left arm", "palpitation", "tightness in chest")) {
            severity = "Critical";
            severityReason = "Cardiopulmonary warning symptoms require urgent evaluation to rule out acute coronary syndrome or embolism.";
            specialist = "Cardiology (Emergency Assessment)";
            diagnoses.add(diag("Acute Coronary Syndrome / Angina", "High", "Chest discomfort or dyspnea may reflect myocardial ischemia requiring immediate ECG and cardiac biomarkers."));
            diagnoses.add(diag("Pulmonary Embolism / Acute Respiratory Event", "Medium", "Sudden dyspnea or pleuritic chest pain warrants oxygenation and D-dimer/CT evaluation."));
            diagnoses.add(diag("Gastroesophageal Reflux / Musculoskeletal Chest Pain", "Low", "Non-cardiac chest pain remains a differential once life-threatening causes are ruled out."));
            tests.addAll(List.of("12-Lead ECG (STAT)", "High-Sensitivity Troponin I/T", "Chest X-Ray", "Pulse Oximetry & ABG", "Complete Blood Count"));
            actions.addAll(List.of("Perform immediate 12-lead ECG and continuous cardiac monitoring", "Check vital signs, SpO2, and establish IV access if unstable", "Escalate immediately for emergency cardiology consultation"));
        } else if (containsAny(s, "stiff neck", "photophobia", "sensitivity to light", "severe headache", "migraine", "confusion", "seizure")) {
            boolean redFlag = containsAny(s, "stiff neck", "fever", "confusion", "seizure", "sensitivity to light");
            severity = redFlag ? "Critical" : "Moderate";
            severityReason = redFlag
                    ? "Headache accompanied by meningeal or neurological red flags requires urgent hospital evaluation."
                    : "Recurrent or severe headache warrants neurological assessment to distinguish primary from secondary causes.";
            specialist = "Neurology";
            diagnoses.add(diag(redFlag ? "Suspected Meningitis / CNS Infection" : "Migraine with/without Aura", "High",
                    redFlag ? "Fever, neck stiffness, and photophobia are classic red flags requiring urgent workup." : "Throbbing headache with photophobia or nausea commonly indicates migraine."));
            diagnoses.add(diag("Tension-Type Headache", "Medium", "Bilateral pressing headache often linked to stress, dehydration, or cervical strain."));
            diagnoses.add(diag("Hypertensive or Secondary Headache", "Low", "Elevated blood pressure or sinus inflammation can present with persistent cephalgia."));
            tests.addAll(redFlag
                    ? List.of("CT Brain (Non-contrast)", "Blood Cultures & CBC", "CRP / Procalcitonin", "Lumbar Puncture (if safe)")
                    : List.of("Blood Pressure & Neurological Exam", "CBC & Basic Metabolic Panel", "Brain MRI/CT if red flags emerge"));
            actions.addAll(redFlag
                    ? List.of("Initiate urgent neurological triage and isolate if infectious meningitis is suspected", "Monitor GCS, temperature, and hemodynamic stability")
                    : List.of("Assess blood pressure and hydration status", "Provide quiet, low-light environment and review analgesic history"));
        } else if (containsAny(s, "fever", "cough", "sore throat", "chills", "body ache", "fatigue", "runny nose", "flu")) {
            severity = containsAny(s, "high fever", "39", "40", "difficulty breathing") ? "High" : "Moderate";
            severityReason = severity.equals("High")
                    ? "High-grade fever or respiratory distress requires prompt clinical examination and infection workup."
                    : "Febrile respiratory or viral syndrome should be evaluated for hydration, oxygen levels, and secondary bacterial infection.";
            specialist = "General Medicine / Pulmonology";
            diagnoses.add(diag("Viral Upper Respiratory Infection / Influenza", "High", "Fever, cough, fatigue, and myalgia commonly represent acute viral respiratory illness."));
            diagnoses.add(diag("Community-Acquired Pneumonia / Bronchitis", "Medium", "Persistent cough with fever warrants lung auscultation and chest imaging if crackles or hypoxia are present."));
            diagnoses.add(diag("Dengue / Systemic Viral Fever", "Low", "In endemic regions, acute febrile illness with body aches should be screened with CBC/platelet count."));
            tests.addAll(List.of("Complete Blood Count (CBC) with Differential", "CRP / ESR", "Rapid Influenza / COVID-19 Antigen Test", "Chest X-Ray (if lower respiratory signs)"));
            actions.addAll(List.of("Record temperature, respiratory rate, and oxygen saturation", "Advise oral hydration and antipyretics as clinically appropriate", "Follow up within 48 hours or sooner if breathing worsens"));
        } else if (containsAny(s, "abdominal", "stomach", "nausea", "vomit", "diarrhea", "acidity", "bloating")) {
            severity = containsAny(s, "severe", "blood", "right lower") ? "High" : "Moderate";
            severityReason = "Gastrointestinal symptoms should be assessed for dehydration, localized tenderness, or acute surgical abdomen.";
            specialist = "Gastroenterology";
            diagnoses.add(diag("Acute Gastroenteritis", "High", "Nausea, vomiting, diarrhea, or abdominal cramping frequently indicate viral or bacterial gastroenteritis."));
            diagnoses.add(diag("Gastritis / Peptic Ulcer Disease", "Medium", "Epigastric burning or post-meal discomfort may suggest gastric mucosal irritation."));
            diagnoses.add(diag("Acute Appendicitis / Biliary Colic", "Low", "Localized right-sided abdominal pain requires physical exam and ultrasound to exclude surgical pathology."));
            tests.addAll(List.of("CBC & Electrolytes / Renal Panel", "Abdominal Ultrasound", "Liver Function Tests & Lipase", "Stool Routine / Culture if diarrhea persists"));
            actions.addAll(List.of("Assess hydration status and begin oral or IV rehydration", "Perform targeted abdominal exam for guarding or rebound tenderness"));
        } else if (containsAny(s, "rash", "itch", "hives", "skin", "eczema", "redness", "swelling")) {
            severity = containsAny(s, "throat", "lip swelling", "breathing") ? "Critical" : "Low";
            severityReason = severity.equals("Critical")
                    ? "Cutaneous reaction with airway or facial swelling indicates potential anaphylaxis."
                    : "Localized dermatological symptoms are typically non-emergent unless rapidly spreading or systemic.";
            specialist = "Dermatology / Allergy";
            diagnoses.add(diag("Contact Dermatitis / Allergic Urticaria", "High", "Pruritic rash or wheals commonly follow allergen, medication, or topical exposure."));
            diagnoses.add(diag("Atopic Eczema / Inflammatory Dermatosis", "Medium", "Dry, erythematous, or pruritic plaques often flare with triggers or skin barrier disruption."));
            diagnoses.add(diag("Superficial Fungal or Bacterial Skin Infection", "Low", "Well-demarcated or warm tender lesions should be evaluated for tinea or cellulitis."));
            tests.addAll(List.of("Focused Dermatological Exam", "Allergy / Exposure History Review", "CBC with Eosinophils if persistent"));
            actions.addAll(List.of("Review recent medications, foods, and topical products", "Inspect for signs of systemic allergy or secondary infection"));
        } else if (containsAny(s, "joint", "knee", "back pain", "fracture", "sprain", "shoulder", "arthritis")) {
            severity = "Moderate";
            severityReason = "Musculoskeletal pain requires range-of-motion evaluation and imaging if trauma or nerve compression is suspected.";
            specialist = "Orthopedics";
            diagnoses.add(diag("Musculoskeletal Strain / Mechanical Pain", "High", "Localized joint or back discomfort frequently stems from soft-tissue overuse or sprain."));
            diagnoses.add(diag("Osteoarthritis / Inflammatory Arthropathy", "Medium", "Morning stiffness, joint swelling, or chronic pain points toward degenerative or inflammatory joint disease."));
            diagnoses.add(diag("Radiculopathy / Nerve Impingement", "Low", "Radiating pain, numbness, or tingling suggests spinal nerve root involvement."));
            tests.addAll(List.of("Targeted X-Ray of Affected Joint/Spine", "ESR / CRP / Rheumatoid Panel (if inflammatory)", "Neurovascular Extremity Exam"));
            actions.addAll(List.of("Assess range of motion, weight-bearing tolerance, and distal sensation", "Recommend RICE protocol and orthopedic evaluation if persistent"));
        } else {
            severity = "Low";
            severityReason = "Non-specific symptoms noted; comprehensive history and baseline physical examination recommended.";
            specialist = "General Medicine";
            diagnoses.add(diag("Non-Specific Viral / Stress-Related Syndrome", "Medium", "General constitutional symptoms often resolve with rest and supportive care after baseline screening."));
            diagnoses.add(diag("Nutritional or Metabolic Imbalance", "Medium", "Fatigue, dizziness, or mild systemic complaints may correlate with anemia, thyroid, or glycemic changes."));
            diagnoses.add(diag("Early-Stage Localized Condition", "Low", "Monitor symptom progression closely over 24–72 hours for more specific localizing signs."));
            tests.addAll(List.of("Complete Blood Count (CBC)", "Comprehensive Metabolic Panel", "Fasting Blood Glucose & HbA1c", "Thyroid Panel (TSH)"));
            actions.addAll(List.of("Record full baseline vitals (BP, HR, Temp, SpO2)", "Conduct structured review of systems and medication history", "Schedule follow-up if symptoms persist or intensify"));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("possibleDiagnoses", diagnoses);
        result.put("severityLevel", severity);
        result.put("severityReason", severityReason);
        result.put("recommendedTests", tests);
        result.put("immediateActions", actions);
        result.put("suggestedSpecialist", specialist);
        result.put("disclaimer", "Generated by MediConnect's built-in clinical triage engine (configure GEMINI_API_KEY for live Gemini AI). This is decision-support only and does not replace professional medical judgment.");
        return result;
    }

    private Map<String, String> diag(String name, String probability, String description) {
        Map<String, String> map = new LinkedHashMap<>();
        map.put("name", name);
        map.put("probability", probability);
        map.put("description", description);
        return map;
    }

    private boolean containsAny(String haystack, String... needles) {
        for (String n : needles) {
            if (haystack.contains(n)) return true;
        }
        return false;
    }
}
