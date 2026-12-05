import type { WrappedData } from '@/lib/analytics';
import { IntroCard } from './IntroCard';
import { SpentCard } from './SpentCard';
import { CategoriesCard } from './CategoriesCard';
import { ExpensiveDayCard } from './ExpensiveDayCard';
import { LateNightCard } from './LateNightCard';
import { TopMerchantCard } from './TopMerchantCard';
import { MonthsCard } from './MonthsCard';
import { PersonalityCard } from './PersonalityCard';
import { SummaryCard } from './SummaryCard';

export interface StoryCard {
  id: string;
  /** Used for the share filename and the screen-reader announcement. */
  title: string;
  Component: (props: { data: WrappedData }) => JSX.Element;
}

/** The running order. Add a card here and the progress bar follows. */
export const STORY_CARDS: StoryCard[] = [
  { id: 'intro', title: 'Your statement, in brief', Component: IntroCard },
  { id: 'spent', title: 'Total spent and received', Component: SpentCard },
  { id: 'categories', title: 'Top categories', Component: CategoriesCard },
  { id: 'expensive-day', title: 'Most expensive day', Component: ExpensiveDayCard },
  { id: 'late-night', title: 'Late-night spending', Component: LateNightCard },
  { id: 'top-merchant', title: 'Most-paid name', Component: TopMerchantCard },
  { id: 'months', title: 'Busiest and quietest', Component: MonthsCard },
  { id: 'personality', title: 'Money personality', Component: PersonalityCard },
  { id: 'summary', title: 'Your wrapped', Component: SummaryCard },
];
