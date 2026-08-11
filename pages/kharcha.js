import dynamic from 'next/dynamic';

const Expense = dynamic(() => import('../components/screens/Expense'), { ssr: false });

export default function KharchaPage() {
  return <Expense />;
}
