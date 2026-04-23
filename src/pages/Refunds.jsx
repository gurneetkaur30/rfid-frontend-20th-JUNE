import React, { useState } from 'react';
import { RefreshCcw, AlertCircle, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';

const Refunds = () => {
  const { inventory, updateCard, addTransaction, addLog, refundManagedCard, isBackendCard } = useApp();
  const [formData, setFormData] = useState({
    cardId: '',
    amount: '',
    reason: ''
  });
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [showPreview, setShowPreview] = useState(false); // Receipt Preview
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [refInput, setRefInput] = useState('');
  const [refError, setRefError] = useState('');
  const paymentMethod = 'CASH';

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    // Validation: Check if card exists
    const card = inventory.find(c => c.id === formData.cardId);

    if (!card) {
      setError(`Card ID '${formData.cardId}' not found in system.`);
      return;
    }

    // Normalize backend status casing so "Active" doesn't get blocked by the UI.
    const normalizedStatus = String(card.status || '').trim().toUpperCase();
    if (normalizedStatus && normalizedStatus !== 'ACTIVE') {
      setError(`Card '${formData.cardId}' is ${card.status}. Cannot process refund.`);
      return;
    }

    const refundAmount = parseInt(formData.amount);
    
    // Validation: Check balance
    if (card.balance < refundAmount) {
      setError(`Insufficient balance. Card has ${card.balance} tokens.`);
      return;
    }

    // Show Preview
    setShowPreview(true);
  };

  const processRefund = async (paymentRef) => {
    const card = inventory.find(c => c.id === formData.cardId);
    if (!card) return;

    const refundAmount = parseInt(formData.amount);
    const newBalance = card.balance - refundAmount;

    try {
      if (isBackendCard(card)) {
        await refundManagedCard({
          cardId: card.id,
          reason: formData.reason.trim(),
          amount: refundAmount
        });
      }
      updateCard({ ...card, balance: newBalance });
    } catch (apiError) {
      setError(apiError.message || 'Unable to process refund');
      return;
    }

    addTransaction({
      id: `TX-${Date.now()}`,
      time: new Date().toLocaleTimeString(),
      cardId: card.id,
      type: 'DEBIT',
      amount: refundAmount,
      terminal: 'Manual Refund',
      status: 'SUCCESS',
      paymentMethod,
      paymentRef: paymentRef || null
    });

    addLog(
      'WARNING',
      `Refund processed: Card ${card.id} | Amount: -${refundAmount} tokens | Method: ${paymentMethod} | Ref: ${paymentRef || 'N/A'}`,
      'Refunds'
    );

    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
    setShowPreview(false);
    setFormData({ cardId: '', amount: '', reason: '' });
  };

  const handleConfirmRefund = () => {
    if (paymentMethod === 'CASH') {
      void processRefund(null);
      return;
    }
    setRefModalOpen(true);
    setRefInput('');
    setRefError('');
  };

  const matchedCard = inventory.find(c => c.id === formData.cardId);

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Process Refund</h2>
        <p className="text-gray-500">Issue tokens back to a user's card manually.</p>
      </div>

      {success && (
        <div className="p-4 bg-green-50 text-green-700 rounded-lg border border-green-200 flex items-center space-x-2 animate-fade-in">
          <Check size={20} />
          <span>Refund processed successfully! Tokens deducted from card.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 space-y-6">
        {!showPreview ? (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Card ID</label>
              <input 
                type="text" 
                required
                className={`w-full p-3 border rounded-lg focus:ring-2 focus:outline-none ${
                  error ? 'border-red-300 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'
                }`}
                placeholder="Scan or enter card ID (e.g. CARD-8832)"
                value={formData.cardId}
                onChange={(e) => {
                  setFormData({...formData, cardId: e.target.value});
                  setError(''); // Clear error on typing
                }}
              />
              <div className="mt-3 bg-gray-50 border border-gray-200 rounded-xl p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Scanned Card UID</div>
                <input
                  type="text"
                  readOnly
                  value={formData.cardId || 'Waiting for scan'}
                  className="mt-2 w-full bg-white border border-gray-200 rounded-lg px-3 py-2 font-mono text-sm text-gray-800"
                />
              </div>
              {matchedCard && (
                <div className="mt-3 text-sm text-gray-600">
                  Current Balance: <span className="font-bold text-gray-900">{matchedCard.balance} Tokens</span>
                </div>
              )}
              {error && <p className="text-red-500 text-sm mt-2 flex items-center"><AlertCircle size={14} className="mr-1"/> {error}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Refund Amount (Tokens)</label>
              <input 
                type="number" 
                required
                min="1"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                placeholder="0"
                value={formData.amount}
                onChange={(e) => setFormData({...formData, amount: e.target.value})}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Refund Reason</label>
              <input
                type="text"
                required
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                placeholder="Enter refund reason"
                value={formData.reason}
                onChange={(e) => setFormData({...formData, reason: e.target.value})}
              />
            </div>

            <div className="pt-4">
              <button 
                type="submit" 
                className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors flex justify-center items-center space-x-2"
              >
                <RefreshCcw size={20} />
                <span>Review Refund</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-6">
            <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 border-b pb-3 mb-4 flex items-center">
                <RefreshCcw size={20} className="mr-2 text-blue-600" />
                Confirm Refund Details
              </h3>
              
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Card ID</span>
                  <span className="font-mono font-medium text-gray-900">{formData.cardId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Refund Amount</span>
                  <span className="font-bold text-red-600">-{formData.amount} Tokens</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Refund Method</span>
                  <span className="font-medium">{paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Reason</span>
                  <span className="font-medium">{formData.reason}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Current Balance</span>
                  <span className="font-medium">{inventory.find(c => c.id === formData.cardId)?.balance || 0}</span>
                </div>
                 <div className="border-t pt-2 mt-2 flex justify-between items-center">
                  <span className="text-gray-800 font-semibold">New Balance</span>
                  <span className="text-xl font-bold text-blue-600">
                    {(inventory.find(c => c.id === formData.cardId)?.balance || 0) - parseInt(formData.amount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex space-x-4">
              <button 
                type="button"
                onClick={() => setShowPreview(false)}
                className="flex-1 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
              >
                Back to Edit
              </button>
              <button 
                type="button"
                onClick={handleConfirmRefund}
                className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 shadow-md transition-colors"
              >
                Confirm Refund
              </button>
            </div>
          </div>
        )}
      </form>

      {refModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900">Enter Refund Reference</h3>
              <p className="text-sm text-gray-500 mt-1">
                Enter 12-digit UTR / Paytm reference / transaction ID.
              </p>
            </div>
            <div className="p-6 space-y-4">
              <input
                type="text"
                maxLength={12}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                placeholder="123456789012"
                value={refInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '');
                  setRefInput(val);
                  setRefError('');
                }}
              />
              {refError && <p className="text-sm text-red-500">{refError}</p>}
              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setRefModalOpen(false);
                    setRefInput('');
                    setRefError('');
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const digits = (refInput || '').replace(/\D/g, '');
                    if (digits.length !== 12) {
                      setRefError('Please enter a valid 12-digit reference number');
                      return;
                    }
                    void processRefund(digits);
                    setRefModalOpen(false);
                    setRefInput('');
                    setRefError('');
                  }}
                  className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  Save & Continue
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Refunds;
