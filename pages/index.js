import dynamic from 'next/dynamic';

// Everything touching IndexedDB loads client-only (build rule: ssr false).
const Home = dynamic(() => import('../components/screens/Home'), { ssr: false });

export default function IndexPage() {
  return <Home />;
}
