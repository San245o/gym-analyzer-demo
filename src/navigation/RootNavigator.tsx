import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useUnistyles } from 'react-native-unistyles';
import { CreditsScreen } from '@screens/CreditsScreen';
import { ExerciseScreen } from '@screens/ExerciseScreen';
import { MachinesScreen } from '@screens/MachinesScreen';
import { PhotosScreen } from '@screens/PhotosScreen';
import { QuestionsScreen } from '@screens/QuestionsScreen';
import { SettingsScreen } from '@screens/SettingsScreen';
import { StartScreen } from '@screens/StartScreen';
import { WorkoutScreen } from '@screens/WorkoutScreen';
import type { Routes } from './types';

const Stack = createNativeStackNavigator<Routes>();

export function RootNavigator() {
  const { theme } = useUnistyles();
  const base = theme.dark ? DarkTheme : DefaultTheme;
  const colors = {
    ...base.colors,
    primary: theme.colors.primary,
    background: theme.colors.canvas,
    card: theme.colors.header,
    text: theme.colors.text,
    border: theme.colors.border,
  };
  return (
    <NavigationContainer theme={{ ...base, colors }}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Start" component={StartScreen} />
        <Stack.Screen name="Photos" component={PhotosScreen} />
        <Stack.Screen name="Machines" component={MachinesScreen} />
        <Stack.Screen name="Questions" component={QuestionsScreen} />
        <Stack.Screen name="Workout" component={WorkoutScreen} />
        <Stack.Screen name="Exercise" component={ExerciseScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Credits" component={CreditsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
