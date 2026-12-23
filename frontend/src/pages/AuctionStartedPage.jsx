import { useEffect } from 'react';

function AuctionStartedPage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Auction Started';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#050912] text-[#F8FAFC] p-6">
      <h1 className="font-headline text-headline-lg tracking-wide uppercase">
        Auction Started
      </h1>
    </main>
  );
}

export default AuctionStartedPage;
