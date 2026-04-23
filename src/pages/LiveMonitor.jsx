import React from 'react';
import { Activity, Cpu, Radio, Wifi, WifiOff, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { heartbeatRequest } from '../lib/api';

const STATUS_STYLES = {
  ACTIVE: 'bg-green-100 text-green-700 border-green-200',
  BUSY: 'bg-blue-100 text-blue-700 border-blue-200',
  MAINTENANCE: 'bg-amber-100 text-amber-700 border-amber-200'
};

const MONITOR_STYLES = {
  connected: 'bg-green-100 text-green-700 border-green-200',
  unstable: 'bg-amber-100 text-amber-700 border-amber-200',
  disconnected: 'bg-red-100 text-red-700 border-red-200'
};

const deriveEspStatus = (machine) => {
  if (machine.status === 'ONLINE' || machine.status === 'BUSY') return 'connected';
  if (machine.status === 'MAINTENANCE') return 'unstable';
  return 'disconnected';
};

const deriveLastSeen = (machine) => {
  if (machine.status === 'ONLINE' || machine.status === 'BUSY') return 'Live now';
  if (machine.status === 'MAINTENANCE') return 'Checking connection';
  return machine.lastPing || 'No recent heartbeat';
};

const LiveMonitor = () => {
  const { machines, user } = useApp();
  const [heartbeatResult, setHeartbeatResult] = React.useState(null);
  const [opsError, setOpsError] = React.useState('');

  const monitorRows = machines.map((machine) => ({
    ...machine,
    espStatus: deriveEspStatus(machine),
    lastSeen: deriveLastSeen(machine)
  }));

  const connectedMachines = monitorRows.filter((machine) => machine.espStatus === 'connected').length;
  const unstableMachines = monitorRows.filter((machine) => machine.espStatus === 'unstable').length;
  const disconnectedMachines = monitorRows.filter((machine) => machine.espStatus === 'disconnected').length;

  const StatCard = ({ title, value, subtitle, icon: Icon, tone }) => (
    <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
        <p className="text-xs text-gray-500 mt-2">{subtitle}</p>
      </div>
      <div className={`p-3 rounded-lg ${tone}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Live Monitor</h2>
        <p className="text-gray-500">Frontend-only live view for ESP status and machine connectivity.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Devices" value={monitorRows.length} subtitle="Tracked machine nodes" icon={Cpu} tone="bg-slate-700" />
        <StatCard title="Connected ESP" value={connectedMachines} subtitle="Healthy live connection" icon={Wifi} tone="bg-green-600" />
        <StatCard title="Unstable Links" value={unstableMachines} subtitle="Needs observation" icon={Radio} tone="bg-amber-500" />
        <StatCard title="Disconnected" value={disconnectedMachines} subtitle="No active connectivity" icon={WifiOff} tone="bg-red-600" />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">ESP & Machine Connectivity</h3>
            <p className="text-sm text-gray-500 mt-1">Status is derived from the current frontend machine state.</p>
          </div>
          <div className="flex items-center text-sm text-gray-500">
            <Activity size={16} className="mr-2 text-indigo-600" />
            Live Monitor Board
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Machine</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Machine Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">ESP Link</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Last Seen</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase">Signal Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {monitorRows.map((machine) => (
                <tr key={machine.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-semibold text-gray-900">{machine.name}</p>
                      <p className="text-sm text-gray-500 font-mono">{machine.id}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${STATUS_STYLES[machine.status] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                      {machine.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border capitalize ${MONITOR_STYLES[machine.espStatus]}`}>
                      {machine.espStatus === 'connected' && <Wifi size={14} className="mr-1" />}
                      {machine.espStatus === 'unstable' && <AlertTriangle size={14} className="mr-1" />}
                      {machine.espStatus === 'disconnected' && <WifiOff size={14} className="mr-1" />}
                      {machine.espStatus}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{machine.lastSeen}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {machine.espStatus === 'connected' && 'ESP heartbeat is healthy'}
                    {machine.espStatus === 'unstable' && 'ESP is reachable but needs inspection'}
                    {machine.espStatus === 'disconnected' && 'No live signal detected'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
        <h3 className="text-lg font-bold text-gray-900">Machine Connectivity Info</h3>
        <p className="text-sm text-gray-500">Live heartbeat monitoring for all connected machine nodes.</p>
      </div>
    </div>
  );
};

export default LiveMonitor;
