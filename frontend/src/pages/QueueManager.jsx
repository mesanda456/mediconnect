import { useState, useEffect, useCallback } from 'react';
import {
  Users, ChevronRight, SkipForward, RotateCcw, CheckCircle, Clock,
  Play, Monitor, UserPlus, Undo2
} from 'lucide-react';
import toast from 'react-hot-toast';
import API, { getErrorMessage } from '../api/axios';

export default function QueueManager() {
  const [queues, setQueues] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [walkInPatientId, setWalkInPatientId] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchQueues = useCallback(async () => {
    try {
      const res = await API.get('/queue/today');
      setQueues(res.data);
    } catch {
      // Quietly ignore polling blip
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([API.get('/doctors'), API.get('/patients')])
      .then(([dRes, pRes]) => {
        if (!active) return;
        setDoctors(dRes.data || []);
        setPatients(pRes.data || []);
        if (dRes.data?.length > 0) setSelectedDoctor(String(dRes.data[0].id));
      })
      .catch(() => {});

    const initial = setTimeout(fetchQueues, 0);
    const interval = setInterval(fetchQueues, 5000);
    return () => {
      active = false;
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [fetchQueues]);

  const doctorQueues = queues.filter((q) => String(q.doctorId) === String(selectedDoctor));
  const serving = doctorQueues.find((q) => q.status === 'SERVING');
  const waiting = doctorQueues.filter((q) => q.status === 'WAITING');
  const done = doctorQueues.filter((q) => q.status === 'DONE');

  const callNext = async () => {
    if (!selectedDoctor) { toast.error('Select a doctor first'); return; }
    setActionLoading(true);
    try {
      const res = await API.post(`/queue/next?doctorId=${selectedDoctor}`);
      toast.success(`Now serving Token #${String(res.data.tokenNumber).padStart(3, '0')}`);
      fetchQueues();
    } catch (err) {
      toast.error(getErrorMessage(err, 'No patients waiting'));
    } finally {
      setActionLoading(false);
    }
  };

  const skipCurrent = async () => {
    if (!serving) { toast.error('No patient is being served'); return; }
    setActionLoading(true);
    try {
      await API.post(`/queue/${serving.id}/skip`);
      toast.success('Patient skipped');
      fetchQueues();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to skip'));
    } finally {
      setActionLoading(false);
    }
  };

  const recallPatient = async (id) => {
    setActionLoading(true);
    try {
      await API.post(`/queue/${id}/recall`);
      toast.success('Patient returned to waiting queue');
      fetchQueues();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to recall patient'));
    } finally {
      setActionLoading(false);
    }
  };

  const completeCurrent = async () => {
    if (!serving) { toast.error('No patient is being served'); return; }
    setActionLoading(true);
    try {
      await API.post(`/queue/${serving.id}/complete`);
      toast.success('Patient consultation completed');
      fetchQueues();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to complete'));
    } finally {
      setActionLoading(false);
    }
  };

  const generateQueue = async () => {
    if (!selectedDoctor) { toast.error('Select a doctor first'); return; }
    setActionLoading(true);
    try {
      const res = await API.post(`/queue/generate?doctorId=${selectedDoctor}`);
      toast.success(res.data?.message || 'Queue generated from today\'s appointments');
      fetchQueues();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate queue'));
    } finally {
      setActionLoading(false);
    }
  };

  const addWalkIn = async () => {
    if (!selectedDoctor || !walkInPatientId) {
      toast.error('Select both a doctor and a walk-in patient');
      return;
    }
    setActionLoading(true);
    try {
      const res = await API.post(`/queue/walk-in?doctorId=${selectedDoctor}&patientId=${walkInPatientId}`);
      toast.success(`Walk-in Token #${String(res.data.tokenNumber).padStart(3, '0')} issued`);
      setWalkInPatientId('');
      fetchQueues();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to issue walk-in token'));
    } finally {
      setActionLoading(false);
    }
  };

  const resetQueue = async () => {
    if (!selectedDoctor) return;
    if (!window.confirm('Reset the entire queue for this doctor today?')) return;
    setActionLoading(true);
    try {
      await API.delete(`/queue/reset?doctorId=${selectedDoctor}`);
      toast.success('Queue reset');
      fetchQueues();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to reset queue'));
    } finally {
      setActionLoading(false);
    }
  };

  const selectedDoctorObj = doctors.find((d) => String(d.id) === String(selectedDoctor));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-xs">
              <Users className="w-5 h-5 text-white" />
            </div>
            Queue Manager
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Manage today&apos;s live patient tokens, walk-ins, and waiting room screens</p>
        </div>
        <a
          href="/queue-display"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-950 transition-colors self-start"
        >
          <Monitor className="w-4 h-4" />
          Open TV Display Screen
        </a>
      </div>

      {/* Doctor Selector */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-5">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2.5 block">Select Doctor Desk</label>
        <div className="flex gap-2.5 flex-wrap">
          {doctors.map((d) => (
            <button
              key={d.id}
              onClick={() => setSelectedDoctor(String(d.id))}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                String(selectedDoctor) === String(d.id)
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400'
              }`}
            >
              {d.fullName}
              <span className="ml-2 text-xs opacity-75">{d.specialty}</span>
            </button>
          ))}
        </div>
      </div>

      {selectedDoctor && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Controls */}
          <div className="space-y-4">
            <div className={`rounded-2xl p-5 border-2 ${
              serving
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-800'
            }`}>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">Now Serving</p>
              {serving ? (
                <div>
                  <div className="text-6xl font-black text-emerald-600 dark:text-emerald-400 mb-2">
                    {String(serving.tokenNumber).padStart(3, '0')}
                  </div>
                  <p className="font-semibold text-gray-800 dark:text-white">{serving.patientName}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{serving.appointmentTime}</p>
                </div>
              ) : (
                <div className="text-center py-4">
                  <Clock className="w-10 h-10 text-gray-300 dark:text-gray-700 mx-auto mb-2" />
                  <p className="text-gray-400 text-sm">No one being served</p>
                </div>
              )}
            </div>

            {waiting.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-2xl p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5">Next Up</p>
                <div className="text-3xl font-black text-amber-600 dark:text-amber-400">{String(waiting[0].tokenNumber).padStart(3, '0')}</div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-200 mt-1">{waiting[0].patientName}</p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2">
              <button
                onClick={callNext}
                disabled={actionLoading || waiting.length === 0}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-all"
              >
                <ChevronRight className="w-5 h-5" />
                Call Next Patient
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={completeCurrent}
                  disabled={actionLoading || !serving}
                  className="flex items-center justify-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-700 dark:text-emerald-300 font-medium py-2.5 rounded-xl text-sm border border-emerald-200 dark:border-emerald-900"
                >
                  <CheckCircle className="w-4 h-4" /> Done
                </button>
                <button
                  onClick={skipCurrent}
                  disabled={actionLoading || !serving}
                  className="flex items-center justify-center gap-1.5 bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 disabled:opacity-50 text-orange-700 dark:text-orange-300 font-medium py-2.5 rounded-xl text-sm border border-orange-200 dark:border-orange-900"
                >
                  <SkipForward className="w-4 h-4" /> Skip
                </button>
              </div>

              <button
                onClick={generateQueue}
                disabled={actionLoading}
                className="w-full flex items-center justify-center gap-2 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-700 dark:text-indigo-300 font-medium py-2.5 rounded-xl text-sm border border-indigo-200 dark:border-indigo-900"
              >
                <Play className="w-4 h-4" />
                Generate from Today&apos;s Appointments
              </button>

              {/* Walk-in Token Issuer */}
              <div className="p-3.5 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 space-y-2">
                <p className="text-xs font-semibold text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-blue-500" /> Issue Walk-in Token
                </p>
                <div className="flex gap-2">
                  <select
                    value={walkInPatientId}
                    onChange={(e) => setWalkInPatientId(e.target.value)}
                    className="flex-1 min-w-0 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select patient...</option>
                    {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
                  </select>
                  <button
                    onClick={addWalkIn}
                    disabled={actionLoading || !walkInPatientId}
                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>

              <button
                onClick={resetQueue}
                disabled={actionLoading}
                className="w-full flex items-center justify-center gap-2 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 disabled:opacity-50 text-rose-600 dark:text-rose-400 font-medium py-2.5 rounded-xl text-sm border border-rose-200 dark:border-rose-900"
              >
                <RotateCcw className="w-4 h-4" /> Reset Queue
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Waiting', value: waiting.length, color: 'text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50' },
                { label: 'Serving', value: serving ? 1 : 0, color: 'text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50' },
                { label: 'Done', value: done.length, color: 'text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50' },
              ].map(({ label, value, color }) => (
                <div key={label} className={`${color} rounded-xl p-3 text-center`}>
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-xs font-medium opacity-80">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Full Queue List */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-100 dark:border-gray-800 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-800 dark:text-white">
                Today&apos;s Queue — {selectedDoctorObj?.fullName}
              </h2>
              <span className="text-xs text-gray-400">{doctorQueues.length} total</span>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              </div>
            ) : doctorQueues.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                <Users className="w-12 h-12 mb-3 opacity-30" />
                <p className="font-medium">No queue yet</p>
                <p className="text-sm opacity-70 mt-1">Click &quot;Generate from Today&apos;s Appointments&quot; or issue a walk-in token</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[540px] overflow-y-auto">
                {doctorQueues.map((q) => (
                  <div
                    key={q.id}
                    className={`flex items-center gap-4 p-3 rounded-xl border transition-all ${
                      q.status === 'SERVING' ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' :
                      q.status === 'DONE' ? 'bg-gray-50 dark:bg-gray-800/40 border-gray-100 dark:border-gray-800 opacity-60' :
                      q.status === 'SKIPPED' ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-100 dark:border-rose-900' :
                      'bg-white dark:bg-gray-800/70 border-gray-100 dark:border-gray-800'
                    }`}
                  >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg shrink-0 ${
                      q.status === 'SERVING' ? 'bg-emerald-500 text-white' :
                      q.status === 'DONE' ? 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-300' :
                      q.status === 'SKIPPED' ? 'bg-rose-200 dark:bg-rose-900 text-rose-600 dark:text-rose-200' :
                      'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-300'
                    }`}>
                      {String(q.tokenNumber).padStart(3, '0')}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-800 dark:text-white text-sm truncate">{q.patientName}</p>
                      <p className="text-xs text-gray-400">{q.appointmentTime}</p>
                    </div>

                    {q.status === 'SKIPPED' && (
                      <button
                        onClick={() => recallPatient(q.id)}
                        disabled={actionLoading}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-200"
                      >
                        <Undo2 className="w-3 h-3" /> Recall
                      </button>
                    )}

                    <span className={`text-xs px-2.5 py-1 rounded-full font-semibold shrink-0 ${
                      q.status === 'SERVING' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' :
                      q.status === 'WAITING' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                      q.status === 'DONE' ? 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400' :
                      'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300'
                    }`}>
                      {q.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
