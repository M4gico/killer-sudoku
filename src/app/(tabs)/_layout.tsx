// Les trois onglets : Jouer, Classement, Profil.
import { TABS } from '@/components/TabBar';
import { TabPager } from '@/components/TabPager';

export default function TabsLayout() {
  return (
    <TabPager>
      {TABS.map(x => <TabPager.Screen key={x.name} name={x.name} options={{ title: x.label }} />)}
    </TabPager>
  );
}
