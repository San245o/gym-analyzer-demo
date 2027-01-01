import { useCallback, useRef } from 'react';
import { BackHandler, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StyleSheet } from 'react-native-unistyles';
import { Button, Field, Header, Message, OptionRow, ProgressBar, Rise, Screen, Txt } from '@shared/components';
import { useQuestions } from '@viewmodels/useQuestions';

export function QuestionsScreen() {
  const { navigate, goBack } = useNavigation();
  const vm = useQuestions(() => navigate('Workout'));
  const back = useRef(vm.back);
  back.current = vm.back;
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => back.current());
      return () => listener.remove();
    }, []),
  );
  const header = <Header title="About you" onBack={() => vm.back() || goBack()} />;

  if (vm.stopped) {
    return (
      <Screen header={header} footer={<Button large kind="outline" title="Change my answer" onPress={() => vm.back()} />}>
        <Message
          icon="heart-pulse"
          tone="error"
          title="Please ask a doctor first"
          text="With a heart or blood pressure problem, a doctor should tell you which exercise is safe. This demo does not make a workout for you."
        />
      </Screen>
    );
  }
  return (
    <Screen
      header={header}
      footer={<Button large title={vm.last ? 'Create workout' : 'Next'} disabled={!vm.ready} onPress={vm.next} />}
    >
      <ProgressBar step={vm.step} of={vm.of} />
      <Rise key={vm.question.key}>
        <View style={styles.question}>
          <Txt variant="overline" color="textSecondary" upper>
            {`Question ${vm.step} of ${vm.of}`}
          </Txt>
          <Txt variant="h3" accessibilityRole="header">
            {vm.question.title}
          </Txt>
          {vm.question.text && <Txt color="textSecondary">{vm.question.text}</Txt>}
          {vm.question.box && (
            <Field
              label={vm.question.box.label}
              hideLabel
              placeholder={vm.question.box.placeholder}
              value={vm.text}
              onChangeText={vm.write}
              maxLength={vm.question.box.longest}
              multiline
              // The key at the bottom right closes the keyboard, so the button below is free again.
              submitBehavior="blurAndSubmit"
              returnKeyType="done"
            />
          )}
          <View style={styles.options}>
            {vm.options.map(option => (
              <OptionRow
                key={option.value}
                title={option.label}
                selected={option.selected}
                multiple={Boolean(vm.question.multiple)}
                onPress={() => vm.choose(option.value)}
              />
            ))}
          </View>
        </View>
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create(theme => ({
  question: { gap: theme.space(3), paddingTop: theme.space(4) },
  options: { gap: theme.space(2), paddingTop: theme.space(3) },
}));
