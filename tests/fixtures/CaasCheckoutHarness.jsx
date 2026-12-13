import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BidModal } from '../../src/pages/CommonDashboard.jsx';

const Checkout = () => {
  const [open, setOpen] = useState(true);
  const [submittedBids, setSubmittedBids] = useState([]);
  if (!open) return (
    <main style={{ maxWidth:480, margin:'10vh auto', padding:28, borderRadius:18, background:'#10201d', color:'#f4f8f5', fontFamily:'Arial,sans-serif', textAlign:'center', boxShadow:'0 18px 48px rgba(0,0,0,0.28)' }}>
      <div style={{ display:'inline-block', padding:'6px 10px', borderRadius:20, background:'#46391c', color:'#f3d37a', fontSize:12, fontWeight:700, letterSpacing:0.6 }}>DEMO · OTP PAYMENT SIMULATED</div>
      <div style={{ fontSize:42, marginTop:16 }}>✓</div>
      <h1 style={{ margin:'8px 0', fontSize:25 }}>Promotion is live</h1>
      <p style={{ color:'#c4d2cc', margin:'8px 0' }}>Test work is promoted for 30 days.</p>
      <p role="status" style={{ color:'#8ad6aa', fontWeight:700 }}>Successful demo promotions: {submittedBids.length}</p>
      <p style={{ color:'#b2c2bb', fontSize:12 }}>No real AppLink charge was made.</p>
      <button onClick={() => setOpen(true)} style={{ marginTop:8, padding:'11px 16px', border:0, borderRadius:10, background:'#d8bd78', color:'#15201d', fontWeight:700, cursor:'pointer' }}>Promote this work again</button>
    </main>
  );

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
      }, ...submittedBids]}
      user={{ email: 'artist@example.com' }}
      onClose={() => setOpen(false)}
      submitBid={async (...args) => {
        window.__submittedBid = args;
        const nextBid = {
          id: args[4].externalTrxId,
          workId: args[1],
          userEmail: 'artist@example.com',
          status: 'active',
          paymentProvider: args[4].provider,
          paymentStatus: args[4].status,
          externalTrxId: args[4].externalTrxId,
          tokens: args[3],
          timestamp: Date.now(),
        };
        window.__submittedBids = [...(window.__submittedBids || []), args];
        setSubmittedBids(previous => [...previous, nextBid]);
        return true;
      }}
    />
  );
};

export const mountCaasCheckout = () => {
  const navbar = document.createElement('header');
  navbar.id = 'caas-checkout-test-navbar';
  navbar.style.cssText = 'position:fixed;top:0;left:0;right:0;height:72px;z-index:200;background:#060c18';
  document.body.appendChild(navbar);

  const root = document.createElement('div');
  root.id = 'caas-checkout-test-root';
  root.style.cssText = 'position:relative;z-index:1';
  document.body.appendChild(root);
  createRoot(root).render(<Checkout />);
};
