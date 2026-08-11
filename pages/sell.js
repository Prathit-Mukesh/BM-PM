import dynamic from 'next/dynamic';

const Sell = dynamic(() => import('../components/screens/Sell'), { ssr: false });

export default function SellPage() {
  return <Sell />;
}
