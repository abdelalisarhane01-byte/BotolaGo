import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MoreScreen } from '../screens/more/MoreScreen';
import { HistoryScreen } from '../screens/more/HistoryScreen';
import { ManageAccountScreen } from '../screens/more/ManageAccountScreen';
import { AccountDeletionScreen } from '../screens/more/AccountDeletionScreen';
import { SettingsScreen } from '../screens/more/SettingsScreen';
import { HelpRulesScreen } from '../screens/shared/HelpRulesScreen';
import { TransfersScreen } from '../screens/stats/TransfersScreen';

export type MoreStackParamList = {
  MoreMenu: undefined;
  History: undefined;
  Transfers: undefined;
  HelpRules: undefined;
  ManageAccount: undefined;
  Settings: undefined;
  AccountDeletion: undefined;
};

const Stack = createNativeStackNavigator<MoreStackParamList>();

export function MoreStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="MoreMenu" component={MoreScreen} />
      <Stack.Screen name="History" component={HistoryScreen} />
      <Stack.Screen name="Transfers" component={TransfersScreen} />
      <Stack.Screen name="HelpRules" component={HelpRulesScreen} />
      <Stack.Screen name="ManageAccount" component={ManageAccountScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="AccountDeletion" component={AccountDeletionScreen} />
    </Stack.Navigator>
  );
}
