import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { StyleSheet } from 'react-native-unistyles';
import { playerUrl } from '@viewmodels/player';

interface Props {
  server: string;
  id: string;
  body: string;
}

/** Loads the 3D files of one exercise into the cache of the WebView. It draws nothing. */
export function Preload({ server, id, body }: Props) {
  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView source={{ uri: playerUrl(server, { mode: 'prefetch', id, sex: body }) }} renderError={() => <View />} />
    </View>
  );
}

const styles = StyleSheet.create({ hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 } });
