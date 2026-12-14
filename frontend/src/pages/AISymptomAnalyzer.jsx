import { useState, useEffect } from 'react';
import {
  Brain, Loader2, User, AlertTriangle, CheckCircle, Info, Save,
  ChevronDown, Stethoscope, FileText, Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';
import API, { getErrorMessage } from '../api/axios';
import { calculateAge, todayISO } from '../utils/dateUtils';

const QUICK_SYMPTOMS = [
  { label: 'Respiratory / Flu', text: 'Fever of 38.6°C for 2 days, dry cough, sore throat, body aches, and fatigue.' },
  { label: 'Neurological Red Flag', text: 'Severe throbbing headache for 2 days, stiff neck, sensitivity to light, fever, and nausea.' },
  { label: 'Cardiac Alert', text: 'Tightness and chest pain radiating to left arm, mild shortness of breath, sweating for 30 minutes.' },
  { label: 'Gastrointestinal', text: 'Upper abdominal cramping, nausea, mild vomiting, and loss of appetite since yesterday evening.' },
];

export default function AISymptomAnalyzer() {
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [engineLabel, setEngineLabel] = useState('AI Triage Ready');
  const [resultEngine, setResultEngine] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      API.get('/patients'),
      API.get('/doctors'),
      API.get('/ai/status').catch(() => ({ data: { engine: 'Clinical Triage Engine' } })),
    ])
      .then(([p, d, statusRes]) => {
        if (!active) return;
        setPatients(p.data || []);
        setDoctors(d.data || []);
        if (statusRes.data?.engine) setEngineLabel(statusRes.data.engine);
      })
      .catch(() => {
        if (active) toast.error('Failed to load patients and doctors');
      });
    return () => { active = false; };
  }, []);

  const handlePatientSelect = (patientId) => {
    setSelectedPatient(patientId);
    const patient = patients.find((p) => String(p.id) === String(patientId));
    if (patient) {
      const computedAge = calculateAge(patient.dateOfBirth);
      setAge(computedAge !== null ? String(computedAge) : '');
      if (patient.gender) {
        const g = patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1).toLowerCase();
        setGender(g);
      } else {
        setGender('');
      }
    }
  };

  const analyzeSymptoms = async () => {
    if (!symptoms.trim()) { toast.error('Please enter symptoms'); return; }
    if (!selectedPatient) { toast.error('Please select a patient'); return; }

    setLoading(true);
    setResult(null);

    try {
      const patient = patients.find((p) => String(p.id) === String(selectedPatient));
      const prompt = `You are a medical AI assistant helping doctors in a hospital management system. Analyze the following patient symptoms and provide a structured medical assessment.

Patient Information:
- Name: ${patient?.fullName || 'Unknown'}
- Age: ${age || 'Not specified'}
- Gender: ${gender || 'Not specified'}
- Known Allergies: ${patient?.allergies || 'None reported'}

Reported Symptoms:
${symptoms}

Please provide your response in the following JSON format only, no extra text:
{
  "possibleDiagnoses": [
    {"name": "diagnosis name", "probability": "High/Medium/Low", "description": "brief description"},
    {"name": "diagnosis name", "probability": "High/Medium/Low", "description": "brief description"},
    {"name": "diagnosis name", "probability": "High/Medium/Low", "description": "brief description"}
  ],
  "severityLevel": "Critical/High/Moderate/Low",
  "severityReason": "one sentence explaining severity",
  "recommendedTests": ["test 1", "test 2", "test 3"],
  "immediateActions": ["action 1", "action 2"],
  "suggestedSpecialist": "specialist type",
  "disclaimer": "This is an AI-assisted analysis and should not replace professional medical judgment."
}`;

      const response = await API.post('/ai/analyze', { prompt, symptoms });
      const data = response.data;
      const text = data.content[0].text;
      const clean = text.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      setResult(parsed);
      setResultEngine(data.engine || 'gemini-ai');
    } catch (err) {
      toast.error(getErrorMessage(err, 'AI analysis failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const saveToMedicalRecord = async () => {
    if (!result || !selectedPatient || !selectedDoctor) {
      toast.error('Please select a doctor before saving');
      return;
    }
    setSaving(true);
    try {
      const diagnosis = result.possibleDiagnoses[0]?.name || 'AI Symptom Analysis';
      const notes = `AI Symptom Analysis Result (${resultEngine === 'gemini-ai' ? 'Gemini AI' : 'Clinical Triage Engine'}):
Symptoms: ${symptoms}
Severity: ${result.severityLevel} — ${result.severityReason}
Possible Diagnoses: ${result.possibleDiagnoses.map((d) => `${d.name} (${d.probability})`).join(', ')}
Recommended Tests: ${result.recommendedTests.join(', ')}
Immediate Actions: ${result.immediateActions.join(', ')}
Suggested Specialist: ${result.suggestedSpecialist}
${result.disclaimer}`;

      await API.post('/medical-records', {
        patient: { id: Number(selectedPatient) },
        doctor: { id: Number(selectedDoctor) },
        diagnosis,
        prescription: '',
        recordDate: todayISO(),
        notes,
      });

      toast.success('Analysis saved to medical records');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save medical record'));
    } finally {
      setSaving(false);
    }
  };

  const severityColor = (level) => {
    const map = {
      Critical: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-900',
      High: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-200 dark:border-orange-900',
      Moderate: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-900',
      Low: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-900',
    };
    return map[level] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  const severityIcon = (level) => {
    if (level === 'Critical' || level === 'High') return <AlertTriangle className="w-5 h-5 shrink-0" />;
    if (level === 'Moderate') return <Info className="w-5 h-5 shrink-0" />;
    return <CheckCircle className="w-5 h-5 shrink-0" />;
  };

  const probabilityColor = (p) => {
    const map = {
      High: 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900',
      Medium: 'bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
      Low: 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
    };
    return map[p] || 'bg-gray-50 text-gray-600';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-violet-500 to-blue-600 rounded-xl flex items-center justify-center shadow-xs">
              <Brain className="w-5 h-5 text-white" />
            </div>
            AI Symptom Analyzer
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Structured differential assessment, severity triage, and one-click medical record export
          </p>
        </div>
        <div className="flex items-center gap-2 bg-violet-50 dark:bg-violet-950/60 border border-violet-100 dark:border-violet-900 rounded-xl px-4 py-2 self-start">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          <span className="text-xs font-semibold text-violet-700 dark:text-violet-300">{engineLabel}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Panel */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6">
            <h2 className="text-base font-semibold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
              <User className="w-4 h-4 text-blue-500" />
              Patient Context
            </h2>

            <div className="mb-4">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 block">Select Patient *</label>
              <div className="relative">
                <select
                  value={selectedPatient}
                  onChange={(e) => handlePatientSelect(e.target.value)}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-3 pr-10 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm appearance-none bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                >
                  <option value="">Choose a patient...</option>
                  {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-3.5 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 block">Age (auto-filled)</label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 35"
                  className="w-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 block">Gender</label>
                <div className="relative">
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-3 pr-10 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm appearance-none bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    <option value="">Select...</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-3.5 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 block">Assign Doctor (for saving record)</label>
              <div className="relative">
                <select
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-3 pr-10 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm appearance-none bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                >
                  <option value="">Choose a doctor...</option>
                  {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName} — {d.specialty}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-3.5 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-violet-500" />
                Describe Symptoms
              </h2>
              <span className="text-[11px] text-gray-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-violet-500" /> Quick presets
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-3">
              {QUICK_SYMPTOMS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setSymptoms(preset.text)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-950 font-medium transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <textarea
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Describe the patient's symptoms, duration, and relevant vitals..."
              rows={6}
              className="w-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm resize-none"
            />
            <button
              onClick={analyzeSymptoms}
              disabled={loading || !symptoms.trim() || !selectedPatient}
              className="mt-4 w-full flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-700 hover:to-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-all shadow-sm"
            >
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing symptoms...</> : <><Brain className="w-4 h-4" /> Analyze Symptoms</>}
            </button>
          </div>
        </div>

        {/* Results Panel */}
        <div>
          {loading && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-8 flex flex-col items-center justify-center gap-4 h-full min-h-64">
              <div className="w-16 h-16 bg-violet-50 dark:bg-violet-950/60 rounded-2xl flex items-center justify-center">
                <Brain className="w-8 h-8 text-violet-500 animate-pulse" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-gray-800 dark:text-white">Analyzing symptom profile...</p>
                <p className="text-sm text-gray-400 mt-1">Evaluating differential diagnoses &amp; triage priority</p>
              </div>
            </div>
          )}

          {!loading && !result && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-8 flex flex-col items-center justify-center gap-3 h-full min-h-64 text-gray-400">
              <Brain className="w-16 h-16 opacity-25" />
              <p className="font-medium">Clinical assessment will appear here</p>
              <p className="text-sm opacity-70 text-center">Select a patient, describe symptoms (or pick a preset),<br />and click Analyze Symptoms</p>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-4">
              <div className={`flex items-center gap-3 p-4 rounded-2xl border font-medium ${severityColor(result.severityLevel)}`}>
                {severityIcon(result.severityLevel)}
                <div>
                  <p className="font-bold">Severity Triage: {result.severityLevel}</p>
                  <p className="text-xs font-normal mt-0.5 opacity-90">{result.severityReason}</p>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="font-semibold text-gray-800 dark:text-white mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-500" />
                  Possible Diagnoses
                </h3>
                <div className="space-y-2">
                  {(result.possibleDiagnoses || []).map((d, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-xl">
                      <span className="text-xs font-bold text-gray-400 mt-0.5 w-4">{i + 1}.</span>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <p className="text-sm font-semibold text-gray-800 dark:text-white">{d.name}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${probabilityColor(d.probability)}`}>{d.probability}</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{d.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="font-semibold text-gray-800 dark:text-white mb-3 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                  Recommended Tests
                </h3>
                <div className="flex flex-wrap gap-2">
                  {(result.recommendedTests || []).map((t, i) => (
                    <span key={i} className="text-xs bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900 px-3 py-1.5 rounded-lg font-medium">{t}</span>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="font-semibold text-gray-800 dark:text-white mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-500" />
                  Immediate Actions
                </h3>
                <ul className="space-y-1.5 mb-4">
                  {(result.immediateActions || []).map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300">
                      <span className="text-orange-400 mt-0.5">→</span>
                      {a}
                    </li>
                  ))}
                </ul>
                <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-950/50 rounded-xl">
                  <Stethoscope className="w-4 h-4 text-blue-500 shrink-0" />
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    <span className="font-semibold">Suggested Specialist:</span> {result.suggestedSpecialist}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-100 dark:border-gray-800">
                <Info className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                <p className="text-xs text-gray-500 dark:text-gray-400">{result.disclaimer}</p>
              </div>

              <button
                onClick={saveToMedicalRecord}
                disabled={saving || !selectedDoctor}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-all"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving...' : selectedDoctor ? 'Save to Medical Records' : 'Select a Doctor to Save Record'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
