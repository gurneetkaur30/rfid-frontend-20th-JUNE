import React, { useState, useEffect } from 'react';
import { CreditCard, Plus, Check, History, X, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateBonusFromSettings, normalizeReferenceDigits } from '../utils/cardPricing';

const RECHARGE_PACKS = [
  // These are the selectable paid amounts shown in the popup.
  // The actual bonus is NOT hardcoded here anymore;
  // final token credit is calculated from Settings bonus rules.
  { price: 100, credits: 100, bonus: 0 },
  { price: 200, credits: 200, bonus: 20 },
  { price: 500, credits: 500, bonus: 100 },
  { price: 1000, credits: 1000, bonus: 300 },
];

const CardDetailsPanel = ({ cardId, onClose }) => {
  const { inventory, users, transactions, updateCard, addLog, addTransaction, settings, isBackendCard, rechargeManagedCard, fetchRechargeHistory, fetchPunchHistory } = useApp();

  // successMsg gives short visual feedback after a recharge completes.
  const [successMsg, setSuccessMsg] = useState('');

  // These fields drive the nested "confirm quick recharge" dialog.
  const [selectedPack, setSelectedPack] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [rechargeError, setRechargeError] = useState('');
  const [remoteHistory, setRemoteHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Resolve the card from inventory first, then derive related user and transaction history.
  const activeCard = cardId ? inventory.find((card) => card.id === cardId) : null;
  const cardUser = activeCard ? users.find((user) => user.id === activeCard.userId || user.cardId === activeCard.id) : null;

  useEffect(() => {
    if (activeCard?.id) {
      loadHistory();
    }
  }, [activeCard?.id]);

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const [rechargeRes, punchRes] = await Promise.all([
        fetchRechargeHistory({ card_id: activeCard.id, limit: 100 }),
        fetchPunchHistory({ card_id: activeCard.id, limit: 100 })
      ]);
      
      // Handle both direct array or paginated object structure (e.g. { records: [], total: 0 })
      const recharges = Array.isArray(rechargeRes) ? rechargeRes : (rechargeRes?.records || rechargeRes?.history || rechargeRes?.recharges || []);
      const punches = Array.isArray(punchRes) ? punchRes : (punchRes?.records || punchRes?.history || punchRes?.punches || []);

      const normalizedRecharges = recharges.map(r => ({
        id: r.id || r.recharge_id || `recharge-${r.timestamp}`,
        type: 'CREDIT',
        amount: r.amount || 0,
        terminal: 'Recharge',
        time: r.timestamp ? new Date(r.timestamp).toLocaleString() : 'N/A',
        status: 'SUCCESS',
        paymentMethod: r.payment_method || r.payment_type || 'N/A',
        paymentRef: r.payment_ref || r.reference || 'N/A',
        timestamp: r.timestamp ? new Date(r.timestamp).getTime() : 0
      }));

      const normalizedPunches = punches.map(p => ({
        id: p.id || p.punch_id || `punch-${p.timestamp}`,
        type: 'DEBIT',
        amount: p.amount || p.cost || 0,
        terminal: p.machine_name || p.machine_id || 'Machine',
        time: p.timestamp ? new Date(p.timestamp).toLocaleString() : 'N/A',
        status: 'SUCCESS',
        paymentMethod: 'N/A',
        paymentRef: 'N/A',
        timestamp: p.timestamp ? new Date(p.timestamp).getTime() : 0
      }));

      const combined = [...normalizedRecharges, ...normalizedPunches].sort((a, b) => b.timestamp - a.timestamp);
      setRemoteHistory(combined);
    } catch (err) {
      console.error('Failed to load history', err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const cardHistory = remoteHistory.length > 0 
    ? remoteHistory 
    : activeCard 
      ? transactions.filter((tx) => tx.cardId?.toLowerCase() === activeCard.id.toLowerCase())
      : [];

  // Preview uses the shared settings-driven bonus calculator so the UI matches final behavior.
  const rechargePreview = selectedPack ? calculateBonusFromSettings(selectedPack.price, settings) : null;

  const handleRecharge = (pack, rechargeDetails) => {
    if (!activeCard) return;

    // Bonus and final token value are always derived from Settings,
    // never from the display pack itself.
    const { amount, bonus, finalBalance } = calculateBonusFromSettings(pack.price, settings);
    const totalCredits = finalBalance;
    const updatedCard = {
      ...activeCard,
      balance: (activeCard.balance || 0) + amount,
      token_balance: (activeCard.token_balance || activeCard.balance || 0) + totalCredits,
      lastUsed: 'Just now'
    };

    updateCard(updatedCard);
    addLog(
      'SUCCESS',
      `Cards info recharge: Card ${activeCard.id} | Paid: Rs.${pack.price} | Credits: +${amount} | Promotional: +${bonus} | Final add: +${totalCredits}`,
      'Transactions'
    );
    addTransaction({
      id: `TX-${Date.now()}`,
      time: new Date().toLocaleTimeString(),
      cardId: activeCard.id,
      type: 'CREDIT',
      amount: totalCredits,
      terminal: 'Cards Info Recharge',
      status: 'SUCCESS',
      paymentMethod: rechargeDetails.paymentMethod,
      paymentRef: rechargeDetails.paymentRef
    });
    setSuccessMsg(`Successfully added ${totalCredits} tokens.`);
    setSelectedPack(null);
    setPaymentMethod('CASH');
    setPaymentRef('');
    setRechargeError('');
    window.setTimeout(() => setSuccessMsg(''), 3000);
  };

  const handleRechargeSubmit = async (pack, rechargeDetails) => {
    if (!activeCard) return;

    const { amount, bonus, finalBalance } = calculateBonusFromSettings(pack.price, settings);

    try {
      if (isBackendCard(activeCard)) {
        await rechargeManagedCard({
          cardId: activeCard.id,
          amount: amount,
          token_balance: finalBalance
        });
      }

      handleRecharge(pack, rechargeDetails);
    } catch (error) {
      setRechargeError(error.message || 'Recharge failed');
    }
  };

  // Opens the nested recharge confirmation dialog for the chosen amount pack.
  const openRechargePrompt = (pack) => {
    setSelectedPack(pack);
    setPaymentMethod('CASH');
    setPaymentRef('');
    setRechargeError('');
  };

  const closeRechargePrompt = () => {
    setSelectedPack(null);
    setPaymentMethod('CASH');
    setPaymentRef('');
    setRechargeError('');
  };

  const confirmRecharge = () => {
    if (!selectedPack) return;

    // Non-cash methods require a strict 12-digit reference for audit consistency.
    const normalizedRef = normalizeReferenceDigits(paymentRef);
    if (paymentMethod !== 'CASH' && normalizedRef.length !== 12) {
      setRechargeError(paymentMethod === 'CARD' ? 'Card transaction ID must be 12 digits.' : 'UPI reference must be 12 digits.');
      return;
    }

    handleRechargeSubmit(selectedPack, {
      paymentMethod,
      paymentRef: paymentMethod === 'CASH' ? null : normalizedRef
    });
  };

  if (!activeCard) return null;

  return (
    // The outer overlay keeps the details experience modal-like and dismissible.
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-6xl max-h-[90vh] overflow-y-auto bg-gray-50 rounded-2xl shadow-2xl p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 bg-white text-gray-600 hover:text-gray-900 border border-gray-200 rounded-full p-2 shadow-sm"
        >
          <X size={20} />
        </button>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Left card: high-level identity and current balance summary. */}
      <div className="bg-slate-900 text-white p-6 rounded-xl shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10">
          <CreditCard size={120} />
        </div>
        <div className="relative z-10">
          <p className="text-slate-400 text-sm uppercase tracking-wider mb-1">Selected Card</p>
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
            <p className="text-xs text-slate-400">Phone: {cardUser?.phoneNumber || activeCard.phone || activeCard.phoneNumber || 'N/A'}</p>
            <p className="text-xs text-slate-400">Role: {cardUser?.role || activeCard.membership || 'MEMBER'}</p>
            <p className="text-xs text-slate-400">Status: {activeCard.status}</p>
            <p className="text-xs text-slate-400">Last Used: {activeCard.lastUsed || 'Never'}</p>
          </div>
        </div>
      </div>

      {/* Right side: actions and full transaction history for the selected card. */}
      <div className="xl:col-span-2 space-y-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          {successMsg && (
            <div className="mb-4 p-3 bg-green-50 text-green-700 rounded-lg flex items-center space-x-2">
              <Check size={18} />
              <span>{successMsg}</span>
            </div>
          )}

          <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
            <Plus className="mr-2 text-blue-600" size={20} />
            Quick Recharge
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {RECHARGE_PACKS.map((pack) => (
              <button
                key={pack.price}
                onClick={() => openRechargePrompt(pack)}
                className="p-4 border border-gray-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all text-left group"
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-gray-900 text-lg">Rs.{pack.price}</span>
                  {calculateBonusFromSettings(pack.price, settings).bonus > 0 && (
                    <span className="text-xs font-bold bg-green-100 text-green-700 px-2 py-1 rounded-full">
                      +{calculateBonusFromSettings(pack.price, settings).bonus} FREE
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-500 group-hover:text-blue-600">
                  Get {calculateBonusFromSettings(pack.price, settings).finalBalance} Tokens
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-gray-800 flex items-center">
              <History className="mr-2 text-blue-600" size={20} />
              Card History
            </h3>
            {isLoadingHistory && <Loader2 className="animate-spin text-blue-600" size={18} />}
          </div>

          {isLoadingHistory ? (
             <div className="flex flex-col items-center justify-center py-12 space-y-3">
               <Loader2 className="animate-spin text-blue-600" size={32} />
               <p className="text-sm text-gray-500 font-medium">Fetching card history...</p>
             </div>
          ) : cardHistory.length > 0 ? (
            <div className="space-y-3 max-h-[30rem] overflow-y-auto pr-1">
              {cardHistory.map((txn) => (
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
                    <span>Reference: {txn.paymentRef || 'N/A'}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No transaction history found for this card yet.</p>
          )}
        </div>

        {/* Nested confirmation modal used before executing quick recharge. */}
        {selectedPack && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40" onClick={closeRechargePrompt} />
            <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <button
                type="button"
                onClick={closeRechargePrompt}
                className="absolute right-4 top-4 text-gray-400 hover:text-gray-700"
              >
                <X size={20} />
              </button>

              <h4 className="text-xl font-bold text-gray-900">Confirm Quick Recharge</h4>
              <p className="mt-1 text-sm text-gray-500">Card: {activeCard.id}</p>

              <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Amount Paid</span>
                  <span className="font-bold text-gray-900">Rs.{selectedPack.price}</span>
                </div>
                <div className="mt-2 flex justify-between">
                  <span className="text-gray-600">Tokens Added</span>
                  <span className="font-bold text-blue-700">+{rechargePreview?.finalBalance || selectedPack.price}</span>
                </div>
                {(rechargePreview?.bonus || 0) > 0 && (
                  <div className="mt-2 flex justify-between">
                    <span className="text-gray-600">Bonus From Settings</span>
                    <span className="font-bold text-green-600">+{rechargePreview.bonus}</span>
                  </div>
                )}
              </div>

              <div className="mt-5">
                <label className="mb-2 block text-sm font-medium text-gray-700">Payment Method</label>
                <div className="flex gap-2">
                  {['CASH', 'UPI', 'CARD'].map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${
                        paymentMethod === method
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-gray-300 bg-white text-gray-700'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod !== 'CASH' && (
                <div className="mt-4">
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    {paymentMethod === 'CARD' ? 'Card Transaction ID (12 digits)' : 'UPI Reference (12 digits)'}
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={paymentRef}
                    onChange={(event) => setPaymentRef(normalizeReferenceDigits(event.target.value))}
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="123456789012"
                  />
                </div>
              )}

              {rechargeError && <p className="mt-3 text-sm text-red-500">{rechargeError}</p>}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={closeRechargePrompt}
                  className="flex-1 rounded-xl border border-gray-300 px-4 py-3 font-semibold text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmRecharge}
                  className="flex-1 rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white shadow-md hover:bg-blue-700"
                >
                  Confirm Recharge
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  </div>
</div>
  );
};

export default CardDetailsPanel;
