import dynamic from 'next/dynamic';

const Onboarding = dynamic(() => import('../components/screens/Onboarding'), { ssr: false });

export default function SetupPage() {
  return <Onboarding />;
}
