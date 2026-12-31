import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet } from 'react-native-unistyles';
import { Button, Card, Field, Header, OptionRow, Screen, Txt } from '@shared/components';
import { useSettingsForm } from '@viewmodels/useSettingsForm';

export function SettingsScreen() {
  const { navigate, goBack } = useNavigation();
  const vm = useSettingsForm();
  return (
    <Screen header={<Header title="Settings" onBack={goBack} />}>
      <Txt color="textSecondary">The server on your PC prints both when it starts.</Txt>
      <Field
        label="Server address"
        placeholder="192.168.1.20:4000"
        value={vm.address}
        onChangeText={address => vm.change({ address })}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Field
        label="Access code"
        placeholder="8 letters and digits"
        value={vm.code}
        onChangeText={code => vm.change({ code })}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={12}
      />
      <Button
        kind="outline"
        title="Test connection"
        icon="lan-connect"
        loading={vm.testing}
        disabled={!vm.address.trim() || !vm.code.trim()}
        onPress={vm.test}
      />
      {vm.result && (
        <View accessibilityLiveRegion="polite">
          <Card strip={vm.result.ok ? 'success' : 'error'}>
            <Txt variant="cardTitle" upper>
              {vm.result.title}
            </Txt>
            <Txt color="textSecondary">{vm.result.text}</Txt>
          </Card>
        </View>
      )}
      <View style={styles.group}>
        <OptionRow
          multiple
          title="Demo mode"
          subtitle="Made-up results. Works without a Gemini key."
          selected={vm.demo}
          onPress={() => vm.toggle('demo')}
        />
        <OptionRow
          multiple
          title="Debug line"
          subtitle="Shows loading times and 3D frames per second."
          selected={vm.debug}
          onPress={() => vm.toggle('debug')}
        />
      </View>
      <Button kind="link" title="Credits and licences" onPress={() => navigate('Credits')} />
    </Screen>
  );
}

const styles = StyleSheet.create(theme => ({ group: { gap: theme.space(2), paddingTop: theme.space(4) } }));
