const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const request = async (endpoint, options = {}) => {
  const { method = 'GET', body, token } = options;

  const headers = {
    'Content-Type': 'application/json'
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};

export const loginUser = (credentials) =>
  request('/api/v1/auth/login', {
    method: 'POST',
    body: credentials
  });

export const registerUser = (payload) =>
  request('/api/v1/auth/register', {
    method: 'POST',
    body: payload
  });

export const fetchHubs = () => request('/api/v1/hubs');

export const bookParcel = (payload, token) =>
  request('/api/v1/parcels', {
    method: 'POST',
    body: payload,
    token
  });

export const fetchMyParcels = (token) =>
  request('/api/v1/parcels/my', {
    method: 'GET',
    token
  });

export const fetchAllParcels = (token) =>
  request('/api/v1/parcels', {
    method: 'GET',
    token
  });

export const cancelParcel = (parcelIdOrTracking, token) =>
  request(`/api/v1/parcels/${encodeURIComponent(parcelIdOrTracking)}/cancel`, {
    method: 'PATCH',
    token
  });

export const updateParcelStatus = (parcelIdOrTracking, status, token) =>
  request(`/api/v1/parcels/${encodeURIComponent(parcelIdOrTracking)}/status`, {
    method: 'PATCH',
    body: { status },
    token
  });

export const updateHubStatus = (hubId, isOperational, token) =>
  request(`/api/v1/hubs/${encodeURIComponent(hubId)}`, {
    method: 'PATCH',
    body: { isOperational },
    token
  });

