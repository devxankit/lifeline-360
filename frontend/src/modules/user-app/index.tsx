/**
 * Lifeline 360 — User app for the web, mounted at /app by src/routes/AppRoutes.jsx.
 * Same screens, flows and look as the Android/iOS User app.
 */
import AppFrame from '@/modules/app-kit/AppFrame';
import { SafeAreaProvider } from '@/modules/app-kit/safe-area';
import { AppStoreProvider } from './store/AppStore';
import RootNavigator from './navigation/RootNavigator';

export default function UserApp() {
  return (
    <AppFrame title="Lifeline 360 — Healthcare at home" themeColor="#128078">
      <SafeAreaProvider>
        <AppStoreProvider>
          <RootNavigator />
        </AppStoreProvider>
      </SafeAreaProvider>
    </AppFrame>
  );
}
