import React, { useState } from 'react';
import { Search, CreditCard, Plus, Check, AlertCircle, History } from 'lucide-react';
import { useApp } from '../context/AppContext';

const CashierConsole = () => {
  // Cashier console (POS) uses a card scan/id to load active card details.
  // It supports fast recharge packs and shows user-card details from inventory/users.
  const { inventory, users, transactions, updateCard, addLog, addTransaction, rechargeManagedCard, isBackendCard } = useApp();
  const [searchId, setSearchId] = useState('');
  const [activeCard, setActiveCard] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [mode, setMode] = useState('RECHARGE'); // RECHARGE ONLY

  // Recharge Options
  const RECHARGE_PACKS = [
    { price: 100, credits: 100, bonus: 0 },
    { price: 200, credits: 200, bonus: 20 },
    { price: 500, credits: 500, bonus: 100 },
    { price: 1000, credits: 1000, bonus: 300 },
  ];

  // Find card by ID and load details. Case-insensitive matching.
  // This simulates scanning card ID on POS terminal.
  const handleSearch = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const card = inventory.find(c => c.id.toLowerCase() === searchId.toLowerCase());
    if (card) {
      setActiveCard(card);
    } else {
      setActiveCard(null);
      setError('Card not found in system.');
    }
  };

  const cardUser = activeCard ? users.find(u => u.id === activeCard.userId) : null;
  const recentTransactions = activeCard
    ? transactions.filter((tx) => tx.cardId?.toLowerCase() === activeCard.id.toLowerCase()).slice(0, 2)
    : [];

  // Recharge active card with selected pack; updates inventory and logs.
  const handleRecharge = async (pack) => {
    if (!activeCard || isProcessing) return;
    const totalCredits = pack.credits + pack.bonus;
    
    setIsProcessing(true);
    setError('');
    
    try {
      if (isBackendCard(activeCard)) {
        await rechargeManagedCard({
          cardId: activeCard.id,
          amount: totalCredits
        });
      }

      const updatedCard = {
        ...activeCard,
        balance: activeCard.balance + totalCredits,
        lastUsed: 'Just now'
      };
      updateCard(updatedCard);
      addLog('SUCCESS', `POS recharge: Card ${activeCard.id} | Paid: ₹${pack.price} | Credits: +${pack.credits} | Promotional: +${pack.bonus} | Final add: +${totalCredits}`, 'Transactions');
      addTransaction({
        id: `TX-${Date.now()}`,
        time: new Date().toLocaleTimeString(),
        cardId: activeCard.id,
        type: 'CREDIT',
        amount: totalCredits,
        terminal: 'POS-01',
        status: 'SUCCESS',
        paymentMethod: 'CASH',
        paymentRef: null
      });
      setActiveCard(updatedCard);
      setSuccessMsg(`Successfully added ${totalCredits} credits!`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Recharge failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Cashier Console (POS)</h2>
          <p className="text-gray-500">Fast card recharge.</p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <form onSubmit={handleSearch} className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input 
              type="text" 
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-lg"
              placeholder="Scan or Enter Card ID (e.g. CARD-8832)"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              autoFocus
            />
          </div>
          <button 
            type="submit"
            className="px-6 py-3 bg-slate-900 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
          >
            Load Card
          </button>
        </form>

        {error && (
          <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-lg flex items-center space-x-2 animate-fade-in">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {activeCard && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
          {/* Card Info */}
          <div className="bg-slate-900 text-white p-6 rounded-xl shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <CreditCard size={120} />
            </div>
            <div className="relative z-10">
              <p className="text-slate-400 text-sm uppercase tracking-wider mb-1">Active Card</p>
              <h3 className="text-2xl font-mono font-bold mb-6">{activeCard.id}</h3>
              
              <div className="space-y-4">
                <div>
                  <p className="text-slate-400 text-xs uppercase">Current Balance</p>
                  <div className="flex items-baseline space-x-1">
                    <span className="text-3xl font-bold">{activeCard.balance}</span>
                    <span className="text-sm">tokens</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-700 space-y-1">
                <p className="text-xs text-slate-400">Card ID: {activeCard.id}</p>
                <p className="text-xs text-slate-400">Name: {cardUser?.name || activeCard.issuedTo || 'Guest'}</p>
                <p className="text-xs text-slate-400">Phone: {cardUser?.phoneNumber || activeCard.phone || 'N/A'}</p>
                <p className="text-xs text-slate-400">Role: {cardUser?.role || activeCard.membership || 'MEMBER'}</p>
                <p className="text-xs text-slate-400">Status: {activeCard.status}</p>
                <p className="text-xs text-slate-400">Last Used: {activeCard.lastUsed || 'Never'}</p>
              </div>
            </div>
          </div>

          {/* Action Area */}
          <div className="md:col-span-2 space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            {successMsg && (
              <div className="mb-4 p-3 bg-green-50 text-green-700 rounded-lg flex items-center space-x-2 animate-fade-in">
                <Check size={18} />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'RECHARGE' && (
              <div>
                <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                  <Plus className="mr-2 text-blue-600" size={20} />
                  Quick Recharge
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  {RECHARGE_PACKS.map((pack, idx) => (
                    <button 
                      key={idx}
                      onClick={() => handleRecharge(pack)}
                      className="p-4 border border-gray-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all text-left group"
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-bold text-gray-900 text-lg">₹{pack.price}</span>
                        {pack.bonus > 0 && (
                          <span className="text-xs font-bold bg-green-100 text-green-700 px-2 py-1 rounded-full">
                            +{pack.bonus} FREE
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 group-hover:text-blue-600">
                        Get {pack.credits + pack.bonus} Tokens
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
                <History className="mr-2 text-blue-600" size={20} />
                Recent Card History
              </h3>

              {recentTransactions.length > 0 ? (
                <div className="space-y-3">
                  {recentTransactions.map((txn) => (
                    <div key={txn.id} className="rounded-lg border border-gray-200 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">{txn.type === 'CREDIT' ? 'Recharge' : 'Debit / Play'}</p>
                          <p className="text-sm text-gray-500">{txn.terminal}</p>
                        </div>
                        <span className={`text-sm font-bold ${txn.type === 'CREDIT' ? 'text-green-600' : 'text-red-600'}`}>
                          {txn.type === 'CREDIT' ? '+' : '-'}{txn.amount} tokens
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                        <span>ID: {txn.id}</span>
                        <span>Time: {txn.time}</span>
                        <span>Status: {txn.status}</span>
                        <span>Payment: {txn.paymentMethod || 'N/A'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No recent history found for this card yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CashierConsole;
