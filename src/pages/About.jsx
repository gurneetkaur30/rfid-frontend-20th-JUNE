import React from 'react';
import { Info, Building, ShieldCheck, Cpu, Phone, Mail, MapPin } from 'lucide-react';

const About = () => {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">About & Support</h1>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100">
            <div className="flex items-center space-x-4">
              <div className="bg-indigo-100 p-3 rounded-lg">
                <Cpu className="text-indigo-600" size={32} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">RFID Arcade Management System</h2>
                <p className="text-gray-500">Enterprise Edition</p>
              </div>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 flex items-center">
                <Info className="mr-2 text-blue-500" size={20} />
                Version Information
              </h3>
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Core Version</span>
                  <span className="font-medium">v1.1.0</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Build Date</span>
                  <span className="font-medium">February 2026</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Environment</span>
                  <span className="font-medium">Production</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 flex items-center">
                <Building className="mr-2 text-blue-500" size={20} />
                Company Information
              </h3>
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <div className="text-sm">
                  <span className="block text-gray-600 mb-1">Developed By</span>
                  <span className="font-medium block">RFID Arcade Systems Ltd.</span>
                </div>
                <div className="text-sm">
                  <span className="block text-gray-600 mb-1">Support Contact</span>
                  <span className="font-medium block">support@rfidarcade.com</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 p-6 border-t border-gray-100">
            <div className="flex items-start space-x-3 text-sm text-gray-600">
              <ShieldCheck className="text-green-500 flex-shrink-0" size={20} />
              <p>
                This software is protected by copyright law and international treaties.
                Unauthorized reproduction or distribution of this program, or any portion of it,
                may result in severe civil and criminal penalties.
              </p>
            </div>
          </div>
        </div>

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
        </div>
      </div>
    </div>
  );
};

export default About;
