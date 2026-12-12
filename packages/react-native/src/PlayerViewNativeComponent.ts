import { type CodegenTypes, codegenNativeComponent, type ViewProps } from 'react-native';

interface NativeProps extends ViewProps {
  playerHandle: CodegenTypes.Int32;
  objectFit?: CodegenTypes.WithDefault<'contain' | 'cover' | 'fill' | 'none' | 'scale-down', 'contain'>;
}

export default codegenNativeComponent<NativeProps>('VideoJSPlayerView');
