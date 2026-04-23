import React from 'react';
import { Phone, Mail, MapPin, Monitor, DollarSign } from 'lucide-react';
import { useApp } from '../context/AppContext';

const Support = () => {
  const { machines } = useApp();

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Support & Pricing</h1>
        <p className="text-gray-500">Contact support and view machine pricing details.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Contact Info Card */}
        <div className="md:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 h-fit">
            <h2 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
              <Phone size={20} className="text-blue-600" />
              Contact Support
            </h2>
            
            <div className="space-y-6">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                  <Phone size={20} />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Emergency Hotline</p>
                  <p className="text-lg font-bold text-gray-900">+1 (800) 123-4567</p>
                  <p className="text-xs text-gray-400">Available 24/7</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="p-2 bg-green-50 text-green-600 rounded-lg">
                  <Mail size={20} />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Technical Email</p>
                  <p className="text-lg font-bold text-gray-900">tech@arcade-sys.com</p>
                  <p className="text-xs text-gray-400">Response within 2 hours</p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                  <MapPin size={20} />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Main Office</p>
                  <p className="text-base font-semibold text-gray-900">123 Arcade Avenue, Tech City</p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100">
              <h3 className="text-sm font-semibold text-gray-800 mb-2">Common Issues</h3>
              <ul className="space-y-2 text-sm text-gray-600 list-disc list-inside">
                <li>Machine not reading card</li>
                <li>Token deduction error</li>
                <li>Screen malfunction</li>
                <li>Network connectivity loss</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Machine Pricing Table */}
        <div className="md:col-span-2">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <div>
                <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <Monitor size={20} className="text-indigo-600" />
                  Machine Pricing List
                </h2>
                <p className="text-sm text-gray-500 mt-1">Cost per play for each machine</p>
              </div>
              <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg">
                <DollarSign size={20} />
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-sm uppercase tracking-wider">
                    <th className="px-6 py-4 font-medium">Machine Name</th>
                    <th className="px-6 py-4 font-medium">Type</th>
                    <th className="px-6 py-4 font-medium">ID</th>
                    <th className="px-6 py-4 font-medium text-right">Cost / Play</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {machines.map((machine) => (
                    <tr key={machine.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-gray-900">{machine.name}</div>
                        <div className={`text-xs inline-block px-2 py-0.5 rounded mt-1 ${
                          machine.status === 'ONLINE' ? 'bg-green-100 text-green-700' :
                          machine.status === 'BUSY' ? 'bg-yellow-100 text-yellow-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {machine.status}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600">{machine.type}</td>
                      <td className="px-6 py-4 font-mono text-xs text-gray-500">{machine.id}</td>
                      <td className="px-6 py-4 text-right">
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                          {machine.price || '-'} Tokens
                        </span>
                      </td>
                    </tr>
                  ))}
                  
                  {machines.length === 0 && (
                    <tr>
                      <td colSpan="4" className="px-6 py-8 text-center text-gray-500">
                        No machines found in the system.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            
            <div className="p-4 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 text-center">
              Pricing is subject to change. Contact admin for updates.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Support;
