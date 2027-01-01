import { useCallback, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { WebView } from 'react-native-webview';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import type { Routes } from '@navigation/types';
import { Badge, Chip, Header, Screen, SegmentedTabs, Txt } from '@shared/components';
import { addedText, placeName } from '@viewmodels/format';
import { commandScript, type PlayerCommand } from '@viewmodels/player';
import { useExercise } from '@viewmodels/useExercise';
import { DebugLine } from './parts/DebugLine';
import { Dose } from './parts/Dose';
import { Stage } from './parts/Stage';

const FORMS = [
  { value: 'correct', label: 'Correct' },
  { value: 'mistake', label: 'Common mistake' },
] as const;

export function ExerciseScreen() {
  const { goBack } = useNavigation();
  const { exercise } = useRoute<RouteProp<Routes, 'Exercise'>>().params;
  const { theme } = useUnistyles();
  const web = useRef<WebView>(null);
  const send = useCallback((command: PlayerCommand) => web.current?.injectJavaScript(commandScript(command)), []);
  const vm = useExercise(exercise, { background: theme.colors.canvas, accent: theme.colors.darkBlue }, send);
  const ready = vm.state === 'ready';
  const added = addedText(exercise);
  return (
    <Screen header={<Header title={exercise.name} onBack={goBack} />} scroll={false}>
      <Stage ref={web} vm={vm} name={exercise.name} />
      <ScrollView contentContainerStyle={styles.content}>
        {ready && exercise.mistakes.length > 0 && (
          <SegmentedTabs
            options={FORMS}
            value={vm.mistake ? 'mistake' : 'correct'}
            onChange={form => vm.showMistake(form === 'mistake' ? exercise.mistakes[0].id : null)}
          />
        )}
        {ready && vm.mistake && (
          <View style={styles.chips}>
            {exercise.mistakes.map(mistake => (
              <Chip
                key={mistake.id}
                text={mistake.label}
                selected={vm.mistake === mistake.id}
                onPress={() => vm.showMistake(mistake.id)}
              />
            ))}
          </View>
        )}
        <View style={styles.block}>
          <Txt variant="h3" accessibilityRole="header">
            {exercise.name}
          </Txt>
          <Txt color="textSecondary">{placeName(exercise)}</Txt>
          {added && <Badge text={added} tone="info" />}
        </View>
        <Dose exercise={exercise} />
        <Txt>{exercise.reason}</Txt>
        {Boolean(exercise.how?.length) && (
          <View style={styles.block}>
            <Txt variant="overline" color="textSecondary" upper>
              How to do it
            </Txt>
            {exercise.how?.map((step, i) => (
              <Txt key={step}>{`${i + 1}. ${step}`}</Txt>
            ))}
          </View>
        )}
        <View style={styles.block}>
          <Txt variant="overline" color="textSecondary" upper>
            {ready ? 'Muscles: tap one to see it' : 'Muscles'}
          </Txt>
          {ready ? (
            <View style={styles.chips}>
              {vm.muscles.map(muscle => (
                <Chip
                  key={muscle.index}
                  text={muscle.name}
                  selected={vm.muscle === muscle.index}
                  onPress={() => vm.chooseMuscle(muscle.index)}
                />
              ))}
            </View>
          ) : (
            <Txt>{exercise.muscles.map(m => m.name).join(', ')}</Txt>
          )}
        </View>
        {exercise.mistakes.length > 0 && (
          <View style={styles.block}>
            <Txt variant="overline" color="textSecondary" upper>
              Watch out for
            </Txt>
            {exercise.mistakes.map(mistake => (
              <Txt key={mistake.id}>{mistake.label}</Txt>
            ))}
          </View>
        )}
        <Txt variant="caption" color="textSecondary" center>
          Demo only. Not medical advice.
        </Txt>
        <DebugLine />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create((theme, runtime) => ({
  content: {
    gap: theme.space(5),
    paddingHorizontal: theme.page.side,
    paddingTop: theme.page.top,
    paddingBottom: theme.page.bottom + runtime.insets.bottom,
  },
  block: { gap: theme.space(2) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space(2) },
}));
