import React, { useEffect, useRef, useState } from 'react';
import { PageId } from '../types';
import { getConversation, postMessage, markConversationRead, type MessageItem } from '../../api';
import { 
  Send, 
  Plus, 
  Image, 
  FileText, 
  Activity, 
  Calendar,
  CheckCircle2,
  Clock,
  MoreVertical,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ChatWindowProps {
  residentId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

type UiMessage = {
  type: 'received' | 'sent' | 'task';
  content: string;
  time: string;
  status?: string;
};

const FALLBACK_MESSAGES: UiMessage[] = [
  { type: 'received', content: '医生，我刚才量血压165，头有点晕，要紧吗？', time: '10:25' },
  { type: 'sent', content: '王大爷，您先坐下休息，深呼吸。刚才有没有吃过降压药？', time: '10:26' },
  { type: 'received', content: '还没吃，今天早上忘了。', time: '10:27' },
  { type: 'task', content: '请上传明日空腹血糖数值', time: '10:28', status: '进行中' }
];

const formatTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(11, 16) || value;
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
};

const toUiMessage = (message: MessageItem): UiMessage => {
  if (message.messageType === 'TASK') {
    return {
      type: 'task',
      content: message.content,
      time: formatTime(message.createdAt),
      status: message.status === 'READ' ? '已读' : '进行中',
    };
  }
  return {
    type: message.senderType === 'DOCTOR' ? 'sent' : 'received',
    content: message.content,
    time: formatTime(message.createdAt),
  };
};

const ChatWindow: React.FC<ChatWindowProps> = ({ residentId, onNavigate }) => {
  const [message, setMessage] = useState('');
  const [showTools, setShowTools] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>(FALLBACK_MESSAGES);
  const bottomRef = useRef<HTMLDivElement>(null);
  const conversationKey = residentId ? `doc_main:${residentId}` : null;

  useEffect(() => {
    if (!conversationKey || !residentId) return;
    getConversation(conversationKey)
      .then((items) => {
        setMessages(items.map(toUiMessage));
        return markConversationRead(conversationKey, 'doc_main');
      })
      .catch(() => {
        console.warn('[HYBRID fallback] P10 ChatWindow using hardcoded messages');
      });
  }, [conversationKey, residentId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendCurrentMessage = async () => {
    const text = message.trim();
    if (!text || !conversationKey || !residentId) return;
    setMessage('');
    const optimistic: UiMessage = { type: 'sent', content: text, time: formatTime(new Date().toISOString()) };
    setMessages((prev) => [...prev, optimistic]);
    try {
      const created = await postMessage(conversationKey, {
        senderType: 'DOCTOR',
        senderKey: 'doc_main',
        receiverKey: residentId,
        content: text,
      });
      setMessages((prev) => [...prev.slice(0, -1), toUiMessage(created)]);
    } catch {
      console.warn('[HYBRID fallback] P10 ChatWindow sendMessage using local state');
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-100">
      {/* 聊天内容 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.type === 'sent' || msg.type === 'task' ? 'justify-end' : 'justify-start'}`}>
            {msg.type === 'task' ? (
              <div className="bg-white rounded-2xl border border-blue-100 shadow-sm w-64 overflow-hidden">
                <div className="bg-blue-600 p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity size={14} className="text-white" />
                    <span className="text-white text-[10px] font-bold uppercase tracking-wider">健康干预任务</span>
                  </div>
                  <span className="text-[9px] text-blue-100 font-bold">{msg.status}</span>
                </div>
                <div className="p-4">
                  <div className="text-xs font-bold text-slate-800 mb-2">{msg.content}</div>
                  <div className="flex items-center gap-2 text-[9px] text-slate-400 mb-3">
                    <Calendar size={10} />
                    截止时间: 明日 09:00
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-100">
                    <Clock size={12} className="text-slate-300" />
                    <span className="text-[9px] text-slate-400">待居民端上传数据</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className={`max-w-[80%] p-3 rounded-2xl text-sm relative group ${
                msg.type === 'sent' 
                  ? 'bg-blue-600 text-white rounded-tr-none shadow-lg shadow-blue-100' 
                  : 'bg-white text-slate-800 rounded-tl-none border border-slate-200 shadow-sm'
              }`}>
                {msg.content}
                <div className={`text-[8px] mt-1 text-right ${msg.type === 'sent' ? 'text-white/60' : 'text-slate-400'}`}>
                  {msg.time}
                </div>
                
                {/* 转证据按钮 (仅医生发送的消息显示) */}
                {msg.type === 'sent' && (
                  <button className="absolute -left-8 top-1/2 -translate-y-1/2 p-1 text-slate-300 hover:text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ShieldCheck size={16} />
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        
        <div className="flex justify-center">
          <span className="px-3 py-1 bg-slate-200/50 text-slate-400 text-[9px] font-bold rounded-full">
            以上对话将作为履约存证参考
          </span>
        </div>
        <div ref={bottomRef} />
      </div>

      {/* 输入框 */}
      <div className="bg-white p-4 shrink-0 border-t border-slate-200">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowTools(!showTools)}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              showTools ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <Plus size={20} />
          </button>
          <div className="flex-1 relative">
            <input 
              type="text" 
              placeholder="输入消息..." 
              className="w-full bg-slate-100 border-none rounded-xl py-2.5 px-4 text-sm focus:ring-2 focus:ring-blue-500/20"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendCurrentMessage()}
            />
          </div>
          <button
            onClick={sendCurrentMessage}
            className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-100"
          >
            <Send size={18} />
          </button>
        </div>

        <AnimatePresence>
          {showTools && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="grid grid-cols-4 gap-4 mt-6 overflow-hidden"
            >
              {[
                { icon: Image, label: '图片', color: 'text-emerald-500', bg: 'bg-emerald-50' },
                { icon: FileText, label: '随访表', color: 'text-blue-500', bg: 'bg-blue-50' },
                { icon: Activity, label: '发任务', color: 'text-red-500', bg: 'bg-red-50' },
                { icon: Calendar, label: '预约', color: 'text-purple-500', bg: 'bg-purple-50' },
              ].map(tool => (
                <div key={tool.label} className="flex flex-col items-center gap-2">
                  <div className={`w-12 h-12 ${tool.bg} ${tool.color} rounded-2xl flex items-center justify-center shadow-sm active:scale-95 transition-transform`}>
                    <tool.icon size={20} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-600">{tool.label}</span>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default ChatWindow;
