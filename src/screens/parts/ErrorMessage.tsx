import { useNavigation } from '@react-navigation/native';
import { errorText, needsSettings, type ErrorKind } from '@core/api/errors';
import { Button, Message } from '@shared/components';

/** What went wrong, a retry, and the way to Settings when that is where the fix is. */
export function ErrorMessage({ kind, onRetry }: { kind: ErrorKind; onRetry: () => void }) {
  const { navigate } = useNavigation();
  return (
    <>
      <Message icon="alert-circle-outline" tone="error" {...errorText(kind)} action={{ title: 'Try again', onPress: onRetry }} />
      {needsSettings(kind) && (
        <Button kind="link" title="Open settings" icon="cog-outline" onPress={() => navigate('Settings')} />
      )}
    </>
  );
}
