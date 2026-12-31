import { Image, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { errorText } from '@core/api/errors';
import { machineName, type Machine } from '@core/machines';
import { Badge, Button, Card, Chip, Icon, Shimmer, Txt } from '@shared/components';
import type { MachineRow } from '@viewmodels/machineRows';

interface Props {
  row: MachineRow;
  /** Only for a multi-gym. Null while they are being looked for. */
  stations?: { id: string; name: string; on: boolean }[] | null;
  onStation: (id: string) => void;
  onPick: (machine: Machine) => void;
  onChange: () => void;
  onRemove: () => void;
  onRetry: () => void;
}

export function MachineCard({ row, stations, onStation, onPick, onChange, onRemove, onRetry }: Props) {
  const { result, photos } = row;
  const picture = photos[0] ?? row.seenIn;
  const name = 'machine' in result ? machineName(result.machine) : 'this photo';
  return (
    <Card strip={result.state === 'unsure' ? 'warning' : result.state === 'failed' ? 'error' : undefined}>
      <View style={styles.head}>
        {picture ? (
          <Image source={{ uri: picture.uri }} style={styles.thumb} accessibilityLabel={`Photo of ${name}`} />
        ) : (
          <View style={styles.thumb}>
            <Icon name="dumbbell" color="primary" />
          </View>
        )}
        <View style={styles.text}>
          {result.state === 'waiting' && (
            <>
              <Shimmer height={18} width="80%" />
              <Shimmer height={22} width="40%" round />
            </>
          )}
          {'machine' in result && (
            <>
              <Txt variant="cardTitle" upper>
                {name}
              </Txt>
              {result.state === 'sure' ? (
                <Badge text="Sure" tone="success" icon="check" />
              ) : (
                <Badge text="Chosen by you" tone="primary" icon="account-check-outline" />
              )}
              {row.seenIn && (
                <Txt variant="caption" color="textSecondary">
                  Also in this photo
                </Txt>
              )}
              {photos.length > 1 && (
                <Txt variant="caption" color="textSecondary">
                  {`${photos.length} photos of this machine`}
                </Txt>
              )}
            </>
          )}
          {result.state === 'unsure' && (
            <>
              <Txt variant="cardTitle" upper>
                Which one is it?
              </Txt>
              <Badge text="Unsure" tone="warning" icon="help" />
            </>
          )}
          {result.state === 'failed' && (
            <>
              <Txt variant="cardTitle" upper>
                {errorText(result.error).title}
              </Txt>
              <Txt variant="label" color="textSecondary">
                {errorText(result.error).text}
              </Txt>
            </>
          )}
        </View>
      </View>
      {result.state === 'unsure' && result.guesses.length > 0 && (
        <View style={styles.guesses}>
          {result.guesses.map(guess => (
            <Chip key={guess} text={machineName(guess)} selected={false} onPress={() => onPick(guess)} />
          ))}
        </View>
      )}
      {stations !== undefined && (
        <View style={styles.stations}>
          <Txt variant="label" color="textSecondary">
            {stations ? 'Tick the stations it has. Brands differ.' : 'Looking for its stations...'}
          </Txt>
          {stations ? (
            <View style={styles.guesses}>
              {stations.map(({ id, name: station, on }) => (
                <Chip key={id} tick text={station} selected={on} onPress={() => onStation(id)} />
              ))}
            </View>
          ) : (
            <Shimmer height={44} width="100%" />
          )}
        </View>
      )}
      {result.state !== 'waiting' && (
        <View style={styles.actions}>
          {result.state === 'failed' && <Button kind="link" title="Try again" icon="refresh" onPress={onRetry} />}
          <Button
            kind="link"
            icon="pencil-outline"
            title={'machine' in result ? 'Change' : result.state === 'unsure' ? 'Something else' : 'Choose'}
            label={`Change ${name}`}
            onPress={onChange}
          />
          <Button kind="link" title="Remove" icon="trash-can-outline" label={`Remove ${name}`} onPress={onRemove} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create(theme => ({
  head: { flexDirection: 'row', gap: theme.space(4), alignItems: 'center' },
  thumb: {
    width: theme.sizes.thumb,
    height: theme.sizes.thumb,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceAlt,
  },
  text: { flex: 1, gap: theme.space(2) },
  stations: { gap: theme.space(3) },
  guesses: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space(2) },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -theme.space(4) },
}));
