import { View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { StyleSheet } from 'react-native-unistyles';
import { Badge, Card, Header, Message, Rise, Screen, Shimmer, Txt } from '@shared/components';
import { addedText, placeName } from '@viewmodels/format';
import { useWorkout } from '@viewmodels/useWorkout';
import { DebugLine } from './parts/DebugLine';
import { Dose } from './parts/Dose';
import { ErrorMessage } from './parts/ErrorMessage';
import { Preload } from './parts/Preload';

export function WorkoutScreen() {
  const { navigate, goBack } = useNavigation();
  const { demo, minutes, workout, loading, error, retry, preload } = useWorkout();
  const focused = useIsFocused();
  return (
    <Screen header={<Header title="Your workout" onBack={goBack} />}>
      {demo && <Badge text="Demo: made-up plan" tone="info" icon="flask-outline" />}
      {loading && <Loading />}
      {error && <ErrorMessage kind={error} onRetry={retry} />}
      {!loading && workout?.status === 'doctor' && (
        <Message
          icon="heart-pulse"
          tone="error"
          title="Please ask a doctor first"
          text="This demo does not make a workout for you."
        />
      )}
      {!loading && workout?.status === 'nothing_safe' && (
        <Message
          icon="shield-alert-outline"
          tone="warning"
          title="Nothing safe found"
          text="With your answers, no exercise on these machines is safe to suggest. Add other machines or change your answers."
          action={{ title: 'Change machines', onPress: () => navigate('Machines') }}
        />
      )}
      {!loading && workout?.status === 'ok' && (
        <>
          <Rise>
            <View style={styles.title}>
              <Txt variant="h3" accessibilityRole="header">
                {`${workout.exercises.length} ${workout.exercises.length === 1 ? 'exercise' : 'exercises'}`}
              </Txt>
              <Txt color="textSecondary">{`About ${workout.minutes} of your ${minutes} minutes`}</Txt>
              {workout.short && (
                <Txt variant="label" color="textSecondary">
                  Only a few exercises fit your machines and answers.
                </Txt>
              )}
            </View>
          </Rise>
          {workout.note && <Note {...workout.note} />}
          {workout.exercises.map((exercise, i) => {
            const added = addedText(exercise);
            return (
              <Rise key={exercise.id} index={i + 1}>
                <Card onPress={() => navigate('Exercise', { exercise })} label={`${exercise.name}. Show in 3D.`}>
                  <Txt variant="cardTitle" upper>
                    {exercise.name}
                  </Txt>
                  <Txt variant="label" color="textSecondary">
                    {placeName(exercise)}
                  </Txt>
                  {added && <Badge text={added} tone="info" />}
                  <Dose exercise={exercise} />
                  <Txt variant="label">{exercise.muscles.map(m => m.name).join(', ')}</Txt>
                  <Txt color="textSecondary">{exercise.reason}</Txt>
                </Card>
              </Rise>
            );
          })}
          <Txt variant="caption" color="textSecondary" center>
            Demo only. Not medical advice.
          </Txt>
        </>
      )}
      <DebugLine />
      {/* Gone as soon as an exercise opens, so there is never a second web view next to the 3D one. */}
      {focused && preload && <Preload key={preload.id} {...preload} />}
    </Screen>
  );
}

function Note({ read, used }: { read: boolean; used: string[] }) {
  return (
    <Card>
      <Txt variant="overline" color="textSecondary" upper>
        Your instructions
      </Txt>
      {!read && <Txt>Gemini could not read them this time. Please check the workout yourself.</Txt>}
      {read && !used.length && (
        <Txt>Nothing in them could be used. You can name body parts, exercises, machines, cardio or pain.</Txt>
      )}
      {used.map(line => (
        <Txt key={line}>{line}</Txt>
      ))}
    </Card>
  );
}

function Loading() {
  return (
    <View style={styles.loading} accessible accessibilityLabel="Creating your workout" accessibilityState={{ busy: true }}>
      <Shimmer height={30} width="50%" />
      <Shimmer height={18} width="70%" />
      {[0, 1, 2].map(i => (
        <Card key={i}>
          <Shimmer height={20} width="70%" />
          <Shimmer height={16} width="40%" />
          <Shimmer height={40} width="60%" />
          <Shimmer height={16} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  title: { gap: theme.space(1) },
  loading: { gap: theme.space(4) },
}));
