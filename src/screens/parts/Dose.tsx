import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { WorkoutExercise } from '@core/api/schemas';
import { Txt } from '@shared/components';
import { doseParts } from '@viewmodels/format';

export function Dose({ exercise }: { exercise: WorkoutExercise }) {
  return (
    <View style={styles.row}>
      {doseParts(exercise).map(part => (
        <View key={part.label} accessible accessibilityLabel={`${part.label}: ${part.value}`}>
          <Txt variant="overline" color="textSecondary" upper>
            {part.label}
          </Txt>
          <Txt variant="h4">{part.value}</Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create(theme => ({ row: { flexDirection: 'row', gap: theme.space(8) } }));
