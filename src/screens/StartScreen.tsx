import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet } from 'react-native-unistyles';
import { useSettings } from '@core/store/settings';
import { Button, Card, Icon, IconButton, Rise, Screen, Txt } from '@shared/components';

const STEPS = [
  { icon: 'camera-outline', text: 'Take photos of the machines in your gym' },
  { icon: 'clipboard-check-outline', text: 'Answer a few quick questions' },
  { icon: 'rotate-3d-variant', text: 'Get a workout and see each exercise in 3D' },
];

export function StartScreen() {
  const { navigate } = useNavigation();
  const connected = useSettings(s => Boolean(s.server && s.code));
  return (
    <Screen footer={<Button large title="Add photos" icon="camera-plus-outline" onPress={() => navigate('Photos')} />}>
      <View style={styles.top}>
        <IconButton icon="cog-outline" label="Settings" onPress={() => navigate('Settings')} />
      </View>
      <Rise>
        <View style={styles.title}>
          <Txt variant="overline" color="textSecondary" upper>
            Demo
          </Txt>
          <Txt variant="h1" accessibilityRole="header">
            Gym Analyzer
          </Txt>
          <Txt variant="large" color="textSecondary">
            Photos of your gym in, a workout for you out.
          </Txt>
        </View>
      </Rise>
      <View style={styles.steps}>
        {STEPS.map((step, i) => (
          <Rise key={step.icon} index={i + 1}>
            <View style={styles.step}>
              <Icon name={step.icon} color="primary" />
              <Txt style={styles.grow}>{step.text}</Txt>
            </View>
          </Rise>
        ))}
      </View>
      {!connected && (
        <Rise index={4}>
          <Card strip="info" icon="lan-connect" onPress={() => navigate('Settings')} label="Connect to your PC. Opens settings.">
            <Txt variant="cardTitle" upper>
              Connect to your PC
            </Txt>
            <Txt color="textSecondary">Start the server, then type its address and access code here.</Txt>
          </Card>
        </Rise>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create(theme => ({
  top: { alignItems: 'flex-end' },
  title: { gap: theme.space(3), paddingTop: theme.space(8) },
  steps: { gap: theme.space(5), paddingVertical: theme.space(6) },
  step: { flexDirection: 'row', alignItems: 'center', gap: theme.space(4) },
  grow: { flex: 1 },
}));
