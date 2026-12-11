import { type CodegenTypes, codegenNativeComponent, type ViewProps } from 'react-native';

interface NativeProps extends ViewProps {
  /** Liquid Glass where the OS has it (iOS 26+). Off, or on older iOS, the backdrop is a thin dark blur. */
  glass?: CodegenTypes.WithDefault<boolean, true>;
}

export default codegenNativeComponent<NativeProps>('BgBlurView');
