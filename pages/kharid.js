import dynamic from 'next/dynamic';

const Purchase = dynamic(() => import('../components/screens/Purchase'), { ssr: false });

export default function KharidPage() {
  return <Purchase />;
}
