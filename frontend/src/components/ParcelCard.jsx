import React from 'react';

const STATUS_BADGE_MAP = {
  booked: 'badge badge-booked',
  'in-transit': 'badge badge-in-transit',
  'out-for-delivery': 'badge badge-out-for-delivery',
  delivered: 'badge badge-delivered',
  cancelled: 'badge badge-cancelled'
};

export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel
}) {
  const statusClass = STATUS_BADGE_MAP[status] || 'badge badge-cancelled';

  return (
    <article className="parcel-card">
      <div className="parcel-card-header">
        <div>
          <span className="parcel-label">Tracking ID</span>
          <h3 className="parcel-tracking-id">{trackingId}</h3>
        </div>
        <div className="parcel-badges">
          {serviceType === 'express' && <span className="badge badge-express">EXPRESS</span>}
          <span className={statusClass}>{status}</span>
        </div>
      </div>

      <div className="parcel-details-grid">
        <div className="parcel-detail">
          <span className="parcel-label">Destination</span>
          <span className="parcel-value">{destinationCity}</span>
        </div>
        <div className="parcel-detail">
          <span className="parcel-label">Weight</span>
          <span className="parcel-value">{weightKg} kg</span>
        </div>
        <div className="parcel-detail">
          <span className="parcel-label">Service Type</span>
          <span className="parcel-value capitalize">{serviceType}</span>
        </div>
        <div className="parcel-detail">
          <span className="parcel-label">Charge</span>
          <span className="parcel-value price">&#8377;{charge}</span>
        </div>
      </div>

      {status === 'booked' && (
        <div className="parcel-card-actions">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(trackingId)}
          >
            Cancel Parcel
          </button>
        </div>
      )}
    </article>
  );
}

