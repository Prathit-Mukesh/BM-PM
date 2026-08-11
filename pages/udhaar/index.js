import dynamic from 'next/dynamic';

const UdhaarList = dynamic(() => import('../../components/screens/UdhaarList'), { ssr: false });

export default function UdhaarPage() {
  return <UdhaarList />;
}
