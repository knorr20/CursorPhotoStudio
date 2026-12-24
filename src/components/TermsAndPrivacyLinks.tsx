import React from 'react';
import { Link } from 'react-router-dom';

const TermsAndPrivacyLinks: React.FC<{ remember: () => void }> = ({ remember }) => {
  const onClick = (event: React.MouseEvent) => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) remember();
  };
  return (
    <span>
      By submitting this booking, I agree to the{' '}
      <Link
        onClick={onClick}
        to="/terms"
        className="text-studio-green underline hover:no-underline"
      >
        Terms
      </Link>{' '}
      and{' '}
      <Link
        onClick={onClick}
        to="/privacy"
        className="text-studio-green underline hover:no-underline"
      >
        Privacy Policy
      </Link>
      , and authorize transactional email communications related to my booking.
    </span>
  );
};

export default TermsAndPrivacyLinks;