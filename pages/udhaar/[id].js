import dynamic from 'next/dynamic';

const UdhaarCustomer = dynamic(() => import('../../components/screens/UdhaarCustomer'), { ssr: false });

export default function UdhaarCustomerPage() {
  return <UdhaarCustomer />;
}
