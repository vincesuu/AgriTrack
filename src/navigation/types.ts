import type { NavigatorScreenParams } from '@react-navigation/native';

export type MoreNavigatorParamList = {
  MoreHome: undefined;
  FarmMap: undefined;
  Weather: undefined;
  Problems: undefined;
  Profile: undefined;
};

export type RootTabParamList = {
  Home: undefined;
  Farms: undefined;
  Crops: undefined;
  Activities: undefined;
  More: NavigatorScreenParams<MoreNavigatorParamList> | undefined;
};
