'use client';

import { useEffect, useRef, useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import Doodle from './Doodle';

type Props = { thinking: boolean; reply: string; demo: boolean };

export default function MoonaGuide({ thinking, reply, demo }: Props) {
  const [canSpeak, setCanSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    setCanSpeak('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window);
    return () => {
      if (utterance.current) {
        utterance.current.onend = null;
        utterance.current.onerror = null;
        window.speechSynthesis?.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (utterance.current) {
      utterance.current.onend = null;
      utterance.current.onerror = null;
      window.speechSynthesis?.cancel();
      utterance.current = null;
    }
    setSpeaking(false);
    setVoiceError('');
  }, [reply, thinking]);

  function readAloud() {
    if (!canSpeak || !reply || thinking) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      utterance.current = null;
      setSpeaking(false);
      return;
    }
    try {
      setVoiceError('');
      const speech = new SpeechSynthesisUtterance(reply.replace(/[*#]/g, ''));
      speech.lang = 'en-US';
      speech.rate = 0.93;
      speech.onstart = () => setSpeaking(true);
      speech.onend = () => { setSpeaking(false); utterance.current = null; };
      speech.onerror = (event) => {
        setSpeaking(false);
        utterance.current = null;
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          setVoiceError('Read aloud isn’t available right now. You can still read the reflection below.');
        }
      };
      utterance.current = speech;
      window.speechSynthesis.speak(speech);
    } catch {
      setSpeaking(false);
      setVoiceError('Your browser couldn’t start read aloud.');
    }
  }

  return (
    <div className={'moona-guide' + (thinking ? ' is-thinking' : '') + (speaking ? ' is-speaking' : '')}>
      <div className="moona-portrait">
        <img src="/characters/moona.png" alt="Moona, a white astronaut cow in a dusty-blue suit with a crescent moon and two stars" width="160" height="160" />
      </div>
      <div className="moona-bubble"><Doodle kind="stars" className="conversation-corner-stars"/>
        <span className="moona-name">MOONA <span>/ YOUR AI REFLECTION COMPANION</span></span>
        <h3>{thinking ? (demo ? 'Opening your sample reflection…' : 'Taking a look back…') : 'Hi, I’m Moona.'}</h3>
        <p>{thinking ? 'I’ll be here in a moment.' : 'What stayed with you? We can start there.'}</p>
        <div className="moona-controls">
          {thinking ? <span className="moona-thinking" role="status"><i/><i/><i/><span>{demo ? 'Loading sample' : 'Reflecting'}</span></span> : reply && canSpeak ? <button onClick={readAloud} aria-pressed={speaking}>{speaking ? <Square size={12}/> : <Volume2 size={14}/>} {speaking ? 'Stop reading' : 'Read reflection aloud'}</button> : null}
          {speaking && <span className="moona-speaking-status" role="status">Moona is speaking</span>}
          {demo && <span className="moona-sample">Sample conversation</span>}
        </div>
        {voiceError && <p className="moona-voice-error" role="status">{voiceError}</p>}
      </div>
    </div>
  );
}
