import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BidModal } from '../../src/pages/CommonDashboard.jsx';

const Checkout = () => {
  const [open, setOpen] = useState(true);
  if (!open) return <p>Checkout complete</p>;

  return (
    <BidModal
      work={{ id: 'test-work', title: 'Test work' }}
      category="writer"
      bids={[{
        id: 'legacy-bid',
        workId: 'test-work',
        userEmail: 'artist@example.com',
        status: 'pending',
        amount: 20,
        tokens: 50,
        timestamp: Date.now(),
      }]}
      user={{ email: 'artist@example.com' }}
      onClose={() => setOpen(false)}
      submitBid={async (...args) => {
        window.__submittedBid = args;
        return true;
      }}
    />
  );
};

export const mountCaasCheckout = () => {
  const root = document.createElement('div');
  root.id = 'caas-checkout-test-root';
  document.body.appendChild(root);
  createRoot(root).render(<Checkout />);
};
