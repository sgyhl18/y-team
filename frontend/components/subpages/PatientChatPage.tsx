import React, { useState, useRef, useEffect } from 'react';
import { ChevronLeft, Send, Phone } from 'lucide-react';
import { getConversation, postMessage, type MessageItem } from '../../api';
import { PersonaKey } from '../../types';

interface Props {
  onBack: () => void;
  persona: PersonaKey;
}

interface Message {
  from: 'doctor' | 'me';
  text: string;
  time: string;
  messageType?: 'TEXT' | 'SYSTEM' | 'TASK';
}

const now = () => {
  const d = new Date();
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

const FALLBACK_MESSAGES: Message[] = [
  { from: 'doctor', text: '您好！我是您的家庭医生张建国，请问有什么可以帮助您的？', time: '09:00' },
  { from: 'doctor', text: '注意到您近期血压偏高，建议按时服药，饮食清淡，减少食盐摄入。如有不适请及时联系我。', time: '09:01' },
];

const doctorName = '张建国 医生';

const formatTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(11, 16) || value;
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
};

const toUiMessage = (message: MessageItem): Message => ({
  from: message.senderType === 'DOCTOR' ? 'doctor' : 'me',
  text: message.content,
  time: formatTime(message.createdAt),
  messageType: message.messageType,
});

const PatientChatPage: React.FC<Props> = ({ onBack, persona }) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>(FALLBACK_MESSAGES);
  const conversationKey = `doc_main:${persona}`;
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    getConversation(conversationKey)
      .then((items) => setMessages(items.map(toUiMessage)))
      .catch(() => {
        console.warn('[HYBRID fallback] PatientChatPage using hardcoded messages');
      });
  }, [conversationKey]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    const optimistic = { from: 'me' as const, text, time: now() };
    setMessages((prev) => [...prev, optimistic]);
    try {
      const created = await postMessage(conversationKey, {
        senderType: 'PATIENT',
        senderKey: persona,
        receiverKey: 'doc_main',
        content: text,
      });
      setMessages((prev) => [...prev.slice(0, -1), toUiMessage(created)]);
    } catch {
      console.warn('[HYBRID fallback] PatientChatPage sendMessage using local state');
    }
  };

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0">
        <button onClick={onBack} className="p-1 -ml-2">
          <ChevronLeft className="w-6 h-6 text-gray-700" />
        </button>
        <div className="flex-1 text-center pr-6">
          <p className="text-sm font-bold text-gray-900">{doctorName}</p>
          <p className="text-[10px] text-green-500 font-medium">● 在线</p>
        </div>
        <a href="tel:0731-12345" className="p-2 text-blue-600">
          <Phone className="w-5 h-5" />
        </a>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <p className="text-center text-[10px] text-gray-400 mb-2">今天</p>
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.from === 'me' ? 'justify-end' : 'justify-start'} gap-2`}>
            {msg.from === 'doctor' && (
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 text-xs font-bold shrink-0 mt-0.5">
                张
              </div>
            )}
            <div className={`max-w-[75%] flex flex-col ${msg.from === 'me' ? 'items-end' : 'items-start'}`}>
              <div className={`px-3 py-2.5 rounded-2xl text-sm leading-relaxed ${
                msg.from === 'me'
                  ? 'bg-blue-600 text-white rounded-br-sm'
                  : 'bg-white text-gray-800 rounded-bl-sm border border-gray-100 shadow-sm'
              }`}>
                {msg.text}
              </div>
              <span className="text-[9px] text-gray-400 mt-1 px-1">{msg.time}</span>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="bg-white border-t border-gray-100 p-3 flex gap-2 shrink-0">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && sendMessage()}
          placeholder="输入消息..."
          className="flex-1 bg-gray-100 rounded-xl px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none"
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim()}
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            input.trim() ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-400'
          }`}
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default PatientChatPage;
