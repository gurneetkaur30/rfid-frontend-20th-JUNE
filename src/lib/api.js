const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

const toQueryString = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, value);
    }
  });
  const query = search.toString();
  return query ? `?${query}` : '';
};

const buildHeaders = (token, extraHeaders = {}) => {
  const headers = {
    Accept: 'application/json',
    ...extraHeaders
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
};

const parseJsonSafely = async (response) => {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }

  try {
    return await response.json();
  } catch {
    return null;
  }
};

export const decodeJwtPayload = (token) => {
  try {
    const [, payload] = String(token || '').split('.');
    if (!payload) return null;
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    return JSON.parse(window.atob(padded));
  } catch {
    return null;
  }
};

export const apiRequest = async (path, options = {}) => {
  const {
    token,
    method = 'GET',
    data,
    headers,
    form = false
  } = options;

  const requestHeaders = buildHeaders(
    token,
    form
      ? headers
      : {
          'Content-Type': 'application/json',
          ...headers
        }
  );

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body:
        data == null
          ? undefined
          : form
            ? new URLSearchParams(data).toString()
            : JSON.stringify(data)
    });
  } catch (error) {
    throw new Error('Backend error. Please check backend/database logs.');
  }

  const payload = await parseJsonSafely(response);
  if (!response.ok) {
    const detail = payload?.detail;
    const baseMessage = Array.isArray(detail)
      ? detail.map((item) => item?.msg).filter(Boolean).join(', ')
      : detail || payload?.message || `Request failed with status ${response.status}`;
    const message = response.status >= 500
      ? `${baseMessage}. Backend error. Please check backend/database logs.`
      : baseMessage;
    throw new Error(message);
  }

  return payload;
};

export const loginRequest = (username, password) =>
  apiRequest('/token', {
    method: 'POST',
    form: true,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    data: {
      username,
      password
    }
  });

const compactPayload = (payload = {}) =>
  Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );

const tryRequestVariants = async (variants = []) => {
  let lastError;

  for (const run of variants) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error('Request failed');
};

export const createManagerCardRequest = (token, payload) =>
  apiRequest('/manager/create_card', {
    method: 'POST',
    token,
    data: payload
  });

export const createStaffCardRequest = (token, payload) =>
  apiRequest('/manager/create_card_staff', {
    method: 'POST',
    token,
    data: payload
  });

export const getManagerCardRequest = (token, cardId) =>
  apiRequest(`/manager/view_card/${encodeURIComponent(cardId)}`, {
    token
  });

export const getAllManagerCardsRequest = (token, params) =>
  apiRequest(`/manager/view_all_cards${toQueryString(params)}`, {
    token
  });

export const rechargeManagerCardRequest = (token, payload) =>
  tryRequestVariants([
    () => apiRequest('/manager/recharge', {
      method: 'PUT',
      token,
      data: compactPayload(payload)
    }),
    () => apiRequest('/manager/recharge', {
      method: 'PUT',
      token,
      form: true,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: compactPayload(payload)
    }),
    () => apiRequest(`/manager/recharge${toQueryString(compactPayload(payload))}`, {
      method: 'PUT',
      token
    })
  ]);

const buildRefundPayload = (payload = {}) => {
  const cardId = payload?.card_id ?? payload?.card_uid ?? payload?.cardId ?? payload?.card ?? '';
  const refundAmount = payload?.refund_amount ?? payload?.amount ?? payload?.refundAmount ?? payload?.refund_tokens;
  const reason = payload?.reason ?? payload?.refund_reason ?? payload?.refundReason ?? '';

  return compactPayload({
    card_id: cardId,
    refund_amount: refundAmount,
    tokens_to_deduct: payload?.tokens_to_deduct ?? refundAmount,
    reason
  });
};

export const refundManagerCardRequest = (token, payload) =>
  tryRequestVariants([
    () => apiRequest('/manager/refund', {
      method: 'PUT',
      token,
      data: buildRefundPayload(payload)
    }),
    () => apiRequest('/manager/refund', {
      method: 'PUT',
      token,
      form: true,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: buildRefundPayload(payload)
    }),
    () => apiRequest(`/manager/refund${toQueryString(buildRefundPayload(payload))}`, {
      method: 'PUT',
      token
    })
  ]);

export const deleteManagerCardRequest = (token, cardId) =>
  apiRequest(`/manager/cards/${encodeURIComponent(cardId)}`, {
    method: 'DELETE',
    token
  });

export const replaceManagerCardRequest = (token, payload) =>
  apiRequest('/manager/cards/replace', {
    method: 'POST',
    token,
    data: payload
  }).catch((error) => {
    if (!String(error?.message || '').toLowerCase().includes('validate credentials')) {
      throw error;
    }

    return apiRequest('/manager/replace_card', {
      method: 'POST',
      token,
      data: payload
    });
  });

export const createMachineRequest = (token, payload) =>
  apiRequest('/admin/new_machine', {
    method: 'POST',
    token,
    data: compactPayload({
      id: payload?.id,
      name: payload?.name,
      status: payload?.status,
      cost_per_play: payload?.cost_per_play,
      arcade_id: payload?.arcade_id,
      ip_address: payload?.ip_address
    })
  });

export const updateMachineStatusRequest = (token, machineId, payload) =>
  apiRequest(`/manager/${encodeURIComponent(machineId)}/status`, {
    method: 'PATCH',
    token,
    data: compactPayload({
      new_status: payload?.new_status
    })
  });

export const createArcadeRequest = (token, payload) =>
  tryRequestVariants([
    () => apiRequest('/admin/create-arcade', {
      method: 'POST',
      token,
      data: compactPayload({
        ...payload,
        name: payload?.name,
        location: payload?.location,
        arcade_name: payload?.name,
        arcade_location: payload?.location
      })
    }),
    () => apiRequest('/admin/create-arcade', {
      method: 'POST',
      token,
      form: true,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: compactPayload({
        name: payload?.name,
        location: payload?.location,
        arcade_name: payload?.name,
        arcade_location: payload?.location
      })
    }),
    () => apiRequest(`/admin/create-arcade${toQueryString(compactPayload({
      name: payload?.name,
      location: payload?.location,
      arcade_name: payload?.name,
      arcade_location: payload?.location
    }))}`, {
      method: 'POST',
      token
    })
  ]);

export const createManagerRequest = (token, payload) =>
  tryRequestVariants([
    () => apiRequest('/admin/create_manager', {
      method: 'POST',
      token,
      data: compactPayload(payload)
    }),
    () => apiRequest('/admin/create_manager', {
      method: 'POST',
      token,
      form: true,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: compactPayload(payload)
    }),
    () => apiRequest(`/admin/create_manager${toQueryString(compactPayload(payload))}`, {
      method: 'POST',
      token
    })
  ]);

export const getManagerDetailsRequest = (token, params) =>
  apiRequest(`/admin/manager_details${toQueryString(params)}`, {
    token
  });

export const updateAdminPasswordRequest = (token, payload) =>
  tryRequestVariants([
    () => apiRequest('/admin/update-password', {
      method: 'POST',
      token,
      data: compactPayload(payload)
    }),
    () => apiRequest('/admin/update-password', {
      method: 'POST',
      token,
      form: true,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: compactPayload(payload)
    }),
    () => apiRequest(`/admin/update-password${toQueryString(compactPayload(payload))}`, {
      method: 'POST',
      token
    })
  ]);

export const updateAdminUsernameRequest = (token, payload) =>
  tryRequestVariants([
    () => apiRequest('/admin/update-username', {
      method: 'POST',
      token,
      data: compactPayload(payload)
    }),
    () => apiRequest('/admin/update-username', {
      method: 'POST',
      token,
      form: true,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: compactPayload(payload)
    }),
    () => apiRequest(`/admin/update-username${toQueryString(compactPayload(payload))}`, {
      method: 'POST',
      token
    })
  ]);

export const viewArcadesRequest = (token) =>
  apiRequest('/admin/view-arcades', {
    token
  });

export const updateArcadeRequest = (token, payload) => {
  const normalizedPayload = compactPayload({
    ...payload,
    name: payload?.name,
    location: payload?.location,
    arcade_name: payload?.name,
    arcade_location: payload?.location
  });
  const arcadeId = payload?.arcade_id;

  return tryRequestVariants([
    () => apiRequest(`/admin/update-arcade${toQueryString({ arcade_id: arcadeId })}`, {
      method: 'PUT',
      token,
      data: normalizedPayload
    }),
    () => apiRequest(`/admin/update-arcade/${encodeURIComponent(arcadeId || '')}`, {
      method: 'PUT',
      token,
      data: normalizedPayload
    }),
    () => apiRequest(`/admin/update-arcade${toQueryString({ arcade_id: arcadeId })}`, {
      method: 'PUT',
      token,
      form: true,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: normalizedPayload
    }),
    () => apiRequest(`/admin/update-arcade/${encodeURIComponent(arcadeId || '')}`, {
      method: 'PUT',
      token,
      form: true,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      data: normalizedPayload
    })
  ]);
};

export const deleteManagerRequest = (token, payload) =>
  apiRequest(
    `/admin/delete-manager/${encodeURIComponent(payload?.manager_id || payload?.username || '')}${toQueryString({ username: payload?.username })}`,
    {
      method: 'DELETE',
      token
    }
  );

export const updateManagerRequest = (token, payload) => {
  return apiRequest('/admin/update-manager', {
    method: 'PUT',
    token,
    data: payload
  });
};

export const getMachineDetailsRequest = (token, name) =>
  apiRequest(`/admin/machine_details${toQueryString({ name })}`, {
    token
  });

export const getAllMachinesRequest = (token, period = 'today') =>
  apiRequest(`/manager/machines/${encodeURIComponent(period)}`, {
    token
  });

export const getPunchHistoryRequest = (token, params) =>
  apiRequest(`/analytics/punch-history${toQueryString(params)}`, {
    token
  });

export const getRechargeHistoryRequest = (token, params) =>
  apiRequest(`/analytics/recharge-history${toQueryString(params)}`, {
    token
  });

export const getCardStatusRequest = (token, cardId) =>
  apiRequest(`/ops/card-status/${encodeURIComponent(cardId)}`, {
    token
  });

export const punchRequest = (payload) =>
  apiRequest('/ops/punch', {
    method: 'POST',
    data: payload
  });

export const heartbeatRequest = (token, payload) =>
  apiRequest('/ops/heartscan2', {
    method: 'POST',
    token,
    data: payload
  });

export const getHomeRequest = () =>
  apiRequest('/', {});

export const getHealthRequest = () =>
  apiRequest('/health', {});

export const getDashboardSummaryRequest = (token, params) =>
  apiRequest(`/analytics/dashboard-summary${toQueryString(params)}`, {
    token
  });

export const getRevenueTrendsRequest = (token, params) =>
  apiRequest(`/analytics/revenue-trends${toQueryString(params)}`, {
    token
  });

export const getAnalyticsLogsRequest = (token, params) =>
  apiRequest(`/analytics/logs${toQueryString(params)}`, {
    token
  });

export { API_BASE_URL };
