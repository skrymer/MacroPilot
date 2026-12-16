import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';

import { Button } from '@/components/Button';
import { entryFigures } from '@/components/entryWords';
import { FoodPicker } from '@/components/FoodPicker';
import { useLogged, type Logged } from '@/components/LoggedContext';
import { VALID_SIGN } from '@/components/signs';
import { Text } from '@/components/Text';
import { useTint } from '@/components/useTint';
import { logDayOf } from '@/domain/day';
import { shownName } from '@/domain/shownName';
import { useToday } from '@/lifecycle/useToday';

function LoggedLine({ logged: { name, entry } }: { logged: Logged }) {
  const today = useToday();
  const title = `${logDayOf(entry.day, today) === 'tomorrow' ? 'Logged for tomorrow' : 'Logged'}: ${shownName(name)}`;
  const words = entryFigures(entry);
  const spoken = `${title}, ${words.spoken}`;
  const tint = useTint();
  // Android announces a live region as it changes, and iOS has none.
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);
  return (
    <View
      accessible
      accessibilityLabel={spoken}
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-grid-2 rounded-card bg-surface p-grid-2"
    >
      <SymbolView name={VALID_SIGN} size={22} tintColor={tint.valid} />
      <View className="flex-1">
        <Text className="font-language-bold text-body text-ink">{title}</Text>
        <Text className="font-language text-label text-ink-mid">{words.shown}</Text>
      </View>
    </View>
  );
}

export default function Log() {
  const router = useRouter();
  const [logged, setLogged] = useLogged();
  // Once the sheet is gone, rather than on focus: a food's form opens over Log, and Log is not left
  // by it.
  useEffect(() => () => setLogged(undefined), [setLogged]);
  const openForm = (id: number) => {
    // Not `push`, which opens a second form over the first when it is pressed twice.
    router.navigate({ pathname: '/log-food', params: { id } });
  };
  return (
    // DESIGN.md, Navigation: the sheet is presented as a form is, its X closing it to Today.
    // Not `back`: a link can open the sheet with no Today beneath it.
    <FoodPicker
      title="Log"
      onCancel={() => router.dismissTo('/')}
      onPick={openForm}
      onPickCommon={(common) => router.navigate({ pathname: '/log-food', params: { common } })}
      before={logged ? <LoggedLine logged={logged} /> : null}
      afterFilter={
        <Button
          label="Log an estimate instead"
          onPress={() => router.navigate('/log-estimate')}
          secondary
        />
      }
      scrollToTopOn={logged}
    />
  );
}
