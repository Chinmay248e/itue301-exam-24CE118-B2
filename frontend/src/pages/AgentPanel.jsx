import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  fetchAllParcels,
  fetchHubs,
  updateHubStatus,
  updateParcelStatus
} from '../services/api';

const NEXT_STATUS = {
  booked: 'in-transit',
  'in-transit': 'out-for-delivery',
  'out-for-delivery': 'delivered'
};

const STATUS_BADGE_MAP = {
  booked: 'badge badge-booked',
  'in-transit': 'badge badge-in-transit',
  'out-for-delivery': 'badge badge-out-for-delivery',
  delivered: 'badge badge-delivered',
  cancelled: 'badge badge-cancelled'
};

const PARCEL_FILTERS = [
  'All',
  'booked',
  'in-transit',
  'out-for-delivery',
  'delivered',
  'cancelled'
];

export default function AgentPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  // Parcel Management state
  const [parcels, setParcels] = useState([]);
  const [parcelsLoading, setParcelsLoading] = useState(true);
  const [parcelsError, setParcelsError] = useState('');
  const [parcelStatusFilter, setParcelStatusFilter] = useState('All');
  const [updatingParcelId, setUpdatingParcelId] = useState('');
  const [parcelActionMessage, setParcelActionMessage] = useState('');
  const [parcelActionError, setParcelActionError] = useState('');

  // Quick Tracking ID lookup/update state
  const [lookupInput, setLookupInput] = useState('');
  const [manualNextStatus, setManualNextStatus] = useState('in-transit');

  // Hub Management state
  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubsError, setHubsError] = useState('');
  const [updatingHubId, setUpdatingHubId] = useState('');
  const [hubActionMessage, setHubActionMessage] = useState('');
  const [hubActionError, setHubActionError] = useState('');

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  const loadParcels = useCallback(async () => {
    setParcelsLoading(true);
    setParcelsError('');

    try {
      const data = await fetchAllParcels(token);
      setParcels(data.parcels || []);
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
        return;
      }
      setParcelsError(err.message || 'Unable to load parcels.');
    } finally {
      setParcelsLoading(false);
    }
  }, [token, handleUnauthorized]);

  const loadHubs = useCallback(async () => {
    setHubsLoading(true);
    setHubsError('');

    try {
      const data = await fetchHubs();
      setHubs(data.hubs || []);
    } catch (err) {
      setHubsError(err.message || 'Unable to load dispatch hubs.');
    } finally {
      setHubsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadParcels();
    loadHubs();
  }, [loadParcels, loadHubs]);

  const applyParcelTransition = async (parcelIdentifier, nextStatus) => {
    setParcelActionMessage('');
    setParcelActionError('');
    setUpdatingParcelId(parcelIdentifier);

    try {
      const data = await updateParcelStatus(parcelIdentifier, nextStatus, token);
      const updated = data.parcel;

      setParcels((prev) => {
        const exists = prev.some(
          (item) => item._id === updated._id || item.trackingId === updated.trackingId
        );
        if (exists) {
          return prev.map((item) =>
            item._id === updated._id || item.trackingId === updated.trackingId
              ? { ...item, ...updated }
              : item
          );
        }
        return [updated, ...prev];
      });

      setParcelActionMessage(
        data.message || `Parcel ${updated.trackingId} updated to "${updated.status}".`
      );
      return true;
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
        return false;
      }
      setParcelActionError(err.message || 'Failed to update parcel status.');
      return false;
    } finally {
      setUpdatingParcelId('');
    }
  };

  // Match typed trackingId or _id against loaded parcels so UI strictly prevents invalid jumps
  const trimmedLookup = lookupInput.trim();
  const matchedLookupParcel = trimmedLookup
    ? parcels.find(
        (item) =>
          item.trackingId.toLowerCase() === trimmedLookup.toLowerCase() ||
          item._id === trimmedLookup
      )
    : null;

  const matchedAllowedNext = matchedLookupParcel
    ? NEXT_STATUS[matchedLookupParcel.status] || ''
    : '';

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!trimmedLookup) return;

    const targetStatus = matchedLookupParcel ? matchedAllowedNext : manualNextStatus;
    if (!targetStatus) {
      setParcelActionError(
        `Parcel "${matchedLookupParcel.trackingId}" is "${matchedLookupParcel.status}" and cannot transition further.`
      );
      return;
    }

    const ok = await applyParcelTransition(
      matchedLookupParcel ? matchedLookupParcel._id : trimmedLookup,
      targetStatus
    );
    if (ok) {
      setLookupInput('');
    }
  };

  const handleToggleHub = async (hub) => {
    setHubActionMessage('');
    setHubActionError('');
    setUpdatingHubId(hub._id);

    try {
      const nextOperational = !hub.isOperational;
      const data = await updateHubStatus(hub._id, nextOperational, token);
      // Refresh the hub list from GET /api/v1/hubs after successful update
      await loadHubs();
      setHubActionMessage(
        `${data.hub?.name || hub.name} marked as ${
          nextOperational ? 'Operational' : 'Non-Operational'
        }.`
      );
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
        return;
      }
      setHubActionError(err.message || 'Failed to update hub operational status.');
    } finally {
      setUpdatingHubId('');
    }
  };

  const filteredParcels =
    parcelStatusFilter === 'All'
      ? parcels
      : parcels.filter((parcel) => parcel.status === parcelStatusFilter);

  const activeParcelsCount = parcels.filter((p) =>
    ['booked', 'in-transit', 'out-for-delivery'].includes(p.status)
  ).length;
  const operationalHubsCount = hubs.filter((h) => h.isOperational).length;

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Agent Operations Panel</h1>
          <p className="page-subtitle">
            Manage sequential parcel dispatch transitions and operational courier hubs.
          </p>
        </div>
        <span className="badge badge-out-for-delivery">Agent Role Verified</span>
      </div>

      {/* Overview Metrics */}
      <div className="agent-metrics-grid">
        <div className="card metric-card">
          <span className="parcel-label">Total Parcels</span>
          <strong className="metric-value">{parcels.length}</strong>
        </div>
        <div className="card metric-card">
          <span className="parcel-label">Active Shipments</span>
          <strong className="metric-value">{activeParcelsCount}</strong>
        </div>
        <div className="card metric-card">
          <span className="parcel-label">Operational Hubs</span>
          <strong className="metric-value">
            {operationalHubsCount} / {hubs.length}
          </strong>
        </div>
      </div>

      {/* Section 1: Parcel Status Management */}
      <section className="card agent-section" aria-labelledby="parcel-mgmt-heading">
        <div className="section-header">
          <div>
            <h2 id="parcel-mgmt-heading" className="card-title">
              Parcel Status Management
            </h2>
            <p className="section-subtitle">
              Sequential transitions only: <code>booked</code> &rarr; <code>in-transit</code>{' '}
              &rarr; <code>out-for-delivery</code> &rarr; <code>delivered</code>.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadParcels}
            disabled={parcelsLoading}
          >
            {parcelsLoading ? 'Refreshing...' : 'Refresh Parcels'}
          </button>
        </div>

        {/* Direct Tracking ID / Parcel ID Transition Form */}
        <form onSubmit={handleManualSubmit} className="agent-lookup-form">
          <div className="form-group lookup-input-group">
            <label htmlFor="parcelLookup">Update by Tracking ID or Parcel ID</label>
            <input
              id="parcelLookup"
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="e.g. SP-20261208-A1B2C3"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="nextStatusSelect">Next Status</label>
            {matchedLookupParcel ? (
              <input
                id="nextStatusSelect"
                type="text"
                readOnly
                value={
                  matchedAllowedNext
                    ? `${matchedLookupParcel.status} → ${matchedAllowedNext}`
                    : `${matchedLookupParcel.status} (terminal)`
                }
              />
            ) : (
              <select
                id="nextStatusSelect"
                value={manualNextStatus}
                onChange={(e) => setManualNextStatus(e.target.value)}
              >
                <option value="in-transit">in-transit</option>
                <option value="out-for-delivery">out-for-delivery</option>
                <option value="delivered">delivered</option>
              </select>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary lookup-submit-btn"
            disabled={
              !trimmedLookup ||
              Boolean(updatingParcelId) ||
              Boolean(matchedLookupParcel && !matchedAllowedNext)
            }
          >
            {updatingParcelId ? 'Updating...' : 'Advance Status'}
          </button>
        </form>

        {parcelActionMessage && (
          <div className="alert alert-success" role="status">
            {parcelActionMessage}
          </div>
        )}
        {parcelActionError && (
          <div className="alert alert-error" role="alert">
            {parcelActionError}
          </div>
        )}

        <div className="filter-bar agent-filter-bar" role="group" aria-label="Filter all parcels">
          {PARCEL_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              className={parcelStatusFilter === status ? 'filter-pill active' : 'filter-pill'}
              onClick={() => setParcelStatusFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>

        {parcelsLoading && (
          <div className="state-box" role="status">
            <div className="spinner" aria-hidden="true" />
            <p>Loading parcels...</p>
          </div>
        )}

        {!parcelsLoading && parcelsError && (
          <div className="alert alert-error" role="alert">
            {parcelsError}
          </div>
        )}

        {!parcelsLoading && !parcelsError && filteredParcels.length === 0 && (
          <div className="state-box">
            <p>
              {parcels.length === 0
                ? 'No parcels have been booked yet.'
                : `No parcels match status "${parcelStatusFilter}".`}
            </p>
          </div>
        )}

        {!parcelsLoading && !parcelsError && filteredParcels.length > 0 && (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tracking ID</th>
                  <th>Customer</th>
                  <th>Route</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th>Next Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredParcels.map((parcel) => {
                  const nextStatus = NEXT_STATUS[parcel.status];
                  const isUpdating =
                    updatingParcelId === parcel._id || updatingParcelId === parcel.trackingId;
                  const statusClass = STATUS_BADGE_MAP[parcel.status] || 'badge badge-cancelled';

                  return (
                    <tr key={parcel._id}>
                      <td>
                        <code className="mono-code">{parcel.trackingId}</code>
                      </td>
                      <td>
                        <div className="table-primary-text">
                          {parcel.customerId?.name || 'Customer'}
                        </div>
                        <div className="table-secondary-text">
                          {parcel.customerId?.email || ''}
                        </div>
                      </td>
                      <td>
                        <div className="table-primary-text">
                          {parcel.originHubId?.name || 'Origin Hub'} &rarr; {parcel.destinationCity}
                        </div>
                        <div className="table-secondary-text">
                          {parcel.originHubId?.city || ''}
                        </div>
                      </td>
                      <td>
                        <div className="table-primary-text">
                          {parcel.weightKg} kg &bull; &#8377;{parcel.charge}
                        </div>
                        <div className="table-secondary-text">
                          {parcel.serviceType === 'express' ? (
                            <span className="badge badge-express">EXPRESS</span>
                          ) : (
                            'Standard'
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={statusClass}>{parcel.status}</span>
                      </td>
                      <td>
                        {nextStatus ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={Boolean(updatingParcelId)}
                            onClick={() => applyParcelTransition(parcel._id, nextStatus)}
                          >
                            {isUpdating ? 'Updating...' : `Mark ${nextStatus}`}
                          </button>
                        ) : (
                          <span className="terminal-label">
                            {parcel.status === 'delivered' ? 'Completed' : 'Closed'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 2: Hub Management */}
      <section className="card agent-section" aria-labelledby="hub-mgmt-heading">
        <div className="section-header">
          <div>
            <h2 id="hub-mgmt-heading" className="card-title">
              Hub Management
            </h2>
            <p className="section-subtitle">
              Toggle operational availability for courier hubs (automatically invalidates the{' '}
              <code>hubs:all</code> cache).
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadHubs}
            disabled={hubsLoading}
          >
            {hubsLoading ? 'Refreshing...' : 'Refresh Hubs'}
          </button>
        </div>

        {hubActionMessage && (
          <div className="alert alert-success" role="status">
            {hubActionMessage}
          </div>
        )}
        {hubActionError && (
          <div className="alert alert-error" role="alert">
            {hubActionError}
          </div>
        )}

        {hubsLoading && (
          <div className="state-box" role="status">
            <div className="spinner" aria-hidden="true" />
            <p>Loading hubs...</p>
          </div>
        )}

        {!hubsLoading && hubsError && (
          <div className="alert alert-error" role="alert">
            {hubsError}
          </div>
        )}

        {!hubsLoading && !hubsError && hubs.length === 0 && (
          <div className="state-box">
            <p>No hubs configured in the database.</p>
          </div>
        )}

        {!hubsLoading && !hubsError && hubs.length > 0 && (
          <div className="hub-grid">
            {hubs.map((hub) => {
              const isUpdating = updatingHubId === hub._id;
              return (
                <article key={hub._id} className="hub-card">
                  <div className="hub-card-top">
                    <div>
                      <h3 className="hub-name">{hub.name}</h3>
                      <p className="hub-meta">
                        {hub.city} &bull; Pincode {hub.pincode}
                      </p>
                    </div>
                    <span
                      className={
                        hub.isOperational ? 'badge badge-delivered' : 'badge badge-cancelled'
                      }
                    >
                      {hub.isOperational ? 'Operational' : 'Non-Operational'}
                    </span>
                  </div>

                  <div className="hub-card-actions">
                    <button
                      type="button"
                      className={
                        hub.isOperational ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm'
                      }
                      disabled={Boolean(updatingHubId)}
                      onClick={() => handleToggleHub(hub)}
                    >
                      {isUpdating
                        ? 'Updating...'
                        : hub.isOperational
                        ? 'Set Non-Operational'
                        : 'Set Operational'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}
