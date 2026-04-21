import React, { useState } from 'react';
import {
  Cpu, Wifi, WifiOff, AlertCircle, CheckCircle, Clock, Plus,
  Search, RefreshCw, Download, Trash2, Edit2, ChevronDown, ChevronUp
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type DeviceType = 'inbody' | 'bp' | 'glucose';
type DeviceStatus = 'online' | 'offline' | 'error' | 'syncing';

interface Device {
  id: string;
  sn: string;
  type: DeviceType;
  model: string;
  location: string;
  status: DeviceStatus;
  lastSync: string;
  todayRecords: number;
  totalRecords: number;
  firmwareVersion: string;
  bindCode: string;
}

interface DataQuality {
  deviceId: string;
  completeness: number;   // %
  outlierRate: number;    // %
  syncDelay: number;      // minutes avg
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const DEVICES: Device[] = [
  {
    id: 'd1', sn: 'IB-SH-2024-001', type: 'inbody', model: 'InBody 270S',
    location: '华氏大药房·平凉路店', status: 'online',
    lastSync: '2025-02-24 09:47', todayRecords: 8, totalRecords: 1243,
    firmwareVersion: 'v2.3.1', bindCode: 'HGI-IB-A1B2',
  },
  {
    id: 'd2', sn: 'IB-SH-2024-002', type: 'inbody', model: 'InBody 270S',
    location: '华氏大药房·定海路店', status: 'online',
    lastSync: '2025-02-24 09:51', todayRecords: 5, totalRecords: 876,
    firmwareVersion: 'v2.3.1', bindCode: 'HGI-IB-C3D4',
  },
  {
    id: 'd3', sn: 'BP-SH-2024-003', type: 'bp', model: '欧姆龙 HEM-9200T',
    location: '杨浦区社区卫生服务中心', status: 'offline',
    lastSync: '2025-02-23 18:30', todayRecords: 0, totalRecords: 2541,
    firmwareVersion: 'v1.8.0', bindCode: 'HGI-BP-E5F6',
  },
  {
    id: 'd4', sn: 'BP-SH-2024-004', type: 'bp', model: '鱼跃 YE680CR',
    location: '用户自持（绑定李长护）', status: 'online',
    lastSync: '2025-02-24 07:13', todayRecords: 1, totalRecords: 388,
    firmwareVersion: 'v2.0.5', bindCode: 'HGI-BP-G7H8',
  },
  {
    id: 'd5', sn: 'GL-SH-2024-005', type: 'glucose', model: '三诺 G-425-3',
    location: '用户自持（绑定王双控）', status: 'error',
    lastSync: '2025-02-24 06:58', todayRecords: 0, totalRecords: 712,
    firmwareVersion: 'v3.1.2', bindCode: 'HGI-GL-I9J0',
  },
  {
    id: 'd6', sn: 'GL-SH-2024-006', type: 'glucose', model: '鱼跃 GM300S',
    location: '华氏大药房·控江路店', status: 'syncing',
    lastSync: '2025-02-24 09:40', todayRecords: 3, totalRecords: 534,
    firmwareVersion: 'v2.2.0', bindCode: 'HGI-GL-K1L2',
  },
];

const QUALITY_DATA: DataQuality[] = [
  { deviceId: 'd1', completeness: 98, outlierRate: 1.2, syncDelay: 3 },
  { deviceId: 'd2', completeness: 96, outlierRate: 0.8, syncDelay: 4 },
  { deviceId: 'd3', completeness: 72, outlierRate: 3.1, syncDelay: 0 },
  { deviceId: 'd4', completeness: 94, outlierRate: 1.6, syncDelay: 5 },
  { deviceId: 'd5', completeness: 61, outlierRate: 8.4, syncDelay: 0 },
  { deviceId: 'd6', completeness: 91, outlierRate: 2.0, syncDelay: 8 },
];

// ─── Config ───────────────────────────────────────────────────────────────────

const TYPE_CFG: Record<DeviceType, { label: string; color: string; bgColor: string }> = {
  inbody:  { label: 'INBODY 体成分', color: 'text-blue-700',   bgColor: 'bg-blue-50 border-blue-100' },
  bp:      { label: '血压计',         color: 'text-purple-700', bgColor: 'bg-purple-50 border-purple-100' },
  glucose: { label: '血糖仪',         color: 'text-rose-700',   bgColor: 'bg-rose-50 border-rose-100' },
};

const STATUS_CFG: Record<DeviceStatus, { label: string; cls: string; icon: React.FC<any> }> = {
  online:   { label: '在线',   cls: 'bg-green-100 text-green-700',  icon: Wifi },
  offline:  { label: '离线',   cls: 'bg-gray-100 text-gray-500',    icon: WifiOff },
  error:    { label: '异常',   cls: 'bg-red-100 text-red-600',      icon: AlertCircle },
  syncing:  { label: '同步中', cls: 'bg-blue-100 text-blue-600',    icon: RefreshCw },
};

// ─── Component ────────────────────────────────────────────────────────────────

const DeviceManagePage: React.FC = () => {
  const [typeFilter, setTypeFilter] = useState<DeviceType | 'all'>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredDevices = DEVICES.filter(d =>
    (typeFilter === 'all' || d.type === typeFilter) &&
    (!search || d.model.includes(search) || d.location.includes(search) || d.sn.includes(search))
  );

  const onlineCnt  = DEVICES.filter(d => d.status === 'online').length;
  const errorCnt   = DEVICES.filter(d => d.status === 'error').length;
  const offlineCnt = DEVICES.filter(d => d.status === 'offline').length;

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">设备数据接入管理</h2>
          <p className="text-sm text-gray-400 mt-0.5">INBODY · 血压计 · 血糖仪 绑定与数据质量监控</p>
        </div>
        <button className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700">
          <Plus className="w-4 h-4" /> 注册新设备
        </button>
      </div>

      {/* Summary badges */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
          <Wifi className="w-4 h-4 text-green-600" />
          <span className="text-sm font-bold text-green-700">{onlineCnt} 在线</span>
        </div>
        <div className="flex items-center gap-2 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
          <WifiOff className="w-4 h-4 text-gray-400" />
          <span className="text-sm font-bold text-gray-500">{offlineCnt} 离线</span>
        </div>
        {errorCnt > 0 && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            <AlertCircle className="w-4 h-4 text-red-500" />
            <span className="text-sm font-bold text-red-600">{errorCnt} 异常</span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="flex gap-1">
          {(['all', 'inbody', 'bp', 'glucose'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${typeFilter === t ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}
            >
              {t === 'all' ? '全部' : TYPE_CFG[t].label}
            </button>
          ))}
        </div>
        <div className="flex-1 flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 max-w-xs">
          <Search className="w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="搜索型号/地点/SN"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 text-sm outline-none text-gray-700 placeholder:text-gray-400"
          />
        </div>
      </div>

      {/* Device list */}
      <div className="space-y-3">
        {filteredDevices.map(device => {
          const tc = TYPE_CFG[device.type];
          const sc = STATUS_CFG[device.status];
          const StatusIcon = sc.icon;
          const quality = QUALITY_DATA.find(q => q.deviceId === device.id);
          const isOpen = expandedId === device.id;

          return (
            <div key={device.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div
                className="px-5 py-4 flex items-center gap-4 cursor-pointer hover:bg-gray-50"
                onClick={() => setExpandedId(isOpen ? null : device.id)}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${tc.bgColor}`}>
                  <Cpu className={`w-5 h-5 ${tc.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-bold text-gray-900 text-sm">{device.model}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${tc.bgColor} ${tc.color}`}>{tc.label}</span>
                    <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${sc.cls}`}>
                      <StatusIcon className="w-2.5 h-2.5" /> {sc.label}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">{device.location}</p>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-[10px] text-gray-400 font-mono">SN: {device.sn}</span>
                    <span className="text-[10px] text-gray-400">最近同步: {device.lastSync}</span>
                    <span className="text-[10px] text-gray-600">今日 <b>{device.todayRecords}</b> 条</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg" onClick={e => e.stopPropagation()}>
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg" onClick={e => e.stopPropagation()}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    {/* Device info */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">设备信息</h4>
                      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-2">
                        {[
                          { label: '绑定码', value: device.bindCode, mono: true },
                          { label: '固件版本', value: device.firmwareVersion, mono: true },
                          { label: '累计记录', value: `${device.totalRecords} 条`, mono: false },
                        ].map(row => (
                          <div key={row.label} className="flex items-center justify-between">
                            <span className="text-xs text-gray-400">{row.label}</span>
                            <span className={`text-xs font-bold text-gray-800 ${row.mono ? 'font-mono' : ''}`}>{row.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Data quality */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">数据质量</h4>
                      {quality ? (
                        <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs text-gray-500">数据完整率</span>
                              <span className={`text-xs font-bold ${quality.completeness >= 90 ? 'text-green-600' : quality.completeness >= 75 ? 'text-amber-600' : 'text-red-600'}`}>{quality.completeness}%</span>
                            </div>
                            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full ${quality.completeness >= 90 ? 'bg-green-500' : quality.completeness >= 75 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${quality.completeness}%` }} />
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-gray-500">异常值占比</span>
                            <span className={`font-bold ${quality.outlierRate > 5 ? 'text-red-600' : 'text-gray-700'}`}>{quality.outlierRate}%</span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-gray-500">平均同步延迟</span>
                            <span className="font-bold text-gray-700">{quality.syncDelay > 0 ? `${quality.syncDelay} 分钟` : '—'}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-white rounded-xl border border-gray-100 p-4 text-center text-gray-400 text-xs">暂无质量数据</div>
                      )}
                    </div>
                  </div>

                  {device.status === 'error' && (
                    <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-red-700">设备连接异常</p>
                        <p className="text-xs text-red-600 mt-0.5">建议检查设备网络连接或联系设备厂商确认固件状态。绑定码可重置后重新配对。</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DeviceManagePage;
