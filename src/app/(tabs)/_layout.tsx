import { type ComponentProps } from 'react';
import { Pressable } from 'react-native';
import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChartBarIcon, CrosshairIcon, GearSixIcon, UserFocusIcon, type Icon } from 'phosphor-react-native';
import { useTheme } from '../../lib/store';
import { T } from '../../ui/kit';

function TabButton({ icon: I, title, isFocused, ref, ...rest }: TabTriggerSlotProps & { icon: Icon; title: string; ref?: ComponentProps<typeof Pressable>['ref'] }) {
  const t = useTheme(), c = isFocused ? t.accent : t.dim;
  return (
    <Pressable ref={ref} {...(rest as ComponentProps<typeof Pressable>)} accessibilityRole="tab" accessibilityState={{ selected: isFocused }} style={{ flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      <I size={25} color={c} weight={isFocused ? 'fill' : 'regular'} />
      <T kind="strong" size={12} color={c}>{title}</T>
    </Pressable>
  );
}

export default function TabsLayout() {
  const t = useTheme(), { bottom } = useSafeAreaInsets();
  return (
    <Tabs>
      <TabSlot style={{ flex: 1, backgroundColor: t.bg }} />
      <TabList style={{ flexDirection: 'row', justifyContent: 'space-around', backgroundColor: t.panel, paddingBottom: bottom, paddingTop: 4 }}>
        <TabTrigger name="index" href="/" asChild><TabButton icon={CrosshairIcon} title="Live" /></TabTrigger>
        <TabTrigger name="armory" href="/armory" asChild><TabButton icon={UserFocusIcon} title="Armory" /></TabTrigger>
        <TabTrigger name="stats" href="/stats" asChild><TabButton icon={ChartBarIcon} title="Stats" /></TabTrigger>
        <TabTrigger name="setup" href="/setup" asChild><TabButton icon={GearSixIcon} title="Setup" /></TabTrigger>
      </TabList>
    </Tabs>
  );
}
