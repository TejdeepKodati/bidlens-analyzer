import { SEED_TENDERS } from '@/lib/seedData';
import { BidLensWorkbench } from '@/components/BidLensWorkbench';

export default function HomePage() {
  return <BidLensWorkbench initialTenders={SEED_TENDERS} />;
}
