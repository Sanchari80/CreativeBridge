import React from 'react';
import { createRoot } from 'react-dom/client';
import { TalentWorkActions } from '../../src/pages/TalentDashboard.jsx';

export const mountTalentWorkActions = () => {
  const root = document.createElement('div');
  root.id = 'talent-work-actions-test-root';
  root.style.cssText = 'max-width:750px;margin:0 auto;padding:16px';
  document.body.appendChild(root);
  createRoot(root).render(
    <TalentWorkActions
      work={{ id:'artwork123', title:'Test Artwork', fileUrl:'https://example.test/artwork.png' }}
      role="Painter"
      copied={false}
      onCopy={() => {}}
      onPromote={promotion => { window.__promotionSelection = promotion; }}
      onDelete={() => {}}
    />,
  );
};
