import type { ComponentType } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTokens } from '../theme/tokens';

type Edges = { top?: boolean; bottom?: boolean };

/**
 * Keeps a screen out of the status bar at the top and out of the phone's own buttons or gesture bar
 * at the bottom. Modern Android draws apps edge to edge, so without this the bottom of every screen
 * sits underneath the three system buttons and cannot be tapped.
 *
 * A screen that paints something under the status bar (the dashboard header) or manages its own
 * bottom bar passes `{ top: false }` / `{ bottom: false }` and reads the insets itself.
 */
export function withSafeArea<P extends object>(Component: ComponentType<P>, edges: Edges = {}): ComponentType<P> {
  const top = edges.top !== false;
  const bottom = edges.bottom !== false;
  function Wrapped(props: P) {
    const insets = useSafeAreaInsets();
    const t = useTokens();
    return (
      <View style={{ flex: 1, backgroundColor: t.paper, paddingTop: top ? insets.top : 0, paddingBottom: bottom ? insets.bottom : 0 }}>
        <Component {...props} />
      </View>
    );
  }
  Wrapped.displayName = `Safe(${Component.displayName ?? Component.name ?? 'Screen'})`;
  return Wrapped;
}
