import { forwardRef } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Button, Icon, IconButton, Shimmer, Txt } from '@shared/components';
import type { useExercise } from '@viewmodels/useExercise';

interface Props {
  vm: ReturnType<typeof useExercise>;
  name: string;
}

/** The one 3D view. It is a page of the PC server; all buttons are native. */
export const Stage = forwardRef<WebView, Props>(({ vm, name }, ref) => {
  const { theme } = useUnistyles();
  const { url, state } = vm;
  return (
    <View style={styles.stage}>
      {url && state !== 'failed' && (
        <WebView
          key={vm.attempt}
          ref={ref}
          source={{ uri: url }}
          style={{ backgroundColor: theme.colors.canvas }}
          accessibilityLabel={`${name} in 3D. Drag to turn it.`}
          scrollEnabled={false}
          overScrollMode="never"
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={request => request.url.startsWith(url.split('/player/')[0])}
          onMessage={event => vm.onMessage(event.nativeEvent.data)}
          onError={vm.fail}
          onHttpError={vm.fail}
          onRenderProcessGone={vm.fail}
          renderError={() => <View />}
        />
      )}
      {state === 'loading' && (
        <View style={styles.cover} accessible accessibilityLabel="Loading 3D" pointerEvents="none">
          <Shimmer height={theme.space(18)} width={theme.space(18)} round />
          <Shimmer height={theme.space(30)} width={theme.space(28)} />
          <Txt variant="label" color="textSecondary">
            Loading 3D
          </Txt>
        </View>
      )}
      {state === 'failed' && (
        <View style={styles.cover} accessibilityLiveRegion="polite">
          <Icon name="cube-off-outline" color="textSecondary" />
          <Txt color="textSecondary" center>
            3D could not be loaded. The instructions below still work.
          </Txt>
          <Button kind="outline" title="Try again" icon="refresh" onPress={vm.retry} />
        </View>
      )}
      {state === 'ready' && (
        <View style={styles.controls}>
          <IconButton icon={vm.playing ? 'pause' : 'play'} label={vm.playing ? 'Pause' : 'Play'} onPress={vm.togglePlay} />
          <IconButton icon="speedometer-slow" label="Slow motion" selected={vm.slow} onPress={vm.toggleSlow} />
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create(theme => ({
  stage: {
    height: theme.sizes.stage,
    borderBottomWidth: theme.sizes.line,
    borderBottomColor: theme.colors.divider,
    backgroundColor: theme.colors.canvas,
  },
  cover: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space(3),
    paddingHorizontal: theme.space(8),
    backgroundColor: theme.colors.canvas,
  },
  controls: {
    position: 'absolute',
    right: theme.space(3),
    bottom: theme.space(3),
    flexDirection: 'row',
    borderRadius: theme.radius.full,
    borderWidth: theme.sizes.line,
    borderColor: theme.colors.cardBorder,
    backgroundColor: theme.colors.card,
  },
}));
