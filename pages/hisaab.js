import dynamic from 'next/dynamic';

const Hisaab = dynamic(() => import('../components/screens/Hisaab'), { ssr: false });

export default function HisaabPage() {
  return <Hisaab />;
}
