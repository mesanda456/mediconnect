import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Volume2, VolumeX, Clock, Users, CheckCircle, Maximize2, ArrowLeft } from 'lucide-react';
import API from '../api/axios';

export default function QueueDisplay() {
  const [queues, setQueues] = useState([]);
  const [now, setNow] = useState(new Date());
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const announcedIdsRef = useRef(new Set());

  const speakToken = useCallback((q) => {
    if (!('speechSynthesis' in window)) return;
    const tokenSpoken = String(q.tokenNumber).padStart(3, '0').split('').join(' ');
    const utterance = new SpeechSynthesisUtterance(
      `Token number ${tokenSpoken}, ${q.patientName}, please proceed to ${q.doctorName}`
    );
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  }, []);

  const fetchQueues = useCallback(async () => {
    try {
      const res = await API.get('/queue/today');
      const data = res.data || [];
      setQueues(data);

      if (voiceEnabled) {
        data
          .filter((q) => q.status === 'SERVING')
          .forEach((q) => {
            if (!announcedIdsRef.current.has(q.id)) {
              announcedIdsRef.current.add(q.id);
              speakToken(q);
            }
          });
      }
    } catch {
      // Retry on next 5s tick
    }
  }, [voiceEnabled, speakToken]);

  useEffect(() => {
    const initial = setTimeout(fetchQueues, 0);
    const poll = setInterval(fetchQueues, 5000);
    const clock = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [fetchQueues]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const currentlyServing = queues.filter((q) => q.status === 'SERVING');
  const waiting = queues.filter((q) => q.status === 'WAITING');

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 text-white flex flex-col">
      {/* Header */}
      <div className="border-b border-white/10 px-6 md:px-10 py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
            <Heart className="w-6 h-6 text-blue-300" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">MediConnect</h1>
            <p className="text-blue-300/80 text-xs uppercase tracking-widest">Waiting Room Live Token Display</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right mr-2">
            <p className="text-2xl font-mono font-bold tracking-wider">{now.toLocaleTimeString()}</p>
            <p className="text-xs text-blue-300/80 flex items-center justify-end gap-1.5">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              Live Auto-Sync
            </p>
          </div>
          <button
            onClick={() => setVoiceEnabled((v) => !v)}
            title="Toggle voice announcements"
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              voiceEnabled
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/10 border-white/15 text-blue-200 hover:bg-white/15'
            }`}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            {voiceEnabled ? 'Voice On' : 'Voice Off'}
          </button>
          <button
            onClick={toggleFullscreen}
            title="Toggle Fullscreen"
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-blue-200"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <Link
            to="/queue-manager"
            title="Back to Queue Manager"
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-blue-200"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <div className="flex-1 p-6 md:p-10 space-y-10 max-w-7xl w-full mx-auto">
        {/* Now Serving */}
        <div>
          <h2 className="text-blue-300 text-xs font-bold uppercase tracking-[0.2em] mb-4">Now Serving</h2>
          {currentlyServing.length === 0 ? (
            <div className="bg-white/5 rounded-3xl p-12 text-center border border-white/10">
              <Clock className="w-16 h-16 text-blue-300 mx-auto mb-3 opacity-40" />
              <p className="text-blue-200 text-xl font-medium">No token currently called</p>
              <p className="text-blue-300/60 text-sm mt-1">Please remain seated — your token will appear here shortly</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {currentlyServing.map((q) => (
                <div key={q.id} className="bg-emerald-500/15 border-2 border-emerald-400 rounded-3xl p-7 relative overflow-hidden shadow-2xl shadow-emerald-950/50">
                  <div className="absolute top-0 right-0 w-36 h-36 bg-emerald-400/10 rounded-full -translate-y-10 translate-x-10" />
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-pulse" />
                    <span className="text-emerald-300 text-xs font-bold uppercase tracking-widest">Please Proceed</span>
                  </div>
                  <div className="text-8xl font-black text-white tracking-tight mb-3">{String(q.tokenNumber).padStart(3, '0')}</div>
                  <p className="text-white font-semibold text-xl">{q.patientName}</p>
                  <p className="text-emerald-300 text-sm mt-1 font-medium">{q.doctorName}</p>
                  <p className="text-emerald-200/80 text-xs mt-0.5">{q.specialty}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Waiting Queue */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-blue-300 text-xs font-bold uppercase tracking-[0.2em]">Upcoming Tokens</h2>
            <div className="flex items-center gap-2 bg-white/10 rounded-xl px-3.5 py-1.5 border border-white/10">
              <Users className="w-4 h-4 text-blue-300" />
              <span className="text-sm font-semibold text-blue-100">{waiting.length} waiting</span>
            </div>
          </div>

          {waiting.length === 0 ? (
            <div className="bg-white/5 rounded-2xl p-8 text-center border border-white/10">
              <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-2 opacity-80" />
              <p className="text-blue-200">No patients waiting</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {waiting.map((q, idx) => (
                <div
                  key={q.id}
                  className={`rounded-2xl p-5 text-center border transition-all ${
                    idx === 0
                      ? 'bg-amber-500/20 border-amber-400/60 shadow-lg'
                      : 'bg-white/8 border-white/15'
                  }`}
                >
                  <div className={`text-5xl font-black mb-2 ${idx === 0 ? 'text-amber-300' : 'text-white'}`}>
                    {String(q.tokenNumber).padStart(3, '0')}
                  </div>
                  <p className="text-sm text-blue-100 font-medium truncate">{q.patientName}</p>
                  <p className="text-xs text-blue-300/80 truncate mt-0.5">{q.doctorName}</p>
                  {idx === 0 && (
                    <span className="inline-block mt-2.5 text-[11px] font-bold uppercase tracking-wider bg-amber-500/30 text-amber-200 px-2.5 py-0.5 rounded-full">
                      Next Up
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Stat */}
        <div className="flex items-center gap-3 text-blue-300/80 text-sm pt-2 border-t border-white/10">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          <span>{queues.filter((q) => q.status === 'DONE').length} patients completed today</span>
        </div>
      </div>
    </div>
  );
}
