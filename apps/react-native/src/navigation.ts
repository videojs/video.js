import type { NativeStackScreenProps } from '@react-navigation/native-stack';

// Screens take no params: what they show lives in the PlayerOptionsProvider.
export type RootStackParamList = {
  Setup: undefined;
  Player: undefined;
  Options: undefined;
};

export type RootStackScreenProps<Name extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  Name
>;
