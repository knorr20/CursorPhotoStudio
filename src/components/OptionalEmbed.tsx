import { useContext, useState, type ReactNode } from 'react';
import { OptionalWidgets } from '../lib/cookieNotice';

/** Load one requested embed without granting persistent consent for the others. */
export default function OptionalEmbed({ label, children, className }: {
  label: string; children: ReactNode; className: string;
}) {
  const { allowAll } = useContext(OptionalWidgets);
  const [onDemand, setOnDemand] = useState(false);
  if (allowAll || onDemand) return <>{children}</>;
  return (
    <button type="button" className={className + ' font-heading uppercase underline underline-offset-4'}
      onClick={() => setOnDemand(true)}>
      {label}
    </button>
  );
}
