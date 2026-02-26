import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LatestScreen } from '../screens/latest/LatestScreen';
import { ArticleDetailScreen } from '../screens/latest/ArticleDetailScreen';

export type LatestStackParamList = {
  LatestHome: undefined;
  ArticleDetail: { articleId: number };
};

const Stack = createNativeStackNavigator<LatestStackParamList>();

export function LatestStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="LatestHome" component={LatestScreen} />
      <Stack.Screen name="ArticleDetail" component={ArticleDetailScreen} />
    </Stack.Navigator>
  );
}
