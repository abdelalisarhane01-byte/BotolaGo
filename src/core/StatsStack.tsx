import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatsScreen } from '../screens/stats/StatsScreen';
import { MOTMScreen } from '../screens/stats/MOTMScreen';
import { TransfersScreen } from '../screens/stats/TransfersScreen';
import { QuizScreen } from '../screens/stats/QuizScreen';
import { SetPieceTakersScreen } from '../screens/stats/SetPieceTakersScreen';

export type StatsStackParamList = {
  StatsHub: undefined;
  MOTM: undefined;
  Transfers: undefined;
  Quiz: undefined;
  SetPieceTakers: undefined;
};

const Stack = createNativeStackNavigator<StatsStackParamList>();

export function StatsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="StatsHub" component={StatsScreen} />
      <Stack.Screen name="MOTM" component={MOTMScreen} />
      <Stack.Screen name="Transfers" component={TransfersScreen} />
      <Stack.Screen name="Quiz" component={QuizScreen} />
      <Stack.Screen name="SetPieceTakers" component={SetPieceTakersScreen} />
    </Stack.Navigator>
  );
}
