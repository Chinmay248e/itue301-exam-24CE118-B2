import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { bookParcel, fetchHubs } from '../services/api';

export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('1');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedParcel, setBookedParcel] = useState(null);

  // Derive live estimated charge during render using const (no separate state)
  const parsedWeight = Number(weightKg);
  const isWeightValid = !Number.isNaN(parsedWeight) && parsedWeight > 0;
  const baseCharge = isWeightValid ? 50 + 20 * parsedWeight : 0;
  const estimatedCharge = isWeightValid
    ? Math.round(serviceType === 'express' ? baseCharge * 1.5 : baseCharge)
    : 0;

  useEffect(() => {
    let cancelled = false;

    const loadHubs = async () => {
      setHubsLoading(true);
      try {
        const data = await fetchHubs();
        if (cancelled) return;
        const list = data.hubs || [];
        setHubs(list);
        const firstOperational = list.find((hub) => hub.isOperational);
        if (firstOperational) {
          setOriginHubId(firstOperational._id);
        } else if (list.length > 0) {
          setOriginHubId(list[0]._id);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load dispatch hubs.');
        }
      } finally {
        if (!cancelled) {
          setHubsLoading(false);
        }
      }
    };

    loadHubs();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedParcel(null);
    setSubmitting(true);

    try {
      const data = await bookParcel(
        {
          originHubId,
          destinationCity: destinationCity.trim(),
          weightKg: Number(weightKg),
          serviceType
        },
        token
      );

      setBookedParcel(data.parcel);
      setDestinationCity('');
      setWeightKg('1');
      setServiceType('standard');
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Failed to book parcel.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Book a Parcel</h1>
          <p className="page-subtitle">
            Select an operational origin hub and enter shipment details for instant booking.
          </p>
        </div>
        <Link to="/my-parcels" className="btn btn-outline">
          View My Parcels
        </Link>
      </div>

      <div className="booking-grid">
        <div className="card">
          <h2 className="card-title">Shipment Details</h2>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {bookedParcel && (
            <div className="alert alert-success" role="status">
              <strong>Parcel Booked Successfully!</strong>
              <div className="tracking-confirm">
                Tracking ID: <code>{bookedParcel.trackingId}</code> &bull; Confirmed Charge:{' '}
                <strong>&#8377;{bookedParcel.charge}</strong>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            <div className="form-group">
              <label htmlFor="originHub">Origin Hub</label>
              <select
                id="originHub"
                value={originHubId}
                onChange={(e) => setOriginHubId(e.target.value)}
                disabled={hubsLoading || hubs.length === 0}
                required
              >
                {hubsLoading ? (
                  <option value="">Loading hubs...</option>
                ) : (
                  hubs.map((hub) => (
                    <option key={hub._id} value={hub._id}>
                      {hub.name} ({hub.city}){hub.isOperational ? '' : ' [Non-Operational]'}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="destinationCity">Destination City</label>
              <input
                id="destinationCity"
                type="text"
                value={destinationCity}
                onChange={(e) => setDestinationCity(e.target.value)}
                placeholder="e.g. Bengaluru"
                minLength={2}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="weightKg">Weight (kg)</label>
                <input
                  id="weightKg"
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="100"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="serviceType">Service Type</label>
                <select
                  id="serviceType"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                >
                  <option value="standard">Standard</option>
                  <option value="express">Express (1.5x)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting || hubsLoading || !originHubId}
            >
              {submitting ? 'Booking Parcel...' : 'Confirm & Book Parcel'}
            </button>
          </form>
        </div>

        <aside className="card summary-card">
          <h2 className="card-title">Live Charge Estimate</h2>
          <p className="summary-note">
            Final charge is verified and calculated on the server rounded to the nearest rupee.
          </p>

          <div className="summary-rows">
            <div className="summary-row">
              <span>Base Tariff</span>
              <span>&#8377;50</span>
            </div>
            <div className="summary-row">
              <span>Weight Charge (&#8377;20 &times; {isWeightValid ? parsedWeight : 0} kg)</span>
              <span>&#8377;{isWeightValid ? Math.round(20 * parsedWeight) : 0}</span>
            </div>
            <div className="summary-row">
              <span>Service Multiplier</span>
              <span>{serviceType === 'express' ? '1.5x (Express)' : '1.0x (Standard)'}</span>
            </div>
            <div className="summary-divider" />
            <div className="summary-total">
              <span>Estimated Charge</span>
              <strong>&#8377;{estimatedCharge}</strong>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

