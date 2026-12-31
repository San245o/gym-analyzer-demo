import { Image, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet } from 'react-native-unistyles';
import { MAX_PHOTOS } from '@core/store/session';
import { Button, Header, IconButton, Message, Rise, Screen, Txt } from '@shared/components';
import { usePhotos } from '@viewmodels/usePhotos';

export function PhotosScreen() {
  const { navigate, goBack } = useNavigation();
  const { photos, room, problem, add, remove } = usePhotos();
  return (
    <Screen
      header={<Header title="Photos" onBack={goBack} />}
      footer={
        <Button large title="Find machines" icon="magnify" disabled={!photos.length} onPress={() => navigate('Machines')} />
      }
    >
      <View style={styles.actions}>
        <View style={styles.grow}>
          <Button kind="outline" title="Camera" icon="camera-outline" disabled={!room} onPress={() => add('camera')} />
        </View>
        <View style={styles.grow}>
          <Button kind="outline" title="Gallery" icon="image-multiple-outline" disabled={!room} onPress={() => add('gallery')} />
        </View>
      </View>
      <Txt variant="label" color="textSecondary">
        {room ? `${photos.length} of ${MAX_PHOTOS} photos` : `${MAX_PHOTOS} photos is the most. Remove one to add another.`}
      </Txt>
      {problem && (
        <View accessibilityLiveRegion="polite">
          <Txt variant="label">{problem}</Txt>
        </View>
      )}
      {photos.length ? (
        <View style={styles.grid}>
          {photos.map((photo, i) => (
            <View key={photo.id} style={styles.cell}>
              <Rise index={i}>
                <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityLabel={`Photo ${i + 1}`} />
                <View style={styles.remove}>
                  <IconButton icon="close" label={`Remove photo ${i + 1}`} onPress={() => remove(photo.id)} />
                </View>
              </Rise>
            </View>
          ))}
        </View>
      ) : (
        <Message
          icon="image-plus"
          title="No photos yet"
          text="Take one photo for each machine. Try to get the whole machine into the picture."
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create(theme => ({
  actions: { flexDirection: 'row', gap: theme.space(3) },
  grow: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -theme.space(1.5) },
  cell: { width: '50%', padding: theme.space(1.5) },
  photo: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: theme.radius.lg,
    borderWidth: theme.sizes.line,
    borderColor: theme.colors.cardBorder,
    backgroundColor: theme.colors.surfaceAlt,
  },
  remove: {
    position: 'absolute',
    top: theme.space(2),
    right: theme.space(2),
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.card,
  },
}));
