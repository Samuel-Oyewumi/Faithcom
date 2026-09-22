import { useState, useRef } from 'react';
import { X, Mic, Square, Loader2, Check, RotateCcw, Play, Lock, ChevronRight, ChevronLeft } from 'lucide-react';
import { ScreenType } from '../types';

interface VoiceCloneScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

const PASSAGES = [
  {
    "title": "Passage 1: Psalm 23:1-3",
    "text": "The Lord is my shepherd, I lack nothing. He makes me lie down in green pastures, he leads me beside quiet waters, he refreshes my soul."
  },
  {
    "title": "Passage 2: Psalm 23:4-6",
    "text": "Even though I walk through the darkest valley, I will fear no evil, for you are with me; your rod and your staff, they comfort me. Surely your goodness and love will follow me."
  },
  {
    "title": "Passage 3: Philippians 4:8",
    "text": "Finally, brothers and sisters, whatever is true, whatever is noble, whatever is right, whatever is pure, whatever is lovely, whatever is admirable—if anything is excellent or praiseworthy—think about such things."
  },
  {
    "title": "Passage 4: Matthew 11:28",
    "text": "Come to me, all you who are weary and burdened, and I will give you rest. Take my yoke upon you and learn from me, for I am gentle and humble in heart."
  }
];

export function VoiceCloneScreen({ onNavigate }: VoiceCloneScreenProps) {
  const [currentPassage, setCurrentPassage] = useState(0);
  const [recordings, setRecordings] = useState<(Blob | null)[]>(Array(PASSAGES.length).fill(null));
  
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // Dev-only toggle for testing providers
  const [provider, setProvider] = useState(localStorage.getItem('faithcom-dev-provider') || 'elevenlabs');
  const toggleProvider = () => {
    const next = provider === 'elevenlabs' ? 'fish' : 'elevenlabs';
    setProvider(next);
    localStorage.setItem('faithcom-dev-provider', next);
  };
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const currentRecording = recordings[currentPassage];

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        setRecordings(prev => {
          const next = [...prev];
          next[currentPassage] = audioBlob;
          return next;
        });
      };

      mediaRecorder.start();
      setIsRecording(true);
      
      setRecordings(prev => {
        const next = [...prev];
        next[currentPassage] = null;
        return next;
      });
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Microphone access is required to clone your voice.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const resetRecording = () => {
    setRecordings(prev => {
      const next = [...prev];
      next[currentPassage] = null;
      return next;
    });
    setIsRecording(false);
  };

  const allRecorded = recordings.every(r => r !== null);

  const uploadVoice = async () => {
    if (!allRecorded) return;

    setIsUploading(true);
    const formData = new FormData();
    
    recordings.forEach((blob, index) => {
      if (blob) {
        const ext = blob.type.includes('mp4') ? 'm4a' : 'webm';
        formData.append('audios', blob, `voice_sample_${index}.${ext}`);
      }
    });

    try {
      const endpoint = provider === 'fish' ? '/api/voice/clone-fish' : '/api/voice/clone';
      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        let errMsg = 'Failed to upload voice';
        try {
           const errData = await response.json();
           if (errData.error) errMsg = errData.error;
        } catch (e) {}
        throw new Error(errMsg);
      }

      const data = await response.json();
      if (data.voice_id) {
        if (provider === 'fish') {
          localStorage.setItem('faithcom-fish-voice-id', data.voice_id);
        } else {
          localStorage.setItem('faithcom-voice-id', data.voice_id);
        }
        setUploadSuccess(true);
        setTimeout(() => {
          onNavigate('home');
        }, 1500);
      }
    } catch (error: any) {
      console.error('Error uploading voice:', error);
      alert(error.message || 'Failed to clone voice. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const nextPassage = () => {
    if (currentPassage < PASSAGES.length - 1) {
      setCurrentPassage(c => c + 1);
    }
  };

  const prevPassage = () => {
    if (currentPassage > 0) {
      setCurrentPassage(c => c - 1);
    }
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col">
      <header className="flex justify-between items-center p-6 relative">
        <button onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:text-white z-10">
          <X className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-gold absolute left-0 right-0 text-center">Faithcom</h1>
        <button 
          onClick={toggleProvider}
          className="text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-white px-2 py-1 rounded z-10"
        >
          {provider === 'fish' ? 'Fish Audio' : 'ElevenLabs'}
        </button>
      </header>
      <main className="flex-1 px-6 flex flex-col items-center pb-8 overflow-y-auto">
        <h2 className="text-4xl font-serif text-brand-light-text dark:text-white text-center leading-tight mb-4 mt-2">
          Your Voice,<br />Immortalized
        </h2>
        <p className="text-brand-text-muted text-center text-sm mb-8 max-w-sm">
          We will guide you through reading a few short passages. The more you read, the more it sounds like you!
        </p>
        
        {/* Progress indicator */}
        <div className="flex gap-2 mb-6">
          {PASSAGES.map((_, idx) => (
            <div key={idx} className={`h-1 w-12 rounded-full transition-colors ${idx === currentPassage ? 'bg-brand-gold' : recordings[idx] ? 'bg-brand-gold/40' : 'bg-slate-200 dark:bg-slate-800'}`}></div>
          ))}
        </div>

        <div className="w-full max-w-md bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 p-8 rounded-3xl flex flex-col items-center relative overflow-hidden mb-6">
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-32 h-32 bg-brand-gold/10 blur-[40px] rounded-full pointer-events-none"></div>
          
          <div className="w-full flex items-center justify-between mb-6">
            <button 
              onClick={prevPassage} 
              disabled={currentPassage === 0} 
              className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white disabled:opacity-30 transition-colors p-1"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <p className="text-xs font-bold tracking-widest uppercase text-brand-gold">{PASSAGES[currentPassage].title}</p>
            <button 
              onClick={nextPassage} 
              disabled={currentPassage === PASSAGES.length - 1} 
              className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white disabled:opacity-30 transition-colors p-1"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          
          <p className="text-lg font-serif italic text-brand-light-text dark:text-white text-center leading-relaxed mb-10 min-h-[120px] flex items-center justify-center">
            "{PASSAGES[currentPassage].text}"
          </p>
          
          <div className={`flex items-center gap-1 mb-8 h-8 ${isRecording ? 'animate-pulse' : 'opacity-50'}`}>
             <div className="w-1 h-3 bg-brand-gold/40 rounded-full"></div>
             <div className="w-1 h-6 bg-brand-gold/60 rounded-full"></div>
             <div className="w-1 h-8 bg-brand-gold rounded-full"></div>
             <div className="w-1 h-5 bg-brand-gold/60 rounded-full"></div>
             <div className="w-1 h-3 bg-brand-gold/40 rounded-full"></div>
          </div>
          
          <div className="flex items-center gap-6">
            <button 
              onClick={resetRecording}
              disabled={isRecording || !currentRecording}
              className="w-12 h-12 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-brand-text-muted hover:text-brand-light-text dark:hover:text-white hover:border-slate-500 transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            
            <button 
              onClick={isRecording ? stopRecording : startRecording}
              disabled={!!currentRecording}
              className={`w-20 h-20 rounded-full border ${isRecording ? 'border-red-500/50' : 'border-slate-600'} flex items-center justify-center relative group disabled:opacity-50`}
            >
              {isRecording && <div className="absolute inset-0 rounded-full border border-red-500/20 scale-110 animate-pulse"></div>}
              <div className="w-16 h-16 rounded-full border border-slate-500 flex items-center justify-center">
                {isRecording ? (
                  <div className="w-6 h-6 rounded-sm bg-[#e88989] group-hover:bg-red-400 transition-colors flex items-center justify-center">
                    <Square className="w-3 h-3 text-brand-light-text dark:text-white fill-current" />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-slate-200 dark:group-hover:bg-slate-700 transition-colors flex items-center justify-center">
                    <Mic className="w-5 h-5 text-brand-light-text dark:text-white" />
                  </div>
                )}
              </div>
            </button>

            <button 
              onClick={() => {
                if (currentRecording) {
                  const url = URL.createObjectURL(currentRecording);
                  const audio = new Audio(url);
                  audio.play();
                }
              }}
              disabled={!currentRecording}
              className="w-12 h-12 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-brand-text-muted hover:text-brand-light-text dark:hover:text-white hover:border-slate-500 transition-colors disabled:opacity-50"
            >
              <Play className="w-5 h-5 ml-1" />
            </button>
          </div>
        </div>

        <div className="w-full max-w-md flex items-center gap-3 bg-brand-light-surface dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 p-4 rounded-xl mb-6">
          <Lock className="text-brand-text-muted w-4 h-4 flex-shrink-0" />
          <p className="text-xs text-brand-text-muted leading-relaxed">
            Your voice data is securely encrypted and used only to create your private reading voice.
          </p>
        </div>

        {currentPassage < PASSAGES.length - 1 ? (
           <button 
             onClick={nextPassage}
             disabled={!currentRecording || isRecording}
             className="w-full max-w-md bg-brand-light-surface dark:bg-slate-800 border border-brand-gold text-brand-gold font-medium py-4 rounded-full transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
           >
             Next Passage <ChevronRight className="w-5 h-5" />
           </button>
        ) : (
          <button 
            onClick={uploadVoice}
            disabled={!allRecorded || isUploading || uploadSuccess}
            className="w-full max-w-md bg-brand-gold hover:bg-brand-gold-light text-black font-medium py-4 rounded-full transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:hover:bg-brand-gold"
          >
            {isUploading ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Cloning Voice...</>
            ) : uploadSuccess ? (
              <><Check className="w-5 h-5" /> Voice Cloned!</>
            ) : (
              'Submit & Clone My Voice'
            )}
          </button>
        )}
      </main>
    </div>
  );
}
