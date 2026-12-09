import type { TrueSheetScreenProps } from '@lodev09/react-native-true-sheet/navigation';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

// Screens take no params: what they show lives in the PlayerOptionsProvider.
export type RootStackParamList = {
  Setup: undefined;
  Player: NavigatorScreenParams<PlayerFlowParamList> | undefined;
};

/** The player and the Options sheet presented above it. */
export type PlayerFlowParamList = {
  PlayerMain: undefined;
  Options: undefined;
};

export type RootStackScreenProps<Name extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  Name
>;

export type PlayerFlowScreenProps<Name extends keyof PlayerFlowParamList> = TrueSheetScreenProps<
  PlayerFlowParamList,
  Name
>;
