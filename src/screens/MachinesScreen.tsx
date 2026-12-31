import { FlatList, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet } from 'react-native-unistyles';
import { machineName } from '@core/machines';
import { Badge, BottomSheet, Button, Field, Header, Message, OptionRow, Rise, Screen, Txt } from '@shared/components';
import { useMachines } from '@viewmodels/useMachines';
import { DebugLine } from './parts/DebugLine';
import { MachineCard } from './parts/MachineCard';

export function MachinesScreen() {
  const { navigate, goBack } = useNavigation();
  const vm = useMachines();
  return (
    <>
      <Screen
        header={<Header title="Your machines" onBack={goBack} />}
        footer={
          <>
            {vm.hint && (
              <View accessibilityLiveRegion="polite">
                <Txt variant="label" color="textSecondary" center>
                  {vm.hint}
                </Txt>
              </View>
            )}
            <Button large title="Continue" disabled={!vm.done} onPress={() => navigate('Questions')} />
            <DebugLine />
          </>
        }
      >
        {vm.demo && <Badge text="Demo: made-up results" tone="info" icon="flask-outline" />}
        {vm.rows.map((row, i) => (
          <Rise key={row.photos[0]?.id ?? row.key} index={i}>
            <MachineCard
              row={row}
              stations={vm.stationsOf(row)}
              onStation={vm.toggleStation}
              onPick={machine => vm.choose(row, machine)}
              onChange={() => vm.edit(row)}
              onRemove={() => vm.remove(row)}
              onRetry={() => vm.retry(row)}
            />
          </Rise>
        ))}
        {!vm.rows.length && <Message icon="dumbbell" title="No machines" text="Add one by hand, or go back and add photos." />}
        <Button kind="outline" title="Add a machine" icon="plus" onPress={() => vm.edit('new')} />
      </Screen>
      <BottomSheet
        title={vm.editing === 'new' ? 'Add a machine' : 'Change machine'}
        open={vm.editing !== null}
        onClose={vm.close}
      >
        <Field
          label="Search machines"
          hideLabel
          icon="magnify"
          placeholder="Search"
          value={vm.search}
          onChangeText={vm.setSearch}
          autoCorrect={false}
        />
        <FlatList
          data={vm.found}
          keyExtractor={machine => machine}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <OptionRow title={machineName(item)} selected={item === vm.current} onPress={() => vm.pick(item)} />
          )}
          ListEmptyComponent={<Message icon="magnify" title="Nothing found" text="Try another word." />}
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create(theme => ({
  list: { gap: theme.space(2), paddingBottom: theme.page.bottom },
}));
