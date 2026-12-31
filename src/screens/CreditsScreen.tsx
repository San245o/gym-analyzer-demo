import { Linking } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { licenses } from '@core/licenses';
import { Badge, Button, Card, Header, Screen, Txt } from '@shared/components';

const CREDITS = [
  {
    name: 'TalkToFit 3D Exercises',
    licence: 'MIT',
    text: '3D exercises, bodies and the web player, by Mustafa Cihat Aykaş. The sports top on the female body was added for this demo.',
    url: 'https://github.com/cihataykas/talktofit-3d-exercises',
    full: licenses.talktofit,
  },
  {
    name: 'gym3d',
    licence: 'MIT',
    text: 'Gym machines and benches, by devteamdrew.',
    url: 'https://github.com/devteamdrew/gym3d',
    full: licenses.gym3d,
  },
  {
    name: 'MoveKit exercise data',
    licence: 'CC BY 4.0',
    text: 'Difficulty levels of the exercises, by MoveKit. Matched by name; missing ones are our own guesses.',
    url: 'https://github.com/movekit-dev/exercise-database',
  },
  {
    name: 'Space Grotesk',
    licence: 'SIL OFL 1.1',
    text: 'The typeface of this app, by Florian Karsten.',
    url: 'https://github.com/floriankarsten/space-grotesk',
    full: licenses.spaceGrotesk,
  },
  {
    name: 'three.js',
    licence: 'MIT',
    text: 'Draws the 3D view, by the three.js authors.',
    url: 'https://github.com/mrdoob/three.js',
  },
  {
    name: 'Material Design Icons',
    licence: 'Apache 2.0',
    text: 'Icons by Pictogrammers.',
    url: 'https://pictogrammers.com/library/mdi/',
  },
];

export function CreditsScreen() {
  const { goBack } = useNavigation();
  return (
    <Screen header={<Header title="Credits" onBack={goBack} />}>
      {CREDITS.map(credit => (
        <Card key={credit.name}>
          <Txt variant="cardTitle" upper>
            {credit.name}
          </Txt>
          <Badge text={credit.licence} />
          <Txt color="textSecondary">{credit.text}</Txt>
          <Button
            kind="link"
            title="Open website"
            label={`Open the website of ${credit.name}`}
            onPress={() => Linking.openURL(credit.url)}
          />
          {credit.full && (
            <Txt variant="caption" color="textSecondary">
              {credit.full}
            </Txt>
          )}
        </Card>
      ))}
    </Screen>
  );
}
