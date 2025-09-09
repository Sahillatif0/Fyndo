import { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { StackScreenProps } from '@react-navigation/stack';

export type TabParamList = {
  Home: undefined;
  'My Items': undefined;
  Scan: undefined;
  Profile: undefined;
  Chats?: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  CompleteProfile: undefined;
  Main: NavigatorScreenParams<TabParamList>;
  Chat: { itemName: string; ownerName: string; qrId: string; ownerUid: string; itemId?: string; stickerId?: string };
  RegisterItem: { qrCode: string };
  ItemDetail: { stickerId: string };
  ItemPublic: { itemId?: string; qrId?: string; ownerUid?: string; fromScan?: boolean };
  GeneralChat: undefined;
};

export type RootStackScreenProps<T extends keyof RootStackParamList> = StackScreenProps<
  RootStackParamList,
  T
>;

export type TabScreenProps<T extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, T>,
  RootStackScreenProps<'Main'>
>;
