import dynamic from 'next/dynamic';

const Kamai = dynamic(() => import('../components/screens/Kamai'), { ssr: false });

export default function KamaiPage() {
  return <Kamai />;
}
