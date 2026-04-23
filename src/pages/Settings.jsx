import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Save, AlertTriangle, Plus, Trash2, Database, UserPlus, Search, UserCheck, Key, Layers } from 'lucide-react';
import {
  createArcadeRequest,
  createManagerRequest,
  deleteManagerRequest,
  getManagerDetailsRequest,
  updateAdminPasswordRequest,
  updateAdminUsernameRequest,
  updateArcadeRequest,
  updateManagerRequest,
  viewArcadesRequest
} from '../lib/api';
import { getDemoAdminData, saveDemoAdminData } from '../lib/demoAdmin';

const Settings = () => {
  const { settings, updateSettings, user, getExportData, clearDatabase, updateDemoSession } = useApp();
  // formData is a local editable copy of the persisted settings object.
  // This lets the user make multiple changes and save them together.
  const [formData, setFormData] = useState(settings);
  const [isDirty, setIsDirty] = useState(false);

  // Sync local form state if global settings are updated elsewhere
  React.useEffect(() => {
    setFormData(settings);
  }, [settings]);

  const [arcadeCreateForm, setArcadeCreateForm] = useState({ name: '', location: '' });
  const [managerCreateForm, setManagerCreateForm] = useState({ username: '', password: '', arcade_id: '', phone_number: '' });
  const [managerDetailsForm, setManagerDetailsForm] = useState({ username: '', id: '' });
  const [passwordForm, setPasswordForm] = useState({ username: '', new_password: '' });
  const [usernameForm, setUsernameForm] = useState({ username: '', new_username: '' });
  const [arcadeUpdateForm, setArcadeUpdateForm] = useState({ arcade_id: '', name: '', location: '' });
  const [managerDeleteForm, setManagerDeleteForm] = useState({ username: '' });
  const [managerUpdateForm, setManagerUpdateForm] = useState({ manager_id: '', username: '', phone_number: '' });
  const [adminApiError, setAdminApiError] = useState('');
  const [adminApiResult, setAdminApiResult] = useState(null);
  const [actionErrors, setActionErrors] = useState({});
  const [arcadeDirectory, setArcadeDirectory] = useState([]);
  const [selectedArcadeId, setSelectedArcadeId] = useState('');

  // The settings page is visible in navigation, but only admin users can edit it.
  // Non-admin users see an explanatory access-restricted state instead.
  if (user?.role !== 'admin') {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="mb-4 rounded-full bg-red-50 p-6">
          <AlertTriangle size={48} className="text-red-500" />
        </div>
        <h2 className="mb-2 text-2xl font-bold text-gray-800">Access Restricted</h2>
        <p className="max-w-md text-gray-500">
          Only the Super Administrator can modify system configuration and bonus rules.
          Please contact the administrator if you need changes.
        </p>
      </div>
    );
  }

  const isDemoAdmin = Boolean(user?.isDemo);
  const trimValue = (value) => String(value || '').trim();
  const normalizeKey = (value) => trimValue(value).toLowerCase();
  const sanitizeIdPart = (value) =>
    trimValue(value)
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'ITEM';

  const alertSuccess = (message) => {
    window.alert(message);
  };

  const normalizeArcadeRecord = (arcade, index = 0) => ({
    arcade_id: String(arcade?.arcade_id || arcade?.id || arcade?.arcadeId || `ARCADE-${index + 1}`),
    name: arcade?.name || arcade?.arcade_name || arcade?.arcade || `Arcade ${index + 1}`,
    location: arcade?.location || arcade?.arcade_location || arcade?.address || 'Not provided',
    ...arcade
  });

  const extractArcades = (payload) => {
    const candidates = Array.isArray(payload)
      ? payload
      : payload?.arcades || payload?.data || payload?.items || payload?.results || [];

    if (!Array.isArray(candidates)) {
      return [];
    }

    return candidates.map(normalizeArcadeRecord);
  };

  const selectedArcade = arcadeDirectory.find((arcade) => arcade.arcade_id === selectedArcadeId) || null;

  const syncArcadeDirectory = (updater) => {
    setArcadeDirectory((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (!selectedArcadeId && next[0]?.arcade_id) {
        setSelectedArcadeId(next[0].arcade_id);
      }
      return next;
    });
  };

  const createDemoArcadeAction = async () => {
    const name = trimValue(arcadeCreateForm.name);
    const location = trimValue(arcadeCreateForm.location);

    if (!name || !location) {
      throw new Error('Arcade name and location are required');
    }

    const data = getDemoAdminData();
    const existingIds = new Set(data.arcades.map((arcade) => arcade.arcade_id));
    const baseId = `ARC_${sanitizeIdPart(name)}`;
    let arcadeId = baseId;
    let counter = 2;

    while (existingIds.has(arcadeId)) {
      arcadeId = `${baseId}_${counter}`;
      counter += 1;
    }

    const arcade = {
      arcade_id: arcadeId,
      name,
      location
    };

    saveDemoAdminData({
      ...data,
      arcades: [arcade, ...data.arcades]
    });

    return {
      message: 'Arcade created successfully',
      arcade,
      arcades: [arcade, ...data.arcades]
    };
  };

  const viewDemoArcadesAction = async () => {
    const data = getDemoAdminData();
    return {
      message: 'Arcades loaded successfully',
      count: data.arcades.length,
      arcades: data.arcades.map(normalizeArcadeRecord)
    };
  };

  const updateDemoArcadeAction = async () => {
    const arcadeId = trimValue(arcadeUpdateForm.arcade_id);
    const name = trimValue(arcadeUpdateForm.name);
    const location = trimValue(arcadeUpdateForm.location);

    if (!arcadeId) {
      throw new Error('Arcade ID is required');
    }

    if (!name && !location) {
      throw new Error('Enter a new arcade name or location');
    }

    const data = getDemoAdminData();
    const arcadeIndex = data.arcades.findIndex((arcade) => arcade.arcade_id === arcadeId);

    if (arcadeIndex === -1) {
      throw new Error('Arcade not found');
    }

    const updatedArcade = {
      ...data.arcades[arcadeIndex],
      ...(name ? { name } : {}),
      ...(location ? { location } : {})
    };

    const nextArcades = [...data.arcades];
    nextArcades[arcadeIndex] = updatedArcade;

    saveDemoAdminData({
      ...data,
      arcades: nextArcades
    });

    return {
      message: 'Arcade updated successfully',
      arcade: updatedArcade,
      arcades: nextArcades
    };
  };

  const createDemoManagerAction = async () => {
    const username = trimValue(managerCreateForm.username);
    const password = trimValue(managerCreateForm.password);
    const arcadeId = trimValue(managerCreateForm.arcade_id);
    const phoneNumber = trimValue(managerCreateForm.phone_number);

    if (!username || !password || !arcadeId || !phoneNumber) {
      throw new Error('Username, password, arcade ID, and phone number are required');
    }

    const data = getDemoAdminData();
    const usernameTaken = [
      data.admin.username,
      data.employee.username,
      ...data.managers.map((manager) => manager.username)
    ].some((entry) => normalizeKey(entry) === normalizeKey(username));

    if (usernameTaken) {
      throw new Error('Username already exists');
    }

    const manager = {
      manager_id: String(Date.now()).slice(-6),
      username,
      password,
      arcade_id: arcadeId,
      phone_number: phoneNumber
    };

    saveDemoAdminData({
      ...data,
      managers: [manager, ...data.managers]
    });

    return {
      message: 'Manager created successfully',
      manager
    };
  };

  const getDemoManagerDetailsAction = async () => {
    const username = trimValue(managerDetailsForm.username);
    const managerId = trimValue(managerDetailsForm.id);

    if (!username && !managerId) {
      throw new Error('Enter a username or manager ID');
    }

    const data = getDemoAdminData();
    const manager = data.managers.find((entry) => {
      const usernameMatches = username ? normalizeKey(entry.username) === normalizeKey(username) : true;
      const idMatches = managerId ? String(entry.manager_id) === managerId : true;
      return usernameMatches && idMatches;
    });

    if (!manager) {
      throw new Error('Manager not found');
    }

    return {
      message: 'Manager details fetched successfully',
      manager
    };
  };

  const updateDemoUsernameAction = async () => {
    const currentUsername = trimValue(usernameForm.username);
    const newUsername = trimValue(usernameForm.new_username);

    if (!currentUsername || !newUsername) {
      throw new Error('Current username and new username are required');
    }

    const data = getDemoAdminData();
    const takenByOtherAccount = [
      data.admin.username,
      data.employee.username,
      ...data.managers.map((manager) => manager.username)
    ].some(
      (entry) =>
        normalizeKey(entry) === normalizeKey(newUsername) &&
        normalizeKey(entry) !== normalizeKey(currentUsername)
    );

    if (takenByOtherAccount) {
      throw new Error('New username already exists');
    }

    let updatedRecord = null;
    let nextData = { ...data };

    if (normalizeKey(data.admin.username) === normalizeKey(currentUsername)) {
      updatedRecord = {
        ...data.admin,
        username: newUsername
      };
      nextData = {
        ...nextData,
        admin: updatedRecord
      };
      if (normalizeKey(user?.username) === normalizeKey(currentUsername)) {
        updateDemoSession({ username: newUsername });
      }
    } else if (normalizeKey(data.employee.username) === normalizeKey(currentUsername)) {
      updatedRecord = {
        ...data.employee,
        username: newUsername
      };
      nextData = {
        ...nextData,
        employee: updatedRecord
      };
    } else {
      const managerIndex = data.managers.findIndex(
        (manager) => normalizeKey(manager.username) === normalizeKey(currentUsername)
      );

      if (managerIndex === -1) {
        throw new Error('Username not found');
      }

      updatedRecord = {
        ...data.managers[managerIndex],
        username: newUsername
      };

      const nextManagers = [...data.managers];
      nextManagers[managerIndex] = updatedRecord;
      nextData = {
        ...nextData,
        managers: nextManagers
      };
    }

    saveDemoAdminData(nextData);

    return {
      message: 'Username updated successfully',
      account: updatedRecord
    };
  };

  const updateDemoPasswordAction = async () => {
    const targetUsername = trimValue(passwordForm.username);
    const newPassword = trimValue(passwordForm.new_password);

    if (!targetUsername || !newPassword) {
      throw new Error('Username and new password are required');
    }

    const data = getDemoAdminData();
    let updatedRecord = null;
    let nextData = { ...data };

    if (normalizeKey(data.admin.username) === normalizeKey(targetUsername)) {
      updatedRecord = {
        ...data.admin,
        password: newPassword
      };
      nextData = {
        ...nextData,
        admin: updatedRecord
      };
    } else if (normalizeKey(data.employee.username) === normalizeKey(targetUsername)) {
      updatedRecord = {
        ...data.employee,
        password: newPassword
      };
      nextData = {
        ...nextData,
        employee: updatedRecord
      };
    } else {
      const managerIndex = data.managers.findIndex(
        (manager) => normalizeKey(manager.username) === normalizeKey(targetUsername)
      );

      if (managerIndex === -1) {
        throw new Error('Username not found');
      }

      updatedRecord = {
        ...data.managers[managerIndex],
        password: newPassword
      };

      const nextManagers = [...data.managers];
      nextManagers[managerIndex] = updatedRecord;
      nextData = {
        ...nextData,
        managers: nextManagers
      };
    }

    saveDemoAdminData(nextData);

    return {
      message: 'Password updated successfully',
      account: {
        ...updatedRecord,
        password: '********'
      }
    };
  };

  const handleChange = (field, value) => {
    // Generic field writer for top-level settings values.
    setFormData((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
  };

  const handleRuleChange = (id, field, value) => {
    // Update exactly one bonus rule inside the editable local form state.
    const newRules = formData.bonusRules.map((rule) =>
      rule.id === id ? { ...rule, [field]: value } : rule
    );
    handleChange('bonusRules', newRules);
  };

  // normalizeRulesForSave delays strict cleanup until save time.
  // This is important for a good typing experience in number inputs,
  // especially for range-end fields where the user may type multiple digits.
  const normalizeRulesForSave = (rules) =>
    rules.map((rule) => {
      const minAmount = Math.max(0, parseInt(rule.minAmount, 10) || 0);
      const rawMax = rule.maxAmount;
      const maxAmount =
        rawMax === '' || rawMax == null
          ? ''
          : Math.max(minAmount, parseInt(rawMax, 10) || minAmount);

      return {
        ...rule,
        minAmount,
        maxAmount,
        bonusValue: parseInt(rule.bonusValue, 10) || 0
      };
    });

  const addRule = () => {
    // New bonus rules start from the currently configured minimum issue amount by default.
    const newRule = {
      id: Date.now(),
      minAmount: formData.minIssueAmount || 0,
      maxAmount: '',
      bonusType: 'FIXED',
      bonusValue: 0
    };
    handleChange('bonusRules', [...formData.bonusRules, newRule]);
  };

  const deleteRule = (id) => {
    handleChange('bonusRules', formData.bonusRules.filter((rule) => rule.id !== id));
  };

  const handleSave = () => {
    // Settings are normalized before persistence so the data layer receives
    // a clean, policy-compliant shape every time.
    updateSettings({
      ...formData,
      minIssueAmount: Math.max(0, parseInt(formData.minIssueAmount, 10) || 0),
      bonusRules: normalizeRulesForSave(formData.bonusRules)
    });
    setIsDirty(false);
  };

  const token = user?.token;
  const runAdminAction = async ({ request, demoRequest, fallbackMessage, successMessage, resetForm, errorKey, onSuccess }) => {
    try {
      if (errorKey) {
        setActionErrors((prev) => ({ ...prev, [errorKey]: '' }));
      } else {
        setAdminApiError('');
      }
      const action = isDemoAdmin && demoRequest ? demoRequest : request;
      const result = await action();
      setAdminApiResult(result);
      onSuccess?.(result);
      if (typeof resetForm === 'function') {
        resetForm();
      }
      if (successMessage) {
        alertSuccess(successMessage);
      }
    } catch (error) {
      setAdminApiResult(null);
      if (errorKey) {
        setActionErrors((prev) => ({ ...prev, [errorKey]: error.message || fallbackMessage }));
      } else {
        setAdminApiError(error.message || fallbackMessage);
      }
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">System Configuration</h2>
          <p className="text-gray-500">Manage new card issue rules and promotional bonuses.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={!isDirty}
          className={`flex items-center space-x-2 rounded-lg px-6 py-2 font-bold transition-colors ${
            isDirty
              ? 'bg-indigo-600 text-white shadow-md hover:bg-indigo-700'
              : 'cursor-not-allowed bg-gray-200 text-gray-400'
          }`}
        >
          <Save size={20} />
          <span>Save Changes</span>
        </button>
      </div>

      {/* General system constraints that affect card issue behavior globally. */}
      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <h3 className="mb-4 flex items-center text-lg font-bold text-gray-800">
          <span className="mr-3 h-6 w-1 rounded-full bg-blue-500"></span>
          General Constraints
        </h3>
        <div className="grid grid-cols-1 gap-6">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Minimum New Card Amount (Rs.)
            </label>
            <p className="mb-2 text-xs text-gray-500">
              Admin can choose the minimum amount required while issuing a new card.
            </p>
            <input
              type="number"
              min="0"
              value={formData.minIssueAmount}
              onChange={(e) => handleChange('minIssueAmount', e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-3 font-mono text-lg outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* 
        Bonus Rules:
        Admin defines recharge / issue bonus slabs by amount range.
        These rules are consumed by the shared pricing helper used across the app.
      */}
      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="flex items-center text-lg font-bold text-gray-800">
              <span className="mr-3 h-6 w-1 rounded-full bg-green-500"></span>
              Promotional Bonus Rules
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Admin can set bonus slabs by amount range using any custom start and end values.
            </p>
          </div>
          <button
            onClick={addRule}
            className="flex items-center space-x-1 rounded-lg bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-100"
          >
            <Plus size={16} />
            <span>Add Rule</span>
          </button>
        </div>

        <div className="space-y-4">
          {formData.bonusRules.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 py-8 text-center">
              <p className="text-gray-500">No active promotion rules.</p>
              <p className="text-sm text-gray-400">
                Cards will be issued and recharged with balance exactly equal to paid amount.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-gray-100 bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase text-gray-500">Range Start</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase text-gray-500">Range End</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase text-gray-500">Bonus Logic</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase text-gray-500">Value</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {formData.bonusRules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          value={rule.minAmount}
                          onChange={(e) => handleRuleChange(rule.id, 'minAmount', e.target.value)}
                          className="w-32 rounded border border-gray-300 p-2 outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          value={rule.maxAmount ?? ''}
                          onChange={(e) => handleRuleChange(rule.id, 'maxAmount', e.target.value)}
                          className="w-32 rounded border border-gray-300 p-2 outline-none focus:ring-2 focus:ring-indigo-500"
                          placeholder="No limit"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={rule.bonusType}
                          onChange={(e) => handleRuleChange(rule.id, 'bonusType', e.target.value)}
                          className="rounded border border-gray-300 bg-white p-2 outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="FIXED">Fixed Bonus Amount</option>
                          <option value="PERCENTAGE">Percentage (%)</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            value={rule.bonusValue}
                            onChange={(e) => handleRuleChange(rule.id, 'bonusValue', parseInt(e.target.value, 10) || 0)}
                            className="w-24 rounded border border-gray-300 p-2 outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <span className="text-sm text-gray-500">
                            {rule.bonusType === 'FIXED' ? 'Tokens' : '%'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => deleteRule(rule.id)}
                          className="rounded p-2 text-red-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
            <strong>How it works:</strong> The system checks which configured amount range matches the paid amount,
            then applies that bonus automatically during recharge and new card issue.
            <ul className="ml-5 mt-1 list-disc space-y-1 text-blue-700">
              <li>Example: Rs.500 to Rs.1499, Fixed Bonus 100: Pay 1200 gives 1300 tokens.</li>
              <li>Example: Rs.2000 to Rs.4999, 20% Bonus: Pay 2000 gives 2400 tokens.</li>
              <li>Leave Range End blank if the rule should continue without an upper cap.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Utility actions for exporting data. */}
      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <h3 className="mb-4 flex items-center text-lg font-bold text-gray-800">
          <span className="mr-3 h-6 w-1 rounded-full bg-purple-500"></span>
          Data Management
        </h3>
        <div className="grid grid-cols-1 gap-4">
          <button
            onClick={() => {
              const data = getExportData();
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `rfid_export_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
            }}
            className="flex w-full items-center justify-center rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 font-medium text-gray-700 transition-colors hover:bg-gray-100"
          >
            <Database size={18} className="mr-2" /> Export Data (JSON)
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-8">
        <div className="border-b border-slate-100 pb-4">
           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 mb-2">
             <UserCheck size={12} className="mr-1" /> ADMIN PANEL TOOLS
           </span>
          <h3 className="text-xl font-bold text-slate-900">Admin Backend Actions</h3>
          <p className="mt-1 text-sm text-slate-500">Backend-doc actions are grouped by task so another admin or manager can quickly find what they need: arcade setup, manager account maintenance, and machine lookup.</p>
        </div>

        {adminApiError && <p className="text-sm text-red-500 font-medium p-3 bg-red-50 rounded-lg border border-red-100">{adminApiError}</p>}

        {/* Arcade Controls Section */}
        <div className="space-y-4">
          <h4 className="text-lg font-bold text-slate-800">Arcade Controls</h4>
          <p className="text-sm text-slate-500">Create, review, and update arcade records from one place.</p>
          
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Create Arcade Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6 flex flex-col">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
                  <Plus size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">Create Arcade</h4>
                  <p className="text-[10px] text-slate-500 leading-tight">Add a new arcade with the basic name and location fields from the backend docs.</p>
                </div>
              </div>
              <div className="space-y-3 flex-grow">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Arcade Name</label>
                  <input type="text" value={arcadeCreateForm.name} onChange={(e) => setArcadeCreateForm((prev) => ({ ...prev, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-indigo-500/20" placeholder="Enter arcade name" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Location</label>
                  <input type="text" value={arcadeCreateForm.location} onChange={(e) => setArcadeCreateForm((prev) => ({ ...prev, location: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-indigo-500/20" placeholder="Enter arcade location" />
                </div>
              </div>
              <button
                onClick={() => runAdminAction({
                  request: () => createArcadeRequest(token, arcadeCreateForm),
                  demoRequest: createDemoArcadeAction,
                  fallbackMessage: 'Unable to create arcade',
                  successMessage: 'Arcade created successfully',
                  resetForm: () => setArcadeCreateForm({ name: '', location: '' }),
                  errorKey: 'arcadeCreate',
                  onSuccess: (result) => {
                    const nextArcades = extractArcades(result);
                    if (nextArcades.length > 0) {
                      syncArcadeDirectory(nextArcades);
                      setSelectedArcadeId(nextArcades[0].arcade_id);
                    } else if (result?.arcade) {
                      const createdArcade = normalizeArcadeRecord(result.arcade);
                      syncArcadeDirectory((prev) => [createdArcade, ...prev.filter((item) => item.arcade_id !== createdArcade.arcade_id)]);
                      setSelectedArcadeId(createdArcade.arcade_id);
                    }
                  }
                })}
                className="w-full rounded-xl bg-indigo-600 py-3 text-white font-bold text-sm shadow-lg shadow-indigo-600/20 hover:bg-indigo-700 transition-all active:scale-[0.98]"
              >
                Create Arcade
              </button>
              {actionErrors.arcadeCreate && (
                <p className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                  {actionErrors.arcadeCreate}
                </p>
              )}
            </div>

            {/* View Arcades Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6 flex flex-col">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-slate-100 rounded-xl text-slate-600">
                  <Database size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">View Arcades</h4>
                  <p className="text-[10px] text-slate-500 leading-tight">Load the full arcade list for the current admin from the backend.</p>
                </div>
              </div>
              <div className="flex-grow flex items-center justify-center p-4">
                {arcadeDirectory.length === 0 ? (
                  <p className="text-center text-xs text-slate-400">No filters are required for this doc endpoint. Use it whenever you need a quick synced arcade list.</p>
                ) : (
                  <div className="w-full space-y-3">
                    <div className="max-h-40 space-y-2 overflow-auto pr-1">
                      {arcadeDirectory.map((arcade) => (
                        <button
                          key={arcade.arcade_id}
                          type="button"
                          onClick={() => {
                            setSelectedArcadeId(arcade.arcade_id);
                            setArcadeUpdateForm((prev) => ({ ...prev, arcade_id: arcade.arcade_id }));
                          }}
                          className={`w-full rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors ${
                            selectedArcadeId === arcade.arcade_id
                              ? 'border-slate-800 bg-slate-800 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {arcade.name}
                        </button>
                      ))}
                    </div>
                    {selectedArcade && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs text-slate-600">
                        <p><span className="font-bold text-slate-800">Arcade ID:</span> {selectedArcade.arcade_id}</p>
                        <p><span className="font-bold text-slate-800">Name:</span> {selectedArcade.name}</p>
                        <p><span className="font-bold text-slate-800">Location:</span> {selectedArcade.location}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <button
                onClick={() => runAdminAction({
                  request: () => viewArcadesRequest(token),
                  demoRequest: viewDemoArcadesAction,
                  fallbackMessage: 'Unable to fetch arcades',
                  successMessage: 'Arcades loaded successfully',
                  errorKey: 'arcadeView',
                  onSuccess: (result) => {
                    const nextArcades = extractArcades(result);
                    syncArcadeDirectory(nextArcades);
                    setSelectedArcadeId((current) => {
                      if (nextArcades.some((arcade) => arcade.arcade_id === current)) {
                        return current;
                      }
                      return nextArcades[0]?.arcade_id || '';
                    });
                  }
                })}
                className="w-full rounded-xl bg-slate-800 py-3 text-white font-bold text-sm shadow-lg shadow-slate-800/20 hover:bg-slate-900 transition-all active:scale-[0.98]"
              >
                View Arcades
              </button>
              {actionErrors.arcadeView && (
                <p className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                  {actionErrors.arcadeView}
                </p>
              )}
            </div>

            {/* Update Arcade Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6 flex flex-col">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-amber-50 rounded-xl text-amber-600">
                  <Save size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">Update Arcade</h4>
                  <p className="text-[10px] text-slate-500 leading-tight">Change an arcade's name, location, or both with the arcade id from the docs.</p>
                </div>
              </div>
              <div className="space-y-3 flex-grow">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Arcade ID</label>
                  <input type="text" value={arcadeUpdateForm.arcade_id} onChange={(e) => setArcadeUpdateForm((prev) => ({ ...prev, arcade_id: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-amber-500/20" placeholder="Enter arcade id" />
                  <p className="text-[9px] text-slate-400 mt-1">Required path value</p>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">New Arcade Name</label>
                  <input type="text" value={arcadeUpdateForm.name} onChange={(e) => setArcadeUpdateForm((prev) => ({ ...prev, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-amber-500/20" placeholder="Leave blank if unchanged" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">New Location</label>
                  <input type="text" value={arcadeUpdateForm.location} onChange={(e) => setArcadeUpdateForm((prev) => ({ ...prev, location: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-amber-500/20" placeholder="Leave blank if unchanged" />
                </div>
              </div>
              <button
                onClick={() => runAdminAction({
                  request: () => updateArcadeRequest(token, arcadeUpdateForm),
                  demoRequest: updateDemoArcadeAction,
                  fallbackMessage: 'Unable to update arcade',
                  successMessage: 'Arcade updated successfully',
                  resetForm: () => setArcadeUpdateForm({ arcade_id: '', name: '', location: '' }),
                  errorKey: 'arcadeUpdate',
                  onSuccess: (result) => {
                    const nextArcades = extractArcades(result);
                    if (nextArcades.length > 0) {
                      syncArcadeDirectory(nextArcades);
                    } else if (result?.arcade) {
                      const updatedArcade = normalizeArcadeRecord(result.arcade);
                      syncArcadeDirectory((prev) => prev.map((item) => (
                        item.arcade_id === updatedArcade.arcade_id ? updatedArcade : item
                      )));
                    }
                    if (result?.arcade?.arcade_id) {
                      setSelectedArcadeId(result.arcade.arcade_id);
                    }
                  }
                })}
                className="w-full rounded-xl bg-amber-500 py-3 text-white font-bold text-sm shadow-lg shadow-amber-500/20 hover:bg-amber-600 transition-all active:scale-[0.98]"
              >
                Update Arcade
              </button>
              {actionErrors.arcadeUpdate && (
                <p className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                  {actionErrors.arcadeUpdate}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-slate-100">
          <h4 className="text-lg font-bold text-slate-800 mb-4">Manager Account Tools</h4>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-4">
            {/* Create Manager Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6 flex flex-col">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                  <UserPlus size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">Create Manager</h4>
                  <p className="text-[10px] text-slate-500 leading-tight">Create a manager under a selected arcade with the required account details.</p>
                </div>
              </div>
              <div className="space-y-3 flex-grow">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Username</label>
                  <input type="text" value={managerCreateForm.username} onChange={(e) => setManagerCreateForm((prev) => ({ ...prev, username: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Enter username" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Password</label>
                  <input type="password" value={managerCreateForm.password} onChange={(e) => setManagerCreateForm((prev) => ({ ...prev, password: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Enter password" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Arcade ID</label>
                  <input type="text" value={managerCreateForm.arcade_id} onChange={(e) => setManagerCreateForm((prev) => ({ ...prev, arcade_id: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Assign arcade id" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Phone Number</label>
                  <input type="text" value={managerCreateForm.phone_number} onChange={(e) => setManagerCreateForm((prev) => ({ ...prev, phone_number: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-emerald-500/20" placeholder="Enter phone number" />
                </div>
              </div>
              <button
                onClick={() => runAdminAction({
                  request: () => createManagerRequest(token, managerCreateForm),
                  demoRequest: createDemoManagerAction,
                  fallbackMessage: 'Unable to create manager',
                  successMessage: 'Manager created successfully',
                  resetForm: () => setManagerCreateForm({ username: '', password: '', arcade_id: '', phone_number: '' })
                })}
                className="w-full rounded-xl bg-emerald-500 py-3 text-white font-bold text-sm shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-all active:scale-[0.98]"
              >
                Create Manager
              </button>
            </div>

            {/* Manager Details Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6 flex flex-col">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
                  <Search size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">Manager Details</h4>
                  <p className="text-[10px] text-slate-500 leading-tight">Search by username, manager id, or use both when you want a precise match.</p>
                </div>
              </div>
              <div className="space-y-3 flex-grow">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Username</label>
                  <input type="text" value={managerDetailsForm.username} onChange={(e) => setManagerDetailsForm((prev) => ({ ...prev, username: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-blue-500/20" placeholder="Optional username" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Manager ID</label>
                  <input type="number" value={managerDetailsForm.id} onChange={(e) => setManagerDetailsForm((prev) => ({ ...prev, id: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-blue-500/20" placeholder="Optional manager id" />
                </div>
              </div>
              <button
                onClick={() => runAdminAction({
                  request: () => getManagerDetailsRequest(token, {
                    username: managerDetailsForm.username || undefined,
                    id: managerDetailsForm.id || undefined
                  }),
                  demoRequest: getDemoManagerDetailsAction,
                  fallbackMessage: 'Unable to fetch manager details',
                  successMessage: 'Manager details loaded successfully'
                })}
                className="w-full rounded-xl bg-blue-500 py-3 text-white font-bold text-sm shadow-lg shadow-blue-500/20 hover:bg-blue-600 transition-all active:scale-[0.98]"
              >
                Fetch Details
              </button>
            </div>

            {/* Update Username Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6 flex flex-col">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-cyan-50 rounded-xl text-cyan-600">
                  <UserCheck size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">Update Username</h4>
                  <p className="text-[10px] text-slate-500 leading-tight">Rename an existing account while keeping the manager under the same record.</p>
                </div>
              </div>
              <div className="space-y-3 flex-grow">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Current Username</label>
                  <input type="text" value={usernameForm.username} onChange={(e) => setUsernameForm((prev) => ({ ...prev, username: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-cyan-500/20" placeholder="Enter current username" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">New Username</label>
                  <input type="text" value={usernameForm.new_username} onChange={(e) => setUsernameForm((prev) => ({ ...prev, new_username: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-cyan-500/20" placeholder="Enter new username" />
                </div>
              </div>
              <button
                onClick={() => runAdminAction({
                  request: () => updateAdminUsernameRequest(token, usernameForm),
                  demoRequest: updateDemoUsernameAction,
                  fallbackMessage: 'Unable to update username',
                  successMessage: 'Username updated successfully',
                  resetForm: () => setUsernameForm({ username: '', new_username: '' })
                })}
                className="w-full rounded-xl bg-cyan-600 py-3 text-white font-bold text-sm shadow-lg shadow-cyan-600/20 hover:bg-cyan-700 transition-all active:scale-[0.98]"
              >
                Update Username
              </button>
            </div>

            {/* Update Password Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6 flex flex-col">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-rose-50 rounded-xl text-rose-600">
                  <Key size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">Update Password</h4>
                  <p className="text-[10px] text-slate-500 leading-tight">Reset a manager or admin password using the exact query fields from the docs.</p>
                </div>
              </div>
              <div className="space-y-3 flex-grow">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">Username</label>
                  <input type="text" value={passwordForm.username} onChange={(e) => setPasswordForm((prev) => ({ ...prev, username: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-rose-500/20" placeholder="Enter username" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-1">New Password</label>
                  <input type="password" value={passwordForm.new_password} onChange={(e) => setPasswordForm((prev) => ({ ...prev, new_password: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:bg-white transition-all outline-none focus:ring-2 focus:ring-rose-500/20" placeholder="Enter new password" />
                </div>
              </div>
              <button
                onClick={() => runAdminAction({
                  request: () => updateAdminPasswordRequest(token, passwordForm),
                  demoRequest: updateDemoPasswordAction,
                  fallbackMessage: 'Unable to update password',
                  successMessage: 'Password updated successfully',
                  resetForm: () => setPasswordForm({ username: '', new_password: '' })
                })}
                className="w-full rounded-xl bg-rose-500 py-3 text-white font-bold text-sm shadow-lg shadow-rose-500/20 hover:bg-rose-600 transition-all active:scale-[0.98]"
              >
                Update Password
              </button>
            </div>
          </div>
        </div>

        {adminApiResult && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">Admin API Response</p>
              <button onClick={() => setAdminApiResult(null)} className="text-[10px] font-bold text-slate-400 hover:text-slate-600">CLEAR</button>
            </div>
            <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-white border border-slate-200 p-4 text-[11px] font-mono text-slate-600 leading-relaxed shadow-inner">
              {JSON.stringify(adminApiResult, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

export default Settings;
