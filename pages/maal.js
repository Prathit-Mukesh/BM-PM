import dynamic from 'next/dynamic';

const Stock = dynamic(() => import('../components/screens/Stock'), { ssr: false });

export default function MaalPage() {
  return <Stock />;
}
