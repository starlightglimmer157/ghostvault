import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from './Navbar';

interface LayoutProps {
  onLoadSample: () => void;
  piiCount: number;
  isOnline: boolean;
  children: ReactNode;
}

export default function Layout({
  onLoadSample,
  piiCount,
  isOnline,
  children,
}: LayoutProps) {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-gv-bg-primary font-sans text-gv-text-primary">
      <Navbar onLoadSample={onLoadSample} piiCount={piiCount} isOnline={isOnline} />
      <main className="flex-1">{children}</main>
    </div>
  );
}
