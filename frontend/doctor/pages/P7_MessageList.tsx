import React from 'react';
import { PageId } from '../types';
import { getDoctorConversations, type DoctorConversation } from '../api';
import { 
  Search, 
  CheckCircle2, 
  ChevronRight, 
  MessageSquare,
  AlertCircle,
  Bell
} from 'lucide-react';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface MessageListProps {
  onNavigate: (page: PageId, params?: any) => void;
}

interface ConversationItem {
  residentKey: string;
  name: string;
  risk: '红' | '黄' | '蓝';
  lastMsg: string;
  time: string;
  unread: number;
  tasks: number;
  isSystem?: boolean;
}

const RESIDENT_NAMES: Record<string, string> = {
  li_father: '李长护',
  li_mother: '王兰',
  li_main: '李伟',
  system: '系统通知',
  r1: '李长护',
  r2: '王兰',
  r3: '赵先生',
};

const RISK_BY_KEY: Record<string, '红' | '黄' | '蓝'> = {
  li_father: '红',
  li_mother: '黄',
  li_main: '蓝',
  r1: '红',
  r2: '黄',
  r3: '蓝',
};

const formatConversationTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getMonth() + 1}-${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
};

const MessageList: React.FC<MessageListProps> = ({ onNavigate }) => {
  const [conversations, setConversations] = React.useState<ConversationItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    setLoading(true);
    setError(false);
    getDoctorConversations()
      .then((items: DoctorConversation[]) => {
        setConversations(items.map((item) => ({
          residentKey: item.residentKey,
          name: RESIDENT_NAMES[item.residentKey] ?? item.residentKey,
          risk: RISK_BY_KEY[item.residentKey] ?? '蓝',
          lastMsg: item.lastMessage,
          time: formatConversationTime(item.lastMessageAt),
          unread: item.unreadCount,
          tasks: 0,
          isSystem: item.residentKey === 'system',
        })));
      })
      .catch(() => {
        setConversations([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex flex-col h-full bg-slate-50 pb-20">
      {/* 顶部搜索 */}
      <div className="bg-white p-4 border-b border-slate-100 shrink-0">
        <div className="bg-slate-100 rounded-xl px-3 py-2 flex items-center gap-2 mb-4">
          <Search size={16} className="text-slate-400" />
          <input type="text" placeholder="搜索居民或聊天记录" className="bg-transparent border-none text-xs w-full focus:outline-none" />
        </div>

        {/* 任务追踪入口 */}
        <div 
          onClick={() => onNavigate(PageId.TASK_TRACKING)}
          className="bg-blue-600 rounded-2xl p-4 flex items-center justify-between shadow-lg shadow-blue-100 cursor-pointer active:scale-95 transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <CheckCircle2 className="text-white" size={20} />
            </div>
            <div>
              <div className="text-white font-bold text-sm">任务追踪</div>
              <div className="text-white/70 text-[10px]">我下发的任务（待居民完成：04）</div>
            </div>
          </div>
          <ChevronRight className="text-white/50" size={20} />
        </div>
      </div>

      {/* 消息列表 */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {loading ? (
          <LoadingView text="正在加载消息列表" />
        ) : error ? (
          <ErrorView text="消息列表加载失败，请重试" />
        ) : conversations.length === 0 ? (
          <EmptyView text="暂无消息" />
        ) : (
          conversations.map(chat => (
            <div 
              key={chat.residentKey}
              onClick={() => {
                if (chat.isSystem) return;
                onNavigate(PageId.CHAT_WINDOW, { residentId: chat.residentKey });
              }}
              className={`bg-white p-4 flex gap-3 border-b border-slate-50 transition-colors ${
                chat.isSystem ? 'cursor-default' : 'cursor-pointer active:bg-slate-50'
              }`}
            >
              <div className="relative shrink-0">
                {chat.isSystem ? (
                  <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center text-blue-600">
                    <Bell size={20} />
                  </div>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 font-black text-lg">
                      {chat.name[0]}
                    </div>
                    <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${
                      chat.risk === '红' ? 'bg-red-500' :
                      chat.risk === '黄' ? 'bg-amber-500' : 'bg-blue-500'
                    }`} />
                  </>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm font-black text-slate-900">{chat.name}</span>
                  <span className="text-[10px] text-slate-400">{chat.time}</span>
                </div>
                <div className="flex justify-between items-center">
                  <p className="text-xs text-slate-500 truncate pr-4">{chat.lastMsg}</p>
                  {chat.unread > 0 && (
                    <span className="bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">
                      {chat.unread}
                    </span>
                  )}
                </div>
                {chat.tasks > 0 && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <div className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[8px] font-bold rounded flex items-center gap-1">
                      <AlertCircle size={8} />
                      待完成任务: 0{chat.tasks}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default MessageList;
